/**
 * Static Code Analysis for Inline Functions
 * 
 * Analyzes user-provided code before execution to detect
 * potentially malicious or dangerous patterns.
 */

import { SUSPICIOUS_PATTERNS, BLOCKED_MODULES } from '@/config/sandbox.config'

export interface AnalysisResult {
  safe: boolean
  issues: Array<{
    severity: 'critical' | 'high' | 'medium' | 'low'
    type: string
    message: string
    line?: number
    pattern?: string
  }>
  warnings: string[]
  score: number // 0-100, higher is safer
}

/**
 * Perform static analysis on inline function code
 */
export function analyzeCode(code: string): AnalysisResult {
  const issues: AnalysisResult['issues'] = []
  const warnings: string[] = []
  let score = 100
  
  // Check for empty code
  if (!code || code.trim().length === 0) {
    issues.push({
      severity: 'critical',
      type: 'empty_code',
      message: 'Function code is empty',
    })
    return { safe: false, issues, warnings, score: 0 }
  }
  
  // Check code length (max 10KB)
  if (code.length > 10 * 1024) {
    issues.push({
      severity: 'high',
      type: 'code_too_large',
      message: 'Code exceeds maximum size of 10KB',
    })
    score -= 20
  }
  
  // Split code into lines for analysis
  const lines = code.split('\n')
  
  // 1. Check for suspicious patterns
  for (const pattern of SUSPICIOUS_PATTERNS) {
    const matches = code.match(pattern)
    if (matches) {
      const severity = getSeverityForPattern(pattern)
      
      // Find line number
      let lineNumber: number | undefined
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].match(pattern)) {
          lineNumber = i + 1
          break
        }
      }
      
      issues.push({
        severity,
        type: 'suspicious_pattern',
        message: `Detected suspicious pattern: ${pattern.source}`,
        line: lineNumber,
        pattern: matches[0],
      })
      
      score -= severity === 'critical' ? 50 : severity === 'high' ? 30 : 15
    }
  }
  
  // 2. Check for blocked module imports
  for (const module of BLOCKED_MODULES) {
    const importPattern = new RegExp(`require\\s*\\(\\s*['"\`]${module}['"\`]\\s*\\)`, 'gi')
    const dynamicImportPattern = new RegExp(`import\\s*\\(\\s*['"\`]${module}['"\`]\\s*\\)`, 'gi')
    
    if (importPattern.test(code) || dynamicImportPattern.test(code)) {
      issues.push({
        severity: 'critical',
        type: 'blocked_module',
        message: `Attempt to import blocked module: ${module}`,
      })
      score -= 50
    }
  }
  
  // 3. Check for obfuscation techniques
  const obfuscationPatterns = [
    { pattern: /\['constructor'\]/, message: 'Constructor property access (potential obfuscation)' },
    { pattern: /\[['"]constructor['"]\]/, message: 'Constructor property access (potential obfuscation)' },
    { pattern: /\.constructor\[/, message: 'Constructor bracket notation (potential obfuscation)' },
    { pattern: /String\.fromCharCode/, message: 'String.fromCharCode (potential obfuscation)' },
    { pattern: /atob\s*\(/, message: 'Base64 decoding (potential obfuscation)' },
    { pattern: /\\x[0-9a-f]{2}/i, message: 'Hex encoding (potential obfuscation)' },
    { pattern: /\\u[0-9a-f]{4}/i, message: 'Unicode encoding (potential obfuscation)' },
  ]
  
  for (const { pattern, message } of obfuscationPatterns) {
    if (pattern.test(code)) {
      issues.push({
        severity: 'high',
        type: 'obfuscation',
        message,
      })
      score -= 25
    }
  }
  
  // 4. Check for prototype pollution attempts
  const prototypePollutionPatterns = [
    /__proto__/,
    /prototype\s*\[/,
    /constructor\s*\.\s*prototype/,
  ]
  
  for (const pattern of prototypePollutionPatterns) {
    if (pattern.test(code)) {
      issues.push({
        severity: 'critical',
        type: 'prototype_pollution',
        message: 'Potential prototype pollution attempt detected',
      })
      score -= 50
    }
  }
  
  // 5. Check for excessive complexity
  const complexityScore = calculateComplexity(code)
  if (complexityScore > 50) {
    warnings.push(`High code complexity (score: ${complexityScore}). Consider simplifying.`)
    score -= 10
  }
  
  // 6. Check for infinite loop patterns
  const infiniteLoopPatterns = [
    /while\s*\(\s*true\s*\)/,
    /while\s*\(\s*1\s*\)/,
    /for\s*\(\s*;\s*;\s*\)/,
  ]
  
  for (const pattern of infiniteLoopPatterns) {
    if (pattern.test(code)) {
      issues.push({
        severity: 'high',
        type: 'infinite_loop',
        message: 'Potential infinite loop detected',
      })
      score -= 30
    }
  }
  
  // 7. Check for excessive nested callbacks (callback hell)
  const nestingLevel = getMaxNestingLevel(code)
  if (nestingLevel > 5) {
    warnings.push(`Deep nesting detected (${nestingLevel} levels). This may cause performance issues.`)
  }
  
  // 8. Check for network operations
  if (/fetch\s*\(/.test(code)) {
    warnings.push('Function makes external HTTP requests. Ensure domains are allowlisted.')
  }
  
  // 9. Check for database operations
  if (/payload\.(create|update|delete)/.test(code)) {
    warnings.push('Function performs write operations on database. Review carefully.')
  }
  
  // 10. Check for sensitive data access
  const sensitivePatterns = [
    { pattern: /password/i, message: 'References password field' },
    { pattern: /secret/i, message: 'References secret field' },
    { pattern: /token/i, message: 'References token field' },
    { pattern: /api[_-]?key/i, message: 'References API key' },
    { pattern: /private[_-]?key/i, message: 'References private key' },
  ]
  
  for (const { pattern, message } of sensitivePatterns) {
    if (pattern.test(code)) {
      warnings.push(message)
    }
  }
  
  // Determine if code is safe
  const criticalIssues = issues.filter(i => i.severity === 'critical')
  const safe = criticalIssues.length === 0 && score >= 50
  
  return {
    safe,
    issues,
    warnings,
    score: Math.max(0, score),
  }
}

/**
 * Get severity level for a suspicious pattern
 */
function getSeverityForPattern(pattern: RegExp): 'critical' | 'high' | 'medium' {
  const source = pattern.source.toLowerCase()
  
  if (
    source.includes('require') ||
    source.includes('import') ||
    source.includes('eval') ||
    source.includes('process') ||
    source.includes('child_process') ||
    source.includes('exec')
  ) {
    return 'critical'
  }
  
  if (
    source.includes('global') ||
    source.includes('__dirname') ||
    source.includes('__filename') ||
    source.includes('constructor')
  ) {
    return 'high'
  }
  
  return 'medium'
}

/**
 * Calculate cyclomatic complexity (simplified)
 */
function calculateComplexity(code: string): number {
  let complexity = 1
  
  // Count decision points
  const decisionKeywords = [
    /\bif\s*\(/g,
    /\belse\s+if\s*\(/g,
    /\bwhile\s*\(/g,
    /\bfor\s*\(/g,
    /\bcase\s+/g,
    /\bcatch\s*\(/g,
    /&&/g,
    /\|\|/g,
    /\?/g, // Ternary operator
  ]
  
  for (const pattern of decisionKeywords) {
    const matches = code.match(pattern)
    if (matches) {
      complexity += matches.length
    }
  }
  
  return complexity
}

/**
 * Calculate maximum nesting level
 */
function getMaxNestingLevel(code: string): number {
  let maxLevel = 0
  let currentLevel = 0
  
  for (const char of code) {
    if (char === '{') {
      currentLevel++
      maxLevel = Math.max(maxLevel, currentLevel)
    } else if (char === '}') {
      currentLevel--
    }
  }
  
  return maxLevel
}

/**
 * Generate a human-readable analysis report
 */
export function generateAnalysisReport(result: AnalysisResult): string {
  const lines: string[] = []
  
  lines.push('=== Code Analysis Report ===\n')
  lines.push(`Safety Score: ${result.score}/100`)
  lines.push(`Status: ${result.safe ? '✅ SAFE' : '❌ UNSAFE'}\n`)
  
  if (result.issues.length > 0) {
    lines.push('Issues Found:')
    for (const issue of result.issues) {
      const icon = issue.severity === 'critical' ? '🔴' : issue.severity === 'high' ? '🟠' : '🟡'
      lines.push(`  ${icon} [${issue.severity.toUpperCase()}] ${issue.message}`)
      if (issue.line) {
        lines.push(`     Line: ${issue.line}`)
      }
      if (issue.pattern) {
        lines.push(`     Pattern: ${issue.pattern}`)
      }
    }
    lines.push('')
  }
  
  if (result.warnings.length > 0) {
    lines.push('Warnings:')
    for (const warning of result.warnings) {
      lines.push(`  ⚠️  ${warning}`)
    }
    lines.push('')
  }
  
  if (result.safe) {
    lines.push('✅ Code passed security analysis')
  } else {
    lines.push('❌ Code failed security analysis')
    lines.push('⚠️  This code should not be executed without review')
  }
  
  return lines.join('\n')
}

/**
 * Validate code before saving to database
 */
export function validateCodeBeforeSave(code: string): { valid: boolean; message?: string } {
  const analysis = analyzeCode(code)
  
  // Block code with critical issues
  const criticalIssues = analysis.issues.filter(i => i.severity === 'critical')
  if (criticalIssues.length > 0) {
    return {
      valid: false,
      message: `Code has critical security issues:\n${criticalIssues.map(i => `- ${i.message}`).join('\n')}`,
    }
  }
  
  // Block code with very low safety score
  if (analysis.score < 30) {
    return {
      valid: false,
      message: `Code safety score too low (${analysis.score}/100). Please review and simplify the code.`,
    }
  }
  
  return { valid: true }
}
