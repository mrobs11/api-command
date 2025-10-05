import type { Payload } from 'payload'
import type { NextRequest } from 'next/server'

/**
 * API Authentication Middleware
 * Validates API keys for incoming requests
 */

export interface AuthResult {
  success: boolean
  error?: {
    status: number
    message: string
  }
  key?: any
}

/**
 * Validate and authenticate an API key
 * Returns authentication result with key details if successful
 */
export async function validateApiKey(
  req: NextRequest,
  payload: Payload
): Promise<AuthResult> {
  // Extract API key from query or header
  const url = new URL(req.url)
  const query = Object.fromEntries(url.searchParams)
  const apiKey = query.key || req.headers.get('x-api-key')

  // Check if API key is provided
  if (!apiKey) {
    return {
      success: false,
      error: {
        status: 401,
        message: 'API key is required',
      },
    }
  }

  // Validate API key format (UUID format)
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(apiKey)) {
    return {
      success: false,
      error: {
        status: 401,
        message: 'Invalid API key format',
      },
    }
  }

  // Check if key exists and is active in database
  const keyResult = await payload.find({
    collection: 'keys',
    where: {
      keyValue: { equals: apiKey },
      isActive: { equals: true },
    },
    limit: 1,
  })

  if (keyResult.docs.length === 0) {
    return {
      success: false,
      error: {
        status: 401,
        message: 'Invalid or inactive API key',
      },
    }
  }

  const key = keyResult.docs[0]

  // Check key expiration
  if (key.expiresAt && new Date(key.expiresAt) < new Date()) {
    return {
      success: false,
      error: {
        status: 401,
        message: 'API key has expired',
      },
    }
  }

  // Update usage tracking (async, don't wait)
  payload
    .update({
      collection: 'keys',
      id: key.id,
      data: {
        lastUsedAt: new Date().toISOString(),
        usageCount: (key.usageCount || 0) + 1,
      },
    })
    .catch((err) => console.error('Failed to update key usage:', err))

  // Return success with key details
  return {
    success: true,
    key,
  }
}

/**
 * Middleware wrapper for routes
 * Checks authentication and returns error response if failed
 */
export async function requireAuth(
  req: NextRequest,
  payload: Payload
): Promise<Response | null> {
  const authResult = await validateApiKey(req, payload)

  if (!authResult.success && authResult.error) {
    return Response.json(
      {
        error: 'Authorization Failed',
        message: authResult.error.message,
      },
      { status: authResult.error.status }
    )
  }

  // Return null if successful (no error response)
  return null
}
