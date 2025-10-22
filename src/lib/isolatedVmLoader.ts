/**
 * Isolated-VM Function Loader
 * 
 * Provides true V8 isolation for user-provided code execution.
 * This is more secure than VM2 as it uses separate V8 isolates.
 * 
 * isolated-vm creates a completely separate V8 context with its own heap.
 * No data can be shared between contexts except through explicit serialization.
 */

import ivm from 'isolated-vm'
import type { Payload, PayloadRequest } from 'payload'
import { sandboxConfig } from '@/config/sandbox.config'
import mysql from 'mysql2/promise'

// MySQL connection pool (singleton)
let mysqlPool: mysql.Pool | null = null

function getMySQLPool() {
  if (!mysqlPool && process.env.RDI_BUSINESS_DB_HOST) {
    mysqlPool = mysql.createPool({
      host: process.env.RDI_BUSINESS_DB_HOST,
      port: parseInt(process.env.RDI_BUSINESS_DB_PORT || '3306'),
      user: process.env.RDI_BUSINESS_DB_USERNAME,
      password: process.env.RDI_BUSINESS_DB_PASSWORD,
      database: process.env.RDI_BUSINESS_DB_DATABASE,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
    })
  }
  return mysqlPool
}

interface IsolatedVmContext {
  req: PayloadRequest
  res: any
  payload: Payload
}

interface ExecutionResult {
  success: boolean
  error?: string
  executionTime?: number
  memoryUsed?: number
}

/**
 * Create a safe, serializable request object
 */
function createSerializableRequest(req: any) {
  const url = new URL(req.url)
  const query = Object.fromEntries(url.searchParams)

  // Remove sensitive data
  const sanitizedQuery = { ...query }
  delete sanitizedQuery.key
  delete sanitizedQuery.token
  delete sanitizedQuery.apiKey

  // Extract safe headers
  const safeHeaders: Record<string, string> = {}
  const allowedHeaders = ['content-type', 'accept', 'accept-language', 'user-agent', 'host']

  allowedHeaders.forEach(header => {
    const value = req.headers.get(header)
    if (value) safeHeaders[header] = value
  })

  // Construct full URL for building links
  // Use url.host first since req.headers may contain placeholders
  const protocol = url.protocol.replace(':', '') || req.headers.get('x-forwarded-proto') || 'http'
  const host = url.host || req.headers.get('host') || 'localhost:3000'
  const fullUrl = `${protocol}://${host}${url.pathname}${url.search || ''}`

  return {
    query: sanitizedQuery,
    method: req.method,
    headers: safeHeaders,
    url: fullUrl,
    pathname: url.pathname,
    search: url.search,
    protocol: protocol,
    host: host,
  }
}

/**
 * Create safe payload methods that can be called from isolate
 */
