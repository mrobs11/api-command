import type { Payload } from 'payload'
import type { NextRequest } from 'next/server'

interface LogData {
  method: string
  path: string
  routeId?: string
  apiKeyId?: string
  statusCode: number
  responseTime?: number
  requestHeaders?: any
  requestQuery?: any
  requestBody?: any
  responseBody?: any
  errorMessage?: string
  ipAddress?: string
  userAgent?: string
}

export async function logApiCall(
  payload: Payload,
  req: NextRequest,
  logData: LogData
): Promise<void> {
  try {
    // Don't log dashboard or admin API calls
    if (logData.path.includes('/admin') || logData.path.includes('/api/dashboard')) {
      return
    }

    await payload.create({
      collection: 'api-logs',
      data: {
        timestamp: new Date().toISOString(),
        method: logData.method as 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
        path: logData.path,
        route: logData.routeId || null,
        apiKey: logData.apiKeyId || null,
        statusCode: logData.statusCode,
        responseTime: logData.responseTime,
        requestHeaders: logData.requestHeaders || null,
        requestQuery: logData.requestQuery || null,
        requestBody: logData.requestBody || null,
        responseBody: logData.responseBody || null,
        errorMessage: logData.errorMessage || null,
        ipAddress: logData.ipAddress || req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || null,
        userAgent: logData.userAgent || req.headers.get('user-agent') || null,
      },
    })
  } catch (error) {
    // Don't let logging errors break the API
    console.error('Failed to log API call:', error)
  }
}

export function extractRequestData(req: NextRequest) {
  const url = new URL(req.url)
  const query = Object.fromEntries(url.searchParams)

  // Remove sensitive data from query
  const sanitizedQuery = { ...query }
  if (sanitizedQuery.key) {
    sanitizedQuery.key = '***REDACTED***'
  }

  return {
    query: sanitizedQuery,
    headers: Object.fromEntries(req.headers.entries()),
    ipAddress: req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || null,
    userAgent: req.headers.get('user-agent') || null,
  }
}
