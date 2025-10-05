import type { Endpoint } from 'payload'

/**
 * Custom endpoints that integrate with Payload's server
 * These are added to Payload's Express app automatically
 */

export const customEndpoints: Endpoint[] = [
  {
    path: '/health',
    method: 'get',
    handler: async (req) => {
      return Response.json({ status: 'OK', timestamp: new Date().toISOString() })
    },
  },
]
