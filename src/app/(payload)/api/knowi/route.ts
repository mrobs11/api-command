import { getPayload } from 'payload'
import config from '@payload-config'
import type { NextRequest } from 'next/server'
import { requireAuth } from '@/lib/apiAuth'
import { loadAndExecuteFunction } from '@/lib/dynamicFunctionLoader'

export async function GET(req: NextRequest) {
  try {
    const payload = await getPayload({ config })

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
      return Response.json({
        error: 'Not Found',
        message: 'Route not found or inactive',
      }, { status: 404 })
    }

    const route = routeResult.docs[0]

    // Check if authentication is required
    if (route.requiresAuth) {
      const authError = await requireAuth(req, payload)
      if (authError) {
        return authError
      }
    }

    // Get the function from the route
    if (!route.function) {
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

    // Return the response
    return Response.json(responseData || { error: 'No response from function' }, { status: statusCode })

  } catch (error: any) {
    console.error('Error in /api/knowi:', error)
    return Response.json({
      error: 'Internal Server Error',
      message: error.message
    }, { status: 500 })
  }
}
