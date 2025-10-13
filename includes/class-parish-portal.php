<?php
/**
 * Main Parish Portal Plugin Class
 *
 * @package ParishPortal
 */

if (!defined('ABSPATH')) {
    exit;
}

/**
 * Main Parish Portal class
 */
class Parish_Portal {

    /**
     * Single instance of the plugin
     *
     * @var Parish_Portal
     */
    private static $instance = null;

    /**
     * Get instance of the plugin
     *
     * @return Parish_Portal
     */
    public static function get_instance() {
        if (null === self::$instance) {
            self::$instance = new self();
        }
        return self::$instance;
    }

    /**
     * Constructor
     */
    private function __construct() {
        $this->init_hooks();
    }

    /**
     * Initialize WordPress hooks
     */
    private function init_hooks() {
        add_action('admin_menu', array($this, 'add_admin_menu'));
        add_action('admin_init', array($this, 'admin_init'));
        add_action('wp_enqueue_scripts', array($this, 'frontend_enqueue_scripts'));
        add_action('wp_enqueue_scripts', array($this, 'enqueue_styles'));
        add_shortcode('parish-portal', array($this, 'parish_portal_shortcode'));
    }

    /**
     * Add admin menu item
     */
    public function add_admin_menu() {
        add_options_page(
            __('Parish Portal Settings', 'parish-portal'),
            __('Parish Portal', 'parish-portal'),
            'manage_options',
            'parish-portal-settings',
            array($this, 'admin_page_html')
        );
    }

    /**
     * Initialize admin settings
     */
    public function admin_init() {
        // Register settings
        register_setting(
            'parish_portal_settings',
            'parish_portal_api_url',
            array(
                'type' => 'string',
                'sanitize_callback' => array($this, 'sanitize_api_url'),
                'default' => ''
            )
        );
        
        register_setting(
            'parish_portal_settings',
            'parish_portal_welcome_message',
            array(
                'type' => 'string',
                'sanitize_callback' => 'sanitize_text_field',
                'default' => PARISH_PORTAL_DEFAULT_WELCOME_MESSAGE
            )
        );

        // Add settings section
        add_settings_section(
            'parish_portal_api_section',
            __('API Configuration', 'parish-portal'),
            array($this, 'api_section_callback'),
            'parish_portal_settings'
        );

        // Add API URL field
        add_settings_field(
            'parish_portal_api_url',
            __('API URL', 'parish-portal'),
            array($this, 'api_url_field_callback'),
            'parish_portal_settings',
            'parish_portal_api_section'
        );
        
        // Add welcome message field
        add_settings_field(
            'parish_portal_welcome_message',
            __('Welcome Message', 'parish-portal'),
            array($this, 'welcome_message_field_callback'),
            'parish_portal_settings',
            'parish_portal_api_section'
        );
    }

    /**
     * Sanitize API URL input
     *
     * @param string $input The input value
     * @return string Sanitized URL
     */
    public function sanitize_api_url($input) {
        $sanitized = sanitize_url($input);
        
        // Validate URL format
        if (!empty($sanitized) && !filter_var($sanitized, FILTER_VALIDATE_URL)) {
            add_settings_error(
                'parish_portal_api_url',
                'invalid_url',
                __('Please enter a valid URL.', 'parish-portal')
            );
            return get_option('parish_portal_api_url', '');
        }

        return $sanitized;
    }

    /**
     * Get configured API URL
     *
     * @return string API URL
     */
    private function get_api_url() {
        return get_option('parish_portal_api_url', '');
    }


    /**
     * API section description
     */
    public function api_section_callback() {
        echo '<p>' . __('Configure the API connection for the parish management system.', 'parish-portal') . '</p>';
    }

    /**
     * API URL field callback
     */
    public function api_url_field_callback() {
        $api_url = get_option('parish_portal_api_url', '');
        printf(
            '<input type="url" id="parish_portal_api_url" name="parish_portal_api_url" value="%s" class="regular-text" placeholder="https://your-domain.com" />',
            esc_attr($api_url)
        );
        echo '<p class="description">' . __('Enter the base URL of your Laravel application (without /api). Example: https://your-domain.com', 'parish-portal') . '</p>';
    }

    /**
     * Welcome message field callback
     */
    public function welcome_message_field_callback() {
        $welcome_message = get_option('parish_portal_welcome_message', PARISH_PORTAL_DEFAULT_WELCOME_MESSAGE);
        printf(
            '<input type="text" id="parish_portal_welcome_message" name="parish_portal_welcome_message" value="%s" class="large-text" placeholder="%s" />',
            esc_attr($welcome_message),
            esc_attr(PARISH_PORTAL_DEFAULT_WELCOME_MESSAGE)
        );
        echo '<p class="description">' . __('Message displayed to users after successful registration. This message appears briefly before they are taken to their dashboard.', 'parish-portal') . '</p>';
    }

    /**
     * Admin page HTML
     */
    public function admin_page_html() {
        // Check user capabilities
        if (!current_user_can('manage_options')) {
            return;
        }

        // Add settings error messages
        settings_errors('parish_portal_messages');
        ?>
        <div class="wrap">
            <h1><?php echo esc_html(get_admin_page_title()); ?></h1>
            
            <form action="options.php" method="post">
                <?php
                settings_fields('parish_portal_settings');
                do_settings_sections('parish_portal_settings');
                submit_button(__('Save Settings', 'parish-portal'));
                ?>
            </form>

            <div class="parish-portal-info">
                <h2><?php _e('API Status', 'parish-portal'); ?></h2>
                <?php $this->display_api_status(); ?>
            </div>

            <div class="parish-portal-info">
                <h2><?php _e('Shortcode Usage', 'parish-portal'); ?></h2>
                <?php $this->display_shortcode_instructions(); ?>
            </div>
        </div>
        <?php
    }

    /**
     * Display API connection status
     */
    private function display_api_status() {
        $api_url = get_option('parish_portal_api_url', '');
        
        if (empty($api_url)) {
            echo '<p class="notice notice-warning inline">';
            echo '<span class="dashicons dashicons-warning" style="color: #f56e28;"></span> ';
            echo __('API URL not configured. Please enter your parish management API URL above.', 'parish-portal');
            echo '</p>';
        } else {
            echo '<p class="notice notice-info inline">';
            echo '<span class="dashicons dashicons-info" style="color: #00a0d2;"></span> ';
            printf(__('API URL configured: %s', 'parish-portal'), '<code>' . esc_html($api_url) . '</code>');
            echo '</p>';
            echo '<p><em>' . __('Note: This plugin does not automatically test the connection. Please ensure your API URL is correct.', 'parish-portal') . '</em></p>';
        }
    }