async function createPayloadBridge(payload: Payload, isolate: ivm.Isolate, context: ivm.Context) {
  // Create a function that can be called from inside the isolate
  const payloadFind = new ivm.Reference(async function(
    collectionName: string,
    whereClause: any,
    limit: number = 10
  ) {
    try {
      // Validate collection is allowed
      if (!sandboxConfig.allowedPayloadCollections.includes(collectionName)) {
        throw new Error(`Access denied to collection: ${collectionName}`)
      }
      
      // Enforce limits
      const safeLimit = Math.min(limit, 100)
      
      // Execute query
      const results = await payload.find({
        collection: collectionName as any,
        where: whereClause,
        limit: safeLimit,
        depth: 0, // No population for security
      })
      
      // Return serializable data only
      return {
        docs: results.docs,
        totalDocs: results.totalDocs,
        limit: results.limit,
        page: results.page,
        totalPages: results.totalPages,
      }
    } catch (error: any) {
      throw new Error(`Payload query failed: ${error.message}`)
    }
  })
  
  const payloadFindByID = new ivm.Reference(async function(
    collectionName: string,
    id: string
  ) {
    try {
      if (!sandboxConfig.allowedPayloadCollections.includes(collectionName)) {
        throw new Error(`Access denied to collection: ${collectionName}`)
      }
      
      const result = await payload.findByID({
        collection: collectionName as any,
        id,
        depth: 0,
      })
      
      return result
    } catch (error: any) {
      throw new Error(`Payload findByID failed: ${error.message}`)
    }
  })
  
  const payloadCount = new ivm.Reference(async function(
    collectionName: string,
    whereClause: any
  ) {
    try {
      if (!sandboxConfig.allowedPayloadCollections.includes(collectionName)) {
        throw new Error(`Access denied to collection: ${collectionName}`)
      }
      
      const result = await payload.count({
        collection: collectionName as any,
        where: whereClause,
      })
      
      return result
    } catch (error: any) {
      throw new Error(`Payload count failed: ${error.message}`)
    }
  })
  
  // Set up payload object in isolate
  await context.eval(`
    globalThis.payload = {
      find: null,
      findByID: null,
      count: null,
    }
  `)
  
  // Set the references
  const global = context.global
  await global.set('_payloadFind', payloadFind, { reference: true })
  await global.set('_payloadFindByID', payloadFindByID, { reference: true })
  await global.set('_payloadCount', payloadCount, { reference: true })
  
  // Create wrapper functions in isolate that call the references
  await context.eval(`
    payload.find = async function(options) {
      const result = await _payloadFind.apply(
        undefined,
        [options.collection, options.where || {}, options.limit || 10],
        { arguments: { copy: true }, result: { promise: true, copy: true } }
      )
      return result
    }
    
    payload.findByID = async function(options) {
      const result = await _payloadFindByID.apply(
        undefined,
        [options.collection, options.id],
        { arguments: { copy: true }, result: { promise: true, copy: true } }
      )
      return result
    }
    
    payload.count = async function(options) {
      const result = await _payloadCount.apply(
        undefined,
        [options.collection, options.where || {}],
        { arguments: { copy: true }, result: { promise: true, copy: true } }
      )
      return result
    }
  `)
}

/**
 * Create safe fetch function that respects domain allowlist
 */
async function createFetchBridge(isolate: ivm.Isolate, context: ivm.Context) {
  const safeFetch = new ivm.Reference(async function(url: string, options: any) {
    try {
      // Parse and validate URL
      const parsedUrl = new URL(url)
      const hostname = parsedUrl.hostname
      
      // Check allowlist
      const isAllowed = sandboxConfig.allowedFetchDomains.some(domain => {
        return hostname === domain || hostname.endsWith('.' + domain)
      })
      
      if (!isAllowed) {
        throw new Error(`Fetch blocked: ${hostname} not in allowlist`)
      }
      
      // Block internal IPs
      if (
        hostname === 'localhost' ||
        hostname === '127.0.0.1' ||
        hostname.startsWith('192.168.') ||
        hostname.startsWith('10.') ||
        hostname.startsWith('172.16.')
      ) {
        throw new Error('Fetch blocked: Cannot access internal IPs')
      }
      
      // Execute fetch with timeout
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 30000)
      
      try {
        const response = await fetch(url, {
          ...options,
          signal: controller.signal,
        })
        
        // Get response data
        const text = await response.text()
        
        return {
          ok: response.ok,
          status: response.status,
          statusText: response.statusText,
          text: text,
          headers: Object.fromEntries(response.headers.entries()),
        }
      } finally {
        clearTimeout(timeoutId)
      }
    } catch (error: any) {
      throw new Error(`Fetch failed: ${error.message}`)
    }
  })
  
  const global = context.global
  await global.set('_fetch', safeFetch, { reference: true })
  
  // Create wrapper in isolate
  await context.eval(`
    globalThis.fetch = async function(url, options) {
      const result = await _fetch.apply(
        undefined,
        [url, options || {}],
        { arguments: { copy: true }, result: { promise: true, copy: true } }
      )
      
      // Add json() method
      result.json = function() {
        return JSON.parse(result.text)
      }
      
      return result
    }
  `)
}

/**
 * Create safe MySQL query function
 */
