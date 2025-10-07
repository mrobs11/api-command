'use client'

import React, { useState, useEffect } from 'react'
import { useFormFields } from '@payloadcms/ui'

interface TwoFactorSetupResponse {
  qrCode: string
  secret: string
  backupCodes: string[]
}

interface TwoFactorFieldProps {
  data?: any
  user?: any
}

export default function TwoFactorField(props: TwoFactorFieldProps) {
  const twoFactorEnabled = useFormFields(([fields]) => fields?.twoFactorEnabled?.value as boolean)

  const [isEnabled, setIsEnabled] = useState(false)
  const [setupData, setSetupData] = useState<TwoFactorSetupResponse | null>(null)
  const [verificationToken, setVerificationToken] = useState('')
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [loading, setLoading] = useState(false)
  const [showSetup, setShowSetup] = useState(false)

  // Sync with the actual data from the form
  useEffect(() => {
    setIsEnabled(twoFactorEnabled || false)
  }, [twoFactorEnabled])

  async function startSetup() {
    try {
      setLoading(true)
      setMessage(null)

      const response = await fetch('/api/two-factor/setup', {
        method: 'POST',
        credentials: 'include',
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to setup 2FA')
      }

      const data = await response.json()
      setSetupData(data)
      setShowSetup(true)
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'Failed to setup 2FA',
      })
    } finally {
      setLoading(false)
    }
  }

  async function enableTwoFactor() {
    if (!verificationToken) {
      setMessage({ type: 'error', text: 'Please enter a verification code' })
      return
    }

    try {
      setLoading(true)
      setMessage(null)

      const response = await fetch('/api/two-factor/enable', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ token: verificationToken }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to enable 2FA')
      }

      setMessage({ type: 'success', text: 'Two-factor authentication enabled successfully! Please refresh the page.' })
      setIsEnabled(true)
      setShowSetup(false)
      setSetupData(null)
      setVerificationToken('')
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'Failed to enable 2FA',
      })
    } finally {
      setLoading(false)
    }
  }

  async function disableTwoFactor() {
    if (!verificationToken) {
      setMessage({ type: 'error', text: 'Please enter a verification code to disable 2FA' })
      return
    }

    try {
      setLoading(true)
      setMessage(null)

      const response = await fetch('/api/two-factor/disable', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ token: verificationToken }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to disable 2FA')
      }

      setMessage({ type: 'success', text: 'Two-factor authentication disabled successfully! Please refresh the page.' })
      setIsEnabled(false)
      setVerificationToken('')
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'Failed to disable 2FA',
      })
    } finally {
      setLoading(false)
    }
  }

  function downloadBackupCodes() {
    if (!setupData?.backupCodes) return

    const content = `Two-Factor Authentication Backup Codes\n\nThese codes can be used if you lose access to your authenticator app.\nEach code can only be used once.\n\n${setupData.backupCodes.join('\n')}\n\nGenerated: ${new Date().toISOString()}`

    const blob = new Blob([content], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = '2fa-backup-codes.txt'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div style={{
      background: '#f8f9fa',
      border: '1px solid #dee2e6',
      borderRadius: '8px',
      padding: '1.5rem',
      margin: '1rem 0',
    }}>
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '1rem',
      }}>
        <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: '600' }}>Two-Factor Authentication</h3>
        <span style={{
          padding: '0.25rem 0.75rem',
          borderRadius: '4px',
          fontSize: '0.875rem',
          fontWeight: '500',
          background: isEnabled ? '#d1fae5' : '#fee2e2',
          color: isEnabled ? '#065f46' : '#991b1b',
        }}>
          {isEnabled ? '✓ Enabled' : 'Disabled'}
        </span>
      </div>

      {message && (
        <div style={{
          padding: '0.75rem',
          marginBottom: '1rem',
          borderRadius: '6px',
          fontSize: '0.875rem',
          background: message.type === 'success' ? '#d1fae5' : '#fee2e2',
          border: `1px solid ${message.type === 'success' ? '#a7f3d0' : '#fecaca'}`,
          color: message.type === 'success' ? '#065f46' : '#991b1b',
        }}>
          {message.text}
        </div>
      )}

      {!isEnabled && !showSetup && (
        <div style={{ marginTop: '1rem' }}>
          <p style={{ marginBottom: '1rem', color: '#4b5563' }}>Add an extra layer of security to your account with two-factor authentication.</p>
          <button
            type="button"
            onClick={startSetup}
            disabled={loading}
            style={{
              padding: '0.5rem 1rem',
              background: loading ? '#9ca3af' : '#6366f1',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              fontSize: '0.875rem',
              fontWeight: '500',
              cursor: loading ? 'not-allowed' : 'pointer',
            }}
          >
            Enable Two-Factor Authentication
          </button>
        </div>
      )}

      {!isEnabled && showSetup && setupData && (
        <div style={{ marginTop: '1rem' }}>
          <div style={{ marginBottom: '1.5rem' }}>
            <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '1rem', fontWeight: '600' }}>Step 1: Scan QR Code</h4>
            <p style={{ margin: '0 0 0.75rem 0', color: '#6b7280', fontSize: '0.875rem' }}>Scan this QR code with your authenticator app</p>
            <div style={{
              display: 'flex',
              justifyContent: 'center',
              padding: '1rem',
              background: 'white',
              borderRadius: '8px',
              border: '1px solid #e5e7eb',
            }}>
              <img src={setupData.qrCode} alt="2FA QR Code" style={{ maxWidth: '200px', height: 'auto' }} />
            </div>
          </div>

          <div style={{ marginBottom: '1.5rem' }}>
            <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '1rem', fontWeight: '600' }}>Step 2: Or Enter Secret Manually</h4>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.75rem',
              background: 'white',
              border: '1px solid #e5e7eb',
              borderRadius: '6px',
            }}>
              <code style={{
                flex: 1,
                fontFamily: 'Monaco, Courier New, monospace',
                fontSize: '0.875rem',
                wordBreak: 'break-all',
              }}>{setupData.secret}</code>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(setupData.secret)
                  setMessage({ type: 'success', text: 'Secret copied!' })
                }}
                style={{
                  padding: '0.375rem 0.75rem',
                  background: '#6366f1',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  fontSize: '0.75rem',
                  fontWeight: '500',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                Copy
              </button>
            </div>
          </div>

          <div style={{ marginBottom: '1.5rem' }}>
            <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '1rem', fontWeight: '600' }}>Step 3: Save Backup Codes</h4>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, 1fr)',
              gap: '0.5rem',
              marginBottom: '0.75rem',
            }}>
              {setupData.backupCodes.map((code, index) => (
                <div key={index} style={{
                  padding: '0.5rem',
                  background: 'white',
                  border: '1px solid #e5e7eb',
                  borderRadius: '4px',
                  fontFamily: 'Monaco, Courier New, monospace',
                  fontSize: '0.875rem',
                  textAlign: 'center',
                }}>{code}</div>
              ))}
            </div>
            <button type="button" onClick={downloadBackupCodes} style={{
              padding: '0.5rem 1rem',
              background: '#6b7280',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              fontSize: '0.875rem',
              fontWeight: '500',
              cursor: 'pointer',
            }}>
              Download Backup Codes
            </button>
          </div>

          <div style={{ marginBottom: '1.5rem' }}>
            <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '1rem', fontWeight: '600' }}>Step 4: Verify</h4>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                type="text"
                placeholder="000000"
                value={verificationToken}
                onChange={(e) => setVerificationToken(e.target.value.replace(/\D/g, '').slice(0, 6))}
                maxLength={6}
                style={{
                  flex: 1,
                  padding: '0.5rem',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  fontSize: '1.25rem',
                  letterSpacing: '0.5em',
                  textAlign: 'center',
                  fontFamily: 'Monaco, Courier New, monospace',
                }}
              />
              <button
                type="button"
                onClick={enableTwoFactor}
                disabled={loading || verificationToken.length !== 6}
                style={{
                  padding: '0.5rem 1rem',
                  background: (loading || verificationToken.length !== 6) ? '#9ca3af' : '#6366f1',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '0.875rem',
                  fontWeight: '500',
                  cursor: (loading || verificationToken.length !== 6) ? 'not-allowed' : 'pointer',
                }}
              >
                {loading ? 'Verifying...' : 'Enable'}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setShowSetup(false)
              setSetupData(null)
              setVerificationToken('')
              setMessage(null)
            }}
            style={{
              padding: '0.5rem 1rem',
              background: 'transparent',
              color: '#6b7280',
              border: 'none',
              borderRadius: '6px',
              fontSize: '0.875rem',
              fontWeight: '500',
              cursor: 'pointer',
              textDecoration: 'underline',
            }}
          >
            Cancel
          </button>
        </div>
      )}

      {isEnabled && (
        <div style={{ marginTop: '1rem' }}>
          <p style={{ marginBottom: '1.5rem', color: '#059669', fontWeight: '500' }}>Your account is protected with two-factor authentication.</p>

          <div style={{
            padding: '1rem',
            background: 'white',
            border: '1px solid #e5e7eb',
            borderRadius: '6px',
          }}>
            <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '1rem', fontWeight: '600' }}>Disable Two-Factor Authentication</h4>
            <p style={{ margin: '0 0 0.75rem 0', color: '#6b7280', fontSize: '0.875rem' }}>Enter a verification code to disable:</p>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                type="text"
                placeholder="000000"
                value={verificationToken}
                onChange={(e) => setVerificationToken(e.target.value.replace(/\D/g, '').slice(0, 6))}
                maxLength={6}
                style={{
                  flex: 1,
                  padding: '0.5rem',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  fontSize: '1.25rem',
                  letterSpacing: '0.5em',
                  textAlign: 'center',
                  fontFamily: 'Monaco, Courier New, monospace',
                }}
              />
              <button
                type="button"
                onClick={disableTwoFactor}
                disabled={loading || verificationToken.length !== 6}
                style={{
                  padding: '0.5rem 1rem',
                  background: (loading || verificationToken.length !== 6) ? '#9ca3af' : '#dc2626',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '0.875rem',
                  fontWeight: '500',
                  cursor: (loading || verificationToken.length !== 6) ? 'not-allowed' : 'pointer',
                }}
              >
                {loading ? 'Verifying...' : 'Disable 2FA'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
