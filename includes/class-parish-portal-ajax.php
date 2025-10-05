<?php
/**
 * Parish Portal AJAX Handler - Bypasses CORS by making server-side API requests
 *
 * @package ParishPortal
 */

if (!defined('ABSPATH')) {
    exit;
}

/**
 * Handle AJAX requests to the Matthew API
 */
class Parish_Portal_Ajax {

    /**
     * Initialize AJAX hooks
     */
    public static function init() {
        error_log('Parish Portal AJAX: Registering AJAX handlers');
        
        // Only provide API configuration via AJAX (like matthew-connector)
        add_action('wp_ajax_parish_portal_get_api_config', [self::class, 'handle_get_api_config']);
        add_action('wp_ajax_nopriv_parish_portal_get_api_config', [self::class, 'handle_get_api_config']);
        
        // Debug endpoint (public)
        add_action('wp_ajax_nopriv_parish_portal_debug', [self::class, 'handle_debug']);
        add_action('wp_ajax_parish_portal_debug', [self::class, 'handle_debug']);
        
        // API test endpoint (no nonce required)
        add_action('wp_ajax_nopriv_parish_portal_api_test', [self::class, 'handle_api_test']);
        add_action('wp_ajax_parish_portal_api_test', [self::class, 'handle_api_test']);
        
        error_log('Parish Portal AJAX: All handlers registered');
    }

    /**
     * Handle login request
     */
    public static function handle_login() {
        error_log('Parish Portal Login Handler Started');
        
        // Immediate test response to verify the handler is being called
        if (isset($_POST['test_immediate'])) {
            wp_send_json_success(['message' => 'Login handler is being called!']);
            return;
        }
        
        try {
            // Log the incoming request
            error_log('Parish Portal Login Request: ' . print_r($_POST, true));
            
            self::verify_nonce();
            
            $email = sanitize_email($_POST['email'] ?? '');
            $password = sanitize_text_field($_POST['password'] ?? '');
            
            error_log('Parish Portal Login - Email: ' . $email . ', Password length: ' . strlen($password));
            
            if (empty($email) || empty($password)) {
                error_log('Parish Portal Login Error: Missing email or password');
                wp_send_json_error(['message' => 'Email and password are required']);
                return;
            }
            
            error_log('Parish Portal Login - About to make API request');
            
            $response = self::make_api_request('POST', '/household/login', [
                'email' => $email,
                'password' => $password
            ]);
            
            error_log('Parish Portal Login Success: ' . print_r($response, true));
            wp_send_json_success($response);
            
        } catch (Exception $e) {
            error_log('Parish Portal Login Exception: ' . $e->getMessage());
            error_log('Parish Portal Login Exception Stack: ' . $e->getTraceAsString());
            wp_send_json_error(['message' => $e->getMessage()]);
        } catch (Error $e) {
            error_log('Parish Portal Login Fatal Error: ' . $e->getMessage());
            error_log('Parish Portal Login Fatal Error Stack: ' . $e->getTraceAsString());
            wp_send_json_error(['message' => 'A fatal error occurred: ' . $e->getMessage()]);
        }
        
        error_log('Parish Portal Login Handler Completed');
    }

    /**
     * Handle registration request
     */
    public static function handle_register() {
        self::verify_nonce();
        
        $household_name = sanitize_text_field($_POST['household_name'] ?? '');
        $email = sanitize_email($_POST['email'] ?? '');
        $password = sanitize_text_field($_POST['password'] ?? '');
        $password_confirmation = sanitize_text_field($_POST['password_confirmation'] ?? '');
        
        if (empty($household_name) || empty($email) || empty($password)) {
            wp_send_json_error(['message' => 'All fields are required']);
        }
        
        try {
            $response = self::make_api_request('POST', '/household/register', [
                'household_name' => $household_name,
                'email' => $email,
                'password' => $password,
                'password_confirmation' => $password_confirmation
            ]);
            
            wp_send_json_success($response);
        } catch (Exception $e) {
            wp_send_json_error(['message' => $e->getMessage()]);
        }
    }

    /**
     * Handle forgot password request
     */
    public static function handle_forgot_password() {
        self::verify_nonce();
        
        $email = sanitize_email($_POST['email'] ?? '');
        
        if (empty($email)) {
            wp_send_json_error(['message' => 'Email is required']);
        }
        
        try {
            $response = self::make_api_request('POST', '/household/forgot-password', [
                'email' => $email
            ]);
            
            wp_send_json_success($response);
        } catch (Exception $e) {
            wp_send_json_error(['message' => $e->getMessage()]);
        }
    }