async function createMySQLBridge(isolate: ivm.Isolate, context: ivm.Context) {
  const pool = getMySQLPool()

  console.log('[IsolatedVM] MySQL pool status:', pool ? 'configured' : 'not configured')

  if (!pool) {
    // If MySQL is not configured, provide a stub that throws helpful errors
    console.log('[IsolatedVM] MySQL is not configured, using stub')
    await context.eval(`
      globalThis.mysql = {
        query: async function() {
          throw new Error('MySQL is not configured. Please set RDI_BUSINESS_DB_* environment variables.')
        }
      }
    `)
    return
  }

  console.log('[IsolatedVM] Setting up MySQL bridge with connection pool')

  // Try a completely different approach - direct function injection
  const global = context.global

  // Inject a promise-based function directly
  await global.set('$mysqlQuery', async function(sql: string, params: any[]) {
    try {
      // Basic SQL injection protection - only allow SELECT statements
      const trimmedSql = sql.trim().toUpperCase()
      if (!trimmedSql.startsWith('SELECT')) {
        throw new Error('Only SELECT queries are allowed in sandboxed functions')
      }

      // Check for dangerous SQL keywords
      const dangerousKeywords = ['DROP', 'DELETE', 'UPDATE', 'INSERT', 'ALTER', 'CREATE', 'TRUNCATE', 'EXEC', 'EXECUTE']
      for (const keyword of dangerousKeywords) {
        if (trimmedSql.includes(keyword)) {
          throw new Error(`SQL keyword '${keyword}' is not allowed in sandboxed functions`)
        }
      }

      console.log('[IsolatedVM] Executing MySQL query:', trimmedSql.substring(0, 100))

      // Execute query with timeout
      const connection = await pool!.getConnection()
      try {
        const [rows] = await connection.execute(sql, params || [])
        console.log('[IsolatedVM] MySQL query returned', Array.isArray(rows) ? rows.length : 0, 'rows')
        return rows
      } finally {
        connection.release()
      }
    } catch (error: any) {
      console.error('[IsolatedVM] MySQL query error:', error.message)
      throw new Error(`MySQL query failed: ${error.message}`)
    }
  }, { reference: true })

  console.log('[IsolatedVM] $mysqlQuery function set successfully')

  // Create wrapper in isolate
  await context.eval(`
    globalThis.mysql = {
      query: async function(sql, params) {
        const result = await $mysqlQuery.apply(
          undefined,
          [sql, params || []],
          { arguments: { copy: true }, result: { promise: true, copy: true } }
        )
        return result
      }
    }
  `)
  console.log('[IsolatedVM] mysql.query wrapper created successfully')
}

/**
 * Execute user code in an isolated-vm sandbox
 */