    /**
     * Display shortcode usage instructions
     */
    private function display_shortcode_instructions() {
        ?>
        <p><?php _e('Use the Parish Portal shortcode to embed parish registration and login functionality on any page or post. The shortcode displays a tabbed interface with Login, Register, and Forgot Password forms.', 'parish-portal'); ?></p>
        
        <h4><?php _e('Usage', 'parish-portal'); ?></h4>
        <table class="form-table parish-portal-shortcode-table">
            <tbody>
                <tr>
                    <th scope="row"><?php _e('Parish Portal Interface', 'parish-portal'); ?></th>
                    <td>
                        <code>[parish-portal]</code>
                        <p class="description"><?php _e('Displays a tabbed interface with Login, Register, and Forgot Password forms', 'parish-portal'); ?></p>
                    </td>
                </tr>
                <tr>
                    <th scope="row"><?php _e('With Custom CSS Class', 'parish-portal'); ?></th>
                    <td>
                        <code>[parish-portal class="my-custom-class"]</code>
                        <p class="description"><?php _e('Add custom CSS classes for additional styling', 'parish-portal'); ?></p>
                    </td>
                </tr>
            </tbody>
        </table>
        
        <h4><?php _e('Features', 'parish-portal'); ?></h4>
        <ul>
            <li><strong><?php _e('Login Tab:', 'parish-portal'); ?></strong> <?php _e('Parish member authentication', 'parish-portal'); ?></li>
            <li><strong><?php _e('Register Tab:', 'parish-portal'); ?></strong> <?php _e('New household registration', 'parish-portal'); ?></li>
            <li><strong><?php _e('Forgot Password Tab:', 'parish-portal'); ?></strong> <?php _e('Password reset functionality', 'parish-portal'); ?></li>
        </ul>
        
        <div class="notice notice-info inline">
            <p><strong><?php _e('Note:', 'parish-portal'); ?></strong> <?php _e('The shortcode will only work properly when the API URL is configured above.', 'parish-portal'); ?></p>
        </div>
        <?php
    }

    /**
     * Enqueue frontend styles
     */
    public function enqueue_styles() {
        if ((is_page() || is_single()) && has_shortcode(get_post()->post_content, 'parish-portal')) {
            wp_enqueue_style(
                'parish-portal-style',
                PARISH_PORTAL_PLUGIN_URL . 'assets/css/parish-portal.css',
                array(),
                PARISH_PORTAL_VERSION
            );
        }
    }

