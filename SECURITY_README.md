# Security Implementation - Quick Start

## 🚨 Current Status

**BEFORE SECURITY IMPROVEMENTS**: 🔴 **HIGH RISK** - Not production ready

**AFTER IMPLEMENTATION**: 🟡 **MEDIUM-LOW RISK** - Production ready with proper configuration

---

## 📋 What's Been Added

This security implementation addresses all critical vulnerabilities identified in the security audit:

1. **Sandboxed Code Execution** - VM2-based isolation for inline functions
2. **Static Code Analysis** - Automatic detection of malicious patterns
3. **Dependency Updates** - Fixes for Next.js SSRF and other CVEs
4. **Reverse Proxy Config** - Nginx with security headers and rate limiting
5. **Network Security** - Firewall rules and egress filtering
6. **Approval Workflow** - Admin approval for inline functions
7. **Comprehensive Documentation** - Full implementation guides

---

## 🚀 Quick Start (2-Minute Setup)

### Step 1: Install Dependencies
```bash
# Update vulnerable packages
pnpm update next@latest playwright@latest

# Remove vulnerable csvtojson
pnpm remove csvtojson

# Install VM2 for sandboxing
pnpm add vm2
```

### Step 2: Configure Environment
```bash
# Copy environment template
cp .env.example .env

# Edit .env and set:
# - PAYLOAD_SECRET (generate with: openssl rand -base64 32)
# - DATABASE_URI
# - ENABLE_SANDBOX=true
# - ALLOW_UNSAFE_EXECUTION=false (in production)
# - REQUIRE_FUNCTION_APPROVAL=true (in production)
```

### Step 3: Test Sandbox
```bash
# Start dev server
pnpm dev

# The sandbox is now active!
# Test by creating an inline function in admin panel
```

---

## 📚 Documentation Index

### For Developers:
- **[IMPLEMENTATION_GUIDE.md](./IMPLEMENTATION_GUIDE.md)** - Complete step-by-step guide
- **[SECURITY_SUMMARY.md](./SECURITY_SUMMARY.md)** - Overview of all security features

### For DevOps:
- **[nginx.conf.example](./nginx.conf.example)** - Production Nginx configuration
- **[NETWORK_SECURITY.md](./NETWORK_SECURITY.md)** - Firewall, VPN, monitoring setup
- **[SECURITY_UPDATES.md](./SECURITY_UPDATES.md)** - Dependency update instructions

### For Everyone:
- **[.env.example](./.env.example)** - Environment variables reference

---

## 🔒 Key Security Features

### 1. Sandboxed Inline Functions ✅
```
User writes code → Security analysis → Sandbox execution
  - No file system access
  - No process access
  - Limited network access (allowlist)
  - Limited database access (configurable)
  - Resource limits (CPU, memory, timeout)
```

### 2. Approval Workflow ✅
```
Create function → Auto security scan → Admin approval → Execution allowed
```

### 3. Network Protection ✅
```
Internet → Firewall → Reverse Proxy → Internal App → Database
         ↓              ↓                ↓
      Block ports    Rate limit     Sandbox code
      DDoS protect   Add headers    Egress filter
```

---

## ⚙️ Configuration

### Sandbox Settings
Edit `src/config/sandbox.config.ts`:

```typescript
export const sandboxConfig = {
  // Execution limits
  timeout: 30000,              // 30 seconds max
  memoryLimitMB: 128,          // 128MB limit
  
  // Network access - add your allowed domains
  allowedFetchDomains: [
    'api.openai.com',
    'api.anthropic.com',
    // Add more here
  ],
  
  // Database access - add your allowed collections
  allowedPayloadCollections: [
    'media',
    'api-logs',
    // Add more here (NEVER: users, keys, functions)
  ],
  
  // Security settings
  requireApproval: true,       // Require admin approval
  enableSandbox: true,         // Enable VM2 sandbox
  allowUnsafeExecution: false, // Never in production!
}
```

---

## 🧪 Testing Your Security

### Test 1: Safe Code ✅
Create this inline function:
```javascript
res.json({
  message: 'Hello World',
  time: new Date().toISOString()
})
```
**Expected**: Works fine, high security score

### Test 2: Malicious Code ❌
Try this:
```javascript
const fs = require('fs')
const files = fs.readdirSync('/')
res.json({ files })
```
**Expected**: Blocked by static analysis or sandboxed (no access to fs)

### Test 3: Rate Limiting
```bash
# Run 200 requests quickly
for i in {1..200}; do curl https://your-api.com/api/test; done
```
**Expected**: Returns 429 (rate limit) after ~100 requests

---

## 🏭 Production Deployment

### Minimum Requirements (MUST DO):
1. ✅ Update all dependencies
2. ✅ Install VM2: `pnpm add vm2`
3. ✅ Set `ENABLE_SANDBOX=true`
4. ✅ Set `REQUIRE_FUNCTION_APPROVAL=true`
5. ✅ Configure reverse proxy (Nginx)
6. ✅ Enable HTTPS with valid certificate
7. ✅ Restrict admin access to VPN/specific IPs
8. ✅ Configure firewall rules

