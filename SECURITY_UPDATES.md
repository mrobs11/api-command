# Security Updates Required

## 1. Update Dependencies (CRITICAL)

Run these commands to update vulnerable dependencies:

```bash
# Update Next.js (fixes SSRF and image optimization vulnerabilities)
pnpm update next@latest  # Target: >=15.4.7

# Update Playwright (fixes SSL certificate verification)
pnpm update playwright@latest playwright-core@latest @playwright/test@latest  # Target: >=1.55.1

# Remove csvtojson (prototype pollution, no fix available)
pnpm remove csvtojson
# Alternative: Use native CSV parsing or a safer library like 'papaparse'
pnpm add papaparse

# Update transitive dependencies
pnpm update
```

## 2. Install Security Dependencies

Add VM2 for sandboxed code execution:

```bash
# VM2 for secure code execution
pnpm add vm2

# Note: If VM2 installation fails or you encounter issues, consider alternatives:
# - isolated-vm (more secure but more complex)
# - Or disable inline code execution entirely
```

## 3. Verify Dependency Updates

After updating, run:

```bash
pnpm audit