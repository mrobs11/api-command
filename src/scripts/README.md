# Scripts

## installServiceDeps.ts

Automatically scans the `src/services` directory for import/require statements and installs missing npm packages.

### Features

1. **Manual Installation** - Run on-demand
2. **Post-install Hook** - Runs automatically after `pnpm install`
3. **🔥 Auto-Recovery** - Automatically installs missing dependencies when API calls fail

### Usage

**Manual run:**
```bash
pnpm run install:service-deps
```

**Automatic run:**
The script runs automatically after `pnpm install` via the `postinstall` hook.

**Auto-recovery:**
When an API endpoint fails due to a missing dependency, the system will:
1. Detect the missing package from the error
2. Scan and install all missing service dependencies
3. Automatically retry the API call once
4. Return the result or error with `autoRecoveryAttempted: true`

### How it works

1. Recursively scans all `.js` and `.ts` files in `src/services/`
2. Extracts all `import` and `require()` statements
3. Filters out:
   - Relative imports (starting with `.` or `/`)
   - Node.js built-in modules (`fs`, `path`, `http`, etc.)
   - Local aliases (`@/...`)
4. Checks which packages are missing from `package.json`
5. Installs missing packages using `pnpm add`

### Example Output

```
🔍 Scanning services directory for dependencies...

Found 18 files in services directory

Found 5 unique external packages:
  - axios
  - csvtojson
  - js-base64
  - mysql2
  - node-fetch

⚠️  Missing 2 package(s):
  - csvtojson
  - mysql2

Installing 2 missing package(s): csvtojson, mysql2
✓ Successfully installed all packages
```

### Auto-Recovery Example

When you call an API endpoint that uses a service with missing dependencies:

```bash
# First call - missing dependency
GET /api/knowi?key=xxx
⚠️  Missing dependency detected: mysql2
🔧 Attempting auto-recovery...
✓ Dependencies installed. Retrying import...
# Returns data successfully
```

The error response will include:
```json
{
  "error": "Function Import Error",
  "message": "Cannot find module 'mysql2'",
  "autoRecoveryAttempted": true
}
```

### Disabling Auto-install

If you want to disable the automatic installation on `pnpm install`, remove the `postinstall` script from `package.json`:

```json
{
  "scripts": {
    "postinstall": "pnpm run install:service-deps"  // Remove this line
  }
}
```
