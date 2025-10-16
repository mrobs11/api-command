import { getPayload } from 'payload'
import config from '@payload-config'
import type { NextRequest } from 'next/server'
import { requireAuth, validateApiKey } from '@/lib/apiAuth'
import { loadAndExecuteFunction } from '@/lib/dynamicFunctionLoader'
import { logApiCall, extractRequestData } from '@/lib/apiLogger'

/**
 * Generic Dynamic Route Handler
 * Handles all routes defined in the Routes collection
 * Path pattern: /api/route/*
 */

async function handleRequest(req: NextRequest, method: string) {
  const startTime = Date.now()
  let routeId: string | undefined
  let apiKeyId: string | undefined

  try {
    const payload = await getPayload({ config })
    const pathname = new URL(req.url).pathname
    const requestData = extractRequestData(req)

    // Extract the actual path (remove /api/route prefix)
    const routePath = pathname.replace(/^\/api\/route/, '')

    // Get the route configuration from database
    const routeResult = await payload.find({
      collection: 'routes',
      where: {
        path: { equals: routePath },
        method: { equals: method },
        isActive: { equals: true },
      },
      limit: 1,
    })

    if (routeResult.docs.length === 0) {
      const responseTime = Date.now() - startTime
      await logApiCall(payload, req, {
        method,
        path: pathname,
        statusCode: 404,
        responseTime,
        requestQuery: requestData.query,
        requestHeaders: requestData.headers,
        errorMessage: `Route not found: ${method} ${routePath}`,
      })

      return Response.json({
        error: 'Not Found',
        message: `Route not found: ${method} ${routePath}`,
      }, { status: 404 })
    }

    const route = routeResult.docs[0]
    routeId = route.id

    // Check if logging is enabled for this route (defaults to true)
    const loggingEnabled = route.enableLogging !== false

    // Check if authentication is required
    if (route.requiresAuth) {
      const authResult = await validateApiKey(req, payload)

      if (!authResult.success && authResult.error) {
        const responseTime = Date.now() - startTime

        if (loggingEnabled) {
          await logApiCall(payload, req, {
            method,
            path: pathname,
            routeId,
            statusCode: authResult.error.status,
            responseTime,
            requestQuery: requestData.query,
            requestHeaders: requestData.headers,
            errorMessage: authResult.error.message,
          })
        }

        return Response.json({
          error: 'Authorization Failed',
          message: authResult.error.message,
        }, { status: authResult.error.status })
      }

      if (authResult.success && authResult.key) {
        apiKeyId = authResult.key.id
      }
    }

    // Get the function from the route
    if (!route.function) {
      const responseTime = Date.now() - startTime

      if (loggingEnabled) {
        await logApiCall(payload, req, {
          method,
          path: pathname,
          routeId,
          apiKeyId,
          statusCode: 500,
          responseTime,
          requestQuery: requestData.query,
          requestHeaders: requestData.headers,
          errorMessage: 'No function assigned to this route',
        })
      }

      return Response.json({
        error: 'Configuration Error',
        message: 'No function assigned to this route',
      }, { status: 500 })
    }

    // Fetch the function details
    const functionDoc = typeof route.function === 'string'
      ? await payload.findByID({ collection: 'functions', id: route.function })
      : route.function

    if (!functionDoc || !functionDoc.isActive) {
      const responseTime = Date.now() - startTime

      if (loggingEnabled) {
        await logApiCall(payload, req, {
          method,
          path: pathname,
          routeId,
          apiKeyId,
          statusCode: 500,
          responseTime,
          requestQuery: requestData.query,
          requestHeaders: requestData.headers,
          errorMessage: 'Function not found or inactive',
        })
      }

      return Response.json({
        error: 'Configuration Error',
        message: 'Function not found or inactive',
      }, { status: 500 })
    }

    // Create a response object that works with the function loader
    let responseData: any = null
    let statusCode = 200
    let rawResponse: Response | null = null

    const mockRes = {
      json: (data: any) => { responseData = data },
      status: (code: number) => {
        statusCode = code
        return mockRes
      },
      raw: (response: Response) => { rawResponse = response },
      headersSent: false
    }

    // Execute the function
    const result = await loadAndExecuteFunction(functionDoc, {
      req: req as any,
      res: mockRes,
      payload
    })

    // If function returned a Response object directly, use it
    if (result instanceof Response) {
      rawResponse = result
    }

    const responseTime = Date.now() - startTime

    // If we have a raw response (for streaming), return it directly
    if (rawResponse) {
      // Log without response body (streaming) if logging is enabled
      if (loggingEnabled) {
        await logApiCall(payload, req, {
          method,
          path: pathname,
          routeId,
          apiKeyId,
          statusCode: rawResponse.status,
          responseTime,
          requestQuery: requestData.query,
          requestHeaders: requestData.headers,
        })
      }

      return rawResponse
    }

    // Log successful API call if logging is enabled
    if (loggingEnabled) {
      await logApiCall(payload, req, {
        method,
        path: pathname,
        routeId,
        apiKeyId,
        statusCode,
        responseTime,
        requestQuery: requestData.query,
        requestHeaders: requestData.headers,
        responseBody: responseData,
      })
    }

    // Return the response
    return Response.json(responseData || { error: 'No response from function' }, { status: statusCode })

  } catch (error: any) {
    console.error(`Error in dynamic route [${method}]:`, error)

    const responseTime = Date.now() - startTime
    const payload = await getPayload({ config })
    const requestData = extractRequestData(req)
    const pathname = new URL(req.url).pathname

    await logApiCall(payload, req, {
      method,
      path: pathname,
      routeId,
      apiKeyId,
      statusCode: 500,
      responseTime,
      requestQuery: requestData.query,
      requestHeaders: requestData.headers,
      errorMessage: error.message,
    })

    return Response.json({
      error: 'Internal Server Error',
      message: error.message
    }, { status: 500 })
  }
}

export async function GET(req: NextRequest) {
  return handleRequest(req, 'GET')
}

export async function POST(req: NextRequest) {
  return handleRequest(req, 'POST')
}

export async function PUT(req: NextRequest) {
  return handleRequest(req, 'PUT')
}

export async function PATCH(req: NextRequest) {
  return handleRequest(req, 'PATCH')
}

export async function DELETE(req: NextRequest) {
  return handleRequest(req, 'DELETE')
}
