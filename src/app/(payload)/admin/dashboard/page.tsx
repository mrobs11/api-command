'use client'

import React, { useEffect, useState } from 'react'
import './dashboard.css'

interface Stats {
  totalRoutes: number
  activeRoutes: number
  totalKeys: number
  activeKeys: number
  totalFunctions: number
  activeFunctions: number
  totalEndpoints: number
  recentActivity: any[]
}

interface ConnectionData {
  routes: any[]
  functions: any[]
  endpoints: any[]
  keys: any[]
}

export default function Dashboard() {
  const [stats, setStats] = useState<Stats>({
    totalRoutes: 0,
    activeRoutes: 0,
    totalKeys: 0,
    activeKeys: 0,
    totalFunctions: 0,
    activeFunctions: 0,
    totalEndpoints: 0,
    recentActivity: [],
  })

  const [connections, setConnections] = useState<ConnectionData>({
    routes: [],
    functions: [],
    endpoints: [],
    keys: [],
  })

  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchDashboardData()
    const interval = setInterval(fetchDashboardData, 30000) // Refresh every 30s
    return () => clearInterval(interval)
  }, [])

  async function fetchDashboardData() {
    try {
      // Fetch from dedicated dashboard API endpoint
      const response = await fetch('/api/dashboard')
      const data = await response.json()

      if (!data.success) {
        throw new Error(data.message || 'Failed to fetch dashboard data')
      }

      console.log('Dashboard data from database:', data.stats)

      setStats({
        totalRoutes: data.stats.routes.total || 0,
        activeRoutes: data.stats.routes.active || 0,
        totalKeys: data.stats.keys.total || 0,
        activeKeys: data.stats.keys.active || 0,
        totalFunctions: data.stats.functions.total || 0,
        activeFunctions: data.stats.functions.active || 0,
        totalEndpoints: data.stats.endpoints.total || 0,
        recentActivity: data.stats.keys.recentActivity || [],
      })

      setConnections(data.connections)

      setLoading(false)
    } catch (error) {
      console.error('Error fetching dashboard data:', error)
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="dashboard-container">
        <div className="loading">Loading dashboard...</div>
      </div>
    )
  }

  return (
    <div className="dashboard-container">
      <header className="dashboard-header">
        <h1>API Analytics Dashboard</h1>
        <p className="subtitle">Real-time monitoring and visual connections</p>
      </header>

      {/* Stats Cards */}
      <div className="stats-grid">
        <div className="stat-card routes">
          <div className="stat-icon">🛣️</div>
          <div className="stat-content">
            <h3>Routes</h3>
            <div className="stat-number">{stats.activeRoutes}/{stats.totalRoutes}</div>
            <div className="stat-label">Active / Total</div>
          </div>
        </div>

        <div className="stat-card keys">
          <div className="stat-icon">🔑</div>
          <div className="stat-content">
            <h3>API Keys</h3>
            <div className="stat-number">{stats.activeKeys}/{stats.totalKeys}</div>
            <div className="stat-label">Active / Total</div>
          </div>
        </div>

        <div className="stat-card functions">
          <div className="stat-icon">⚡</div>
          <div className="stat-content">
            <h3>Functions</h3>
            <div className="stat-number">{stats.activeFunctions}/{stats.totalFunctions}</div>
            <div className="stat-label">Active / Total</div>
          </div>
        </div>

        <div className="stat-card endpoints">
          <div className="stat-icon">🌐</div>
          <div className="stat-content">
            <h3>Endpoints</h3>
            <div className="stat-number">{stats.totalEndpoints}</div>
            <div className="stat-label">Configured</div>
          </div>
        </div>
      </div>

      {/* Visual Connection Diagram */}
      <div className="section">
        <h2>System Architecture</h2>
        <div className="connections-diagram">
          <ConnectionDiagram connections={connections} />
        </div>
      </div>

      {/* Recent Activity */}
      <div className="section">
        <h2>Recent API Activity</h2>
        <div className="activity-list">
          {stats.recentActivity.length === 0 ? (
            <p className="no-data">No recent activity</p>
          ) : (
            stats.recentActivity.map((key: any) => (
              <div key={key.id} className="activity-item">
                <div className="activity-icon">🔑</div>
                <div className="activity-details">
                  <div className="activity-name">{key.name}</div>
                  <div className="activity-meta">
                    <span>Used {key.usageCount || 0} times</span>
                    <span>Last: {new Date(key.lastUsedAt).toLocaleString()}</span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

    </div>
  )
}

function ConnectionDiagram({ connections }: { connections: ConnectionData }) {
  const [expandedNode, setExpandedNode] = React.useState<string | null>(null)

  const toggleNode = (nodeType: string) => {
    setExpandedNode(expandedNode === nodeType ? null : nodeType)
  }

  return (
    <div className="diagram-container">
      <svg className="diagram-svg" viewBox="0 0 1200 200" preserveAspectRatio="xMidYMid meet">
        <defs>
          <marker id="arrowhead" markerWidth="10" markerHeight="10" refX="9" refY="3" orient="auto">
            <polygon points="0 0, 10 3, 0 6" fill="#6366f1" />
          </marker>
        </defs>

        {/* Keys Column */}
        <g className="diagram-column keys-column" onClick={() => toggleNode('keys')} style={{ cursor: 'pointer' }}>
          <rect x="50" y="70" width="200" height="60" rx="8" className="node-rect keys" />
          <text x="150" y="105" className="node-title" textAnchor="middle">
            🔑 API Keys ({connections.keys.filter((k: any) => k.isActive).length})
          </text>
        </g>

        {/* Routes Column */}
        <g className="diagram-column routes-column" onClick={() => toggleNode('routes')} style={{ cursor: 'pointer' }}>
          <rect x="350" y="70" width="200" height="60" rx="8" className="node-rect routes" />
          <text x="450" y="105" className="node-title" textAnchor="middle">
            🛣️ Routes ({connections.routes.filter((r: any) => r.isActive).length})
          </text>
        </g>

        {/* Functions Column */}
        <g className="diagram-column functions-column" onClick={() => toggleNode('functions')} style={{ cursor: 'pointer' }}>
          <rect x="650" y="70" width="200" height="60" rx="8" className="node-rect functions" />
          <text x="750" y="105" className="node-title" textAnchor="middle">
            ⚡ Functions ({connections.functions.filter((f: any) => f.isActive).length})
          </text>
        </g>

        {/* Endpoints Column */}
        <g className="diagram-column endpoints-column" onClick={() => toggleNode('endpoints')} style={{ cursor: 'pointer' }}>
          <rect x="950" y="70" width="200" height="60" rx="8" className="node-rect endpoints" />
          <text x="1050" y="105" className="node-title" textAnchor="middle">
            🌐 Endpoints ({connections.endpoints.length})
          </text>
        </g>

        {/* Connection Lines */}
        {/* Keys → Routes */}
        <line x1="250" y1="100" x2="350" y2="100" className="connection-line" markerEnd="url(#arrowhead)" />

        {/* Routes → Functions */}
        <line x1="550" y1="100" x2="650" y2="100" className="connection-line" markerEnd="url(#arrowhead)" />

        {/* Functions → Endpoints (optional) */}
        <line x1="850" y1="100" x2="950" y2="100" className="connection-line dashed" markerEnd="url(#arrowhead)" />

        {/* Flow Labels */}
        <text x="300" y="90" className="flow-label" textAnchor="middle">validates</text>
        <text x="600" y="90" className="flow-label" textAnchor="middle">executes</text>
        <text x="900" y="90" className="flow-label" textAnchor="middle">calls (optional)</text>

        {/* Request Flow Arrow */}
        <path d="M 30 30 L 1170 30" className="flow-arrow" markerEnd="url(#arrowhead)" />
        <text x="600" y="20" className="flow-title" textAnchor="middle">Request Flow →</text>
      </svg>

      {/* Legend */}
      <div className="diagram-legend">
        <div className="legend-item">
          <div className="legend-line solid"></div>
          <span>Required Connection</span>
        </div>
        <div className="legend-item">
          <div className="legend-line dashed"></div>
          <span>Optional Connection</span>
        </div>
      </div>

      {/* Dropdown Content */}
      {expandedNode === 'keys' && (
        <div className="node-dropdown keys-dropdown">
          <h3>🔑 API Keys</h3>
          <div className="dropdown-list">
            {connections.keys.map((key: any) => (
              <div key={key.id} className="dropdown-item">
                <div className="item-header">
                  <span className="item-name">{key.name}</span>
                  <span className={`item-badge ${key.isActive ? 'active' : 'inactive'}`}>
                    {key.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <div className="item-meta">
                  Usage: {key.usageCount} times
                  {key.lastUsedAt && ` • Last: ${new Date(key.lastUsedAt).toLocaleString()}`}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {expandedNode === 'routes' && (
        <div className="node-dropdown routes-dropdown">
          <h3>🛣️ Routes</h3>
          <div className="dropdown-list">
            {connections.routes.map((route: any) => (
              <div key={route.id} className="dropdown-item">
                <div className="item-header">
                  <span className={`method-badge ${route.method?.toLowerCase()}`}>{route.method}</span>
                  <span className="item-name">{route.path}</span>
                  <span className={`item-badge ${route.isActive ? 'active' : 'inactive'}`}>
                    {route.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <div className="item-meta">
                  Function: {route.functionName || 'N/A'}
                  {route.endpointName && ` • Endpoint: ${route.endpointName}`}
                  {route.requiresAuth && ' • Auth Required'}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {expandedNode === 'functions' && (
        <div className="node-dropdown functions-dropdown">
          <h3>⚡ Functions</h3>
          <div className="dropdown-list">
            {connections.functions.map((func: any) => (
              <div key={func.id} className="dropdown-item">
                <div className="item-header">
                  <span className="item-name">{func.name}</span>
                  <span className={`item-badge ${func.isActive ? 'active' : 'inactive'}`}>
                    {func.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <div className="item-meta">
                  Service: {func.service || 'N/A'} • Type: {func.implementationType}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {expandedNode === 'endpoints' && (
        <div className="node-dropdown endpoints-dropdown">
          <h3>🌐 Endpoints</h3>
          <div className="dropdown-list">
            {connections.endpoints.map((endpoint: any) => (
              <div key={endpoint.id} className="dropdown-item">
                <div className="item-header">
                  <span className="item-name">{endpoint.name}</span>
                  <span className="env-badge">{endpoint.environment}</span>
                </div>
                <div className="item-meta">{endpoint.baseUrl}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
