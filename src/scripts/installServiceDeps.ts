#!/usr/bin/env node
/**
 * Auto-install Service Dependencies
 *
 * This script automatically scans the services directory for import/require statements,
 * identifies missing packages, and installs them.
 */

import { execSync } from 'child_process'
import { readFileSync, readdirSync, statSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// Get project root (2 levels up from scripts/)
const projectRoot = join(__dirname, '..', '..')
const servicesDir = join(projectRoot, 'src', 'services')

/**
 * Recursively find all JS/TS files in a directory
 */
function findFiles(dir: string, pattern: RegExp = /\.(js|ts)$/): string[] {
  const files: string[] = []

  try {
    const items = readdirSync(dir)

    for (const item of items) {
      const fullPath = join(dir, item)
      const stat = statSync(fullPath)

      if (stat.isDirectory()) {
        files.push(...findFiles(fullPath, pattern))
      } else if (pattern.test(item)) {
        files.push(fullPath)
      }
    }
  } catch (error) {
    console.warn(`Warning: Could not read directory ${dir}`)
  }

  return files
}

/**
 * Extract import/require statements from a file
 */
function extractImports(filePath: string): string[] {
  try {
    const content = readFileSync(filePath, 'utf-8')
    const imports: string[] = []

    // Match ES6 imports: import ... from 'package'
    const es6ImportRegex = /import\s+(?:(?:\{[^}]*\}|[^{}]*)\s+from\s+)?['"]([^'"]+)['"]/g
    let match
    while ((match = es6ImportRegex.exec(content)) !== null) {
      imports.push(match[1])
    }

    // Match CommonJS requires: require('package')
    const requireRegex = /require\s*\(\s*['"]([^'"]+)['"]\s*\)/g
    while ((match = requireRegex.exec(content)) !== null) {
      imports.push(match[1])
    }

    return imports
  } catch (error) {
    console.warn(`Warning: Could not read file ${filePath}`)
    return []
  }
}

/**
 * Filter to get only external package names (not relative imports or Node.js built-ins)
 */
function getExternalPackages(imports: string[]): Set<string> {
  const packages = new Set<string>()

  for (const imp of imports) {
    // Skip relative imports (starting with . or /)
    if (imp.startsWith('.') || imp.startsWith('/')) continue

    // Skip Node.js built-in modules
    if (imp.startsWith('node:')) continue

    // Skip common built-ins without node: prefix
    const builtins = ['fs', 'path', 'http', 'https', 'crypto', 'util', 'stream', 'events', 'buffer', 'timers', 'process']
    if (builtins.includes(imp)) continue

    // Skip local aliases (starting with @/ or similar)
    if (imp.startsWith('@/')) continue

    // Extract package name (handle scoped packages like @scope/package)
    let packageName = imp
    if (imp.startsWith('@')) {
      // Scoped package: @scope/package/subpath -> @scope/package
      const parts = imp.split('/')
      packageName = `${parts[0]}/${parts[1]}`
    } else {
      // Regular package: package/subpath -> package
      packageName = imp.split('/')[0]
    }

    packages.add(packageName)
  }

  return packages
}

/**
 * Check if packages are installed
 */
function getInstalledPackages(): Set<string> {
  try {
    const packageJson = JSON.parse(readFileSync(join(projectRoot, 'package.json'), 'utf-8'))
    const installed = new Set<string>()

    if (packageJson.dependencies) {
      Object.keys(packageJson.dependencies).forEach(pkg => installed.add(pkg))
    }
    if (packageJson.devDependencies) {
      Object.keys(packageJson.devDependencies).forEach(pkg => installed.add(pkg))
    }

    return installed
  } catch (error) {
    console.error('Error reading package.json:', error)
    return new Set()
  }
}

/**
 * Install packages using pnpm
 */
function installPackages(packages: string[], silent: boolean = false): boolean {
  if (packages.length === 0) {
    if (!silent) console.log('✓ All dependencies are already installed')
    return true
  }

  if (!silent) {
    console.log(`\nInstalling ${packages.length} missing package(s): ${packages.join(', ')}`)
  }

  try {
    execSync(`pnpm add ${packages.join(' ')}`, {
      cwd: projectRoot,
      stdio: silent ? 'pipe' : 'inherit'
    })
    if (!silent) console.log('✓ Successfully installed all packages')
    return true
  } catch (error) {
    if (!silent) console.error('✗ Error installing packages:', error)
    return false
  }
}

/**
 * Main function
 */
function main() {
  console.log('🔍 Scanning services directory for dependencies...\n')

  // Find all JS/TS files
  const files = findFiles(servicesDir)
  console.log(`Found ${files.length} files in services directory`)

  // Extract all imports
  const allImports: string[] = []
  for (const file of files) {
    const imports = extractImports(file)
    allImports.push(...imports)
  }

  // Get unique external packages
  const externalPackages = getExternalPackages(allImports)
  console.log(`\nFound ${externalPackages.size} unique external packages:`)
  externalPackages.forEach(pkg => console.log(`  - ${pkg}`))

  // Check which packages are missing
  const installed = getInstalledPackages()
  const missing = Array.from(externalPackages).filter(pkg => !installed.has(pkg))

  if (missing.length > 0) {
    console.log(`\n⚠️  Missing ${missing.length} package(s):`)
    missing.forEach(pkg => console.log(`  - ${pkg}`))

    // Install missing packages
    installPackages(missing)
  } else {
    console.log('\n✓ All dependencies are already installed')
  }
}

/**
 * Install a specific package on-demand
 * Used for auto-recovery when an API call fails due to missing dependency
 */
export async function installMissingPackage(packageName: string): Promise<boolean> {
  console.log(`🔧 Auto-recovery: Installing missing package '${packageName}'...`)

  try {
    execSync(`pnpm add ${packageName}`, {
      cwd: projectRoot,
      stdio: 'pipe'
    })
    console.log(`✓ Successfully installed ${packageName}`)
    return true
  } catch (error) {
    console.error(`✗ Failed to install ${packageName}:`, error)
    return false
  }
}

/**
 * Scan and install all missing service dependencies
 * Returns true if successful, false otherwise
 */
export function scanAndInstall(silent: boolean = false): boolean {
  if (!silent) {
    console.log('🔍 Scanning services directory for dependencies...\n')
  }

  // Find all JS/TS files
  const files = findFiles(servicesDir)
  if (!silent) {
    console.log(`Found ${files.length} files in services directory`)
  }

  // Extract all imports
  const allImports: string[] = []
  for (const file of files) {
    const imports = extractImports(file)
    allImports.push(...imports)
  }

  // Get unique external packages
  const externalPackages = getExternalPackages(allImports)
  if (!silent) {
    console.log(`\nFound ${externalPackages.size} unique external packages:`)
    externalPackages.forEach(pkg => console.log(`  - ${pkg}`))
  }

  // Check which packages are missing
  const installed = getInstalledPackages()
  const missing = Array.from(externalPackages).filter(pkg => !installed.has(pkg))

  if (missing.length > 0) {
    if (!silent) {
      console.log(`\n⚠️  Missing ${missing.length} package(s):`)
      missing.forEach(pkg => console.log(`  - ${pkg}`))
    }

    // Install missing packages
    return installPackages(missing, silent)
  } else {
    if (!silent) {
      console.log('\n✓ All dependencies are already installed')
    }
    return true
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main()
}

export { main as installServiceDeps }
