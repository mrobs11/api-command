import { getPayload } from 'payload'
import config from '@payload-config'
import type { NextRequest } from 'next/server'
import { requireAuth, validateApiKey } from '@/lib/apiAuth'
import { loadAndExecuteFunction } from '@/lib/dynamicFunctionLoader'
import { logApiCall, extractRequestData } from '@/lib/apiLogger'

export async function GET(req: NextRequest) {
  const startTime = Date.now()
  let routeId: string | undefined
  let apiKeyId: string | undefined

  try {
    const payload = await getPayload({ config })
    const url = new URL(req.url)
    const requestData = extractRequestData(req)

    // Get the route configuration from database
    const routeResult = await payload.find({
      collection: 'routes',
      where: {
        path: { equals: '/api/knowi' },
        method: { equals: 'GET' },
        isActive: { equals: true },
      },
      limit: 1,
    })

    if (routeResult.docs.length === 0) {
      const responseTime = Date.now() - startTime
      await logApiCall(payload, req, {
        method: 'GET',
        path: '/api/knowi',
        statusCode: 404,
        responseTime,
        requestQuery: requestData.query,
        requestHeaders: requestData.headers,
        errorMessage: 'Route not found or inactive',
      })

      return Response.json({
        error: 'Not Found',
        message: 'Route not found or inactive',
      }, { status: 404 })
    }

    const route = routeResult.docs[0]
    routeId = route.id

    // Check if authentication is required
    if (route.requiresAuth) {
      const authResult = await validateApiKey(req, payload)

      if (!authResult.success && authResult.error) {
        const responseTime = Date.now() - startTime
        await logApiCall(payload, req, {
          method: 'GET',
          path: '/api/knowi',
          routeId,
          statusCode: authResult.error.status,
          responseTime,
          requestQuery: requestData.query,
          requestHeaders: requestData.headers,
          errorMessage: authResult.error.message,
        })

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
      await logApiCall(payload, req, {
        method: 'GET',
        path: '/api/knowi',
        routeId,
        apiKeyId,
        statusCode: 500,
        responseTime,
        requestQuery: requestData.query,
        requestHeaders: requestData.headers,
        errorMessage: 'No function assigned to this route',
      })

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
      await logApiCall(payload, req, {
        method: 'GET',
        path: '/api/knowi',
        routeId,
        apiKeyId,
        statusCode: 500,
        responseTime,
        requestQuery: requestData.query,
        requestHeaders: requestData.headers,
        errorMessage: 'Function not found or inactive',
      })

      return Response.json({
        error: 'Configuration Error',
        message: 'Function not found or inactive',
      }, { status: 500 })
    }

    // Create a response object that works with the function loader
    let responseData: any = null
    let statusCode = 200

    const mockRes = {
      json: (data: any) => { responseData = data },
      status: (code: number) => {
        statusCode = code
        return mockRes
      },
      headersSent: false
    }

    // Execute the function
    await loadAndExecuteFunction(functionDoc, {
      req: req as any,
      res: mockRes,
      payload
    })

    const responseTime = Date.now() - startTime

    // Log successful API call
    await logApiCall(payload, req, {
      method: 'GET',
      path: '/api/knowi',
      routeId,
      apiKeyId,
      statusCode,
      responseTime,
      requestQuery: requestData.query,
      requestHeaders: requestData.headers,
      responseBody: responseData,
    })

    // Return the response
    return Response.json(responseData || { error: 'No response from function' }, { status: statusCode })

  } catch (error: any) {
    console.error('Error in /api/knowi:', error)

    const responseTime = Date.now() - startTime
    const payload = await getPayload({ config })
    const requestData = extractRequestData(req)

    await logApiCall(payload, req, {
      method: 'GET',
      path: '/api/knowi',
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
