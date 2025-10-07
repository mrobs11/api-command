'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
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
  apiLogs?: {
    total: number
    recent: any[]
  }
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
    apiLogs: { total: 0, recent: [] },
  })

  const [connections, setConnections] = useState<ConnectionData>({
    routes: [],
    functions: [],
    endpoints: [],
    keys: [],
  })

  const [loading, setLoading] = useState(true)
  const [selectedLog, setSelectedLog] = useState<any>(null)
  const [logDetails, setLogDetails] = useState<any>(null)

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
        apiLogs: data.stats.apiLogs || { total: 0, recent: [] },
      })

      setConnections(data.connections)

      setLoading(false)
    } catch (error) {
      console.error('Error fetching dashboard data:', error)
      setLoading(false)
    }
  }

  async function fetchLogDetails(logId: string) {
    try {
      const response = await fetch(`/api/api-logs/${logId}`)
      const data = await response.json()
      setLogDetails(data)
    } catch (error) {
      console.error('Error fetching log details:', error)
    }
  }

  function handleLogClick(log: any) {
    setSelectedLog(log)
    fetchLogDetails(log.id)
  }

  function closeLogDetails() {
    setSelectedLog(null)
    setLogDetails(null)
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
        <div>
          <h1>API Analytics Dashboard</h1>
          <p className="subtitle">Real-time monitoring and visual connections</p>
        </div>
        <Link href="/admin" className="back-to-admin-link">
          ← Back to Admin
        </Link>
      </header>

      {/* Stats Cards */}
      <div className="stats-grid">
        <div className="stat-card routes">
          <div className="stat-icon">🛣️</div>
          <div className="stat-content">
            <h3>Routes</h3>
            <div className="stat-number">{stats.activeRoutes} / {stats.totalRoutes}</div>
            <div className="stat-label">Active / Total</div>
          </div>
        </div>

        <div className="stat-card keys">
          <div className="stat-icon">🔑</div>
          <div className="stat-content">
            <h3>API Keys</h3>
            <div className="stat-number">{stats.activeKeys} / {stats.totalKeys}</div>
            <div className="stat-label">Active / Total</div>
          </div>
        </div>

        <div className="stat-card functions">
          <div className="stat-icon">⚡</div>
          <div className="stat-content">
            <h3>Functions</h3>
            <div className="stat-number">{stats.activeFunctions} / {stats.totalFunctions}</div>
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

      {/* Recent API Logs */}
      <div className="section">
        <h2>Recent API Calls</h2>
        <div className="logs-table">
          {!stats.apiLogs || stats.apiLogs.recent.length === 0 ? (
            <p className="no-data">No API calls logged yet</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Method</th>
                  <th>Path</th>
                  <th>Status</th>
                  <th>Response Time</th>
                  <th>API Key</th>
                </tr>
              </thead>
              <tbody>
                {stats.apiLogs.recent.map((log: any) => (
                  <tr key={log.id} onClick={() => handleLogClick(log)} style={{ cursor: 'pointer' }}>
                    <td className="log-timestamp">{new Date(log.timestamp).toLocaleString()}</td>
                    <td>
                      <span className={`method-badge ${log.method.toLowerCase()}`}>
                        {log.method}
                      </span>
                    </td>
                    <td className="path">{log.path}</td>
                    <td>
                      <span className={`status-badge ${log.statusCode < 400 ? 'success' : 'error'}`}>
                        {log.statusCode}
                      </span>
                    </td>
                    <td className="response-time">
                      {log.responseTime ? `${log.responseTime}ms` : '-'}
                    </td>
                    <td className="key-name">{log.keyName || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Log Details Modal */}
      {selectedLog && (
        <div className="modal-overlay" onClick={closeLogDetails}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>API Call Details</h2>
              <button className="modal-close" onClick={closeLogDetails}>×</button>
            </div>

            {logDetails ? (
              <div className="modal-body">
                <div className="detail-section">
                  <h3>Request Information</h3>
                  <div className="detail-row">
                    <span className="detail-label">Timestamp:</span>
                    <span>{new Date(logDetails.timestamp).toLocaleString()}</span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Method:</span>
                    <span className={`method-badge ${logDetails.method.toLowerCase()}`}>
                      {logDetails.method}
                    </span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Path:</span>
                    <span className="path">{logDetails.path}</span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Status Code:</span>
                    <span className={`status-badge ${logDetails.statusCode < 400 ? 'success' : 'error'}`}>
                      {logDetails.statusCode}
                    </span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Response Time:</span>
                    <span className="response-time">{logDetails.responseTime}ms</span>
                  </div>
                  {logDetails.ipAddress && (
                    <div className="detail-row">
                      <span className="detail-label">IP Address:</span>
                      <span>{logDetails.ipAddress}</span>
                    </div>
                  )}
                  {logDetails.userAgent && (
                    <div className="detail-row">
                      <span className="detail-label">User Agent:</span>
                      <span className="user-agent">{logDetails.userAgent}</span>
                    </div>
                  )}
                </div>

                {logDetails.requestQuery && Object.keys(logDetails.requestQuery).length > 0 && (
                  <div className="detail-section">
                    <h3>Query Parameters</h3>
                    <pre className="json-display">{JSON.stringify(logDetails.requestQuery, null, 2)}</pre>
                  </div>
                )}

                {logDetails.requestBody && (
                  <div className="detail-section">
                    <h3>Request Body</h3>
                    <pre className="json-display">{JSON.stringify(logDetails.requestBody, null, 2)}</pre>
                  </div>
                )}

                {logDetails.responseBody && (
                  <div className="detail-section">
                    <h3>Response Body</h3>
                    <pre className="json-display">{JSON.stringify(logDetails.responseBody, null, 2)}</pre>
                  </div>
                )}

                {logDetails.errorMessage && (
                  <div className="detail-section error-section">
                    <h3>Error Message</h3>
                    <p className="error-message">{logDetails.errorMessage}</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="modal-body">
                <p>Loading details...</p>
              </div>
            )}
          </div>
        </div>
      )}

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
            {connections.keys.sort((a: any, b: any) => {
              if (a.isActive === b.isActive) return 0
              return a.isActive ? -1 : 1
            }).map((key: any) => (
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
            {connections.routes.sort((a: any, b: any) => {
              if (a.isActive === b.isActive) return 0
              return a.isActive ? -1 : 1
            }).map((route: any) => (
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
            {connections.functions.sort((a: any, b: any) => {
              if (a.isActive === b.isActive) return 0
              return a.isActive ? -1 : 1
            }).map((func: any) => (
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