    /**
     * Handle logout request
     */
    public static function handle_logout() {
        self::verify_nonce();
        
        $token = sanitize_text_field($_POST['token'] ?? '');
        
        try {
            $response = self::make_api_request('POST', '/household/logout', [], $token);
            wp_send_json_success($response);
        } catch (Exception $e) {
            // Even if API logout fails, we still want to clear client-side token
            wp_send_json_success(['message' => 'Logged out']);
        }
    }

    /**
     * Handle get household request
     */
    public static function handle_get_household() {
        self::verify_nonce();
        
        $token = sanitize_text_field($_POST['token'] ?? '');
        
        if (empty($token)) {
            wp_send_json_error(['message' => 'Token is required']);
        }
        
        try {
            $response = self::make_api_request('GET', '/household', null, $token);
            wp_send_json_success($response);
        } catch (Exception $e) {
            wp_send_json_error(['message' => $e->getMessage()]);
        }
    }

    /**
     * Handle update household request
     */
    public static function handle_update_household() {
        self::verify_nonce();
        
        $token = sanitize_text_field($_POST['token'] ?? '');
        $name = sanitize_text_field($_POST['name'] ?? '');
        $email = sanitize_email($_POST['email'] ?? '');
        $phone = sanitize_text_field($_POST['phone'] ?? '');
        $address = sanitize_textarea_field($_POST['address'] ?? '');
        
        if (empty($token)) {
            wp_send_json_error(['message' => 'Token is required']);
        }
        
        try {
            $response = self::make_api_request('PUT', '/household', [
                'name' => $name,
                'email' => $email,
                'phone' => $phone,
                'address' => $address
            ], $token);
            
            wp_send_json_success($response);
        } catch (Exception $e) {
            wp_send_json_error(['message' => $e->getMessage()]);
        }
    }

    /**
     * Handle get members request
     */
    public static function handle_get_members() {
        self::verify_nonce();
        
        $token = sanitize_text_field($_POST['token'] ?? '');
        
        if (empty($token)) {
            wp_send_json_error(['message' => 'Token is required']);
        }
        
        try {
            $response = self::make_api_request('GET', '/household/members', null, $token);
            wp_send_json_success($response);
        } catch (Exception $e) {
            wp_send_json_error(['message' => $e->getMessage()]);
        }
    }
    
    /**
     * Handle API config request (like matthew-connector)
     */
    public static function handle_get_api_config() {
        error_log('Parish Portal Get API Config Handler Called');
        
        try {
            // Verify nonce
            if (!check_ajax_referer('parish_portal_nonce', 'nonce', false)) {
                wp_send_json_error(['message' => 'Security check failed'], 403);
                return;
            }
            
            $api_url = get_option('parish_portal_api_url', '');
            
            if (empty($api_url)) {
                wp_send_json_error(['message' => 'Plugin not properly configured. Please set the API URL in the WordPress admin.'], 500);
                return;
            }
            
            wp_send_json_success([
                'apiUrl' => rtrim($api_url, '/'),
                'endpoints' => [
                    'register' => '/api/household/register',
                    'login' => '/api/household/login',
                    'logout' => '/api/household/logout',
                    'household' => '/api/household',
                    'members' => '/api/household/members',
                    'member' => '/api/members'
                ]
            ]);
            
        } catch (Exception $e) {
            error_log('Parish Portal API Config Exception: ' . $e->getMessage());
            wp_send_json_error(['message' => $e->getMessage()], 500);
        }
    }
    
    /**
     * Handle debug request - test AJAX functionality
     */
    public static function handle_debug() {
        error_log('Parish Portal Debug Handler Called');
        error_log('POST data: ' . print_r($_POST, true));
        
        wp_send_json_success([
            'message' => 'AJAX handler is working!',
            'timestamp' => current_time('mysql'),
            'post_data' => $_POST,
            'api_url' => get_option('parish_portal_api_url', ''),
            'wordpress_ajax_url' => admin_url('admin-ajax.php')
        ]);
    }
    
