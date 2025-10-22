/**
 * Safe API Layer for Sandboxed Functions
 * 
 * Provides restricted access to request, response, and Payload APIs
 * that can be safely exposed to user-created inline functions.
 */

import type { Payload, Where } from 'payload'
import type { NextRequest } from 'next/server'
import { sandboxConfig, SYSTEM_COLLECTIONS } from '@/config/sandbox.config'

/**
 * Safe Request Object
 * Exposes only sanitized request data, no internal details
 */
export function createSafeRequest(req: NextRequest) {
  const url = new URL(req.url)
  const query = Object.fromEntries(url.searchParams)
  
  // Remove sensitive query parameters
  const sanitizedQuery = { ...query }
  delete sanitizedQuery.key
  delete sanitizedQuery.token
  delete sanitizedQuery.apiKey
  
  // Extract only safe headers
  const safeHeaders: Record<string, string> = {}
  const allowedHeaders = [
    'content-type',
    'accept',
    'accept-language',
    'user-agent',
    'referer',
  ]
  
  allowedHeaders.forEach(header => {
    const value = req.headers.get(header)
    if (value) safeHeaders[header] = value
  })
  
  return {
    query: sanitizedQuery,
    method: req.method,
    headers: safeHeaders,
    url: url.pathname,
    
    // Method to safely get body (with size limit)
    getBody: async () => {
      try {
        const text = await req.text()
        // Limit body size to 1MB
        if (text.length > 1024 * 1024) {
          throw new Error('Request body too large (max 1MB)')
        }
        
        // Try to parse as JSON, fallback to text
        try {
          return JSON.parse(text)
        } catch {
          return text
        }
      } catch (error) {
        throw new Error('Failed to read request body')
      }
    },
  }
}

/**
 * Safe Response Object
 * Restricts response manipulation to safe operations only
 */
export function createSafeResponse() {
  let responseData: any = null
  let statusCode = 200
  let headersSent = false
  let rawResponse: Response | null = null
  
  const safeRes = {
    json: (data: any) => {
      if (headersSent) {
        throw new Error('Response already sent')
      }
      
      // Validate data can be serialized
      try {
        JSON.stringify(data)
      } catch (error) {
        throw new Error('Response data must be JSON serializable')
      }
      
      responseData = data
      headersSent = true
      return safeRes
    },
    
    text: (text: string) => {
      if (headersSent) {
        throw new Error('Response already sent')
      }
      
      if (typeof text !== 'string') {
        throw new Error('Response text must be a string')
      }
      
      // Limit response size
      if (text.length > 10 * 1024 * 1024) { // 10MB limit
        throw new Error('Response too large (max 10MB)')
      }
      
      responseData = text
      headersSent = true
      return safeRes
    },
    
    status: (code: number) => {
      if (typeof code !== 'number' || code < 100 || code > 599) {
        throw new Error('Invalid status code')
      }
      statusCode = code
      return safeRes
    },
    
    stream: (response: Response) => {
      if (headersSent) {
        throw new Error('Response already sent')
      }
      rawResponse = response
      headersSent = true
      return safeRes
    },
    
    // Internal methods for framework use
    _getData: () => responseData,
    _getStatus: () => statusCode,
    _getRawResponse: () => rawResponse,
    _isHeadersSent: () => headersSent,
  }
  
  return safeRes
}

/**
 * Safe Payload Object
 * Restricts database access based on configuration
 */
