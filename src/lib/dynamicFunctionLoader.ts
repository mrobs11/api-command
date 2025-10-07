import type { Payload, PayloadRequest } from 'payload'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

/**
 * Dynamic Function Loader
 * Supports both file-based imports and inline code execution
 */

interface FunctionContext {
  req: PayloadRequest
  res: any
  payload: Payload
}

// Get the project root directory
const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const projectRoot = join(__dirname, '..')

/**
 * Cache for loaded functions to avoid repeated imports
 */
const functionCache = new Map<string, any>()

/**
 * Load and execute a function from the Functions collection
 */
export async function loadAndExecuteFunction(
  functionDoc: any,
  context: FunctionContext,
): Promise<void> {
  const { req, res, payload } = context

  try {
    if (functionDoc.implementationType === 'inline') {
      // Execute inline code
      await executeInlineCode(functionDoc, context)
    } else {
      // Import from file
      await executeFileFunction(functionDoc, context)
    }
  } catch (error) {
    console.error('Function execution error:', error)
    throw error
  }
}

/**
 * Execute inline code safely
 * Note: This uses AsyncFunction which requires trust in the admin users
 * Only allow trusted users to create inline functions
 */
async function executeInlineCode(
  functionDoc: any,
  context: FunctionContext,
): Promise<void> {
  const { req, res, payload } = context

  try {
    // Sanitize the code - replace smart quotes with regular quotes
    let code = functionDoc.inlineCode || ''

    // Trim leading/trailing whitespace
    code = code.trim()

    // Replace various types of quotes with standard ones FIRST
    code = code
      .replace(/['']/g, "'")  // Replace smart single quotes
      .replace(/[""]/g, '"')  // Replace smart double quotes
      .replace(/[‚„]/g, '"')  // Replace other quote variants
      .replace(/…/g, '...')   // Replace ellipsis
      .replace(/—/g, '--')    // Replace em dash
      .replace(/–/g, '-')     // Replace en dash

    // Fix broken string literals - join lines that were split inside strings
    // Match pattern: 'text\ntext' or "text\ntext" and remove the newline
    code = code.replace(/(['"])[^\n'"]*\n[^\n'"]*\1/g, (match: string) => {
      return match.replace(/\n/g, ' ')
    })

    // Normalize whitespace - remove all leading whitespace from each line
    // and join with newlines (AsyncFunction accepts multi-line code)
    const lines = code.split('\n').map((line: string) => line.trim()).filter((line: string) => line.length > 0)
    code = lines.join('\n')

    console.log('Executing inline code (first 200 chars):', code.substring(0, 200))
    console.log('Full code length:', code.length)
    console.log('Last 200 chars:', code.substring(code.length - 200))
    console.log('Full code:', code)

    // Create an async function from the code
    // WARNING: This evaluates user code. Only allow trusted admins to create functions!
    const AsyncFunction = Object.getPrototypeOf(async function(){}).constructor
    const userFunction = new AsyncFunction('req', 'res', 'payload', code)

    // Set timeout
    const timeout = functionDoc.timeout || 30000
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Function timeout')), timeout)
    })

    // Execute with timeout
    await Promise.race([
      userFunction(req, res, payload),
      timeoutPromise
    ])
  } catch (error: any) {
    console.error('Inline code execution error:', error)
    console.error('Error stack:', error.stack)
    if (!res.headersSent) {
      res.status(500).json({
        error: 'Function Execution Error',
        message: error.message,
      })
    }
  }
}

/**
 * Execute function from file import
 */
