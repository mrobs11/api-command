import type { Payload, PayloadRequest } from 'payload'

/**
 * API Integration Layer for Payload CMS
 * This module provides middleware and utilities to integrate the es6Api functions
 * with Payload CMS collections
 */

export interface ApiContext {
  payload: Payload
  req: PayloadRequest
  res: any
}

/**
 * Middleware to authenticate API requests using Keys collection
 */
export async function authenticateApiKey(payload: Payload) {
  return async (req: PayloadRequest, res: any, next: any) => {
    try {
      // Extract API key from query or header
      const apiKey =
        req.query.key ||
        req.headers.get('x-api-key')

      if (!apiKey) {
        return res.status(401).json({
          error: 'Authorization Failed',
          message: 'API key is required',
        })
      }

      // Query the Keys collection
      const keyResult = await payload.find({
        collection: 'keys',
        where: {
          keyValue: {
            equals: apiKey,
          },
          isActive: {
            equals: true,
          },
        },
        limit: 1,
      })

      if (keyResult.docs.length === 0) {
        return res.status(401).json({
          error: 'Authorization Failed',
          message: 'Invalid or inactive API key',
        })
      }

      const key = keyResult.docs[0]

      // Check expiration
      if (key.expiresAt && new Date(key.expiresAt) < new Date()) {
        return res.status(401).json({
          error: 'Authorization Failed',
          message: 'API key has expired',
        })
      }

      // Update usage tracking
      await payload.update({
        collection: 'keys',
        id: key.id,
        data: {
          lastUsedAt: new Date().toISOString(),
          usageCount: (key.usageCount || 0) + 1,
        },
      })

      // Attach key info to request
      ;(req as any).apiKey = key
      next()
    } catch (error) {
      console.error('Authentication error:', error)
      return res.status(500).json({
        error: 'Internal Server Error',
        message: 'Authentication processing failed',
      })
    }
  }
}

/**
 * Middleware to validate route permissions
 */
export async function validateRoutePermissions(payload: Payload) {
  return async (req: PayloadRequest, res: any, next: any) => {
    try {
      const apiKey = (req as any).apiKey
      const routePath = req.url || req.routeParams?.path || ''
      const routeMethod = req.method

      // Find the matching route in the Routes collection
      const routeResult = await payload.find({
        collection: 'routes',
        where: {
          path: {
            equals: routePath,
          },
          method: {
            equals: routeMethod,
          },
          isActive: {
            equals: true,
          },
        },
        limit: 1,
      })

      if (routeResult.docs.length === 0) {
        return res.status(404).json({
          error: 'Not Found',
          message: 'Route not found or inactive',
        })
      }

      const route = routeResult.docs[0]

      // Check if route requires authentication
      if (!route.requiresAuth) {
        ;(req as any).route = route
        return next()
      }

      // Check if key has access to this route
      if ((route as any).allowedKeys && (route as any).allowedKeys.length > 0) {
        const hasAccess = (route as any).allowedKeys.some(
          (allowedKey: any) => allowedKey.id === apiKey.id || allowedKey === apiKey.id,
        )

        if (!hasAccess) {
          return res.status(403).json({
            error: 'Forbidden',
            message: 'API key does not have access to this route',
          })
        }
      }

      // Attach route info to request
      ;(req as any).route = route
      next()
    } catch (error) {
      console.error('Route validation error:', error)
      return res.status(500).json({
        error: 'Internal Server Error',
        message: 'Route validation failed',
      })
    }
  }
}

/**
 * Dynamic function executor that loads and executes functions from the Functions collection
 */
export async function executeFunctionHandler(payload: Payload) {
  return async (req: PayloadRequest, res: any) => {
    try {
      const route = (req as any).route

      if (!route || !route.function) {
        return res.status(500).json({
          error: 'Configuration Error',
          message: 'No function associated with this route',
        })
      }

      // Get the function details
      const functionId = typeof route.function === 'object' ? route.function.id : route.function
      const functionDoc = await payload.findByID({
        collection: 'functions',
        id: functionId,
      })

      if (!functionDoc || !functionDoc.isActive) {
        return res.status(500).json({
          error: 'Configuration Error',
          message: 'Function not found or inactive',
        })
      }

      // Use the dynamic function loader
      const { loadAndExecuteFunction } = await import('./dynamicFunctionLoader')
      await loadAndExecuteFunction(functionDoc, { req, res, payload })
    } catch (error) {
      console.error('Function execution error:', error)
      if (!res.headersSent) {
        return res.status(500).json({
          error: 'Internal Server Error',
          message: 'Function execution failed',
        })
      }
    }
  }
}

/**
 * Create a dynamic Express router from Routes collection
 * NOTE: This function is not actively used with Payload's endpoint system
 * Routes are managed through Payload collections and endpoints
 */
// export async function createDynamicRouter(payload: Payload) {
//   // Not used - routes are handled via Payload endpoints
//   return null
// }

/**
 * Utility to seed initial data from es6Api into Payload collections
 */
export async function seedApiData(payload: Payload) {
  // This is a helper function to populate the collections with data from your es6Api
  // You would call this once to migrate your routes and functions

  // Example: Create a function entry
  const knowiFunction = await payload.create({
    collection: 'functions',
    data: {
      name: 'getKnowiRecords',
      description: 'Get paginated records from Knowi database',
      service: 'knowi',
      implementationType: 'file',
      functionPath: 'routes/knowiRoutes.js',
      exportName: 'getKnowiRecords',
      parameters: [
        {
          paramName: 'page',
          paramType: 'number',
          required: false,
          defaultValue: '1',
        },
        {
          paramName: 'limit',
          paramType: 'number',
          required: false,
          defaultValue: '10',
        },
      ],
      responseType: 'json',
      isAsync: true,
      isActive: true,
    },
  })

  // Example: Create a route entry
  await payload.create({
    collection: 'routes',
    data: {
      name: 'Get Knowi Records',
      path: '/api/knowi',
      method: 'GET',
      description: 'Retrieve paginated records from Knowi database',
      function: knowiFunction.id,
      requiresAuth: true,
      isActive: true,
    },
  })

  console.log('API data seeded successfully')
}
