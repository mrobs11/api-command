/**
 * Sandboxed Function Loader using isolated-vm
 * 
 * Executes user-provided inline code in an isolated V8 context
 * with true isolation and restricted access to Node.js APIs.
 * 
 * This provides better security than VM2 by using separate V8 isolates.
 */

import { executeIsolatedFunction } from './isolatedVmLoader'
import type { Payload, PayloadRequest } from 'payload'
import { sandboxConfig } from '@/config/sandbox.config'

interface SandboxContext {
  req: PayloadRequest
  res: any
  payload: Payload
}

interface ExecutionResult {
  success: boolean
  error?: string
  logs?: Array<{ level: string; message: string; timestamp: Date }>
  executionTime?: number
  memoryUsed?: number
}

/**
 * Execute inline code in isolated-vm sandbox
 * 
 * This is a wrapper that delegates to the isolated-vm implementation
 */
export async function executeSandboxedFunction(
  functionDoc: any,
  context: SandboxContext,
): Promise<ExecutionResult> {
  // Check if sandboxing is enabled
  if (!sandboxConfig.enableSandbox) {
    throw new Error('Sandbox is disabled. Enable it in sandbox.config.ts or use file-based functions.')
  }
  
  // Delegate to isolated-vm implementation
  return await executeIsolatedFunction(functionDoc, context)
}

/**
 * Validate that a function is approved for execution
 */
export async function validateFunctionApproval(
  functionDoc: any,
  payload: Payload,
  userId?: string,
): Promise<{ approved: boolean; reason?: string }> {
  // Skip approval check if not required
  if (!sandboxConfig.requireApproval) {
    return { approved: true }
  }
  
  // Check if function is approved
  if (!functionDoc.approved) {
    return {
      approved: false,
      reason: 'Function requires approval before execution',
    }
  }
  
  // Check if approval is still valid
  if (functionDoc.approvalExpires && new Date(functionDoc.approvalExpires) < new Date()) {
    return {
      approved: false,
      reason: 'Function approval has expired',
    }
  }
  
  return { approved: true }
}

/**
 * Check rate limits for function execution
 */
const executionCounts = new Map<string, { count: number; resetTime: number }>()

export function checkRateLimit(
  functionId: string,
  userId?: string,
): { allowed: boolean; reason?: string } {
  const now = Date.now()
  const hourInMs = 60 * 60 * 1000
  
  // Check per-function rate limit
  const functionKey = `function:${functionId}`
  const functionLimit = executionCounts.get(functionKey)
  
  if (functionLimit) {
    if (now < functionLimit.resetTime) {
      if (functionLimit.count >= sandboxConfig.rateLimits.perFunction) {
        return {
          allowed: false,
          reason: `Rate limit exceeded: max ${sandboxConfig.rateLimits.perFunction} executions per hour`,
        }
      }
      functionLimit.count++
    } else {
      executionCounts.set(functionKey, { count: 1, resetTime: now + hourInMs })
    }
  } else {
    executionCounts.set(functionKey, { count: 1, resetTime: now + hourInMs })
  }
  
  // Check per-user rate limit if userId provided
  if (userId) {
    const userKey = `user:${userId}`
    const userLimit = executionCounts.get(userKey)
    
    if (userLimit) {
      if (now < userLimit.resetTime) {
        if (userLimit.count >= sandboxConfig.rateLimits.perUser) {
          return {
            allowed: false,
            reason: `Rate limit exceeded: max ${sandboxConfig.rateLimits.perUser} executions per hour`,
          }
        }
        userLimit.count++
      } else {
        executionCounts.set(userKey, { count: 1, resetTime: now + hourInMs })
      }
    } else {
      executionCounts.set(userKey, { count: 1, resetTime: now + hourInMs })
    }
  }
  
  return { allowed: true }
}

/**
 * Clean up old rate limit entries (run periodically)
 */
setInterval(() => {
  const now = Date.now()
  for (const [key, value] of executionCounts.entries()) {
    if (now >= value.resetTime) {
      executionCounts.delete(key)
    }
  }
}, 60 * 60 * 1000) // Clean up every hour