async function executeFileFunction(
  functionDoc: any,
  context: FunctionContext,
): Promise<void> {
  const { req, res, payload } = context
  const cacheKey = `${functionDoc.functionPath}::${functionDoc.exportName}`

  try {
    let handler

    // Check cache first
    if (functionCache.has(cacheKey)) {
      handler = functionCache.get(cacheKey)
    } else {
      // Dynamic import - handle both relative paths from src/ and absolute paths
      let modulePath = functionDoc.functionPath

      // Convert to absolute path if it's a relative path from src/
      if (!modulePath.startsWith('/') && !modulePath.startsWith('.') && !modulePath.startsWith('@')) {
        // Build absolute file path
        modulePath = join(projectRoot, modulePath)
      }

      console.log(`Importing module from: ${modulePath}`)

      try {
        const module = await import(modulePath)

        // Try to get the handler - support both named exports and default exports
        if (functionDoc.exportName && functionDoc.exportName !== 'default') {
          handler = module.default?.[functionDoc.exportName] || module[functionDoc.exportName]
        } else {
          handler = module.default || module
        }

        if (!handler) {
          console.error('Available exports:', Object.keys(module))
          throw new Error(
            `Export '${functionDoc.exportName}' not found in ${functionDoc.functionPath}`,
          )
        }

        // Cache the handler
        functionCache.set(cacheKey, handler)
      } catch (importError: any) {
        // Check if it's a missing module error
        if (importError.code === 'MODULE_NOT_FOUND' || importError.message?.includes('Cannot find module')) {
          // Try to extract the missing package name
          const match = importError.message?.match(/Cannot find (?:package|module) '([^']+)'/)
          if (match && match[1]) {
            const missingPackage = match[1]
            console.log(`⚠️  Missing dependency detected: ${missingPackage}`)

            // Try to auto-install
            try {
              const { scanAndInstall } = await import('../scripts/installServiceDeps.js')
              console.log('🔧 Attempting auto-recovery...')
              const installed = scanAndInstall(true)

              if (installed) {
                console.log('✓ Dependencies installed. Retrying import...')
                // Clear the cache and retry the import
                functionCache.delete(cacheKey)
                // Retry by calling executeFileFunction recursively (only once)
                if (!(context as any)._retried) {
                  (context as any)._retried = true
                  return await executeFileFunction(functionDoc, context)
                }
              }
            } catch (recoveryError) {
              console.error('Auto-recovery failed:', recoveryError)
            }
          }
        }
        throw importError
      }
    }

    console.log(`Executing handler for ${functionDoc.name}`)

    // Execute the handler
    if (typeof handler === 'function') {
      const result = await handler(req, res, payload)

      // If handler returns a value and response wasn't sent, send it
      if (result !== undefined && !res.headersSent) {
        res.json(result)
      }
    } else if (typeof handler === 'object' && typeof handler[functionDoc.exportName] === 'function') {
      const result = await handler[functionDoc.exportName](req, res, payload)

      // If handler returns a value and response wasn't sent, send it
      if (result !== undefined && !res.headersSent) {
        res.json(result)
      }
    } else {
      throw new Error('Invalid function handler - must be a function')
    }
  } catch (error: any) {
    console.error('File function execution error:', error)
    console.error('Stack:', error.stack)
    if (!res.headersSent) {
      res.status(500).json({
        error: 'Function Import Error',
        message: error?.message || 'Unknown error',
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined,
        autoRecoveryAttempted: (context as any)._retried === true,
      })
    }
  }
}

/**
 * Clear function cache (useful for development)
 */
export function clearFunctionCache(functionPath?: string): void {
  if (functionPath) {
    // Clear specific function
    for (const [key] of functionCache) {
      if (key.startsWith(functionPath)) {
        functionCache.delete(key)
      }
    }
  } else {
    // Clear all
    functionCache.clear()
  }
}

/**
 * Validate function code before saving
 */
export function validateFunctionCode(code: string): { valid: boolean; error?: string } {
  try {
    // Basic syntax check
    new Function(code)
    return { valid: true }
  } catch (error: any) {
    return {
      valid: false,
      error: error?.message || 'Invalid code',
    }
  }
}

/**
 * Get function template examples for different services
 */
export function getFunctionTemplate(service: string): string {
  const templates: Record<string, string> = {
    knowi: `// Knowi database query example
const page = parseInt(req.query.page) || 1
const limit = parseInt(req.query.limit) || 10

try {
  // Your Knowi query logic here
  const results = await payload.find({
    collection: 'your-collection',
    page,
    limit
  })

  res.json({
    data: results.docs,
    page: results.page,
    totalPages: results.totalPages
  })
} catch (error) {
  res.status(500).json({ error: error.message })
}`,

    filemaker: `// FileMaker operation example
try {
  const data = req.body

  // Your FileMaker logic here
  // Example: Call FileMaker Data API

  res.json({
    status: 'success',
    message: 'Operation completed'
  })
} catch (error) {
  res.status(500).json({ error: error.message })
}`,

    gpt: `// OpenAI GPT example
try {
  const { message } = req.body

  // Your GPT integration logic here
  // Example: Call OpenAI API

  res.json({
    status: 'success',
    response: 'GPT response here'
  })
} catch (error) {
  res.status(500).json({ error: error.message })
}`,

    anthropic: `// Anthropic Claude example
try {
  const { message } = req.body

  // Your Anthropic integration logic here

  res.json({
    status: 'success',
    response: 'Claude response here'
  })
} catch (error) {
  res.status(500).json({ error: error.message })
}`,

    ollama: `// Ollama local LLM example
try {
  const { prompt } = req.body

  // Your Ollama integration logic here

  res.json({
    status: 'success',
    response: 'Ollama response here'
  })
} catch (error) {
  res.status(500).json({ error: error.message })
}`,

    other: `// Custom function example
try {
  // Access request data
  const params = req.query
  const body = req.body

  // Access Payload CMS
  const data = await payload.find({
    collection: 'your-collection'
  })

  // Send response
  res.json({
    status: 'success',
    data: data.docs
  })
} catch (error) {
  res.status(500).json({ error: error.message })
}`,
  }

  return templates[service] || templates.other
}
