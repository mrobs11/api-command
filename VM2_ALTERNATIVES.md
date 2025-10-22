# VM2 Deprecation - Alternative Solutions

## 🚨 Critical Issue

VM2 has been **deprecated** and contains **critical sandbox escape vulnerabilities** with no patches available:
- CVE-2023-32314 (CRITICAL)
- CVE-2023-37466 (CRITICAL)
- No fix available (patched versions: <0.0.0)

**VM2 should NOT be used in production.**

---

## 🎯 Recommended Solutions (Ranked)

### Option 1: 🏆 **DISABLE Inline Functions Entirely** (SAFEST)

**Security Level**: ⭐⭐⭐⭐⭐ HIGHEST  
**Complexity**: ⭐ LOWEST  
**Recommendation**: **STRONGLY RECOMMENDED for production**

**Implementation:**
1. Remove VM2: `pnpm remove vm2`
2. Update `src/config/sandbox.config.ts`:

```typescript
export const sandboxConfig: SandboxConfig = {
  // Disable both sandbox and unsafe execution
  enableSandbox: false,
  allowUnsafeExecution: false,
  // ... rest of config
}
```

3. Update `src/collections/Functions.ts` to prevent creating inline functions:

```typescript
hooks: {
  beforeChange: [
    async ({ data, operation }) => {
      // Block inline function creation
      if (data.implementationType === 'inline') {
        throw new Error(
          'Inline functions are disabled for security reasons. ' +
          'Please use file-based functions instead.'
        )
      }
      return data
    },
  ],
}
```

**Pros:**
- ✅ Eliminates code execution vulnerability completely
- ✅ No security risks from user-provided code
- ✅ Forces proper code review through Git
- ✅ CI/CD pipeline integration
- ✅ No additional dependencies

**Cons:**
- ❌ Less flexible than inline functions
- ❌ Requires file edits and deployments

**Best for:**
- Production environments
- Teams with established CI/CD
- Security-critical applications

---

### Option 2: **isolated-vm** (Most Secure Alternative)

**Security Level**: ⭐⭐⭐⭐ HIGH  
**Complexity**: ⭐⭐⭐⭐ HIGH  
**Recommendation**: If inline functions are absolutely required

**Implementation:**

```bash
# Remove VM2
pnpm remove vm2

# Install isolated-vm
pnpm add isolated-vm
```

**Create new file:** `src/lib/isolatedVmLoader.ts`

```typescript
import ivm from 'isolated-vm'
import type { Payload, PayloadRequest } from 'payload'

export async function executeIsolatedFunction(
  functionDoc: any,
  context: { req: PayloadRequest; res: any; payload: Payload }
) {
  // Create new isolate (separate V8 instance)
  const isolate = new ivm.Isolate({ memoryLimit: 128 })
  
  try {
    // Create context
    const context = await isolate.createContext()
    
    // Set timeout
    const timeout = functionDoc.timeout || 30000
    
    // Prepare safe data to pass into isolate
    const safeReq = {
      query: Object.fromEntries(new URL(context.req.url).searchParams),
      method: context.req.method,
    }
    
    // Transfer data into isolate
    const jail = context.global
    await jail.set('req', new ivm.ExternalCopy(safeReq).copyInto())
    
    // Prepare response collector
    let responseData: any = null
    const responseCallback = new ivm.Reference(function(data: any) {
      responseData = data
    })
    await jail.set('_sendResponse', responseCallback)
    
    // Wrap user code
    const wrappedCode = `
      const res = {
        json: (data) => _sendResponse(JSON.stringify(data))
      }
      
      ${functionDoc.inlineCode}
    `
    
    // Compile and run
    const script = await isolate.compileScript(wrappedCode)
    await script.run(context, { timeout })
    
    // Get response
    if (responseData) {
      context.res.json(JSON.parse(responseData))
    } else {
      context.res.status(500).json({ error: 'No response from function' })
    }
    
  } finally {
    // Always dispose isolate
    isolate.dispose()
  }
}
```

