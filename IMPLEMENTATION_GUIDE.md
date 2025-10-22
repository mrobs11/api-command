# Security Implementation Guide

## Overview

This guide walks you through implementing all security improvements identified in the security audit. Follow these steps in order.

---

## Phase 1: Critical Fixes (MUST DO BEFORE PRODUCTION)

### Step 1: Update Vulnerable Dependencies

```bash
# Navigate to project directory
cd /Users/mroberts/Development/dev_JavaScript/personal/api-command

# Update Next.js (fixes SSRF and other CVEs)
pnpm update next@latest

# Update Playwright
pnpm update playwright@latest playwright-core@latest @playwright/test@latest

# Remove vulnerable csvtojson
pnpm remove csvtojson

# Optional: Add safer CSV parser if needed
pnpm add papaparse

# Update all dependencies
pnpm update

# Verify updates
pnpm audit

# Expected: Should see reduced vulnerabilities
```

### Step 2: Install Security Dependencies

```bash
# Install VM2 for sandboxed code execution
pnpm add vm2

# If VM2 installation fails (known issues on some systems):
# Alternative 1: Use isolated-vm (more complex but more secure)
# pnpm add isolated-vm

# Alternative 2: Disable inline code execution entirely
# (Set ENABLE_SANDBOX=false in sandbox.config.ts)
```

### Step 3: Configure Environment Variables

```bash
# Copy .env.example to .env
cp .env.example .env

# Edit .env and fill in required values
nano .env  # or use your preferred editor

# REQUIRED values:
# - PAYLOAD_SECRET (generate with: openssl rand -base64 32)
# - DATABASE_URI
# - NODE_ENV=production (for production)

# SECURITY settings (recommended for production):
# - ENABLE_SANDBOX=true
# - ALLOW_UNSAFE_EXECUTION=false
# - REQUIRE_FUNCTION_APPROVAL=true
```

### Step 4: Update Sandbox Configuration

Edit `src/config/sandbox.config.ts`:

```typescript
export const sandboxConfig: SandboxConfig = {
  // ... other settings ...
  
  // PRODUCTION SETTINGS:
  requireApproval: true,  // Require approval for inline functions
  enableSandbox: true,    // Enable VM2 sandbox
  allowUnsafeExecution: false,  // Never allow unsafe execution in production
  
  // Adjust allowed domains for your use case:
  allowedFetchDomains: [
    'api.openai.com',
    'api.anthropic.com',
    // Add your external APIs here
  ],
  
  // Adjust allowed collections:
  allowedPayloadCollections: [
    'media',
    'api-logs',
    'pages',
    // DO NOT include: users, keys, functions, routes
  ],
  
  // Start with read-only, enable writes only if needed:
  allowedPayloadOperations: [
    'find',
    'findByID',
    'count',
    // Uncomment if you need write access (increases risk):
    // 'create',
    // 'update',
    // 'delete',
  ],
}
```

### Step 5: Test Sandboxed Execution

```bash
# Start development server
pnpm dev

# Access admin panel
# http://localhost:3000/admin

# Create a test inline function:
# 1. Navigate to Functions
# 2. Create New
# 3. Name: "Test Sandbox"
# 4. Implementation Type: Inline Code
# 5. Code:
```

```javascript
try {
  res.json({
    message: 'Sandbox test successful',
    query: req.query,
    time: new Date().toISOString()
  })
} catch (error) {
  res.status(500).json({ error: error.message })
}
```

```bash
# 6. Save
# 7. Check console for security analysis results
# 8. Set "Approved" to true (if in development)
# 9. Create a route pointing to this function
# 10. Test the endpoint

# Expected: Function should execute in sandbox
# Look for log: "[Sandbox] Executing function: Test Sandbox"
```

### Step 6: Test Security Analysis

Create a function with suspicious code to test detection:

```javascript
// This should be BLOCKED by static analysis
const fs = require('fs')
const files = fs.readdirSync('/')
res.json({ files })
```

Expected results:
- ✅ Static analysis detects `require` pattern
- ✅ Security score should be low (< 50)
- ✅ Critical issues logged
- ✅ Function save may be blocked (depending on config)

---

## Phase 2: API Security Fixes

### Step 7: Remove API Keys from Query Strings

Update all API documentation to use headers:

**Before (INSECURE):**
```bash
curl "https://api.yourdomain.com/api/data?key=abc123"
```

**After (SECURE):**
```bash
curl -H "X-API-Key: abc123" "https://api.yourdomain.com/api/data"
```

### Step 8: Hash API Keys in Database

**TODO for future enhancement:**
Currently API keys are stored in plaintext. Implement hashing:

```typescript
// Example implementation (not yet in codebase):
import bcrypt from 'bcrypt'

// When creating key:
const hashedKey = await bcrypt.hash(apiKeyValue, 10)
// Store hashedKey in database

// When validating:
const isValid = await bcrypt.compare(providedKey, storedHashedKey)
```

