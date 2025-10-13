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
  - `js/parish-portal.js` - Main jQuery-based component with synchronous API calls
  - `js/components/member-table.js` - Dedicated MemberTable component for member display
  - `js/components/member-form.js` - Dedicated MemberForm component for member editing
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
- Frontend shortcode `[parish-portal]` with jQuery-powered interface
- Complete authentication flow (login, register, forgot password, logout)
- Dashboard with household management and member display
- Synchronous XMLHttpRequest-based API communication
- Component-based jQuery architecture with dedicated MemberTable and MemberForm components
- Enhanced member management with proper form population and state management

## Development Commands

### WordPress Development
Since this is a WordPress plugin, development requires a WordPress environment. This plugin has no build system - it uses direct jQuery components and CSS files.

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
node -c assets/js/components/member-table.js
node -c assets/js/components/member-form.js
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
# Test jQuery component
window.ParishPortal.state

# Test component instances
window.ParishPortal.memberTable
window.ParishPortal.memberForm

# Test emergency logout
window.ParishPortal.logout()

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
The plugin role is purely front-end. It connects to the Laravel parish office API using synchronous XMLHttpRequest calls (no async/await). All API calls use callback patterns for simplicity and better browser compatibility. The jQuery-based architecture provides better component separation and more predictable state management.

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
- Uses jQuery for DOM manipulation and event handling with synchronous callback patterns
- No async/await - all API calls use XMLHttpRequest with callbacks
- Component-based architecture with dedicated MemberTable and MemberForm classes
- State management: `window.ParishPortal.state` object maintains application state
- Token management: localStorage-based authentication with proper cleanup
- UI updates: Manual DOM manipulation with proper state synchronization

**Component Architecture:**
- `MemberTable`: Handles member list display, edit button events, and table updates
  - Shows simplified table with member name and edit button
  - Edit buttons styled to match WordPress admin buttons
  - Handles member data updates via `updateMember()` and `addMember()` methods
- `MemberForm`: Manages member form population, validation, and sacrament detail visibility
  - Automatically populates form fields when editing members
  - Handles sacrament detail visibility (shows/hides date and parish fields)
  - Dynamic form title and button text based on add/edit mode
  - Proper form validation and data collection
- Main `ParishPortal`: Orchestrates components and handles API communication
  - Initializes component instances in `initializeComponents()`
  - Manages component interaction and state synchronization
  - Handles API communication with proper error handling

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
2. **Dashboard doesn't appear after login**: Verify `loggedIn` state is set to `true` and `updateUI()` is called
3. **Logout doesn't hide dashboard**: Check that `loggedIn` is set to `false` immediately
4. **401 on logout**: Ensure logout API call happens BEFORE token removal

#### Member Management Issues
1. **Member table not displaying**: Check if `MemberTable` component initialized properly via `window.ParishPortal.memberTable`
2. **Edit button not working**: Verify component event handlers are bound and member data is available
3. **Form not populating on edit**: Check `MemberForm.setMemberData()` method and form field IDs
4. **Sacrament details not showing**: Ensure sacrament checkbox change events trigger visibility toggles
5. **Form title not updating**: Verify `updateMemberFormLabels()` is called when switching modes

#### Data Loading Issues
1. **Household form blank**: Verify response format - look for `response.household` structure
2. **Members not loading**: Check `response.members` array format
3. **API calls failing**: Check browser console for network errors and response status codes

#### Debug Methods Available
```javascript
// Check component state
window.ParishPortal.state

// Check member table component
window.ParishPortal.memberTable.getMembers()

// Check member form component
window.ParishPortal.memberForm.getMemberData()

// Force UI refresh
window.ParishPortal.updateUI()

// Emergency logout
window.ParishPortal.logout()

// Check dashboard loading state
window.ParishPortal.state.dashboard.loading

// Manually populate members table
window.ParishPortal.populateMembersTable()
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
- Component-based jQuery architecture with dedicated MemberTable and MemberForm classes
- Enhanced member management with proper form population and dynamic UI updates
- Synchronous JavaScript implementation without async/await complexity
- Full integration with Laravel parish management API
- Comprehensive error handling and debugging capabilities
- Graceful fallbacks from component-based to legacy methods when needed

**Recent Major Changes:**
- Migrated from Alpine.js to jQuery-based component architecture
- Implemented dedicated MemberTable component for enhanced member display
- Added MemberForm component with proper form population and sacrament detail management
- Enhanced member editing workflow with dynamic form titles and button text
- Improved button styling and user experience consistency

**Note:** The fascination with "async coding" and "await" was deliberately removed as it adds unnecessary complexity for this use case. Traditional synchronous patterns with component-based organization provide better maintainability and reliability.