    /**
     * Enqueue admin scripts and styles
     *
     * @param string $hook_suffix The current admin page
     */
    public function admin_enqueue_scripts($hook_suffix) {
        // Only load on our settings page
        if ('settings_page_parish-portal-settings' !== $hook_suffix) {
            return;
        }

        // Add some basic styling
        wp_add_inline_style('wp-admin', '
            .parish-portal-info {
                margin-top: 20px;
                padding: 20px;
                background: #fff;
                border: 1px solid #c3c4c7;
                box-shadow: 0 1px 1px rgba(0,0,0,.04);
            }
            .parish-portal-info h2 {
                margin-top: 0;
            }
            .parish-portal-info .notice {
                margin: 10px 0;
                padding: 8px 12px;
            }
            .parish-portal-info .dashicons {
                vertical-align: middle;
                margin-right: 5px;
            }
            .parish-portal-shortcode-table {
                margin: 15px 0;
            }
            .parish-portal-shortcode-table th {
                width: 200px;
                font-weight: 600;
            }
            .parish-portal-shortcode-table code {
                background: #f0f6fc;
                color: #0073aa;
                padding: 3px 6px;
                font-size: 13px;
                border-radius: 3px;
            }
        ');
    }

    /**
     * Enqueue frontend scripts and styles
     */
    public function frontend_enqueue_scripts() {
        // Only enqueue if shortcode is present on the page
        global $post;
        if (is_a($post, 'WP_Post') && has_shortcode($post->post_content, 'parish-portal')) {
            wp_enqueue_style(
                'parish-portal-frontend',
                PARISH_PORTAL_PLUGIN_URL . 'assets/css/parish-portal.css',
                array(),
                PARISH_PORTAL_VERSION
            );
            
            // Enqueue jQuery (WordPress includes it by default)
            wp_enqueue_script('jquery');
            
            // Enqueue component JavaScript files
            wp_enqueue_script(
                'parish-portal-member-form',
                PARISH_PORTAL_PLUGIN_URL . 'assets/js/components/member-form.js',
                array('jquery'),
                PARISH_PORTAL_VERSION,
                true
            );
            
            wp_enqueue_script(
                'parish-portal-member-table',
                PARISH_PORTAL_PLUGIN_URL . 'assets/js/components/member-table.js',
                array('jquery'),
                PARISH_PORTAL_VERSION,
                true
            );
            
            // Enqueue main Parish Portal JavaScript (jQuery-based)
            wp_enqueue_script(
                'parish-portal-js',
                PARISH_PORTAL_PLUGIN_URL . 'assets/js/parish-portal.js',
                array('jquery', 'parish-portal-member-form', 'parish-portal-member-table'),
                PARISH_PORTAL_VERSION,
                true
            );
            
            // Create inline script with API configuration
            $api_config = array(
                'apiUrl' => $this->get_api_url(),
                'messages' => array(
                    'loading' => __('Loading...', 'parish-portal'),
                    'error' => __('An error occurred. Please try again.', 'parish-portal'),
                    'success' => __('Success!', 'parish-portal'),
                    'loginSuccess' => __('Login successful! Redirecting...', 'parish-portal'),
                    'registerSuccess' => get_option('parish_portal_welcome_message', __(PARISH_PORTAL_DEFAULT_WELCOME_MESSAGE, 'parish-portal')),
                    'forgotPasswordSuccess' => __('Password reset link sent to your email.', 'parish-portal')
                )
            );
            
            wp_add_inline_script('parish-portal-js', 'window.parishPortalConfig = ' . wp_json_encode($api_config) . ';', 'after');
        }
    }

    /**
     * Parish Portal shortcode handler
     *
     * @param array $atts Shortcode attributes
     * @return string Shortcode output
     */
    public function parish_portal_shortcode($atts = array()) {
        // Parse shortcode attributes
        $atts = shortcode_atts(array(
            'class' => ''
        ), $atts, 'parish-portal');

        // Check if API URL is configured
        $api_url = $this->get_api_url();
        if (empty($api_url)) {
            return '<div class="parish-portal-error">' . 
                   '<p>' . __('Parish Portal is not configured. Please contact the site administrator.', 'parish-portal') . '</p>' .
                   '</div>';
        }

        // Start output buffering
        ob_start();
        
        // Generate unique ID for this shortcode instance
        $unique_id = 'parish-portal-' . wp_generate_uuid4();
        
        ?>
        <!-- Parish Portal v<?php echo PARISH_PORTAL_VERSION; ?> Generated: <?php echo time(); ?> -->
        <div id="<?php echo esc_attr($unique_id); ?>" class="parish-portal-container <?php echo esc_attr($atts['class']); ?>">
            <?php $this->render_tabbed_interface($unique_id); ?>
        </div>
        
        <!-- jQuery component CSS -->
        <style>
        /* Show login sections by default, jQuery will handle the rest */
        .parish-portal-auth-content {
            display: block;
        }
        .parish-portal-nav-logged-out {
            display: block;
        }
        
        /* Hide dashboard sections by default */
        .parish-portal-dashboard-wrapper {
            display: none;
        }
        .parish-portal-nav-logged-in {
            display: none;
        }
        
        /* Ensure visibility for active elements */
        .parish-portal-tab.active {
            font-weight: bold;
        }
        
        /* Password field wrapper styling */
        .parish-portal-password-wrapper {
            position: relative;
            display: flex;
            align-items: center;
        }
        
        .parish-portal-password-wrapper input {
            flex: 1;
            padding-right: 40px !important;
            box-sizing: border-box;
        }
        
        .parish-portal-password-toggle {
            position: absolute;
            right: 8px;
            top: 50%;
            transform: translateY(-50%);
            background: none;
            border: none;
            cursor: pointer;
            padding: 4px;
            display: flex;
            align-items: center;
            justify-content: center;
            width: 32px;
            height: 32px;
            border-radius: 3px;
            color: #666;
            z-index: 10;
        }
        
        .parish-portal-password-toggle:hover {
            background-color: #f0f0f0;
            color: #000;
        }
        
        .parish-portal-password-toggle .dashicons {
            width: 16px;
            height: 16px;
            font-size: 16px;
        }
        </style>
        
        <!-- jQuery-based Parish Portal initialization -->
        <script>
        (function() {
            console.log('Parish Portal: jQuery-based component loaded');
            
            // Simple check to confirm jQuery component is working
            setTimeout(function() {
                if (window.ParishPortal && window.ParishPortal.state) {
                    console.log('Parish Portal: jQuery component successfully initialized');
                    console.log('Component state:', {
                        loggedIn: window.ParishPortal.state.loggedIn,
                        activeTab: window.ParishPortal.state.activeTab,
                        initialized: window.ParishPortal.state.initialized
                    });
                } else {
                    console.warn('Parish Portal: jQuery component not found');
                }
            }, 500);
        })();
        </script>
        <?php
        
        return ob_get_clean();
    }

    /**
     * Render tabbed interface with login, register, and forgot password forms
     *
     * @param string $unique_id Unique container ID
     */
    private function render_tabbed_interface($unique_id) {
        ?>
        <div class="parish-portal-tabs">
            <!-- Navigation: Login/Register OR Dashboard tabs (mutually exclusive) -->
            <div class="parish-portal-nav">
                <!-- Login/Register tabs (shown when NOT logged in) -->
                <div class="parish-portal-nav-section parish-portal-nav-logged-out" style="width: 100%;">
                    <button type="button"
                            class="parish-portal-tab active" 
                            data-tab="login">
                        <span class="dashicons dashicons-admin-users"></span>
                        <?php _e('Login', 'parish-portal'); ?>
                    </button>
                    <button type="button" 
                            class="parish-portal-tab" 
                            data-tab="register">
                        <span class="dashicons dashicons-plus-alt"></span>
                        <?php _e('Register', 'parish-portal'); ?>
                    </button>
                    <button type="button" 
                            class="parish-portal-tab" 
                            data-tab="forgot-password">
                        <span class="dashicons dashicons-unlock"></span>
                        <?php _e('Forgot Password', 'parish-portal'); ?>
                    </button>
                    <button type="button" 
                            class="parish-portal-tab" 
                            data-tab="reset-password"
                            style="display: none;">
                        <span class="dashicons dashicons-admin-network"></span>
                        <?php _e('Reset Password', 'parish-portal'); ?>
                    </button>
                </div>
                
                <!-- Dashboard tabs (shown when logged in - REPLACES login/register tabs) -->
                <div class="parish-portal-nav-section parish-portal-nav-logged-in" style="width: 100%; display: none;">
                    <button type="button"
                            class="parish-portal-tab" 
                            data-tab="members">
                        <span class="dashicons dashicons-groups"></span>
                        <?php _e('Members', 'parish-portal'); ?>
                    </button>
                    <button type="button" 
                            class="parish-portal-tab" 
                            data-tab="household">
                        <span class="dashicons dashicons-admin-home"></span>
                        <?php _e('Household', 'parish-portal'); ?>
                    </button>
                    <button type="button" 
                            class="parish-portal-tab parish-portal-logout-tab" 
                            data-tab="logout">
                        <span class="dashicons dashicons-exit"></span>
                        <?php _e('Logout', 'parish-portal'); ?>
                    </button>
                </div>
            </div>
            
            <div class="parish-portal-content">
                <!-- Login/Register Content (shown when NOT logged in) -->
                <div class="parish-portal-auth-content">
                    <div class="parish-portal-tab-content active" data-tab="login">
                        <?php $this->render_login_form($unique_id); ?>
                    </div>
                    
                    <div class="parish-portal-tab-content" data-tab="register" style="display: none;">
                        <?php $this->render_register_form($unique_id); ?>
                    </div>
                    
                    <div class="parish-portal-tab-content" data-tab="forgot-password" style="display: none;">
                        <?php $this->render_forgot_password_form($unique_id); ?>
                    </div>
                    
                    <div class="parish-portal-tab-content" data-tab="reset-password" style="display: none;">
                        <?php $this->render_reset_password_form($unique_id); ?>
                    </div>
                </div>
                
                <!-- Dashboard Content (shown when logged in) -->
                <div class="parish-portal-dashboard-wrapper" style="display: none;">
                    <?php $this->render_dashboard_content($unique_id); ?>
                </div>
            </div>
            
            <!-- Messages -->
            <div class="parish-portal-messages">
                <div class="parish-portal-message" style="display: none;"></div>
            </div>
        </div>
        
        <!-- jQuery handles all interactions - no fallback needed -->
        <script>
        // Handle browser back/forward cache (bfcache) for jQuery component
        window.addEventListener('pageshow', function(e) {
            if (e.persisted && window.ParishPortal) {
                console.log('Parish Portal: Page restored from cache, checking state');
                // Re-initialize the component state from localStorage
                window.ParishPortal.init();
            }
        });
        </script>
        
        <?php
    }

    /**
     * Render login form
     *
     * @param string $unique_id Unique container ID
     */
    private function render_login_form($unique_id) {
        ?>
        <form id="parish-portal-login-form" class="parish-portal-form">
            <div class="parish-portal-field">
                <label for="parish-portal-login-email"><?php _e('Email or Cell Number', 'parish-portal'); ?></label>
                <input type="text" 
                       id="parish-portal-login-email" 
                       name="email"
                       required 
                       placeholder="<?php _e('Enter your email address or mobile number', 'parish-portal'); ?>">
            </div>
            <div class="parish-portal-field">
                <label for="parish-portal-login-password"><?php _e('Password', 'parish-portal'); ?></label>
                <div class="parish-portal-password-wrapper">
                    <input type="password" 
                           id="parish-portal-login-password" 
                           name="password"
                           required>
                    <button type="button" 
                            class="parish-portal-password-toggle"
                            title="<?php _e('Show password', 'parish-portal'); ?>">
                        <span class="dashicons dashicons-hidden"></span>
                    </button>
                </div>
            </div>
            <div class="parish-portal-field parish-portal-checkbox-field">
                <label class="parish-portal-checkbox-label">
                    <input type="checkbox" 
                           id="parish-portal-login-remember" 
                           name="rememberMe">
                    <?php _e('Remember me for 30 days', 'parish-portal'); ?>
                </label>
            </div>
            <div class="parish-portal-actions">
                <button type="submit" class="parish-portal-submit">
                    <span class="parish-portal-button-text"><?php _e('Sign In', 'parish-portal'); ?></span>
                    <span class="parish-portal-spinner" style="display: none;"></span>
                    <span class="parish-portal-loading-text" style="display: none;"><?php _e('Signing In...', 'parish-portal'); ?></span>
                </button>
            </div>
        </form>
        
        <div class="parish-portal-login-instructions">
            <p><strong><?php _e('Need help?', 'parish-portal'); ?></strong></p>
            <ul>
                <li><?php _e('If you don\'t have a password at all, you must register, using the "Register" tab.', 'parish-portal'); ?></li>
                <li><?php _e('If you had a password, and you have forgotten it, use the "Forgot Password" tab.', 'parish-portal'); ?></li>
            </ul>
        </div>
        <?php
    }

    /**
     * Render register form
     *
     * @param string $unique_id Unique container ID
     */
    private function render_register_form($unique_id) {
        ?>
        <form id="parish-portal-register-form" class="parish-portal-form">
            <?php 
            // Use new reusable member form component with household fields and authentication
            Parish_Portal_Member_Form::render($unique_id, 'register', 'parish-portal-register-form', true, true); 
            ?>
            
            <div class="parish-portal-actions">
                <button type="submit" class="parish-portal-submit">
                    <span class="parish-portal-button-text"><?php _e('Register', 'parish-portal'); ?></span>
                    <span class="parish-portal-spinner" style="display: none;"></span>
                    <span class="parish-portal-loading-text" style="display: none;"><?php _e('Registering...', 'parish-portal'); ?></span>
                </button>
            </div>
        </form>
        <?php
    }
    
    /**
     * Render reusable member form (used for both registration and member add/edit)
     *
     * @param string $unique_id Unique container ID
     * @param string $form_type Type of form: 'register', 'add', or 'edit'
     * @param string $form_model The Alpine.js model to bind to (e.g., 'forms.register' or 'memberForm')
     * @param bool $include_household Whether to include household fields
     * @param bool $include_auth Whether to include authentication fields
     */
    private function render_member_form($unique_id, $form_type = 'register', $form_model = 'forms.register', $include_household = true, $include_auth = true) {
        $is_registration = ($form_type === 'register');
        ?>
        
        <?php if ($include_household): ?>
        <!-- Household Information Section -->
        <div class="parish-portal-form-section">
            <h5 class="parish-portal-section-title"><?php _e('Household Information', 'parish-portal'); ?></h5>
            
            <div class="parish-portal-field">
                <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-household-name">
                    <?php _e('Household Name', 'parish-portal'); ?> <span class="required">*</span>
                </label>
                <input type="text" 
                       id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-household-name" 
                       name="household_name"
                       required 
                       placeholder="<?php _e('e.g., The Smith Family', 'parish-portal'); ?>">
            </div>
            
            <div class="parish-portal-field">
                <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-address"><?php _e('Address', 'parish-portal'); ?></label>
                <textarea id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-address" 
                          name="address"
                          rows="3"
                          placeholder="<?php _e('Full address including street, city, postal code', 'parish-portal'); ?>"></textarea>
            </div>
        </div>
        <?php endif; ?>
        
        <!-- Personal Information Section -->
        <div class="parish-portal-form-section">
            <h5 class="parish-portal-section-title"><?php _e('Personal Information', 'parish-portal'); ?></h5>
            
            <div class="parish-portal-field-row">
                <div class="parish-portal-field parish-portal-field-half">
                    <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-first-name">
                        <?php _e('First Name', 'parish-portal'); ?> <span class="required">*</span>
                    </label>
                    <input type="text" 
                           id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-first-name" 
                           name="first_name"
                           required>
                </div>
                
                <div class="parish-portal-field parish-portal-field-half">
                    <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-last-name">
                        <?php _e('Last Name', 'parish-portal'); ?> <span class="required">*</span>
                    </label>
                    <input type="text" 
                           id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-last-name" 
                           name="last_name"
                           required>
                </div>
            </div>
            
            <div class="parish-portal-field-row">
                <div class="parish-portal-field parish-portal-field-half">
                    <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-dob"><?php _e('Date of Birth', 'parish-portal'); ?></label>
                    <input type="date" 
                           id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-dob" 
                           name="date_of_birth">
                </div>
                
                <?php if (false): // ID Number field - set to true to enable ?>
                <div class="parish-portal-field parish-portal-field-half">
                    <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-id-number"><?php _e('ID Number', 'parish-portal'); ?></label>
                    <input type="text" 
                           id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-id-number" 
                           x-model="<?php echo $form_model; ?>.id_number" 
                           :disabled="loading">
                </div>
                <?php endif; ?>
            </div>
        </div>
        
        <!-- Contact Information Section -->
        <div class="parish-portal-form-section">
            <h5 class="parish-portal-section-title"><?php _e('Contact Information', 'parish-portal'); ?></h5>
            <?php if ($include_household): ?>
            <p class="description"><?php _e('Please provide at least one of email address or mobile number for household contact.', 'parish-portal'); ?></p>
            <?php endif; ?>
            
            <div class="parish-portal-field">
                <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-email">
                    <?php _e('Email Address', 'parish-portal'); ?>
                </label>
                <input type="email" 
                       id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-email" 
                       name="email">
                <?php if ($include_household): ?>
                <p class="description"><?php _e('This will be used for both household and member contact', 'parish-portal'); ?></p>
                <?php endif; ?>
            </div>
            
            <div class="parish-portal-field-row">
                <?php if (false): // Phone Number field - set to true to enable ?>
                <div class="parish-portal-field parish-portal-field-half">
                    <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-phone"><?php _e('Phone Number', 'parish-portal'); ?></label>
                    <input type="tel" 
                           id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-phone" 
                           x-model="<?php echo $form_model; ?>.phone" 
                           :disabled="loading">
                </div>
                <?php endif; ?>
                
                <div class="parish-portal-field <?php echo (false) ? 'parish-portal-field-half' : 'parish-portal-field-full'; ?>">
                    <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-mobile"><?php _e('Mobile Number', 'parish-portal'); ?></label>
                    <input type="tel" 
                           id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-mobile" 
                           name="mobile">
                </div>
            </div>
        </div>
        
        <!-- Professional Information Section -->
        <div class="parish-portal-form-section">
            <h5 class="parish-portal-section-title"><?php _e('Professional Information', 'parish-portal'); ?></h5>
            
            <div class="parish-portal-field">
                <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-occupation"><?php _e('Occupation', 'parish-portal'); ?></label>
                <input type="text" 
                       id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-occupation" 
                       name="occupation">
            </div>
            
            <div class="parish-portal-field">
                <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-skills"><?php _e('Skills / Talents', 'parish-portal'); ?></label>
                <textarea id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-skills" 
                          name="skills"
                          rows="3"
                          placeholder="<?php _e('e.g., Music, Teaching, Carpentry, etc.', 'parish-portal'); ?>"></textarea>
            </div>
        </div>
        
        <!-- Sacraments Section -->
        <div class="parish-portal-form-section">
            <h5 class="parish-portal-section-title"><?php _e('Sacramental Information', 'parish-portal'); ?></h5>
            
            <!-- Baptism -->
            <div class="parish-portal-sacrament-group">
                <div class="parish-portal-field">
                    <label class="parish-portal-checkbox-label">
                        <input type="checkbox" 
                               name="baptised">
                        <?php _e('Baptism', 'parish-portal'); ?>
                    </label>
                </div>
                
                <div class="parish-portal-sacrament-details" id="baptism-details" style="display: none;">
                    <div class="parish-portal-field-row">
                        <div class="parish-portal-field parish-portal-field-half">
                            <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-baptism-date"><?php _e('Date', 'parish-portal'); ?></label>
                            <input type="date" 
                                   id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-baptism-date" 
                                   name="baptism_date">
                        </div>
                        
                        <div class="parish-portal-field parish-portal-field-half">
                            <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-baptism-parish"><?php _e('Parish', 'parish-portal'); ?></label>
                            <input type="text" 
                                   id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-baptism-parish" 
                                   name="baptism_parish" 
                                   placeholder="Parish Name">
                        </div>
                    </div>
                    
                    <div class="parish-portal-field certificate-upload-section">
                        <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-baptism-certificate">
                            <?php _e('Certificate', 'parish-portal'); ?>
                        </label>
                        
                        <?php if (!$is_registration): // Only show download/remove for existing members ?>
                        <div x-show="<?php echo $form_model; ?>.baptism_certificate_exists" class="parish-portal-current-certificate">
                            <p class="certificate-status">
                                <?php _e('Current Certificate:', 'parish-portal'); ?>
                                <span x-text="<?php echo $form_model; ?>.baptism_certificate_filename || '<?php _e('Certificate', 'parish-portal'); ?>'"></span>
                            </p>
                            <div class="certificate-actions">
                                <button type="button" 
                                        class="parish-portal-cert-btn parish-portal-cert-download"
                                        @click="downloadCertificate('baptism')"
                                        :disabled="loading">
                                    <span class="dashicons dashicons-download"></span>
                                    <?php _e('Download', 'parish-portal'); ?>
                                </button>
                                <button type="button" 
                                        class="parish-portal-cert-btn parish-portal-cert-remove"
                                        @click="removeCertificate('baptism')"
                                        :disabled="loading">
                                    <span class="dashicons dashicons-trash"></span>
                                    <?php _e('Remove', 'parish-portal'); ?>
                                </button>
                            </div>
                        </div>
                        <?php endif; ?>
                        
                        <!-- Certificate uploads are only available after member is created -->
                        <div class="parish-portal-help-text">
                            <em><?php _e('Certificate uploads will be available after saving the member.', 'parish-portal'); ?></em>
                        </div>
                    </div>
                </div>
            </div>
            
            <!-- First Communion -->
            <div class="parish-portal-sacrament-group">
                <div class="parish-portal-field">
                    <label class="parish-portal-checkbox-label">
                        <input type="checkbox" 
                               name="first_communion">
                        <?php _e('First Communion', 'parish-portal'); ?>
                    </label>
                </div>
                
                <div class="parish-portal-sacrament-details" id="first-communion-details" style="display: none;">
                    <div class="parish-portal-field-row">
                        <div class="parish-portal-field parish-portal-field-half">
                            <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-first-communion-date"><?php _e('Date', 'parish-portal'); ?></label>
                            <input type="date" 
                                   id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-first-communion-date" 
                                   name="first_communion_date">
                        </div>
                        
                        <div class="parish-portal-field parish-portal-field-half">
                            <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-first-communion-parish"><?php _e('Parish', 'parish-portal'); ?></label>
                            <input type="text" 
                                   id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-first-communion-parish" 
                                   name="first_communion_parish" 
                                   placeholder="Parish Name">
                        </div>
                    </div>
                    
                    <div class="parish-portal-field certificate-upload-section">
                        <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-first-communion-certificate">
                            <?php _e('Certificate', 'parish-portal'); ?>
                        </label>
                        
                        <?php if (!$is_registration): // Only show download/remove for existing members ?>
                        <div x-show="<?php echo $form_model; ?>.first_communion_certificate_exists" class="parish-portal-current-certificate">
                            <p class="certificate-status">
                                <?php _e('Current Certificate:', 'parish-portal'); ?>
                                <span x-text="<?php echo $form_model; ?>.first_communion_certificate_filename || '<?php _e('Certificate', 'parish-portal'); ?>'"></span>
                            </p>
                            <div class="certificate-actions">
                                <button type="button" 
                                        class="parish-portal-cert-btn parish-portal-cert-download"
                                        @click="downloadCertificate('first_communion')"
                                        :disabled="loading">
                                    <span class="dashicons dashicons-download"></span>
                                    <?php _e('Download', 'parish-portal'); ?>
                                </button>
                                <button type="button" 
                                        class="parish-portal-cert-btn parish-portal-cert-remove"
                                        @click="removeCertificate('first_communion')"
                                        :disabled="loading">
                                    <span class="dashicons dashicons-trash"></span>
                                    <?php _e('Remove', 'parish-portal'); ?>
                                </button>
                            </div>
                        </div>
                        <?php endif; ?>
                        
                        <!-- Certificate uploads are only available after member is created -->
                        <div class="parish-portal-help-text">
                            <em><?php _e('Certificate uploads will be available after saving the member.', 'parish-portal'); ?></em>
                        </div>
                    </div>
                </div>
            </div>
            
            <!-- Confirmation -->
            <div class="parish-portal-sacrament-group">
                <div class="parish-portal-field">
                    <label class="parish-portal-checkbox-label">
                        <input type="checkbox" 
                               name="confirmed">
                        <?php _e('Confirmation', 'parish-portal'); ?>
                    </label>
                </div>
                
                <div class="parish-portal-sacrament-details" id="confirmation-details" style="display: none;">
                    <div class="parish-portal-field-row">
                        <div class="parish-portal-field parish-portal-field-half">
                            <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-confirmation-date"><?php _e('Date', 'parish-portal'); ?></label>
                            <input type="date" 
                                   id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-confirmation-date" 
                                   name="confirmation_date">
                        </div>
                        
                        <div class="parish-portal-field parish-portal-field-half">
                            <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-confirmation-parish"><?php _e('Parish', 'parish-portal'); ?></label>
                            <input type="text" 
                                   id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-confirmation-parish" 
                                   name="confirmation_parish" 
                                   placeholder="Parish Name">
                        </div>
                    </div>
                    
                    <div class="parish-portal-field certificate-upload-section">
                        <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-confirmation-certificate">
                            <?php _e('Certificate', 'parish-portal'); ?>
                        </label>
                        
                        <?php if (!$is_registration): // Only show download/remove for existing members ?>
                        <div x-show="<?php echo $form_model; ?>.confirmation_certificate_exists" class="parish-portal-current-certificate">
                            <p class="certificate-status">
                                <?php _e('Current Certificate:', 'parish-portal'); ?>
                                <span x-text="<?php echo $form_model; ?>.confirmation_certificate_filename || '<?php _e('Certificate', 'parish-portal'); ?>'"></span>
                            </p>
                            <div class="certificate-actions">
                                <button type="button" 
                                        class="parish-portal-cert-btn parish-portal-cert-download"
                                        @click="downloadCertificate('confirmation')"
                                        :disabled="loading">
                                    <span class="dashicons dashicons-download"></span>
                                    <?php _e('Download', 'parish-portal'); ?>
                                </button>
                                <button type="button" 
                                        class="parish-portal-cert-btn parish-portal-cert-remove"
                                        @click="removeCertificate('confirmation')"
                                        :disabled="loading">
                                    <span class="dashicons dashicons-trash"></span>
                                    <?php _e('Remove', 'parish-portal'); ?>
                                </button>
                            </div>
                        </div>
                        <?php endif; ?>
                        
                        <!-- Certificate uploads are only available after member is created -->
                        <div class="parish-portal-help-text">
                            <em><?php _e('Certificate uploads will be available after saving the member.', 'parish-portal'); ?></em>
                        </div>
                    </div>
                </div>
            </div>
            
            <!-- Marriage -->
            <div class="parish-portal-sacrament-group">
                <div class="parish-portal-field">
                    <label class="parish-portal-checkbox-label">
                        <input type="checkbox" 
                               name="married">
                        <?php _e('Marriage', 'parish-portal'); ?>
                    </label>
                </div>
                
                <div class="parish-portal-sacrament-details" id="marriage-details" style="display: none;">
                    <div class="parish-portal-field-row">
                        <div class="parish-portal-field parish-portal-field-half">
                            <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-marriage-date"><?php _e('Date', 'parish-portal'); ?></label>
                            <input type="date" 
                                   id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-marriage-date" 
                                   name="marriage_date">
                        </div>
                        
                        <div class="parish-portal-field parish-portal-field-half">
                            <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-marriage-parish"><?php _e('Parish', 'parish-portal'); ?></label>
                            <input type="text" 
                                   id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-marriage-parish" 
                                   name="marriage_parish" 
                                   placeholder="Parish Name">
                        </div>
                    </div>
                    
                    <div class="parish-portal-field certificate-upload-section">
                        <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-marriage-certificate">
                            <?php _e('Certificate', 'parish-portal'); ?>
                        </label>
                        
                        <?php if (!$is_registration): // Only show download/remove for existing members ?>
                        <div x-show="<?php echo $form_model; ?>.marriage_certificate_exists" class="parish-portal-current-certificate">
                            <p class="certificate-status">
                                <?php _e('Current Certificate:', 'parish-portal'); ?>
                                <span x-text="<?php echo $form_model; ?>.marriage_certificate_filename || '<?php _e('Certificate', 'parish-portal'); ?>'"></span>
                            </p>
                            <div class="certificate-actions">
                                <button type="button" 
                                        class="parish-portal-cert-btn parish-portal-cert-download"
                                        @click="downloadCertificate('marriage')"
                                        :disabled="loading">
                                    <span class="dashicons dashicons-download"></span>
                                    <?php _e('Download', 'parish-portal'); ?>
                                </button>
                                <button type="button" 
                                        class="parish-portal-cert-btn parish-portal-cert-remove"
                                        @click="removeCertificate('marriage')"
                                        :disabled="loading">
                                    <span class="dashicons dashicons-trash"></span>
                                    <?php _e('Remove', 'parish-portal'); ?>
                                </button>
                            </div>
                        </div>
                        <?php endif; ?>
                        
                        <!-- Certificate uploads are only available after member is created -->
                        <div class="parish-portal-help-text">
                            <em><?php _e('Certificate uploads will be available after saving the member.', 'parish-portal'); ?></em>
                        </div>
                    </div>
                </div>
            </div>
        </div>
        
        <?php if ($include_auth): ?>
        <!-- Household Authentication Section -->
        <div class="parish-portal-form-section">
            <h5 class="parish-portal-section-title"><?php _e('Household Account Security', 'parish-portal'); ?></h5>
            <p class="description"><?php _e('These credentials will be used to access your household account', 'parish-portal'); ?></p>
            
            <div class="parish-portal-field">
                <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-password">
                    <?php _e('Password', 'parish-portal'); ?> <span class="required">*</span>
                </label>
                <div class="parish-portal-password-wrapper">
                    <input type="password" 
                           id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-password" 
                           name="password"
                           required>
                    <button type="button" 
                            class="parish-portal-password-toggle"
                            title="<?php _e('Show password', 'parish-portal'); ?>">
                        <span class="dashicons dashicons-hidden"></span>
                    </button>
                </div>
            </div>
            
            <div class="parish-portal-field">
                <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-confirm-password">
                    <?php _e('Confirm Password', 'parish-portal'); ?> <span class="required">*</span>
                </label>
                <div class="parish-portal-password-wrapper">
                    <input type="password" 
                           id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-confirm-password" 
                           name="confirm_password"
                           required>
                    <button type="button" 
                            class="parish-portal-password-toggle"
                            title="<?php _e('Show password', 'parish-portal'); ?>">
                        <span class="dashicons dashicons-hidden"></span>
                    </button>
                </div>
            </div>
            
            <div class="parish-portal-field parish-portal-checkbox-field">
                <label class="parish-portal-checkbox-label">
                    <input type="checkbox" 
                           id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-terms" 
                           name="terms_accepted"
                           required>
                    <?php _e('I accept the terms and conditions', 'parish-portal'); ?> <span class="required">*</span>
                </label>
            </div>
        </div>
        <?php endif; ?>
        
        <?php
    }
    
    /**
     * Render forgot password form
     *
     * @param string $unique_id Unique container ID
     */
    private function render_forgot_password_form($unique_id) {
        ?>
        <div class="parish-portal-forgot-password-info">
            <div class="parish-portal-info-box parish-portal-info-warning">
                <p><strong><?php _e('Mobile-Only Users:', 'parish-portal'); ?></strong></p>
                <p><?php _e('If you registered using only a mobile phone number (no email address), please contact the parish office directly for password recovery assistance. We cannot send password reset links to mobile numbers at this time.', 'parish-portal'); ?></p>
            </div>
        </div>
        
        <form id="parish-portal-forgot-password-form" class="parish-portal-form">
            <div class="parish-portal-field">
                <label for="<?php echo esc_attr($unique_id); ?>-forgot-email"><?php _e('Email Address', 'parish-portal'); ?></label>
                <input type="email" 
                       id="<?php echo esc_attr($unique_id); ?>-forgot-email" 
                       name="email"
                       required>
                <p class="description"><?php _e('Enter your email address and we\'ll send you a password reset link.', 'parish-portal'); ?></p>
            </div>
            <div class="parish-portal-actions">
                <button type="submit" class="parish-portal-submit">
                    <span class="parish-portal-button-text"><?php _e('Send Reset Link', 'parish-portal'); ?></span>
                    <span class="parish-portal-spinner" style="display: none;"></span>
                    <span class="parish-portal-loading-text" style="display: none;"><?php _e('Sending...', 'parish-portal'); ?></span>
                </button>
            </div>
        </form>
        <?php
    }
    
    /**
     * Render reset password form
     *
     * @param string $unique_id Unique container ID
     */
    private function render_reset_password_form($unique_id) {
        ?>
        <form id="parish-portal-reset-password-form" class="parish-portal-form">
            <!-- Hidden email field -->
            <input type="hidden" name="email">
            
            <div class="parish-portal-info-box parish-portal-info-info">
                <p><?php _e('Please enter your new password below. This password will replace your current password.', 'parish-portal'); ?></p>
            </div>
            
            <div class="parish-portal-field">
                <label for="<?php echo esc_attr($unique_id); ?>-reset-password">
                    <?php _e('New Password', 'parish-portal'); ?> <span class="required">*</span>
                </label>
                <div class="parish-portal-password-wrapper">
                    <input type="password" 
                           id="<?php echo esc_attr($unique_id); ?>-reset-password" 
                           name="password"
                           required>
                    <button type="button" 
                            class="parish-portal-password-toggle"
                            title="<?php _e('Show password', 'parish-portal'); ?>">
                        <span class="dashicons dashicons-hidden"></span>
                    </button>
                </div>
            </div>
            
            <div class="parish-portal-field">
                <label for="<?php echo esc_attr($unique_id); ?>-reset-password-confirm">
                    <?php _e('Confirm New Password', 'parish-portal'); ?> <span class="required">*</span>
                </label>
                <div class="parish-portal-password-wrapper">
                    <input type="password" 
                           id="<?php echo esc_attr($unique_id); ?>-reset-password-confirm" 
                           name="password_confirmation"
                           required>
                    <button type="button" 
                            class="parish-portal-password-toggle"
                            title="<?php _e('Show password', 'parish-portal'); ?>">
                        <span class="dashicons dashicons-hidden"></span>
                    </button>
                </div>
            </div>
            
            <div class="parish-portal-actions">
                <button type="submit" class="parish-portal-submit">
                    <span class="parish-portal-button-text"><?php _e('Reset Password', 'parish-portal'); ?></span>
                    <span class="parish-portal-spinner" style="display: none;"></span>
                    <span class="parish-portal-loading-text" style="display: none;"><?php _e('Resetting...', 'parish-portal'); ?></span>
                </button>
                
                <button type="button" class="parish-portal-submit parish-portal-secondary parish-portal-cancel-reset">
                    <?php _e('Cancel', 'parish-portal'); ?>
                </button>
            </div>
        </form>
        <?php
    }

    /**
     * Render dashboard content
     *
     * @param string $unique_id Unique container ID
     */
    private function render_dashboard_content($unique_id) {
        ?>
        <div class="parish-portal-dashboard">
            <div class="parish-portal-loading" style="display: none;">
                <p><?php _e('Loading dashboard...', 'parish-portal'); ?></p>
            </div>
            
            <!-- Dashboard Content Areas (navigation is now in main nav) -->
            <div class="parish-portal-dashboard-content">
                <!-- Members View -->
                <div class="parish-portal-dashboard-section" data-section="members">
                    <?php $this->render_members_view($unique_id); ?>
                </div>
                
                <!-- Household View -->
                <div class="parish-portal-dashboard-section" data-section="household" style="display: none;">
                    <?php $this->render_household_view($unique_id); ?>
                </div>
            </div>
        </div>
        <?php
    }
    
    /**
     * Render members view (table with edit buttons)
     *
     * @param string $unique_id Unique container ID
     */
    private function render_members_view($unique_id) {
        ?>
        <div class="parish-portal-members-view">
            <h3><?php _e('Household Members', 'parish-portal'); ?></h3>
            
            <!-- Add Member Form (shown when showMemberForm is true) -->
            <div class="parish-portal-member-form-container" style="display: none;">
                <?php $this->render_add_member_form($unique_id); ?>
            </div>
            
            <!-- Members List (hidden when form is showing) -->
            <div class="parish-portal-members-list">
                <div class="parish-portal-members-actions" style="margin-bottom: 20px;">
                    <button type="button" 
                            class="parish-portal-submit parish-portal-secondary parish-portal-add-member-btn">
                        <span class="dashicons dashicons-plus-alt"></span>
                        <?php _e('Add New Member', 'parish-portal'); ?>
                    </button>
                </div>
                
                <!-- Member table will be populated by MemberTable component -->
                <div id="parish-portal-members-table-container" class="parish-portal-members-table-wrapper">
                    <!-- Table content managed by JavaScript MemberTable component -->
                </div>
            </div>
        </div>
        <?php
    }
    
    /**
     * Render household view (form to update household info)
     *
     * @param string $unique_id Unique container ID
     */
    private function render_household_view($unique_id) {
        ?>
        <div class="parish-portal-household-view">
            <h3><?php _e('Household Information', 'parish-portal'); ?></h3>
            
            <form id="parish-portal-household-form" class="parish-portal-form">
                <div class="parish-portal-field">
                    <label for="parish-portal-household-name"><?php _e('Household Name', 'parish-portal'); ?></label>
                    <input type="text" 
                           id="parish-portal-household-name" 
                           name="name"
                           required>
                </div>
                
                <div class="parish-portal-field">
                    <label for="parish-portal-household-email"><?php _e('Email Address', 'parish-portal'); ?></label>
                    <input type="email" 
                           id="parish-portal-household-email" 
                           name="email"
                           required>
                </div>
                
                <div class="parish-portal-field">
                    <label for="parish-portal-household-mobile"><?php _e('Mobile Number', 'parish-portal'); ?></label>
                    <input type="tel" 
                           id="parish-portal-household-mobile" 
                           name="mobile">
                </div>
                
                <div class="parish-portal-field">
                    <label for="parish-portal-household-address"><?php _e('Address', 'parish-portal'); ?></label>
                    <textarea id="parish-portal-household-address" 
                              name="address"
                              rows="3"></textarea>
                </div>
                
                <div class="parish-portal-actions">
                    <button type="submit" class="parish-portal-submit">
                        <span class="parish-portal-button-text"><?php _e('Update Household', 'parish-portal'); ?></span>
                        <span class="parish-portal-spinner" style="display: none;"></span>
                        <span class="parish-portal-loading-text" style="display: none;"><?php _e('Updating...', 'parish-portal'); ?></span>
                    </button>
                </div>
            </form>
        </div>
        <?php
    }
    
    /**
     * Render add/edit member form
     *
     * @param string $unique_id Unique container ID
     */
    private function render_add_member_form($unique_id) {
        ?>
        <div class="parish-portal-member-form">
            <div class="parish-portal-form-header">
                <h4 id="parish-portal-member-form-title"><?php _e('Add New Member', 'parish-portal'); ?></h4>
                <button type="button" 
                        class="parish-portal-close-btn parish-portal-cancel-member-btn">
                    <span class="dashicons dashicons-no-alt"></span>
                </button>
            </div>
            
            <form id="parish-portal-member-form" class="parish-portal-form">
                <?php 
                // Use new member form component without household fields and without authentication
                Parish_Portal_Member_Form::render($unique_id, 'member', 'parish-portal-member-form', false, false); 
                ?>
                
                <div class="parish-portal-actions">
                    <button type="submit" class="parish-portal-submit">
                        <span class="parish-portal-button-text" id="parish-portal-member-submit-text"><?php _e('Add Member', 'parish-portal'); ?></span>
                        <span class="parish-portal-spinner" style="display: none;"></span>
                        <span class="parish-portal-loading-text" style="display: none;" id="parish-portal-member-loading-text"><?php _e('Adding...', 'parish-portal'); ?></span>
                    </button>
                    
                    <button type="button" class="parish-portal-submit parish-portal-secondary parish-portal-cancel-member-btn">
                        <?php _e('Cancel', 'parish-portal'); ?>
                    </button>
                </div>
            </form>
        </div>
        <?php
    }
    
}