For now: Treat API keys as sensitive and rotate regularly.

### Step 9: Add Next.js Security Headers

Edit `next.config.mjs`:

```javascript
import { withPayload } from '@payloadcms/next/withPayload'

/** @type {import('next').NextConfig} */
const nextConfig = {
  webpack: (webpackConfig) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }
    return webpackConfig
  },
  
  // Add security headers
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
        ],
      },
      {
        source: '/:path*',
        headers: [
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains; preload',
          },
        ],
        // Only in production with HTTPS
        has: [
          {
            type: 'header',
            key: 'x-forwarded-proto',
            value: 'https',
          },
        ],
      },
    ]
  },
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
```

---

## Phase 3: Reverse Proxy Setup

### Step 10: Install and Configure Nginx

```bash
# On your external-facing server

# Install Nginx
sudo apt-get update
sudo apt-get install nginx

# Install Certbot for SSL
sudo apt-get install certbot python3-certbot-nginx

# Copy the example config
# From this repo: nginx.conf.example
sudo cp nginx.conf.example /etc/nginx/sites-available/api-command

# Edit the config
sudo nano /etc/nginx/sites-available/api-command

# IMPORTANT: Change these values:
# - server_name: your actual domain
# - SSL certificate paths
# - IP whitelists for /admin
# - Upstream backend address

# Test configuration
sudo nginx -t

# Enable the site
sudo ln -s /etc/nginx/sites-available/api-command /etc/nginx/sites-enabled/

# Get SSL certificate
sudo certbot --nginx -d api.yourdomain.com

# Reload Nginx
sudo systemctl reload nginx

# Enable on boot
sudo systemctl enable nginx
```

### Step 11: Configure Your Application Server

```bash
# On the internal server running API Command

# Ensure Next.js only listens on localhost
# In package.json scripts or .env:
PORT=3000
HOST=127.0.0.1

# Or start with:
next start -H 127.0.0.1 -p 3000

# This prevents direct external access
```

---

## Phase 4: Network Security

### Step 12: Configure Firewall

```bash
# On API Command server

# Save the firewall script from NETWORK_SECURITY.md
nano /etc/iptables/api-command-rules.sh

# Make it executable
chmod +x /etc/iptables/api-command-rules.sh

# Edit to match your network:
# - Reverse proxy IP
# - Your management IP for SSH
# - Allowed external domains

# Apply rules
sudo /etc/iptables/api-command-rules.sh

# Make persistent
sudo apt-get install iptables-persistent
sudo iptables-save > /etc/iptables/rules.v4
```

### Step 13: Set Up VPN for Admin Access (Optional but Recommended)

```bash
# Install WireGuard
sudo apt-get install wireguard

# Generate server keys
wg genkey | sudo tee /etc/wireguard/privatekey | wg pubkey | sudo tee /etc/wireguard/publickey

# Create config (see NETWORK_SECURITY.md for full config)
sudo nano /etc/wireguard/wg0.conf

# Start VPN
sudo systemctl enable wg-quick@wg0
sudo systemctl start wg-quick@wg0

# Update Nginx to allow VPN IPs for /admin
```

---

## Phase 5: Monitoring & Logging

### Step 14: Set Up Fail2Ban

```bash
# Install
sudo apt-get install fail2ban

# Configure (see NETWORK_SECURITY.md for full config)
sudo nano /etc/fail2ban/jail.local

# Start
sudo systemctl enable fail2ban
sudo systemctl start fail2ban

# Check status
sudo fail2ban-client status
```

### Step 15: Set Up Log Monitoring

```bash
# Install logwatch
sudo apt-get install logwatch

# Configure daily email reports
sudo nano /etc/cron.daily/00logwatch

# Test
sudo logwatch --detail high --service all --range today
```

---

## Phase 6: Testing & Validation

### Step 16: Security Testing Checklist

```bash
# 1. Test sandbox execution
# - Create inline function with safe code → Should work
# - Create inline function with require('fs') → Should be blocked or sandboxed
# - Check logs for security analysis results

# 2. Test rate limiting
for i in {1..200}; do curl -H "X-API-Key: test-key" https://api.yourdomain.com/api/test; done
# Expected: Should start returning 429 after rate limit hit

# 3. Test admin access restriction
curl https://api.yourdomain.com/admin
# Expected: 403 if not from allowed IP

# 4. Test API key in query string (should fail if Nginx configured)
curl "https://api.yourdomain.com/api/test?key=abc123"
# Expected: 400 error

# 5. Test API key in header (should work)
curl -H "X-API-Key: valid-key" https://api.yourdomain.com/api/test
# Expected: 200 OK

# 6. Test egress filtering (from inside server)
ssh into server
curl https://google.com
# Expected: Should fail (not in allowlist)

curl https://api.openai.com
# Expected: Should succeed (if in allowlist)

# 7. Port scan from external IP
nmap -sV your-server-ip
# Expected: Only 22, 80, 443 open (or even less if using VPN)

# 8. Test SSL configuration
testssl.sh https://api.yourdomain.com
# Or use: https://www.ssllabs.com/ssltest/

# 9. Test security headers
curl -I https://api.yourdomain.com
# Expected: See X-Frame-Options, X-Content-Type-Options, etc.

# 10. Test 2FA
# - Log into admin
# - Enable 2FA
# - Log out
# - Log in again → Should require 2FA code
```

