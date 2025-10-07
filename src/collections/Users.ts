import type { CollectionConfig } from 'payload'
import { verifyTwoFactorToken } from '@/lib/twoFactor'

export const Users: CollectionConfig = {
  slug: 'users',
  admin: {
    useAsTitle: 'email',
    defaultColumns: ['email', 'role', 'isActive'],
  },
  auth: {
    verify: false,
    loginWithUsername: {
      allowEmailLogin: true,
      requireEmail: true,
    },
  },
  endpoints: [
    {
      path: '/verify-2fa',
      method: 'post',
      handler: async (req) => {
        const body = typeof req.json === 'function' ? await req.json() : req.json || req.body || {}
        const { email, password, token } = body

        if (!email || !password) {
          return Response.json(
            { errors: [{ message: 'Email and password are required' }] },
            { status: 400 }
          )
        }

        // Find user to check if 2FA is enabled (don't validate password yet)
        const users = await req.payload.find({
          collection: 'users',
          where: { email: { equals: email } },
          limit: 1,
        })

        if (!users.docs.length) {
          return Response.json(
            { errors: [{ message: 'Invalid credentials' }] },
            { status: 401 }
          )
        }

        const user = users.docs[0]

        // Check if 2FA is enabled - if yes and no token provided, require it first
        if (user.twoFactorEnabled && user.twoFactorSecret && !token) {
          return Response.json(
            { errors: [{ message: '2FA_REQUIRED' }] },
            { status: 401 }
          )
        }

        // Now perform the actual login (this validates the password)
        let loginResult
        try {
          loginResult = await req.payload.login({
            collection: 'users',
            data: { email, password },
            req,
          })
        } catch (error) {
          return Response.json(
            { errors: [{ message: 'Invalid credentials' }] },
            { status: 401 }
          )
        }

        // If 2FA is enabled and token was provided, verify it
        if (user.twoFactorEnabled && user.twoFactorSecret && token) {
          const isValid = verifyTwoFactorToken(user.twoFactorSecret, token)
          if (!isValid) {
            // Invalid 2FA token - we need to invalidate the session
            return Response.json(
              { errors: [{ message: 'INVALID_2FA_TOKEN' }] },
              {
                status: 401,
                headers: {
                  'Set-Cookie': 'payload-token=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0',
                },
              }
            )
          }
        }

        // All checks passed
        return Response.json(
          { user: loginResult.user, token: loginResult.token },
          {
            status: 200,
            headers: {
              'Set-Cookie': `payload-token=${loginResult.token}; Path=/; HttpOnly; SameSite=Lax${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`,
            },
          }
        )
      },
    },
  ],
  fields: [
    {
      name: 'firstName',
      type: 'text',
      label: 'First Name',
    },
    {
      name: 'lastName',
      type: 'text',
      label: 'Last Name',
    },
    {
      name: 'twoFactorSetup',
      type: 'ui',
      admin: {
        components: {
          Field: '@/components/TwoFactorField#default',
        },
      },
    },
    {
      name: 'twoFactorEnabled',
      type: 'checkbox',
      label: 'Two-Factor Authentication Status',
      defaultValue: false,
      admin: {
        readOnly: true,
        description: 'Indicates if 2FA is currently enabled for this account',
      },
    },
    {
      name: 'twoFactorSecret',
      type: 'text',
      label: 'Two-Factor Secret',
      admin: {
        hidden: true,
      },
      access: {
        read: () => false,
      },
    },
  ],
}
