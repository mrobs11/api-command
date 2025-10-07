'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function LoginWithTwoFactor() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [token, setToken] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [needsTwoFactor, setNeedsTwoFactor] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const loginData: any = {
        email,
        password,
      }

      if (needsTwoFactor && token) {
        loginData.token = token
      }

      const response = await fetch('/api/users/verify-2fa', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify(loginData),
      })

      const data = await response.json()

      if (!response.ok) {
        console.log('Full response data:', JSON.stringify(data, null, 2))

        const errorMessage = data.errors?.[0]?.message || data.message || data.error || 'An error occurred'

        // Check for 2FA required
        if (
          errorMessage.includes('Two-factor authentication is required') ||
          errorMessage.includes('2FA_REQUIRED') ||
          errorMessage === '2FA_REQUIRED'
        ) {
          setNeedsTwoFactor(true)
          setError('Please enter your two-factor authentication code')
        } else if (
          errorMessage.includes('Invalid two-factor authentication') ||
          errorMessage.includes('INVALID_2FA_TOKEN') ||
          errorMessage === 'INVALID_2FA_TOKEN'
        ) {
          setError('Invalid two-factor authentication code')
        } else {
          setError(errorMessage || 'Invalid email or password')
        }
        setLoading(false)
        return
      }

      // Success - redirect to admin
      router.push('/admin')
      router.refresh()
    } catch (err) {
      console.error('Login error:', err)
      setError('An error occurred. Please try again.')
      setLoading(false)
    }
  }

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'var(--theme-bg, #fafafa)',
      fontFamily: 'var(--font-body, system-ui, -apple-system, sans-serif)',
    }}>
      <div style={{
        background: 'var(--theme-elevation-0, white)',
        padding: 'var(--base, 2rem)',
        borderRadius: 'var(--base-border-radius, 4px)',
        border: '1px solid var(--theme-elevation-100, #e5e5e5)',
        width: '100%',
        maxWidth: '400px',
      }}>
        <h1 style={{
          margin: '0 0 0.5rem 0',
          fontSize: '1.5rem',
          fontWeight: '600',
          color: 'var(--theme-elevation-1000, #333)',
        }}>
          {needsTwoFactor ? 'Two-Factor Authentication' : 'Login'}
        </h1>
        <p style={{
          margin: '0 0 1.5rem 0',
          color: 'var(--theme-elevation-600, #666)',
          fontSize: '0.875rem',
        }}>
          {needsTwoFactor
            ? 'Enter the 6-digit code from your authenticator app'
            : 'Enter your credentials to access the admin panel'}
        </p>

        <form onSubmit={handleSubmit}>
          {!needsTwoFactor ? (
            <>
              <div style={{ marginBottom: '1.25rem' }}>
                <label style={{
                  display: 'block',
                  marginBottom: '0.375rem',
                  fontWeight: '500',
                  color: 'var(--theme-elevation-800, #333)',
                  fontSize: '0.875rem',
                }}>
                  Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoFocus
                  style={{
                    width: '100%',
                    padding: '0.625rem 0.75rem',
                    border: '1px solid var(--theme-elevation-250, #d4d4d4)',
                    borderRadius: 'var(--base-border-radius, 4px)',
                    fontSize: '0.875rem',
                    boxSizing: 'border-box',
                    background: 'var(--theme-input-bg, white)',
                    color: 'var(--theme-elevation-1000, #333)',
                  }}
                />
              </div>

              <div style={{ marginBottom: '1.25rem' }}>
                <label style={{
                  display: 'block',
                  marginBottom: '0.375rem',
                  fontWeight: '500',
                  color: 'var(--theme-elevation-800, #333)',
                  fontSize: '0.875rem',
                }}>
                  Password
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    padding: '0.625rem 0.75rem',
                    border: '1px solid var(--theme-elevation-250, #d4d4d4)',
                    borderRadius: 'var(--base-border-radius, 4px)',
                    fontSize: '0.875rem',
                    boxSizing: 'border-box',
                    background: 'var(--theme-input-bg, white)',
                    color: 'var(--theme-elevation-1000, #333)',
                  }}
                />
              </div>
            </>
          ) : (
            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{
                display: 'block',
                marginBottom: '0.375rem',
                fontWeight: '500',
                color: 'var(--theme-elevation-800, #333)',
                fontSize: '0.875rem',
              }}>
                Authentication Code
              </label>
              <input
                type="text"
                value={token}
                onChange={(e) => setToken(e.target.value.replace(/\D/g, '').slice(0, 6))}
                required
                autoFocus
                maxLength={6}
                placeholder="000000"
                style={{
                  width: '100%',
                  padding: '0.625rem 0.75rem',
                  border: '1px solid var(--theme-elevation-250, #d4d4d4)',
                  borderRadius: 'var(--base-border-radius, 4px)',
                  fontSize: '1.25rem',
                  letterSpacing: '0.5em',
                  textAlign: 'center',
                  fontFamily: 'Monaco, Courier New, monospace',
                  boxSizing: 'border-box',
                  background: 'var(--theme-input-bg, white)',
                  color: 'var(--theme-elevation-1000, #333)',
                }}
              />
            </div>
          )}

          {error && (
            <div style={{
              padding: '0.625rem 0.75rem',
              marginBottom: '1rem',
              background: 'var(--theme-error-50, #fef2f2)',
              border: '1px solid var(--theme-error-500, #ef4444)',
              borderRadius: 'var(--base-border-radius, 4px)',
              color: 'var(--theme-error-700, #b91c1c)',
              fontSize: '0.875rem',
            }}>
              {error}
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.5rem' }}>
            {needsTwoFactor && (
              <button
                type="button"
                onClick={() => {
                  setNeedsTwoFactor(false)
                  setToken('')
                  setError('')
                }}
                style={{
                  flex: 1,
                  padding: '0.625rem 1rem',
                  background: 'var(--theme-elevation-150, #f5f5f5)',
                  color: 'var(--theme-elevation-800, #333)',
                  border: '1px solid var(--theme-elevation-250, #d4d4d4)',
                  borderRadius: 'var(--base-border-radius, 4px)',
                  fontSize: '0.875rem',
                  fontWeight: '500',
                  cursor: 'pointer',
                }}
              >
                Back
              </button>
            )}
            <button
              type="submit"
              disabled={loading || (needsTwoFactor && token.length !== 6)}
              style={{
                flex: 1,
                padding: '0.625rem 1rem',
                background: loading ? 'var(--theme-elevation-400, #9ca3af)' : 'var(--theme-button-bg, #0b6ff2)',
                color: 'white',
                border: 'none',
                borderRadius: 'var(--base-border-radius, 4px)',
                fontSize: '0.875rem',
                fontWeight: '500',
                cursor: loading ? 'not-allowed' : 'pointer',
                opacity: (needsTwoFactor && token.length !== 6) ? 0.5 : 1,
              }}
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
