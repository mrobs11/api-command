'use client'

import React, { useState } from 'react'

export default function TwoFactorLoginField() {
  const [show2FA, setShow2FA] = useState(false)

  // Listen for login errors to detect if 2FA is required
  React.useEffect(() => {
    const handleLoginError = (event: any) => {
      const error = event.detail?.error || event.detail?.message
      if (error && (error.includes('2FA_REQUIRED') || error === '2FA_REQUIRED')) {
        setShow2FA(true)
      }
    }

    window.addEventListener('payloadLoginError', handleLoginError)
    return () => window.removeEventListener('payloadLoginError', handleLoginError)
  }, [])

  if (!show2FA) return null

  return (
    <div style={{
      marginTop: '1rem',
      padding: '1rem',
      background: '#f0f9ff',
      border: '1px solid #bae6fd',
      borderRadius: '4px',
    }}>
      <label htmlFor="twoFactorToken" style={{
        display: 'block',
        marginBottom: '0.5rem',
        fontWeight: '600',
        color: '#0c4a6e',
      }}>
        Two-Factor Authentication Code
      </label>
      <input
        type="text"
        id="twoFactorToken"
        name="token"
        placeholder="000000"
        maxLength={6}
        pattern="[0-9]{6}"
        style={{
          width: '100%',
          padding: '0.5rem',
          border: '1px solid #0ea5e9',
          borderRadius: '4px',
          fontSize: '1.25rem',
          letterSpacing: '0.5em',
          textAlign: 'center',
          fontFamily: 'Monaco, Courier New, monospace',
        }}
      />
      <p style={{
        marginTop: '0.5rem',
        fontSize: '0.875rem',
        color: '#075985',
      }}>
        Enter the 6-digit code from your authenticator app
      </p>
    </div>
  )
}