---

## Phase 7: Production Deployment

### Step 17: Pre-Production Checklist

- [ ] All dependencies updated (no critical CVEs)
- [ ] VM2 installed and working
- [ ] .env file configured with production values
- [ ] ENABLE_SANDBOX=true
- [ ] ALLOW_UNSAFE_EXECUTION=false
- [ ] REQUIRE_FUNCTION_APPROVAL=true
- [ ] Security headers configured in next.config.mjs
- [ ] Nginx reverse proxy configured and tested
- [ ] SSL certificate installed and auto-renewal configured
- [ ] Firewall rules applied and tested
- [ ] Admin access restricted to VPN/specific IPs
- [ ] API keys use headers, not query strings
- [ ] Fail2Ban configured
- [ ] Monitoring and alerting set up
- [ ] Backups configured
- [ ] Incident response plan documented

### Step 18: Deploy

```bash
# Build for production
pnpm build

# Test production build locally
pnpm start

# If all tests pass, deploy to server

# On server:
git pull origin main
pnpm install
pnpm build
pm2 restart api-command  # Or your process manager

# Monitor logs
pm2 logs api-command
tail -f /var/log/nginx/api-command-error.log
```

### Step 19: Post-Deployment Verification

```bash
# 1. Check application is running
curl https://api.yourdomain.com/health

# 2. Check admin panel (from allowed IP/VPN)
# Visit: https://api.yourdomain.com/admin

# 3. Test API endpoints
curl -H "X-API-Key: test-key" https://api.yourdomain.com/api/test

# 4. Monitor logs for errors
tail -f /var/log/nginx/api-command-access.log
tail -f /var/log/nginx/api-command-error.log

# 5. Check fail2ban is working
sudo fail2ban-client status nginx-limit-req

# 6. Verify SSL
curl -I https://api.yourdomain.com | grep -i strict-transport
```

---

## Ongoing Maintenance

### Weekly:
- [ ] Review security logs
- [ ] Check for failed login attempts
- [ ] Review API usage patterns

### Monthly:
- [ ] Update dependencies (`pnpm update`)
- [ ] Run security audit (`pnpm audit`)
- [ ] Review and rotate API keys
- [ ] Check disk space and logs
- [ ] Test backup restoration

### Quarterly:
- [ ] Full security review
- [ ] Penetration testing (if applicable)
- [ ] Review and update firewall rules
- [ ] Review user access and permissions
- [ ] Update incident response plan

---

## Troubleshooting

### VM2 Installation Issues

If VM2 fails to install:

```bash
# Try installing build tools
sudo apt-get install build-essential python3

# Or use Node.js with native modules support
nvm install 20  # Use Node 20 LTS

# If still failing, use alternative approach:
# Disable sandbox temporarily (ONLY in development):
# src/config/sandbox.config.ts:
# enableSandbox: false
# allowUnsafeExecution: true  # ONLY in development!
```

### Sandbox Execution Errors

If functions fail in sandbox:

1. Check logs for specific error
2. Verify VM2 is installed: `pnpm list vm2`
3. Check sandbox config is correct
4. Test with simple function first
5. Review security analysis for code issues

### Nginx Configuration Issues

```bash
# Test configuration
sudo nginx -t

# Check syntax errors
# Common issues:
# - Missing semicolons
# - Incorrect SSL certificate paths
# - Upstream server not running
# - Port conflicts

# View error log
sudo tail -f /var/log/nginx/error.log
```

---

## Support & Resources

- **VM2 Documentation**: https://github.com/patriksimek/vm2
- **Nginx Security**: https://nginx.org/en/docs/http/ngx_http_ssl_module.html
- **PayloadCMS Security**: https://payloadcms.com/docs/security
- **OWASP Top 10**: https://owasp.org/www-project-top-ten/

---

## Summary

You've now implemented:

✅ Sandboxed inline code execution with VM2
✅ Static code analysis for security
✅ Updated all vulnerable dependencies  
✅ Reverse proxy with Nginx
✅ Network security with firewall rules
✅ Monitoring and intrusion detection
✅ Security headers and SSL/TLS
✅ Rate limiting and DDoS protection

**Your application is now significantly more secure for production use.**

Remember: Security is an ongoing process, not a one-time fix. Keep dependencies updated, monitor logs, and stay informed about new vulnerabilities.