export async function executeIsolatedFunction(
  functionDoc: any,
  context: IsolatedVmContext
): Promise<ExecutionResult> {
  const startTime = Date.now()
  const { req, res, payload } = context
  
  // Create new isolate with memory limit
  const isolate = new ivm.Isolate({
    memoryLimit: sandboxConfig.memoryLimitMB,
  })
  
  try {
    // Create context in the isolate
    const ivmContext = await isolate.createContext()
    const jail = ivmContext.global
    
    // Set up safe builtins
    await jail.set('global', jail.derefInto())
    
    // Set up console (capture logs)
    const logs: string[] = []
    const consoleLog = new ivm.Reference(function(...args: any[]) {
      logs.push(args.map(arg => String(arg)).join(' '))
    })
    
    await jail.set('_consoleLog', consoleLog, { reference: true })
    await ivmContext.eval(`
      globalThis.console = {
        log: function(...args) {
          _consoleLog.applyIgnored(undefined, args, { arguments: { copy: true } })
        },
        info: function(...args) {
          _consoleLog.applyIgnored(undefined, args, { arguments: { copy: true } })
        },
        warn: function(...args) {
          _consoleLog.applyIgnored(undefined, args, { arguments: { copy: true } })
        },
        error: function(...args) {
          _consoleLog.applyIgnored(undefined, args, { arguments: { copy: true } })
        },
      }
    `)
    
    // Set up safe built-ins
    await ivmContext.eval(`
      globalThis.Math = Math
      globalThis.Date = Date
      globalThis.JSON = JSON
      globalThis.Object = Object
      globalThis.Array = Array
      globalThis.String = String
      globalThis.Number = Number
      globalThis.Boolean = Boolean
      globalThis.parseInt = parseInt
      globalThis.parseFloat = parseFloat
      globalThis.isNaN = isNaN
      globalThis.isFinite = isFinite
      globalThis.encodeURI = encodeURI
      globalThis.encodeURIComponent = encodeURIComponent
      globalThis.decodeURI = decodeURI
      globalThis.decodeURIComponent = decodeURIComponent
    `)
    
    // Set up request object
    const serializableReq = createSerializableRequest(req)
    await jail.set('req', new ivm.ExternalCopy(serializableReq).copyInto())
    
    // Set up response collector
    let responseData: any = null
    let statusCode = 200

    await jail.set('_responseJson', function(data: any) {
      responseData = data
    }, { reference: true })

    await jail.set('_responseStatus', function(code: number) {
      statusCode = code
    }, { reference: true })
    
    await ivmContext.eval(`
      globalThis.res = {
        json: function(data) {
          _responseJson.applyIgnored(undefined, [data], { arguments: { copy: true } })
        },
        status: function(code) {
          _responseStatus.applyIgnored(undefined, [code], { arguments: { copy: true } })
          return this
        }
      }
    `)
    
    // Set up payload bridge (safe database access)
    await createPayloadBridge(payload, isolate, ivmContext)
    
    // Set up fetch bridge (safe network access)
    await createFetchBridge(isolate, ivmContext)
    
    // Set up MySQL bridge (safe MySQL queries)
    await createMySQLBridge(isolate, ivmContext)
    
    // Prepare user code
    let code = functionDoc.inlineCode || ''
    
    // Sanitize code
    code = code.trim()
      .replace(/['']/g, "'")
      .replace(/[""]/g, '"')
      .replace(/[‚„]/g, '"')
      .replace(/…/g, '...')
      .replace(/—/g, '--')
      .replace(/–/g, '-')
    
    // Wrap in async IIFE
    const wrappedCode = `
      (async function() {
        ${code}
      })()
    `

    console.log(`[IsolatedVM] Executing function: ${functionDoc.name} (${functionDoc.id})`)
    console.log(`[IsolatedVM] Wrapped code (first 500 chars):`, wrappedCode.substring(0, 500))
    console.log(`[IsolatedVM] Line 20 of wrapped code:`, wrappedCode.split('\n')[19])

    // Compile script
    let script
    try {
      script = await isolate.compileScript(wrappedCode)
      console.log('[IsolatedVM] Script compiled successfully')
    } catch (error: any) {
      console.error('[IsolatedVM] Script compilation failed:', error.message)
      throw error
    }

    // Execute with timeout
    const timeout = functionDoc.timeout || sandboxConfig.timeout
    try {
      await script.run(ivmContext, { timeout, promise: true })
      console.log('[IsolatedVM] Script executed successfully')
    } catch (error: any) {
      console.error('[IsolatedVM] Script execution error:', error.message)
      console.error('[IsolatedVM] Error stack:', error.stack)
      throw error
    }
    
    // Get response data
    if (responseData !== null) {
      res.status(statusCode).json(responseData)
    } else {
      res.status(500).json({
        error: 'Function Error',
        message: 'Function did not send a response',
      })
    }
    
    const executionTime = Date.now() - startTime
    
    console.log(`[IsolatedVM] Function executed successfully:`, {
      functionId: functionDoc.id,
      executionTime: `${executionTime}ms`,
      heapUsed: `${isolate.getHeapStatisticsSync().used_heap_size / 1024 / 1024}MB`,
      statusCode: statusCode,
    })
    
    if (logs.length > 0) {
      console.log(`[IsolatedVM] Function logs:`, logs)
    }
    
    return {
      success: true,
      executionTime,
    }
    
  } catch (error: any) {
    const executionTime = Date.now() - startTime
    
    console.error(`[IsolatedVM] Function execution failed:`, {
      functionId: functionDoc.id,
      error: error.message,
      executionTime: `${executionTime}ms`,
    })
    
    if (!res.headersSent) {
      res.status(500).json({
        error: 'Function Execution Error',
        message: error.message || 'Unknown error occurred',
        functionId: functionDoc.id,
      })
    }
    
    return {
      success: false,
      error: error.message,
      executionTime,
    }
    
  } finally {
    // Always dispose the isolate to free memory
    isolate.dispose()
  }
}