export function createSafePayload(payload: Payload, userId?: string) {
  const allowedCollections = sandboxConfig.allowedPayloadCollections
  const allowedOperations = sandboxConfig.allowedPayloadOperations
  
  /**
   * Validate collection access
   */
  function validateCollection(collection: string) {
    // Always block system collections
    if (sandboxConfig.blockSystemCollections && SYSTEM_COLLECTIONS.includes(collection)) {
      throw new Error(`Access denied: ${collection} is a system collection`)
    }
    
    // Check if collection is in allowlist
    if (!allowedCollections.includes(collection)) {
      throw new Error(`Access denied: ${collection} is not in allowed collections`)
    }
  }
  
  /**
   * Validate operation permission
   */
  function validateOperation(operation: string) {
    if (!allowedOperations.includes(operation as any)) {
      throw new Error(`Operation denied: ${operation} is not allowed`)
    }
  }
  
  /**
   * Sanitize where clause to prevent NoSQL injection
   */
  function sanitizeWhere(where: Where): Where {
    // Deep clone to avoid mutation
    const sanitized = JSON.parse(JSON.stringify(where))
    
    // Remove any $where, $function, or other potentially dangerous operators
    const dangerousOperators = ['$where', '$function', '$accumulator', '$expr']
    
    function removeDangerousOps(obj: any): any {
      if (typeof obj !== 'object' || obj === null) return obj
      
      for (const key of Object.keys(obj)) {
        if (dangerousOperators.includes(key)) {
          delete obj[key]
        } else if (typeof obj[key] === 'object') {
          obj[key] = removeDangerousOps(obj[key])
        }
      }
      
      return obj
    }
    
    return removeDangerousOps(sanitized)
  }
  
  const safePayload = {
    /**
     * Find documents (read-only)
     */
    find: async (options: {
      collection: string
      where?: Where
      limit?: number
      page?: number
      sort?: string
      depth?: number
    }) => {
      validateCollection(options.collection)
      validateOperation('find')
      
      // Enforce maximum limit
      const limit = Math.min(options.limit || 10, 100)
      
      // Sanitize where clause
      const where = options.where ? sanitizeWhere(options.where) : undefined
      
      // Limit depth to prevent deep population attacks
      const depth = Math.min(options.depth || 0, 2)
      
      return await payload.find({
        collection: options.collection as any,
        where,
        limit,
        page: options.page,
        sort: options.sort,
        depth,
      })
    },
    
    /**
     * Find by ID (read-only)
     */
    findByID: async (options: {
      collection: string
      id: string
      depth?: number
    }) => {
      validateCollection(options.collection)
      validateOperation('findByID')
      
      const depth = Math.min(options.depth || 0, 2)
      
      return await payload.findByID({
        collection: options.collection as any,
        id: options.id,
        depth,
      })
    },
    
    /**
     * Count documents (read-only)
     */
    count: async (options: {
      collection: string
      where?: Where
    }) => {
      validateCollection(options.collection)
      validateOperation('count')
      
      const where = options.where ? sanitizeWhere(options.where) : undefined
      
      return await payload.count({
        collection: options.collection as any,
        where,
      })
    },
    
    /**
     * Create document (if enabled)
     */
    create: async (options: {
      collection: string
      data: any
    }) => {
      validateCollection(options.collection)
      validateOperation('create')
      
      // Additional validation: don't allow creating with specific roles or permissions
      if (options.data.role === 'admin' || options.data.role === 'superadmin') {
        throw new Error('Cannot create users with admin roles')
      }
      
      return await payload.create({
        collection: options.collection as any,
        data: options.data,
      })
    },
    
    /**
     * Update document (if enabled)
     */
    update: async (options: {
      collection: string
      id: string
      data: any
    }) => {
      validateCollection(options.collection)
      validateOperation('update')
      
      // Don't allow role escalation
      if (options.data.role === 'admin' || options.data.role === 'superadmin') {
        throw new Error('Cannot update to admin roles')
      }
      
      return await payload.update({
        collection: options.collection as any,
        id: options.id,
        data: options.data,
      })
    },
    
    /**
     * Delete document (if enabled)
     */
    delete: async (options: {
      collection: string
      id: string
    }) => {
      validateCollection(options.collection)
      validateOperation('delete')
      
      return await payload.delete({
        collection: options.collection as any,
        id: options.id,
      })
    },
  }
  
  return safePayload
}

/**
 * Safe Fetch Function
 * Only allows fetching from allowlisted domains
 */
export function createSafeFetch() {
  const allowedDomains = sandboxConfig.allowedFetchDomains
  
  return async (url: string, options?: RequestInit) => {
    // Parse URL to validate domain
    let parsedUrl: URL
    try {
      parsedUrl = new URL(url)
    } catch (error) {
      throw new Error('Invalid URL')
    }
    
    // Check if domain is in allowlist
    const hostname = parsedUrl.hostname
    const isAllowed = allowedDomains.some(domain => {
      // Exact match or subdomain match
      return hostname === domain || hostname.endsWith('.' + domain)
    })
    
    if (!isAllowed) {
      throw new Error(`Fetch blocked: ${hostname} is not in allowed domains`)
    }
    
    // Block internal/private IPs
    if (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname.startsWith('192.168.') ||
      hostname.startsWith('10.') ||
      hostname.startsWith('172.16.')
    ) {
      throw new Error('Fetch blocked: Cannot access internal/private IPs')
    }
    
    // Set timeout for fetch
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 30000) // 30s timeout
    
    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      })
      
      return response
    } finally {
      clearTimeout(timeoutId)
    }
  }
}

/**
 * Safe Console Logger
 * Logs are captured and can be reviewed
 */
export function createSafeLogger(functionId: string) {
  const logs: Array<{ level: string; message: string; timestamp: Date }> = []
  
  const logger = {
    log: (...args: any[]) => {
      const message = args.map(arg => 
        typeof arg === 'object' ? JSON.stringify(arg) : String(arg)
      ).join(' ')
      
      logs.push({ level: 'log', message, timestamp: new Date() })
      console.log(`[Function:${functionId}]`, ...args)
    },
    
    info: (...args: any[]) => {
      const message = args.map(arg => 
        typeof arg === 'object' ? JSON.stringify(arg) : String(arg)
      ).join(' ')
      
      logs.push({ level: 'info', message, timestamp: new Date() })
      console.info(`[Function:${functionId}]`, ...args)
    },
    
    warn: (...args: any[]) => {
      const message = args.map(arg => 
        typeof arg === 'object' ? JSON.stringify(arg) : String(arg)
      ).join(' ')
      
      logs.push({ level: 'warn', message, timestamp: new Date() })
      console.warn(`[Function:${functionId}]`, ...args)
    },
    
    error: (...args: any[]) => {
      const message = args.map(arg => 
        typeof arg === 'object' ? JSON.stringify(arg) : String(arg)
      ).join(' ')
      
      logs.push({ level: 'error', message, timestamp: new Date() })
      console.error(`[Function:${functionId}]`, ...args)
    },
    
    _getLogs: () => logs,
  }
  
  return logger
}
