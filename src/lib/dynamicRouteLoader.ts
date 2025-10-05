import type { Payload } from 'payload'
import type { NextRequest } from 'next/server'

/**
 * Dynamic Route Loader
 * Loads all active routes from the Routes collection and registers them with Next.js
 */

interface RouteHandler {
  (req: NextRequest, context: { params: any }): Promise<Response>
}

/**
 * Create a dynamic handler for a route from the database
 */
export function createDynamicHandler(payload: Payload) {
  return async (req: NextRequest): Promise<Response> => {
    try {
      // Extract path from URL
      const url = new URL(req.url)
      const path = url.pathname
      const method = req.method

      console.log(`Dynamic handler called: ${method} ${path}`)

      // Find matching route in database
      const routes = await payload.find({
        collection: 'routes',
        where: {
          path: {
            equals: path,
          },
          method: {
            equals: method,
          },
          isActive: {
            equals: true,
          },
        },
        limit: 1,
      })

      if (routes.docs.length === 0) {
        return Response.json({
          error: 'Not Found',
          message: 'Route not found or inactive',
        }, { status: 404 })
      }

      const route = routes.docs[0]

      // Extract query parameters
      const query = Object.fromEntries(url.searchParams)

      // Parse body if present
      let body = null
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        const contentType = req.headers.get('content-type')
        if (contentType?.includes('application/json')) {
          body = await req.json()
        } else {
          body = await req.text()
        }
      }

      // Create a Payload-like request object
      const payloadReq: any = {
        url: req.url,
        method: req.method,
        headers: req.headers,
        query,
        body,
        routeParams: {},
        payload,
      }

      // Create Express-like response object
      const res = {
        statusCode: 200,
        headers: {} as Record<string, string>,
        headersSent: false,
        _response: null as any,

        status(code: number) {
          this.statusCode = code
          return this
        },

        json(data: any) {
          this.headersSent = true
          this._response = Response.json(data, {
            status: this.statusCode,
            headers: this.headers
          })
          return this._response
        },

        send(data: any) {
          this.headersSent = true
          this._response = new Response(data, {
            status: this.statusCode,
            headers: this.headers
          })
          return this._response
        },

        setHeader(key: string, value: string) {
          this.headers[key] = value
          return this
        },

        get(key: string) {
          return req.headers.get(key)
        },
      }

      // Authentication check
      if (route.requiresAuth) {
        const apiKey = query.key || req.headers.get('x-api-key')

        if (!apiKey) {
          return Response.json({
            error: 'Authorization Failed',
            message: 'API key is required',
          }, { status: 401 })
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
          return Response.json({
            error: 'Authorization Failed',
            message: 'Invalid or inactive API key',
          }, { status: 401 })
        }

        const key = keyResult.docs[0]

        // Check expiration
        if (key.expiresAt && new Date(key.expiresAt) < new Date()) {
          return Response.json({
            error: 'Authorization Failed',
            message: 'API key has expired',
          }, { status: 401 })
        }

        // Update usage tracking (don't await to avoid slowing down request)
        payload.update({
          collection: 'keys',
          id: key.id,
          data: {
            lastUsedAt: new Date().toISOString(),
            usageCount: (key.usageCount || 0) + 1,
          },
        }).catch(err => console.error('Failed to update key usage:', err))

        // Attach key info to request
        payloadReq.apiKey = key
      }

      // Get the function details
      const functionId = typeof route.function === 'object' ? route.function.id : route.function
      const functionDoc = await payload.findByID({
        collection: 'functions',
        id: functionId,
      })

      if (!functionDoc || !functionDoc.isActive) {
        return Response.json({
          error: 'Configuration Error',
          message: 'Function not found or inactive',
        }, { status: 500 })
      }

      // Use the dynamic function loader
      const { loadAndExecuteFunction } = await import('./dynamicFunctionLoader')
      await loadAndExecuteFunction(functionDoc, { req: payloadReq, res, payload })

      // Return the response if it was set
      if (res.headersSent && res._response) {
        return res._response
      }

      // Default response if nothing was sent
      return Response.json({
        error: 'No response from handler',
      }, { status: 500 })

    } catch (error: any) {
      console.error('Error in dynamic handler:', error)
      return Response.json({
        error: 'Internal Server Error',
        message: error.message,
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined,
      }, { status: 500 })
    }
  }
}
