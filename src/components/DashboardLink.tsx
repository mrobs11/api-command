'use client'

import React from 'react'
import Link from 'next/link'

export const DashboardLink: React.FC = () => {
  return (
    <div style={{
      padding: '1rem',
      borderBottom: '1px solid var(--theme-elevation-150)',
    }}>
      <Link
        href="/admin/dashboard"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          padding: '0.75rem 1rem',
          background: 'var(--theme-elevation-100)',
          color: 'var(--theme-text)',
          textDecoration: 'none',
          borderRadius: '4px',
          border: '1px solid var(--theme-elevation-200)',
          fontWeight: '600',
          transition: 'all 0.2s ease',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = 'var(--theme-elevation-200)'
          e.currentTarget.style.borderColor = 'var(--theme-success-500)'
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = 'var(--theme-elevation-100)'
          e.currentTarget.style.borderColor = 'var(--theme-elevation-200)'
        }}
      >
        📊 Analytics Dashboard
      </Link>
    </div>
  )
}
