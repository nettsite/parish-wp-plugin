# WARP.md

This file provides guidance to WARP (warp.dev) when working with code in this repository.

## Project Overview

Parish Portal is a WordPress plugin that serves as a parish registration and household management system connector. This plugin enables WordPress sites to integrate with external parish management systems for member registration and household data management.

The WordPress REST API or admin-ajax routes are not used at all.

**Plugin Details:**
- Requires WordPress 6.0+
- Requires PHP 8.2+
- Current Version: 1.4.1 (as defined in constants)
- Author: NettSite

## Architecture Overview

### Plugin Structure
- **Main Plugin File**: `parish-portal.php` - Contains plugin header, constants, and bootstrap code
- **Includes Directory**: `includes/` - Core plugin classes and functionality
  - `class-parish-portal.php` - Main plugin class with shortcode and admin functionality
  - `class-parish-portal-ajax.php` - AJAX handlers for API configuration
- **Assets Directory**: `assets/` - Frontend assets
  - `js/parish-portal.js` - Main Alpine.js component with synchronous API calls
  - `css/parish-portal.css` - Plugin styles

### Key Constants
- `PARISH_PORTAL_VERSION`: Plugin version (currently 1.4.1)
- `PARISH_PORTAL_PLUGIN_DIR`: Plugin directory path
- `PARISH_PORTAL_PLUGIN_URL`: Plugin directory URL
- `ABSPATH`: WordPress security check constant

### Current State
The plugin is fully functional with complete implementation:
- Plugin activation hook creates `parish_portal_api_url` option
- Main plugin class (`Parish_Portal`) implemented with singleton pattern
- Admin settings page for API URL configuration under Settings > Parish Portal
- WordPress Settings API integration with proper sanitization
- Frontend shortcode `[parish-portal]` with Alpine.js-powered interface
- Complete authentication flow (login, register, forgot password, logout)
- Dashboard with household management and member display
- Synchronous XMLHttpRequest-based API communication
- Reactive Alpine.js state management without async/await complexity

## Development Commands

### WordPress Development
Since this is a WordPress plugin, development requires a WordPress environment. This plugin has no build system - it uses direct Alpine.js and CSS files.

```bash
# View plugin files and structure
ls -la

# Check WordPress logs for plugin errors
tail -f /path/to/wordpress/wp-content/debug.log

# Validate PHP syntax
php -l parish-portal.php
php -l includes/class-parish-portal.php
php -l includes/class-parish-portal-ajax.php

# Check JavaScript syntax (if Node.js available)
node -c assets/js/parish-portal.js
```

### Plugin Management
```bash
# Activate plugin in WordPress (via WP-CLI if available)
wp plugin activate parish-portal

# Deactivate plugin
wp plugin deactivate parish-portal

# Check plugin status
wp plugin status parish-portal
```

### Code Standards
Following WordPress coding standards, ensure to use:
- WordPress security practices (nonces, sanitization, validation)

### Testing
```bash
# Manual testing - activate plugin in WordPress
wp plugin activate parish-portal

# Test API connectivity from WordPress admin
# Visit: /wp-admin/options-general.php?page=parish-portal-settings

# Browser console testing (use in browser developer tools)
# Test Alpine.js component
window.parishPortalComponent.debugState()

# Test emergency logout
window.parishPortalLogout()

# Validate shortcode output
# Add [parish-portal] to any WordPress page/post and test functionality
```

## Development Notes

### Implemented Features
The plugin now includes:
- Main plugin class with singleton pattern
- Admin settings page under Settings > Parish Portal
- API URL configuration with validation
- WordPress Settings API integration
- Proper security (capability checks, input sanitization)
- Visual status indicator for API configuration

### API Integration
The plugin role is purely front-end. It connects to the Laravel parish office API using synchronous XMLHttpRequest calls (no async/await). All API calls use callback patterns for simplicity and better browser compatibility.

#### API Response Formats
The Laravel API returns data in specific formats that must be handled correctly:

**Login Response:**
```json
{"success": true, "message": "Login successful", "data": {"token": "...", ...}}
```

**Household Data Response:**
```json
{"household": {"name": "...", "email": "...", "phone": "...", "address": "..."}}
```

**Members Data Response:**
```json
{"members": [{"first_name": "...", "last_name": "...", ...}, ...]}
```

#### API Authentication
- Uses Laravel Sanctum bearer tokens
- Tokens stored in localStorage as `parish_portal_token`
- Authorization header: `Bearer {token}`
- Logout API call must be made BEFORE removing token to avoid 401 errors