**Update `src/lib/dynamicFunctionLoader.ts`:**

```typescript
import { executeIsolatedFunction } from './isolatedVmLoader'

async function executeInlineCode(functionDoc: any, context: FunctionContext) {
  // Use isolated-vm instead of VM2
  await executeIsolatedFunction(functionDoc, context)
}
```

**Pros:**
- ✅ True V8 isolation (separate memory space)
- ✅ Very secure (no known sandbox escapes)
- ✅ Fine-grained control over resources
- ✅ Actively maintained

**Cons:**
- ❌ Complex to implement
- ❌ Requires native compilation (C++ addons)
- ❌ All data must be serializable (can't pass functions)
- ❌ Async operations are tricky
- ❌ Steeper learning curve

---

### Option 3: **Worker Threads + Validation** (Balanced)

**Security Level**: ⭐⭐⭐ MEDIUM  
**Complexity**: ⭐⭐⭐ MEDIUM  

**Implementation:**

```typescript
import { Worker } from 'worker_threads'

export async function executeInWorker(
  functionDoc: any,
  context: any
): Promise<void> {
  return new Promise((resolve, reject) => {
    // Create worker with user code
    const worker = new Worker(`
      const { parentPort } = require('worker_threads')
      
      parentPort.on('message', async ({ req, code }) => {
        try {
          const res = {
            json: (data) => parentPort.postMessage({ type: 'response', data })
          }
          
          // Execute user code
          const fn = new Function('req', 'res', code)
          await fn(req, res)
        } catch (error) {
          parentPort.postMessage({ type: 'error', error: error.message })
        }
      })
    `, { eval: true })
    
    // Timeout
    const timeout = setTimeout(() => {
      worker.terminate()
      reject(new Error('Function timeout'))
    }, functionDoc.timeout || 30000)
    
    // Handle response
    worker.on('message', (msg) => {
      clearTimeout(timeout)
      worker.terminate()
      
      if (msg.type === 'response') {
        context.res.json(msg.data)
        resolve()
      } else if (msg.type === 'error') {
        context.res.status(500).json({ error: msg.error })
        reject(new Error(msg.error))
      }
    })
    
    // Send data to worker
    worker.postMessage({
      req: { query: context.req.query, method: context.req.method },
      code: functionDoc.inlineCode
    })
  })
}
```

**Pros:**
- ✅ Native Node.js feature
- ✅ Thread isolation
- ✅ Can be terminated easily
- ✅ No external dependencies

**Cons:**
- ❌ Still has access to require() and Node APIs
- ❌ Not true sandbox
- ❌ Higher memory overhead
- ❌ Requires strict static analysis

**Must combine with:**
- Strict static code analysis (already implemented)
- Approval workflow (already implemented)
- Network egress filtering (firewall level)

---

### Option 4: **QuickJS (Lightweight Alternative)**

**Security Level**: ⭐⭐⭐⭐ HIGH  
**Complexity**: ⭐⭐⭐ MEDIUM  

```bash
pnpm remove vm2
pnpm add quickjs-emscripten
```

**Pros:**
- ✅ Lightweight JavaScript engine
- ✅ Good isolation
- ✅ WASM-based (runs in sandbox)

**Cons:**
- ❌ Limited ES6+ features
- ❌ No async/await support (by default)
- ❌ Performance overhead

---

## 🎯 Our Recommendation

### For Your Use Case:

**RECOMMENDED: Option 1 - Disable Inline Functions**

**Why?**
1. You're using a reverse proxy (defense in depth)
2. Your risk profile is HIGH (API command execution)
3. VM2 has critical vulnerabilities
4. isolated-vm is complex to implement correctly
5. File-based functions are already working

**Implementation Plan:**

```bash
# 1. Remove VM2
pnpm remove vm2

# 2. Keep the security analysis code (it's still useful for file-based functions)
# 3. Block inline function creation in the UI
# 4. Document that only file-based functions are allowed
```

---

## 📝 Updated Implementation Steps

### Step 1: Remove VM2
```bash
cd /Users/mroberts/Development/dev_JavaScript/personal/api-command
pnpm remove vm2
```

### Step 2: Update Sandbox Config

Edit `src/config/sandbox.config.ts`:

```typescript
export const sandboxConfig: SandboxConfig = {
  // Disable sandbox and unsafe execution
  enableSandbox: false,
  allowUnsafeExecution: false,
  
  // Keep these for reference/future use
  requireApproval: true,
  logAllExecutions: true,
  
  // Other settings remain the same
  // ...
}
```

### Step 3: Block Inline Functions

Edit `src/collections/Functions.ts`:

```typescript
hooks: {
  beforeChange: [
    async ({ data, operation, req }) => {
      // BLOCK inline functions entirely
      if (data.implementationType === 'inline') {
        throw new Error(
          'Security Policy: Inline functions are disabled. ' +
          'Please create a file-based function instead. ' +
          'See documentation for migration guide.'
        )
      }
      
      // Auto-populate template for file-based functions
      if (operation === 'create' && !data.functionPath) {
        // Provide guidance
        console.log('Creating file-based function. Add code to /src/services/')
      }
      
      return data
    },
  ],
}
```

### Step 4: Update Documentation

Add to `ADMIN_GUIDE.md`:

```markdown
## Security Update: Inline Functions Disabled

For security reasons, inline functions are no longer supported.

### Why?
VM2 sandbox has critical vulnerabilities with no fixes available.

### What to do instead?
Use file-based functions:

1. Create your function in /src/services/your-service/
2. Export the function
3. Reference it in the Functions collection
4. Deploy through your normal CI/CD pipeline

### Benefits:
- ✅ Full code review through Git
- ✅ No security vulnerabilities
- ✅ Better version control
- ✅ CI/CD integration
```

---

## 🔄 Migration Guide

### If you have existing inline functions:

1. **Export each inline function to a file:**

```bash
# Create service directory
mkdir -p src/services/migrated

# For each inline function, create a file:
# src/services/migrated/functionName.ts
```

2. **Example Migration:**

**Before (Inline):**
```javascript
// In admin panel:
const name = req.query.name
res.json({ message: `Hello ${name}` })
```

**After (File-based):**
```typescript
// src/services/migrated/helloWorld.ts
export async function helloWorld(req: any, res: any, payload: any) {
  const name = req.query.name
  res.json({ message: `Hello ${name}` })
}
```

**Update Function in Admin:**
- Implementation Type: "From File"
- Function Path: "services/migrated/helloWorld.ts"
- Export Name: "helloWorld"

3. **Deploy and test**

---

## ✅ Final Checklist

- [ ] Remove VM2: `pnpm remove vm2`
- [ ] Update `sandbox.config.ts` (disable sandbox)
- [ ] Update `Functions.ts` (block inline functions)
- [ ] Migrate existing inline functions to files
- [ ] Update documentation
- [ ] Test all functions work as file-based
- [ ] Deploy to production

---

## 📊 Security Comparison

| Solution | Security | Complexity | Flexibility | Our Rating |
|----------|----------|------------|-------------|------------|
| **Disable Inline** | ⭐⭐⭐⭐⭐ | ⭐ | ⭐⭐ | 🏆 **BEST** |
| isolated-vm | ⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐ | Consider if needed |
| Worker Threads | ⭐⭐⭐ | ⭐⭐⭐ | ⭐⭐⭐⭐ | Risky |
| VM2 | ⭐ | ⭐⭐ | ⭐⭐⭐⭐ | ❌ **DO NOT USE** |

---

## 🆘 If You MUST Use Inline Functions

**Only proceed if you have:**
- [ ] Strong business requirement
- [ ] Dedicated security team
- [ ] Penetration testing budget
- [ ] Incident response plan

**Then use isolated-vm (Option 2)** with:
- Manual code review for every function
- Strict approval workflow
- Network egress filtering
- Comprehensive monitoring
- Regular security audits

---

**Bottom Line:** For production, **disable inline functions entirely**. It's the only truly secure option.