### Recommended:
9. Set up egress filtering
10. Install Fail2Ban
11. Configure monitoring/alerting
12. Set up automated backups
13. Document incident response plan

**See [IMPLEMENTATION_GUIDE.md](./IMPLEMENTATION_GUIDE.md) for detailed instructions.**

---

## 🔍 How to Check If It's Working

### 1. Sandbox is Active
Look for this in logs when executing inline functions:
```
[Sandbox] Executing function: YourFunctionName
```

### 2. Security Analysis Running
When saving a function, check console:
```javascript
Function security analysis: {
  functionName: 'test',
  score: 85,
  safe: true,
  issueCount: 0
}
```

### 3. Rate Limiting Working
After many requests:
```json
{
  "error": "Rate Limit Exceeded",
  "message": "Too many requests"
}
```

### 4. Admin Protection Working
Access `/admin` from non-whitelisted IP:
```
403 Forbidden
```

---

## 📊 Security Monitoring

### Check These Regularly:

1. **Function Security Scores**
   - Admin → Functions → Check "Security Score" column
   - Low scores (<50) need review

2. **Failed Authentications**
   - Check API logs for 401 responses
   - Use Fail2Ban to auto-block

3. **Rate Limit Violations**
   - Check for 429 responses
   - Investigate suspicious patterns

4. **Unapproved Functions**
   - Filter Functions where `approved = false`
   - Review and approve or delete

---

## 🐛 Troubleshooting

### Problem: VM2 won't install
```bash
# Try:
pnpm add vm2 --force

# Or install build tools:
sudo apt-get install build-essential python3

# Last resort: Use Node 18 or 20 LTS
nvm install 20
```

### Problem: Functions fail in sandbox
```bash
# Check logs for specific error
# Common issues:
# - Trying to use blocked modules (fs, process, etc.)
# - Accessing blocked collections (users, keys, etc.)
# - Fetching from non-allowlisted domain

# Solution: Either:
# 1. Fix the code to use allowed APIs
# 2. Add domain/collection to allowlist (carefully!)
# 3. Use file-based function instead
```

### Problem: Can't access admin panel
```bash
# If using Nginx IP restrictions:
# 1. Check your IP: curl ifconfig.me
# 2. Add your IP to nginx.conf allowlist
# 3. Reload Nginx: sudo systemctl reload nginx

# Or use VPN if configured
```

---

## 📞 Getting Help

### Before Asking for Help:
1. Read [IMPLEMENTATION_GUIDE.md](./IMPLEMENTATION_GUIDE.md)
2. Check error logs: `tail -f /var/log/nginx/api-command-error.log`
3. Run: `pnpm audit`
4. Test with simple inline function first

### Include in Your Question:
- Error messages (full stack trace)
- Environment (Node version, OS, etc.)
- Configuration (sandbox.config.ts settings)
- Steps to reproduce

---

## 🎯 Next Steps

### Development Environment:
```bash
# 1. Install dependencies
pnpm install

# 2. Copy .env
cp .env.example .env

# 3. Start dev server
pnpm dev

# 4. Test sandbox with simple function
```

### Production Environment:
```bash
# Follow IMPLEMENTATION_GUIDE.md completely!
# Don't skip steps - each one is critical

# Summary:
# 1. Update dependencies
# 2. Install VM2
# 3. Configure .env (production values)
# 4. Set up Nginx reverse proxy
# 5. Configure firewall
# 6. Test everything
# 7. Deploy
# 8. Monitor
```

---

## ✅ Success Criteria

You'll know it's working when:

1. ✅ `pnpm audit` shows no critical vulnerabilities
2. ✅ Inline functions execute with `[Sandbox]` prefix in logs
3. ✅ Functions show security scores in admin panel
4. ✅ Malicious code is detected and blocked
5. ✅ Rate limiting kicks in after many requests
6. ✅ Admin panel blocked from external IPs
7. ✅ HTTPS working with green lock icon
8. ✅ Security headers present in responses
9. ✅ Outbound connections blocked (except allowlist)
10. ✅ No unusual activity in logs

---

## 🏆 You're Done When...

- All items in "Production Deployment Checklist" are checked
- All tests in "Testing Your Security" pass
- You've documented your incident response plan
- Your team knows how to approve functions
- Monitoring and alerts are configured
- You've tested disaster recovery

**Congratulations! Your application is now production-ready! 🎉**

---

## 📈 Ongoing Maintenance

- **Weekly**: Review logs, check failed auths
- **Monthly**: Update deps, rotate keys, run audit
- **Quarterly**: Full security review, pen test

See [IMPLEMENTATION_GUIDE.md](./IMPLEMENTATION_GUIDE.md) for complete maintenance schedule.

---

## 📝 License & Support

This security implementation is provided as-is for the API Command project.

For issues or questions:
1. Check documentation first
2. Review error logs
3. Search similar issues
4. Create detailed bug report

**Remember**: Security is a journey, not a destination. Keep learning, keep improving! 🛡️