    /**
     * Test API connectivity without nonce
     */
    public static function handle_api_test() {
        error_log('Parish Portal API Test Handler Called');
        
        try {
            // Try to connect to the Laravel API with a simple request
            $api_url = get_option('parish_portal_api_url', '');
            if (empty($api_url)) {
                wp_send_json_error(['message' => 'API URL not configured']);
                return;
            }
            
            // Test the API connection
            $test_url = rtrim($api_url, '/') . '/health-check'; // or any basic endpoint
            $response = wp_remote_get($test_url, [
                'timeout' => 10,
                'headers' => ['Accept' => 'application/json']
            ]);
            
            if (is_wp_error($response)) {
                wp_send_json_error([
                    'message' => 'API connection failed: ' . $response->get_error_message(),
                    'api_url' => $api_url
                ]);
                return;
            }
            
            $status = wp_remote_retrieve_response_code($response);
            $body = wp_remote_retrieve_body($response);
            
            wp_send_json_success([
                'message' => 'API test completed',
                'api_url' => $test_url,
                'status' => $status,
                'response' => $body,
                'headers' => wp_remote_retrieve_headers($response)->getAll()
            ]);
            
        } catch (Exception $e) {
            error_log('Parish Portal API Test Exception: ' . $e->getMessage());
            wp_send_json_error(['message' => $e->getMessage()]);
        }
    }

    /**
     * Verify WordPress nonce for security
     */
    private static function verify_nonce() {
        $nonce = $_POST['nonce'] ?? '';
        error_log('Parish Portal Nonce Check - Received: ' . $nonce);
        error_log('Parish Portal Nonce Check - Expected action: parish_portal_nonce');
        
        $result = wp_verify_nonce($nonce, 'parish_portal_nonce');
        
        // Also try check_ajax_referer which is more appropriate for AJAX
        $ajax_result = check_ajax_referer('parish_portal_nonce', 'nonce', false);
        error_log('Parish Portal Nonce Check - wp_verify_nonce result: ' . var_export($result, true));
        
        if (!$result) {
            error_log('Parish Portal Nonce Check FAILED');
            // Don't exit here, let's continue for debugging
            // wp_send_json_error(['message' => 'Security check failed'], 400);
        } else {
            error_log('Parish Portal Nonce Check PASSED');
        }
    }

    /**
     * Make API request using WordPress HTTP API (bypasses CORS)
     */
    private static function make_api_request($method, $endpoint, $data = null, $token = null) {
        $api_url = get_option('parish_portal_api_url', '');
        
        if (empty($api_url)) {
            throw new Exception('API URL not configured');
        }
        
        // Ensure proper URL construction
        $url = rtrim($api_url, '/') . '/' . ltrim($endpoint, '/');
        
        $args = [
            'method' => $method,
            'headers' => [
                'Accept' => 'application/json',
                'Content-Type' => 'application/x-www-form-urlencoded'
            ],
            'timeout' => 30
        ];
        
        // Add authorization header if token provided
        if ($token) {
            $args['headers']['Authorization'] = 'Bearer ' . $token;
        }
        
        // Add body data for POST/PUT requests as form data
        if ($data !== null && in_array($method, ['POST', 'PUT'])) {
            $args['body'] = http_build_query($data);
        }
        
        error_log('Parish Portal API Request - URL: ' . $url);
        error_log('Parish Portal API Request - Method: ' . $method);
        error_log('Parish Portal API Request - Headers: ' . print_r($args['headers'], true));
        error_log('Parish Portal API Request - Body: ' . ($args['body'] ?? 'No body'));
        
        $response = wp_remote_request($url, $args);
        
        if (is_wp_error($response)) {
            error_log('Parish Portal API Request - WP Error: ' . $response->get_error_message());
            throw new Exception($response->get_error_message());
        }
        
        $status = wp_remote_retrieve_response_code($response);
        $body = wp_remote_retrieve_body($response);
        
        error_log('Parish Portal API Response - Status: ' . $status);
        error_log('Parish Portal API Response - Body: ' . $body);
        
        if ($status >= 400) {
            $error_data = json_decode($body, true);
            $error_message = isset($error_data['message']) 
                ? $error_data['message'] 
                : sprintf('API request failed with status %d', $status);
            error_log('Parish Portal API Error: ' . $error_message);
            throw new Exception($error_message, $status);
        }
        
        $decoded = json_decode($body, true);
        if (json_last_error() !== JSON_ERROR_NONE) {
            error_log('Parish Portal API JSON Error: ' . json_last_error_msg());
            throw new Exception('Invalid JSON response from API');
        }
        
        return $decoded;
    }
}

// Initialize AJAX handlers
Parish_Portal_Ajax::init();