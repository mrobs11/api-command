import { getPayload } from 'payload'
import config from '@payload-config'
import { NextResponse } from 'next/server'
import { verifyTwoFactorToken } from '@/lib/twoFactor'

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

    // Get the verification token from the request body
    const body = await request.json()
    const { token } = body

    if (!token) {
      return NextResponse.json(
        { error: 'Verification token is required' },
        { status: 400 }
      )
    }

    // Check if user has a secret set up
    if (!user.twoFactorSecret) {
      return NextResponse.json(
        { error: 'Two-factor authentication has not been set up. Please call /setup first.' },
        { status: 400 }
      )
    }

    // Verify the token
    const isValid = verifyTwoFactorToken(user.twoFactorSecret, token)

    if (!isValid) {
      return NextResponse.json(
        { error: 'Invalid verification token' },
        { status: 400 }
      )
    }

    // Enable 2FA for the user
    await payload.update({
      collection: 'users',
      id: user.id,
      data: {
        twoFactorEnabled: true,
      },
    })

    return NextResponse.json({
      success: true,
      message: 'Two-factor authentication has been enabled successfully',
    })
  } catch (error) {
    console.error('Error enabling 2FA:', error)
    return NextResponse.json(
      { error: 'Failed to enable two-factor authentication' },
      { status: 500 }
    )
  }
}
