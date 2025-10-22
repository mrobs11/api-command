/**
 * Sandbox Configuration for Inline Function Execution
 * 
 * This configuration defines security boundaries for user-created inline functions.
 * All settings should be reviewed and adjusted based on your security requirements.
 */

export interface SandboxConfig {
  // Execution limits
  timeout: number
  memoryLimitMB: number
  
  // Network access
  allowedFetchDomains: string[]
  blockOutboundConnections: boolean
  
  // Database access - Payload (MongoDB)
  allowedPayloadCollections: string[]
  allowedPayloadOperations: ('find' | 'findByID' | 'count' | 'create' | 'update' | 'delete')[]
  blockSystemCollections: boolean
  
  // Database access - MySQL
  allowMySQLQueries: boolean
  allowedMySQLTables: string[] // Empty array = all tables allowed
  
  // Approval workflow
  requireApproval: boolean
  autoApproveRoles: string[]
  
  // Rate limiting
  rateLimits: {
    perFunction: number // Max executions per hour
    perUser: number
  }
  
  // Monitoring
  logAllExecutions: boolean
  alertOnSuspiciousPatterns: boolean
  
  // Feature flags
  enableSandbox: boolean
  allowUnsafeExecution: boolean // ONLY for development/testing
}

export const sandboxConfig: SandboxConfig = {
  // Execution Limits
  timeout: 30000, // 30 seconds max execution time
  memoryLimitMB: 128, // 128MB memory limit per function
  
  // Network Access - Allowlist external APIs
  allowedFetchDomains: [
    // Weather APIs
    'api.weatherapi.com',
    'api.openweathermap.org',
    
    // AI Services
    'api.openai.com',
    'api.anthropic.com',
    
    // Add your trusted external APIs here
    // 'api.yourservice.com',
  ],
  blockOutboundConnections: false, // Set true to block ALL outbound except allowlist
  
  // Database Access Control
  allowedPayloadCollections: [
    'media',
    'api-logs',
    'pages',
    // Add collections that inline functions should access
    // NEVER include: users, keys, functions, routes (system collections)
  ],
  
  allowedPayloadOperations: [
    'find',
    'findByID',
    'count',
    // Uncomment to allow writes (increases risk):
    // 'create',
    // 'update',
    // 'delete',
  ],
  
  blockSystemCollections: true, // Always block access to users, keys, functions, routes
  
  // MySQL Database Access
  allowMySQLQueries: true, // Enable MySQL query capabilities
  allowedMySQLTables: [
    // Empty array means all tables are allowed
    // Add specific tables to restrict access:
    // 'MLI_ILI_Knowi',
    // 'your_table_name',
  ],
  
  // Approval Workflow
  requireApproval: process.env.NODE_ENV === 'production', // Require approval in production
  autoApproveRoles: ['superadmin'], // Roles that don't need approval
  
  // Rate Limiting
  rateLimits: {
    perFunction: 1000, // Max 1000 executions per hour per function
    perUser: 5000, // Max 5000 total executions per hour per user
  },
  
  // Monitoring & Alerts
  logAllExecutions: true,
  alertOnSuspiciousPatterns: true,
  
  // Feature Flags
  enableSandbox: true, // Set to false to disable sandboxing (NOT RECOMMENDED)
  allowUnsafeExecution: process.env.NODE_ENV === 'development', // Allow unsafe execution in dev only
}

/**
 * System collections that should NEVER be accessible to inline functions
 */
export const SYSTEM_COLLECTIONS = [
  'users',
  'keys',
  'functions',
  'routes',
  'endpoints',
  'service-categories',
  'payload-preferences',
  'payload-migrations',
]

/**
 * Dangerous Node.js modules that should be blocked
 */
export const BLOCKED_MODULES = [
  'fs',
  'fs/promises',
  'child_process',
  'cluster',
  'worker_threads',
  'process',
  'os',
  'net',
  'dgram',
  'dns',
  'http',
  'https',
  'http2',
  'tls',
  'crypto', // Allow specific crypto functions if needed
  'vm',
  'repl',
  'inspector',
]

/**
 * Patterns that indicate potentially malicious code
 */
export const SUSPICIOUS_PATTERNS = [
  /require\s*\(/gi,
  /import\s*\(/gi,
  /eval\s*\(/gi,
  /Function\s*\(/gi,
  /AsyncFunction/gi,
  /process\./gi,
  /global\./gi,
  /__dirname/gi,
  /__filename/gi,
  /module\./gi,
  /exports\./gi,
  /\.constructor\s*\(/gi,
  /\.constructor\s*\[/gi,
  /child_process/gi,
  /exec\s*\(/gi,
  /spawn\s*\(/gi,
  /fork\s*\(/gi,
]

/**
 * Safe built-in functions/objects available in sandbox
 */
export const SAFE_BUILTINS = {
  // Math & Numbers
  Math: Math,
  Number: Number,
  parseInt: parseInt,
  parseFloat: parseFloat,
  isNaN: isNaN,
  isFinite: isFinite,
  
  // Strings
  String: String,
  
  // Objects & Arrays
  Object: Object,
  Array: Array,
  
  // JSON
  JSON: JSON,
  
  // Dates
  Date: Date,
  
  // RegExp
  RegExp: RegExp,
  
  // Error handling
  Error: Error,
  TypeError: TypeError,
  RangeError: RangeError,
  
  // Encoding
  encodeURI: encodeURI,
  encodeURIComponent: encodeURIComponent,
  decodeURI: decodeURI,
  decodeURIComponent: decodeURIComponent,
  
  // Promises
  Promise: Promise,
  
  // Console (will be wrapped with safe version)
  // console: provided separately
}

export default sandboxConfig
