import { getPayload } from 'payload'
import config from '@payload-config'
import type { NextRequest } from 'next/server'

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const payload = await getPayload({ config })
    const { id } = await context.params

    const log = await payload.findByID({
      collection: 'api-logs',
      id,
      depth: 1,
    })

    if (!log) {
      return Response.json({
        error: 'Not Found',
        message: 'Log entry not found',
      }, { status: 404 })
    }

    return Response.json(log)

  } catch (error: any) {
    console.error('Error fetching log details:', error)
    return Response.json({
      error: 'Internal Server Error',
      message: error.message
    }, { status: 500 })
  }
}
