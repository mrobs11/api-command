import { getPayload } from 'payload'
import config from '@payload-config'

export async function GET() {
  try {
    const payload = await getPayload({ config })

    // Find all users with 2FA enabled
    const users = await payload.find({
      collection: 'users',
      where: {
        twoFactorEnabled: { equals: true }
      },
    })

    // Disable 2FA for all users
    for (const user of users.docs) {
      await payload.update({
        collection: 'users',
        id: user.id,
        data: {
          twoFactorEnabled: false,
        },
      })
    }

    return Response.json({
      success: true,
      message: `Disabled 2FA for ${users.docs.length} users`
    })
  } catch (error) {
    return Response.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  }
}
