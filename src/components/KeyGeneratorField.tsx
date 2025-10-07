'use client'

import React, { useState } from 'react'
import { useFormFields } from '@payloadcms/ui'

export default function KeyGeneratorField() {
  const keyValue = useFormFields(([fields]) => fields?.keyValue?.value as string)
  const [copied, setCopied] = useState(false)

  const generateKey = () => {
    // Generate UUID v4 format: xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx
    const hex = '0123456789abcdef'
    let uuid = ''

    for (let i = 0; i < 36; i++) {
      if (i === 8 || i === 13 || i === 18 || i === 23) {
        uuid += '-'
      } else if (i === 14) {
        uuid += '4' // Version 4
      } else if (i === 19) {
        uuid += hex.charAt((Math.random() * 4) | 8) // Variant bits
      } else {
        uuid += hex.charAt(Math.random() * 16)
      }
    }

    const newKey = uuid

    // Set the value in the form using change event
    const input = document.querySelector('input[name="keyValue"]') as HTMLInputElement
    if (input) {
      // Create a proper React synthetic event
      const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value'
      )?.set

      if (nativeInputValueSetter) {
        nativeInputValueSetter.call(input, newKey)

        // Trigger change event
        const event = new Event('input', { bubbles: true })
        input.dispatchEvent(event)

        // Also trigger change for form validation
        const changeEvent = new Event('change', { bubbles: true })
        input.dispatchEvent(changeEvent)
      }
    }
  }

  const copyToClipboard = () => {
    if (keyValue) {
      navigator.clipboard.writeText(keyValue)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  return (
    <div style={{
      background: 'var(--theme-elevation-50, #fafafa)',
      border: '1px solid var(--theme-elevation-200, #e5e5e5)',
      borderRadius: 'var(--base-border-radius, 4px)',
      padding: 'var(--base, 1rem)',
      marginBottom: '1rem',
    }}>
      <div style={{
        display: 'flex',
        gap: '0.5rem',
        alignItems: 'center',
        marginBottom: keyValue ? '0.75rem' : '0',
      }}>
        <button
          type="button"
          onClick={generateKey}
          style={{
            padding: '0.5rem 1rem',
            background: 'var(--theme-button-bg, #0b6ff2)',
            color: 'white',
            border: 'none',
            borderRadius: 'var(--base-border-radius, 4px)',
            fontSize: '0.875rem',
            fontWeight: '500',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
          }}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ display: 'block' }}>
            <path d="M8 1v14M1 8h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          </svg>
          Generate New Key
        </button>

        {keyValue && (
          <button
            type="button"
            onClick={copyToClipboard}
            style={{
              padding: '0.5rem 1rem',
              background: copied ? 'var(--theme-success-500, #22c55e)' : 'var(--theme-elevation-150, #f5f5f5)',
              color: copied ? 'white' : 'var(--theme-elevation-800, #333)',
              border: '1px solid var(--theme-elevation-250, #d4d4d4)',
              borderRadius: 'var(--base-border-radius, 4px)',
              fontSize: '0.875rem',
              fontWeight: '500',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              transition: 'all 0.2s',
            }}
          >
            {copied ? (
              <>
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ display: 'block' }}>
                  <path d="M13.5 4.5L6 12L2.5 8.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                Copied!
              </>
            ) : (
              <>
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ display: 'block' }}>
                  <rect x="4" y="4" width="8" height="10" rx="1" stroke="currentColor" strokeWidth="1.5" fill="none"/>
                  <path d="M10 4V3a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v8" stroke="currentColor" strokeWidth="1.5"/>
                </svg>
                Copy Key
              </>
            )}
          </button>
        )}
      </div>

      {keyValue && (
        <div style={{
          padding: '0.75rem',
          background: 'var(--theme-elevation-0, white)',
          border: '1px solid var(--theme-elevation-250, #d4d4d4)',
          borderRadius: 'var(--base-border-radius, 4px)',
          fontFamily: 'Monaco, Courier New, monospace',
          fontSize: '0.875rem',
          wordBreak: 'break-all',
          color: 'var(--theme-elevation-1000, #333)',
        }}>
          {keyValue}
        </div>
      )}

      <p style={{
        margin: '0.75rem 0 0 0',
        fontSize: '0.75rem',
        color: 'var(--theme-elevation-600, #666)',
      }}>
        Generate a secure random API key in UUID v4 format (e.g., 7d789c71-0776-4239-8a83-6c076b4805a4)
      </p>
    </div>
  )
}
