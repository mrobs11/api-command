import * as OTPAuth from 'otpauth'
import QRCode from 'qrcode'

export interface TwoFactorSetup {
  secret: string
  qrCode: string
  backupCodes: string[]
}

/**
 * Generate a new TOTP secret and QR code for a user
 */
export async function generateTwoFactorSecret(
  email: string,
  issuer: string = 'API Command'
): Promise<TwoFactorSetup> {
  // Create a new TOTP object
  const totp = new OTPAuth.TOTP({
    issuer,
    label: email,
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
  })

  const secret = totp.secret.base32

  // Generate URI for QR code
  const uri = totp.toString()

  // Generate QR code
  const qrCode = await QRCode.toDataURL(uri)

  // Generate backup codes (8 random codes)
  const backupCodes = Array.from({ length: 8 }, () => {
    return Math.random().toString(36).substring(2, 10).toUpperCase()
  })

  return {
    secret,
    qrCode,
    backupCodes,
  }
}

/**
 * Verify a TOTP token against a secret
 */
export function verifyTwoFactorToken(secret: string, token: string): boolean {
  try {
    const totp = new OTPAuth.TOTP({
      secret: OTPAuth.Secret.fromBase32(secret),
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
    })

    // Validate token with a window of ±1 period (allows for slight time drift)
    const delta = totp.validate({
      token,
      window: 1,
    })

    return delta !== null
  } catch (error) {
    console.error('Error verifying 2FA token:', error)
    return false
  }
}
