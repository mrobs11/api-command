# Two-Factor Authentication Setup Guide

Two-factor authentication (2FA) has been integrated into the admin login and user settings.

## Overview

The 2FA implementation uses Time-based One-Time Passwords (TOTP) compatible with standard authenticator apps like:
- Google Authenticator
- Authy
- 1Password
- Microsoft Authenticator

## Admin Login with 2FA

The login page now supports two-factor authentication:

### Login Flow

1. **Navigate to `/admin`**
2. **Enter your email and password** and click "Sign In"
3. **If 2FA is enabled** for your account:
   - The page will switch to a 2FA code entry screen
   - Enter the 6-digit code from your authenticator app
   - Click "Sign In" to complete authentication
4. **If 2FA is not enabled**:
   - You'll be logged in immediately after entering valid credentials

### Features

- **Two-step process**: Email/password first, then 2FA code if enabled
- **Clean UI**: Modern, centered login form with clear error messages
- **Back button**: Return to email/password entry if needed
- **Auto-formatting**: 2FA code input accepts only 6 digits
- **Real-time validation**: Submit button disabled until code is complete

## Setting Up 2FA

### In the Admin Panel

1. **Login to `/admin`**
2. **Navigate to your user account**:
   - Click on "Users" in the sidebar
   - Click on your user account (or go to `/admin/collections/users/<your-user-id>`)
3. **Scroll to the "Two-Factor Authentication" section**

### Enable 2FA

1. Click **"Enable Two-Factor Authentication"**
2. **Follow the 4-step setup wizard**:

   **Step 1: Scan QR Code**
   - Open your authenticator app
   - Scan the displayed QR code

   **Step 2: Or Enter Secret Manually**
   - If you can't scan, copy the secret key
   - Manually enter it in your authenticator app

   **Step 3: Save Backup Codes**
   - Download the 8 backup codes
   - Store them securely (each code can only be used once)

   **Step 4: Verify Setup**
   - Enter the 6-digit code from your authenticator app
   - Click "Enable"
   - Refresh the page to see updated status

### Disable 2FA

1. Navigate to your user account page
2. In the "Two-Factor Authentication" section (showing "Enabled")
3. Scroll to "Disable Two-Factor Authentication"
4. Enter a current 6-digit code from your authenticator app
5. Click "Disable 2FA"
6. Refresh the page to confirm

## API Endpoints

### 1. Login with 2FA
**POST** `/api/users/login`

**Body:**
```json
{
  "email": "user@example.com",
  "password": "yourpassword",
  "token": "123456"  // Optional, required if 2FA is enabled
}
```

**Response:**
- Success: User object and session token
- 2FA Required: Error with message `2FA_REQUIRED`
- Invalid Token: Error with message `INVALID_2FA_TOKEN`

### 2. Setup 2FA
**POST** `/api/two-factor/setup`

Generates a new 2FA secret and QR code for the authenticated user.

**Response:**
```json
{
  "qrCode": "data:image/png;base64,...",
  "secret": "JBSWY3DPEHPK3PXP",
  "backupCodes": ["ABC123", "DEF456", ...]
}
```

### 3. Enable 2FA
**POST** `/api/two-factor/enable`

**Body:**
```json
{
  "token": "123456"
}
```

### 4. Disable 2FA
**POST** `/api/two-factor/disable`

**Body:**
```json
{
  "token": "123456"
}
```

### 5. Verify 2FA Token
**POST** `/api/two-factor/verify`

**Body:**
```json
{
  "email": "user@example.com",
  "token": "123456"
}
```

## Login Examples

### Standard Login (No 2FA)
```bash
curl -X POST http://localhost:3000/api/users/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "yourpassword"
  }'
```

### Login with 2FA
```bash
curl -X POST http://localhost:3000/api/users/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "yourpassword",
    "token": "123456"
  }'
```

## Database Schema

The `users` collection includes:

- `twoFactorEnabled` (boolean): Indicates if 2FA is enabled (read-only in admin UI)
- `twoFactorSecret` (string): Stores the TOTP secret (hidden from admin UI and API)
- `twoFactorSetup` (UI field): Custom component for 2FA management interface

## Security Notes

- ✅ **Secret Protection**: 2FA secret never exposed in API responses (except during initial setup)
- ✅ **Time Tolerance**: Tokens valid for ±30 seconds to account for time drift
- ✅ **Backup Codes**: Should be stored securely for account recovery
- ✅ **HTTPS Required**: Always use HTTPS in production
- ✅ **Session Security**: Login uses secure session cookies
- ✅ **Custom Login View**: Custom login component with 2FA support

## Authentication Flow

```
User enters email/password
         ↓
    Valid credentials?
         ↓ Yes
    2FA enabled for user?
         ↓ Yes
    Show 2FA code input
         ↓
    User enters 6-digit code
         ↓
    Verify TOTP token
         ↓
    Valid token?
         ↓ Yes
    Grant access + create session
```

## Troubleshooting

**"2FA_REQUIRED" error:**
- This means 2FA is enabled for your account
- You need to provide the `token` field with your 6-digit code

**"Invalid verification token" error:**
- Ensure your device's time is synchronized (TOTP relies on accurate time)
- The token changes every 30 seconds
- Try the next token if the current one expires

**Lost access to authenticator app:**
- Use one of your backup codes (if you saved them)
- Contact an administrator to disable 2FA manually via database

**QR code won't scan:**
- Try manually entering the secret code
- Ensure good lighting and hold camera steady

**Need to refresh after enabling/disabling:**
- The user edit page must be refreshed to show updated 2FA status
- This is because status is loaded from database on page load

## File Structure

```
src/
├── components/
│   ├── TwoFactorField.tsx          # 2FA UI for user edit page
│   └── LoginWithTwoFactor.tsx      # Custom login page with 2FA
├── app/(payload)/admin/
│   └── TwoFactorField.css          # Styles for 2FA component
├── app/(payload)/api/two-factor/
│   ├── setup/route.ts              # Generate QR code and secret
│   ├── enable/route.ts             # Enable 2FA with verification
│   ├── disable/route.ts            # Disable 2FA with verification
│   └── verify/route.ts             # Verify tokens
├── lib/
│   └── twoFactor.ts                # TOTP utilities (generate/verify)
├── collections/
│   └── Users.ts                    # Users collection with 2FA
└── payload.config.ts               # Payload config with custom login
```

## Testing the Flow

1. **Setup 2FA**:
   - Login to admin (without 2FA initially)
   - Go to Users → Your account
   - Enable 2FA and scan QR code
   - Verify with a code

2. **Test Login**:
   - Logout
   - Login with email/password
   - Should see 2FA code prompt
   - Enter code from authenticator app
   - Should successfully login

3. **Test Invalid Code**:
   - Try logging in with wrong code
   - Should see error message
   - Click "Back" to re-enter credentials
