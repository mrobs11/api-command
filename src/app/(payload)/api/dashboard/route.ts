import { getPayload } from 'payload'
import config from '@payload-config'
import type { NextRequest } from 'next/server'

export async function GET(req: NextRequest) {
  try {
    const payload = await getPayload({ config })

    // Fetch all collections data in parallel
    const [routes, keys, functions, endpoints, serviceCategories, apiLogs] = await Promise.all([
      payload.find({
        collection: 'routes',
        limit: 1000,
        depth: 1,
      }),
      payload.find({
        collection: 'keys',
        limit: 1000,
        depth: 1,
      }),
      payload.find({
        collection: 'functions',
        limit: 1000,
        depth: 0, // Don't populate service to avoid old string values
      }),
      payload.find({
        collection: 'endpoints',
        limit: 1000,
        depth: 1,
      }),
      payload.find({
        collection: 'service-categories',
        limit: 100,
      }),
      payload.find({
        collection: 'api-logs',
        limit: 50,
        sort: '-timestamp',
        depth: 1,
      }),
    ])

    // Calculate stats
    const stats = {
      routes: {
        total: routes.totalDocs,
        active: routes.docs.filter((r: any) => r.isActive).length,
        byMethod: routes.docs.reduce((acc: any, r: any) => {
          acc[r.method] = (acc[r.method] || 0) + 1
          return acc
        }, {}),
      },
      keys: {
        total: keys.totalDocs,
        active: keys.docs.filter((k: any) => k.isActive).length,
        expired: keys.docs.filter((k: any) => k.expiresAt && new Date(k.expiresAt) < new Date()).length,
        recentActivity: keys.docs
          .filter((k: any) => k.lastUsedAt)
          .sort((a: any, b: any) => new Date(b.lastUsedAt).getTime() - new Date(a.lastUsedAt).getTime())
          .slice(0, 10)
          .map((k: any) => ({
            id: k.id,
            name: k.name,
            usageCount: k.usageCount || 0,
            lastUsedAt: k.lastUsedAt,
          })),
      },
      functions: {
        total: functions.totalDocs,
        active: functions.docs.filter((f: any) => f.isActive).length,
        byService: functions.docs.reduce((acc: any, f: any) => {
          const service = typeof f.service === 'object' ? f.service.value : f.service
          acc[service] = (acc[service] || 0) + 1
          return acc
        }, {}),
        byType: functions.docs.reduce((acc: any, f: any) => {
          acc[f.implementationType] = (acc[f.implementationType] || 0) + 1
          return acc
        }, {}),
      },
      endpoints: {
        total: endpoints.totalDocs,
        byEnvironment: endpoints.docs.reduce((acc: any, e: any) => {
          acc[e.environment] = (acc[e.environment] || 0) + 1
          return acc
        }, {}),
      },
      serviceCategories: {
        total: serviceCategories.totalDocs,
        categories: serviceCategories.docs.map((c: any) => ({
          name: c.name,
          value: c.value,
          icon: c.icon,
        })),
      },
      apiLogs: {
        total: apiLogs.totalDocs,
        recent: apiLogs.docs.map((log: any) => ({
          id: log.id,
          timestamp: log.timestamp,
          method: log.method,
          path: log.path,
          statusCode: log.statusCode,
          responseTime: log.responseTime,
          routeName: typeof log.route === 'object' ? log.route?.path : null,
          keyName: typeof log.apiKey === 'object' ? log.apiKey?.name : null,
          errorMessage: log.errorMessage,
        })),
      },
    }

    // Get connection data for visualization
    const connections = {
      routes: routes.docs.map((r: any) => ({
        id: r.id,
        name: r.name,
        path: r.path,
        method: r.method,
        description: r.description,
        isActive: r.isActive,
        requiresAuth: r.requiresAuth,
        enableLogging: r.enableLogging !== undefined ? r.enableLogging : true,
        function: r.function,
        functionId: typeof r.function === 'object' ? r.function.id : r.function,
        functionName: typeof r.function === 'object' ? r.function.name : null,
        endpoint: r.endpoint,
        endpointId: typeof r.endpoint === 'object' ? r.endpoint?.id : r.endpoint,
        endpointName: typeof r.endpoint === 'object' ? r.endpoint?.name : null,
      })),
      functions: functions.docs.map((f: any) => ({
        id: f.id,
        name: f.name,
        service: typeof f.service === 'object' ? f.service.value : f.service,
        implementationType: f.implementationType,
        isActive: f.isActive,
      })),
      endpoints: endpoints.docs.map((e: any) => ({
        id: e.id,
        name: e.name,
        baseUrl: e.baseUrl,
        environment: e.environment,
      })),
      keys: keys.docs.map((k: any) => ({
        id: k.id,
        name: k.name,
        isActive: k.isActive,
        usageCount: k.usageCount || 0,
        lastUsedAt: k.lastUsedAt,
      })),
    }

    return Response.json({
      success: true,
      timestamp: new Date().toISOString(),
      stats,
      connections,
    })
  } catch (error: any) {
    console.error('Error fetching dashboard data:', error)
    return Response.json(
      {
        success: false,
        error: 'Failed to fetch dashboard data',
        message: error.message,
      },
      { status: 500 }
    )
  }
}