#### API Routes
The Laravel parish office API hosts the following routes:

```
// Authentication routes (no auth required)
Route::post('/household/register', [HouseholdAuthController::class, 'register']);
Route::post('/household/login', [HouseholdAuthController::class, 'login']);
Route::post('/household/forgot-password', [HouseholdAuthController::class, 'forgotPassword']);
Route::post('/household/reset-password', [HouseholdAuthController::class, 'resetPassword']);

// Protected routes
Route::middleware(['auth:sanctum'])->group(function () {
    // Auth routes that require authentication
    Route::post('/household/logout', [HouseholdAuthController::class, 'logout']);

    // Household routes (authenticated household from token)
    Route::get('/household', [HouseholdController::class, 'show']);
    Route::put('/household', [HouseholdController::class, 'update']);
    Route::delete('/household', [HouseholdController::class, 'destroy']);
    Route::get('/household/members', [HouseholdController::class, 'members']);

    // Member routes
    Route::get('/households/{household}/members', [MemberController::class, 'index']);
    Route::post('/household/members', [MemberController::class, 'store']);
    Route::get('/members/{member}', [MemberController::class, 'show']);
    Route::put('/members/{member}', [MemberController::class, 'update']);
    Route::delete('/members/{member}', [MemberController::class, 'destroy']);

    // Member Certificate routes
    Route::get('/members/{member}/certificates', [MemberCertificateController::class, 'index']);
    Route::get('/members/{member}/certificates/{certificateType}', [MemberCertificateController::class, 'show']);
    Route::post('/members/{member}/certificates', [MemberCertificateController::class, 'upload']);
    Route::get('/members/{member}/certificates/{certificateType}/download', [MemberCertificateController::class, 'download']);
    Route::delete('/members/{member}/certificates/{certificateType}', [MemberCertificateController::class, 'destroy']);
});
```

### Frontend JavaScript Implementation
**Key Implementation Details:**
- Uses Alpine.js for reactivity with synchronous callback patterns
- No async/await - all API calls use XMLHttpRequest with callbacks
- Reactive login state: `loggedIn` property triggers UI updates
- Token management: Check token existence vs reactive state separately
- Force reactivity: `forceUpdate()` method increments counter to trigger Alpine.js updates

**Critical API Response Handling:**
```javascript
// Household data extraction
const householdData = response.household || response.data || response;

// Members data extraction  
const membersArray = response.members || response.data || response;

// Login token extraction
const token = response.data?.token || response.token || response.data?.access_token;
```

### Troubleshooting API Issues

#### Login/Logout Problems
1. **Login shows "no token received"**: Check console logs for actual API response structure
2. **Dashboard doesn't appear after login**: Verify `loggedIn` state is set to `true` and `forceUpdate()` is called
3. **Logout doesn't hide dashboard**: Check that `loggedIn` is set to `false` immediately
4. **401 on logout**: Ensure logout API call happens BEFORE token removal

#### Data Loading Issues
1. **Household form blank**: Verify response format - look for `response.household` structure
2. **Members not loading**: Check `response.members` array format
3. **API calls failing**: Check browser console for network errors and response status codes

#### Debug Methods Available
```javascript
// Check component state
window.parishPortalComponent.debugState()

// Force UI refresh
window.parishPortalComponent.refreshComponent()

// Emergency logout with DOM manipulation
window.parishPortalComponent.emergencyLogout()
```

### Security Considerations
- Uses proper WordPress security check (`ABSPATH`)
- Should implement nonce verification for admin forms
- Sanitize all input data
- Validate API responses
- Bearer tokens stored in localStorage (consider security implications)

### WordPress Hooks
Key hooks to implement:
- `init` - Initialize plugin functionality
- `admin_menu` - Add admin pages
- `wp_enqueue_scripts` - Enqueue frontend assets
- `admin_enqueue_scripts` - Enqueue admin assets

## Repository Status
This plugin is fully implemented and functional with:
- Complete plugin architecture with proper WordPress integration
- Functional admin interface for API configuration
- Working frontend shortcode with authentication and dashboard
- Synchronous JavaScript implementation without async/await complexity
- Full integration with Laravel parish management API
- Comprehensive error handling and debugging capabilities

**Note:** The fascination with "async coding" and "await" was deliberately removed as it adds unnecessary complexity for this use case. Traditional synchronous patterns are simpler and more reliable.
