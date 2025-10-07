import { getPayload } from 'payload'
import config from '@payload-config'
import { NextResponse } from 'next/server'
import { generateTwoFactorSecret } from '@/lib/twoFactor'

export async function POST(request: Request) {
  try {
    const payload = await getPayload({ config })

    // Get the authenticated user from the request
    const { user } = await payload.auth({ headers: request.headers })

    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // Check if 2FA is already enabled
    if (user.twoFactorEnabled) {
      return NextResponse.json(
        { error: 'Two-factor authentication is already enabled' },
        { status: 400 }
      )
    }

    // Generate new 2FA secret and QR code
    const { secret, qrCode, backupCodes } = await generateTwoFactorSecret(
      user.email,
      'API Command'
    )

    // Store the secret temporarily (not enabled yet - requires verification)
    await payload.update({
      collection: 'users',
      id: user.id,
      data: {
        twoFactorSecret: secret,
      },
    })

    return NextResponse.json({
      qrCode,
      backupCodes,
      secret, // Include for manual entry in authenticator apps
    })
  } catch (error) {
    console.error('Error setting up 2FA:', error)
    return NextResponse.json(
      { error: 'Failed to set up two-factor authentication' },
      { status: 500 }
    )
  }
}
