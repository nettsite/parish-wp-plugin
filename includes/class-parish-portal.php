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
     * Add defer attribute to Alpine.js script
     *
     * @param string $tag Script tag
     * @param string $handle Script handle
     * @return string Modified script tag
     */
    public function add_defer_attribute($tag, $handle) {
        if ($handle === 'alpine-js') {
            return str_replace(' src', ' defer src', $tag);
        }
        return $tag;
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
            
            // Enqueue Alpine.js from CDN first (must load before our JS)
            wp_enqueue_script(
                'alpine-js',
                'https://unpkg.com/alpinejs@3.x.x/dist/cdn.min.js',
                array(),
                '3.x.x',
                true
            );
            
            // Enqueue Parish Portal JavaScript (load after Alpine.js)
            wp_enqueue_script(
                'parish-portal-js',
                PARISH_PORTAL_PLUGIN_URL . 'assets/js/parish-portal.js',
                array('alpine-js'),
                PARISH_PORTAL_VERSION,
                true
            );
            
            // Add defer attribute to Alpine.js
            add_filter('script_loader_tag', array($this, 'add_defer_attribute'), 10, 2);
            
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
        
        <!-- Minimal CSS to ensure login form visibility -->
        <style>
        /* Show login sections by default, Alpine.js will handle the rest */
        .parish-portal-auth-content {
            display: block;
        }
        .parish-portal-nav-section:first-child {
            display: block;
        }
        
        /* Hide dashboard sections by default */
        .parish-portal-dashboard-wrapper {
            display: none;
        }
        .parish-portal-nav-section:last-child {
            display: none;
        }
        
        /* Fix for Alpine.js x-show empty display issue - be very specific */
        .parish-portal-auth-content[style=""],
        .parish-portal-nav-section[style=""] {
            display: block !important;
        }
        </style>
        
        <!-- Simplified initialization check -->
        <script>
        (function() {
            console.log('Parish Portal: Page loaded, Alpine.js should initialize components automatically');
            
            // Basic fallback check after a short delay
            setTimeout(function() {
                if (window.parishPortalComponent) {
                    console.log('Parish Portal: Component initialized successfully');
                    
                    // Fix display after Alpine.js has initialized
                    if (!window.parishPortalComponent.loggedIn) {
                        var authContent = document.querySelector('.parish-portal-auth-content');
                        var loginNav = document.querySelector('.parish-portal-nav-section:first-child');
                        var loginTabContent = document.querySelector('.parish-portal-tab-content[x-show*="login"]');
                        
                        if (authContent && (authContent.style.display === '' || authContent.style.display === 'none')) {
                            authContent.style.display = 'block';
                            console.log('Fixed auth content display');
                        }
                        if (loginNav && (loginNav.style.display === '' || loginNav.style.display === 'none')) {
                            loginNav.style.display = 'block';
                            console.log('Fixed login nav display');
                        }
                        if (loginTabContent && (loginTabContent.style.display === '' || loginTabContent.style.display === 'none')) {
                            loginTabContent.style.display = 'block';
                            console.log('Fixed login tab content display');
                        }
                    }
                } else {
                    console.warn('Parish Portal: Component not found, Alpine.js may not have loaded properly');
                }
            }, 1000);
            
            // Check Alpine.js and scripts loading
            console.log('Checking script availability:');
            console.log('  window.parishPortal function:', typeof window.parishPortal);
            console.log('  parishPortal function:', typeof parishPortal);
            console.log('  window.parishPortalConfig:', !!window.parishPortalConfig);
            
            // Check if Alpine.js is loading
            setTimeout(function() {
                console.log('=== ALPINE.JS LOAD CHECK (1s) ===');
                console.log('window.Alpine:', !!window.Alpine);
                console.log('window.parishPortalComponent:', !!window.parishPortalComponent);
                
                // Check if our scripts are loaded
                var alpineScript = document.querySelector('script[src*="alpinejs"]');
                var parishScript = document.querySelector('script[src*="parish-portal.js"]');
                console.log('Alpine.js script element found:', !!alpineScript);
                console.log('Parish Portal script element found:', !!parishScript);
                
                if (alpineScript) console.log('Alpine.js src:', alpineScript.src);
                if (parishScript) console.log('Parish Portal src:', parishScript.src);
                
                if (window.parishPortalComponent) {
                    console.log('Component state:', {
                        loggedIn: window.parishPortalComponent.loggedIn,
                        activeTab: window.parishPortalComponent.activeTab,
                        initialized: window.parishPortalComponent.initialized
                    });
                } else {
                    console.warn('Component not found, checking if Alpine tried to initialize...');
                    // Try to manually call parishPortal function if it exists
                    if (typeof parishPortal === 'function') {
                        console.log('parishPortal function exists, testing manual call...');
                        try {
                            var testComponent = parishPortal();
                            console.log('Manual parishPortal call successful:', !!testComponent);
                        } catch (e) {
                            console.error('Manual parishPortal call failed:', e);
                        }
                    }
                }
            }, 1000);
            
            // Optional: Check final state after 2 seconds (for debugging)
            setTimeout(function() {
                if (window.parishPortalComponent) {
                    console.log('Parish Portal: Final state check - loggedIn:', window.parishPortalComponent.loggedIn, 'activeTab:', window.parishPortalComponent.activeTab);
                } else {
                    console.warn('Parish Portal: Component still not available after 2s');
                }
            }, 2000);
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
        <div class="parish-portal-tabs" x-data="parishPortal()" x-init="init()">
            <!-- Navigation: Login/Register OR Dashboard tabs (mutually exclusive) -->
            <div class="parish-portal-nav">
                <!-- Login/Register tabs (shown when NOT logged in) -->
                <div class="parish-portal-nav-section" x-show="!isLoggedIn()" style="width: 100%;">
                    <button type="button"
                            class="parish-portal-tab active" 
                            :class="{ 'active': activeTab === 'login' }"
                            @click="switchTab('login')"
                            onclick="if(!window.Alpine) { showTab('login'); }">
                        <span class="dashicons dashicons-admin-users"></span>
                        <?php _e('Login', 'parish-portal'); ?>
                    </button>
                    <button type="button" 
                            class="parish-portal-tab" 
                            :class="{ 'active': activeTab === 'register' }"
                            @click="switchTab('register')"
                            onclick="if(!window.Alpine) { showTab('register'); }">
                        <span class="dashicons dashicons-plus-alt"></span>
                        <?php _e('Register', 'parish-portal'); ?>
                    </button>
                    <!-- Forgot Password tab (shown when NOT in reset mode) -->
                    <template x-if="!isResetMode">
                        <button type="button" 
                                class="parish-portal-tab" 
                                :class="{ 'active': activeTab === 'forgot-password' }"
                                @click="switchTab('forgot-password')"
                                onclick="if(!window.Alpine) { showTab('forgot-password'); }">
                            <span class="dashicons dashicons-unlock"></span>
                            <?php _e('Forgot Password', 'parish-portal'); ?>
                        </button>
                    </template>
                    
                    <!-- Reset Password tab (shown only when in reset mode) -->
                    <template x-if="isResetMode">
                        <button type="button" 
                                class="parish-portal-tab" 
                                :class="{ 'active': activeTab === 'reset-password' }"
                                @click="switchTab('reset-password')"
                                onclick="if(!window.Alpine) { showTab('reset-password'); }">
                            <span class="dashicons dashicons-admin-network"></span>
                            <?php _e('Reset Password', 'parish-portal'); ?>
                        </button>
                    </template>
                </div>
                
                <!-- Dashboard tabs (shown when logged in - REPLACES login/register tabs) -->
                <div class="parish-portal-nav-section" x-show="isLoggedIn()" style="width: 100%;">
                    <button type="button"
                            class="parish-portal-tab" 
                            :class="{ 'active': dashboardTab === 'members' }"
                            @click="switchDashboardTab('members')">
                        <span class="dashicons dashicons-groups"></span>
                        <?php _e('Members', 'parish-portal'); ?>
                    </button>
                    <button type="button" 
                            class="parish-portal-tab" 
                            :class="{ 'active': dashboardTab === 'household' }"
                            @click="switchDashboardTab('household')">
                        <span class="dashicons dashicons-admin-home"></span>
                        <?php _e('Household', 'parish-portal'); ?>
                    </button>
                    <button type="button" 
                            class="parish-portal-tab parish-portal-logout-tab" 
                            @click="switchDashboardTab('logout')"
                            onclick="if(window.parishPortalComponent) { window.parishPortalComponent.logout(); }">
                        <span class="dashicons dashicons-exit"></span>
                        <?php _e('Logout', 'parish-portal'); ?>
                    </button>
                </div>
            </div>
            
            <div class="parish-portal-content">
                <!-- Login/Register Content (shown when NOT logged in) -->
                <div class="parish-portal-auth-content" x-show="!isLoggedIn()">
                    <div class="parish-portal-tab-content"
                         :class="{ 'active': activeTab === 'login' }" 
                         x-show="activeTab === 'login'">
                        <?php $this->render_login_form($unique_id); ?>
                    </div>
                    
                    <div class="parish-portal-tab-content" 
                         :class="{ 'active': activeTab === 'register' }" 
                         x-show="activeTab === 'register'">
                        <?php $this->render_register_form($unique_id); ?>
                    </div>
                    
                    <!-- Forgot Password content (shown when NOT in reset mode) -->
                    <template x-if="!isResetMode">
                        <div class="parish-portal-tab-content" 
                             :class="{ 'active': activeTab === 'forgot-password' }" 
                             x-show="activeTab === 'forgot-password'">
                            <?php $this->render_forgot_password_form($unique_id); ?>
                        </div>
                    </template>
                    
                    <!-- Reset Password content (shown only when in reset mode) -->
                    <template x-if="isResetMode">
                        <div class="parish-portal-tab-content" 
                             :class="{ 'active': activeTab === 'reset-password' }" 
                             x-show="activeTab === 'reset-password'">
                            <?php $this->render_reset_password_form($unique_id); ?>
                        </div>
                    </template>
                </div>
                
                <!-- Dashboard Content (shown when logged in) -->
                <div class="parish-portal-dashboard-wrapper" x-show="isLoggedIn()">
                    <?php $this->render_dashboard_content($unique_id); ?>
                </div>
            </div>
            
            <!-- Messages -->
            <div class="parish-portal-messages">
                <div class="parish-portal-message" 
                     :class="message.type" 
                     x-text="message.text"
                     x-show="message.text"
                     x-transition
                     style="display: none;"></div>
            </div>
        </div>
        
        <!-- Fallback JavaScript if Alpine.js fails to load -->
        <script>
        function showTab(tab) {
            // Remove active class from all tabs and content
            var tabs = document.querySelectorAll('.parish-portal-tab');
            var contents = document.querySelectorAll('.parish-portal-tab-content');
            
            tabs.forEach(function(t) { t.classList.remove('active'); });
            contents.forEach(function(c) { 
                c.classList.remove('active');
                c.style.display = 'none';
            });
            
            // Add active class to clicked tab and corresponding content
            var activeTab = document.querySelector('[onclick*="' + tab + '"]');
            var activeContent = document.querySelector('[style*="display: block"], [data-content="' + tab + '"]');
            
            if (!activeContent) {
                activeContent = document.querySelector('.parish-portal-tab-content:nth-child(' + (tab === 'login' ? '1' : tab === 'register' ? '2' : '3') + ')');
            }
            
            if (activeTab) activeTab.classList.add('active');
            if (activeContent) {
                activeContent.classList.add('active');
                activeContent.style.display = 'block';
            }
        }
        
        // Ensure login tab is active by default
        document.addEventListener('DOMContentLoaded', function() {
            setTimeout(function() {
                if (!window.Alpine || !document.querySelector('[x-data]').__x) {
                    showTab('login');
                }
            }, 100);
        });
        
        // Handle browser back/forward cache (bfcache) to fix display issues on return visits
        window.addEventListener('pageshow', function(e) {
            if (e.persisted) {
                // Page was restored from bfcache, reconcile state
                try {
                    var token = localStorage.getItem('parish_portal_token');
                    var loggedIn = !!token;
                    
                    if (window.parishPortalComponent) {
                        // Use Alpine component if available
                        console.log('bfcache: synchronizing component state - localStorage token:', !!token, 'component loggedIn:', window.parishPortalComponent.loggedIn);
                        
                        if (window.parishPortalComponent.loggedIn !== loggedIn) {
                            console.log('bfcache: correcting component state mismatch');
                            window.parishPortalComponent.loggedIn = loggedIn;
                            if (loggedIn) {
                                window.parishPortalComponent.activeTab = 'dashboard';
                                window.parishPortalComponent.loadDashboard();
                            } else {
                                window.parishPortalComponent.activeTab = 'login';
                            }
                        }
                        
                        window.parishPortalComponent.forceUpdate?.();
                        
                        // Give Alpine time to process the state change, then fix DOM
                        setTimeout(function() {
                            window.parishPortalComponent.checkAndFixDOMState?.();
                        }, 50);
                    } else {
                        // Fallback without Alpine component
                        var loggedOutSections = document.querySelectorAll('[x-show="!isLoggedIn()"]');
                        var loggedInSections = document.querySelectorAll('[x-show="isLoggedIn()"]');
                        
                        loggedOutSections.forEach(function(el) {
                            el.style.display = loggedIn ? 'none' : 'block';
                        });
                        loggedInSections.forEach(function(el) {
                            el.style.display = loggedIn ? 'block' : 'none';
                        });
                        
                        if (!loggedIn) {
                            showTab('login');
                        }
                    }
                } catch (error) {
                    // If anything fails, ensure login form is visible
                    var loginSections = document.querySelectorAll('[x-show="!isLoggedIn()"]');
                    loginSections.forEach(function(el) {
                        el.style.display = 'block';
                    });
                    showTab('login');
                }
            }
        });
        </script>
        
        <!-- Fallback logout -->
        <script>
        // Add click listener to logout button as backup
        document.addEventListener('DOMContentLoaded', function() {
            setTimeout(function() {
                var logoutBtn = document.querySelector('.parish-portal-logout-tab');
                if (logoutBtn) {
                    logoutBtn.addEventListener('click', function(e) {
                        if (!window.parishPortalComponent) {
                            localStorage.removeItem('parish_portal_token');
                            window.location.reload();
                        }
                    });
                }
                
                // Add fallback password toggle functionality
                var toggleBtns = document.querySelectorAll('.parish-portal-password-toggle');
                toggleBtns.forEach(function(btn) {
                    btn.addEventListener('click', function(e) {
                        if (!window.Alpine || !window.parishPortalComponent) {
                            var wrapper = this.closest('.parish-portal-password-wrapper');
                            var input = wrapper.querySelector('input');
                            var icon = this.querySelector('.dashicons');
                            
                            if (input.type === 'password') {
                                input.type = 'text';
                                icon.className = 'dashicons dashicons-visibility';
                                this.title = 'Hide password';
                            } else {
                                input.type = 'password';
                                icon.className = 'dashicons dashicons-hidden';
                                this.title = 'Show password';
                            }
                        }
                    });
                });
            }, 500);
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
        <form class="parish-portal-form" @submit.prevent="submitLogin()">
            <div class="parish-portal-field">
                <label for="<?php echo esc_attr($unique_id); ?>-login-email"><?php _e('Email or Cell Number', 'parish-portal'); ?></label>
                <input type="text" 
                       id="<?php echo esc_attr($unique_id); ?>-login-email" 
                       x-model="forms.login.email" 
                       required 
                       :disabled="loading"
                       placeholder="<?php _e('Enter your email address or mobile number', 'parish-portal'); ?>">
            </div>
            <div class="parish-portal-field">
                <label for="<?php echo esc_attr($unique_id); ?>-login-password"><?php _e('Password', 'parish-portal'); ?></label>
                <div class="parish-portal-password-wrapper">
                    <input :type="getPasswordFieldType('loginPassword')" 
                           id="<?php echo esc_attr($unique_id); ?>-login-password" 
                           x-model="forms.login.password" 
                           required 
                           :disabled="loading">
                    <button type="button" 
                            class="parish-portal-password-toggle" 
                            @click="togglePasswordVisibility('loginPassword')"
                            :disabled="loading"
                            :title="passwordVisibility.loginPassword ? '<?php _e('Hide password', 'parish-portal'); ?>' : '<?php _e('Show password', 'parish-portal'); ?>'">
                        <span class="dashicons" :class="getPasswordToggleIcon('loginPassword')"></span>
                    </button>
                </div>
            </div>
            <div class="parish-portal-field parish-portal-checkbox-field">
                <label class="parish-portal-checkbox-label">
                    <input type="checkbox" 
                           id="<?php echo esc_attr($unique_id); ?>-login-remember" 
                           x-model="forms.login.rememberMe" 
                           :disabled="loading">
                    <?php _e('Remember me for 30 days', 'parish-portal'); ?>
                </label>
            </div>
            <div class="parish-portal-actions">
                <button type="submit" 
                        class="parish-portal-submit" 
                        :disabled="loading">
                    <span x-show="!loading"><?php _e('Sign In', 'parish-portal'); ?></span>
                    <span x-show="loading" class="parish-portal-spinner"></span>
                    <span x-show="loading"><?php _e('Signing In...', 'parish-portal'); ?></span>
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
        <form class="parish-portal-form" @submit.prevent="submitRegister()">
            <?php 
            // Use reusable member form with household fields and authentication
            $this->render_member_form($unique_id, 'register', 'forms.register', true, true); 
            ?>
            
            <div class="parish-portal-actions">
                <button type="submit" 
                        class="parish-portal-submit" 
                        :disabled="loading">
                    <span x-show="!loading"><?php _e('Register Household & Member', 'parish-portal'); ?></span>
                    <span x-show="loading" class="parish-portal-spinner"></span>
                    <span x-show="loading"><?php _e('Creating Account...', 'parish-portal'); ?></span>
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
                       x-model="<?php echo $form_model; ?>.household_name" 
                       required 
                       :disabled="loading"
                       placeholder="<?php _e('e.g., The Smith Family', 'parish-portal'); ?>">
            </div>
            
            <div class="parish-portal-field">
                <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-address"><?php _e('Address', 'parish-portal'); ?></label>
                <textarea id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-address" 
                          x-model="<?php echo $form_model; ?>.address" 
                          :disabled="loading"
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
                           x-model="<?php echo $form_model; ?>.first_name" 
                           required 
                           :disabled="loading">
                </div>
                
                <div class="parish-portal-field parish-portal-field-half">
                    <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-last-name">
                        <?php _e('Last Name', 'parish-portal'); ?> <span class="required">*</span>
                    </label>
                    <input type="text" 
                           id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-last-name" 
                           x-model="<?php echo $form_model; ?>.last_name" 
                           required 
                           :disabled="loading">
                </div>
            </div>
            
            <div class="parish-portal-field-row">
                <div class="parish-portal-field parish-portal-field-half">
                    <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-dob"><?php _e('Date of Birth', 'parish-portal'); ?></label>
                    <input type="date" 
                           id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-dob" 
                           x-model="<?php echo $form_model; ?>.date_of_birth" 
                           :disabled="loading">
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
                       x-model="<?php echo $form_model; ?>.email" 
                       :disabled="loading">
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
                           x-model="<?php echo $form_model; ?>.mobile" 
                           :disabled="loading">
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
                       x-model="<?php echo $form_model; ?>.occupation" 
                       :disabled="loading">
            </div>
            
            <div class="parish-portal-field">
                <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-skills"><?php _e('Skills / Talents', 'parish-portal'); ?></label>
                <textarea id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-skills" 
                          x-model="<?php echo $form_model; ?>.skills" 
                          :disabled="loading"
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
                               x-model="<?php echo $form_model; ?>.baptised" 
                               :disabled="loading">
                        <?php _e('Baptised', 'parish-portal'); ?>
                    </label>
                </div>
                
                <div x-show="<?php echo $form_model; ?>.baptised" class="parish-portal-sacrament-details">
                    <div class="parish-portal-field-row">
                        <div class="parish-portal-field parish-portal-field-half">
                            <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-baptism-date"><?php _e('Date', 'parish-portal'); ?></label>
                            <input type="date" 
                                   id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-baptism-date" 
                                   x-model="<?php echo $form_model; ?>.baptism_date" 
                                   :disabled="loading">
                        </div>
                        
                        <div class="parish-portal-field parish-portal-field-half">
                            <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-baptism-parish"><?php _e('Parish', 'parish-portal'); ?></label>
                            <input type="text" 
                                   id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-baptism-parish" 
                                   x-model="<?php echo $form_model; ?>.baptism_parish" 
                                   :disabled="loading">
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
                        
                        <!-- Only show upload section when member has an ID (not when adding new member) -->
                        <div x-show="<?php echo $form_model; ?>.id">
                            <small class="parish-portal-help-text">
                                <?php _e('Upload a Baptism certificate (PDF, JPG, JPEG, PNG)', 'parish-portal'); ?>
                            </small>
                            <input type="file" 
                                   id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-baptism-certificate" 
                                   class="parish-portal-certificate-upload" 
                                   accept=".pdf,.jpg,.jpeg,.png"
                                   :disabled="loading"
                                   @change="handleCertificateUpload('baptism', $event)">
                        </div>
                        
                        <!-- Show message when adding new member (no ID available) -->
                        <div x-show="!<?php echo $form_model; ?>.id" class="parish-portal-help-text">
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
                               x-model="<?php echo $form_model; ?>.first_communion" 
                               :disabled="loading">
                        <?php _e('First Communion', 'parish-portal'); ?>
                    </label>
                </div>
                
                <div x-show="<?php echo $form_model; ?>.first_communion" class="parish-portal-sacrament-details">
                    <div class="parish-portal-field-row">
                        <div class="parish-portal-field parish-portal-field-half">
                            <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-first-communion-date"><?php _e('Date', 'parish-portal'); ?></label>
                            <input type="date" 
                                   id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-first-communion-date" 
                                   x-model="<?php echo $form_model; ?>.first_communion_date" 
                                   :disabled="loading">
                        </div>
                        
                        <div class="parish-portal-field parish-portal-field-half">
                            <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-first-communion-parish"><?php _e('Parish', 'parish-portal'); ?></label>
                            <input type="text" 
                                   id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-first-communion-parish" 
                                   x-model="<?php echo $form_model; ?>.first_communion_parish" 
                                   :disabled="loading">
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
                        
                        <!-- Only show upload section when member has an ID (not when adding new member) -->
                        <div x-show="<?php echo $form_model; ?>.id">
                            <small class="parish-portal-help-text">
                                <?php _e('Upload a First Communion certificate (PDF, JPG, JPEG, PNG)', 'parish-portal'); ?>
                            </small>
                            <input type="file" 
                                   id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-first-communion-certificate" 
                                   class="parish-portal-certificate-upload" 
                                   accept=".pdf,.jpg,.jpeg,.png"
                                   :disabled="loading"
                                   @change="handleCertificateUpload('first_communion', $event)">
                        </div>
                        
                        <!-- Show message when adding new member (no ID available) -->
                        <div x-show="!<?php echo $form_model; ?>.id" class="parish-portal-help-text">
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
                               x-model="<?php echo $form_model; ?>.confirmed" 
                               :disabled="loading">
                        <?php _e('Confirmed', 'parish-portal'); ?>
                    </label>
                </div>
                
                <div x-show="<?php echo $form_model; ?>.confirmed" class="parish-portal-sacrament-details">
                    <div class="parish-portal-field-row">
                        <div class="parish-portal-field parish-portal-field-half">
                            <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-confirmation-date"><?php _e('Date', 'parish-portal'); ?></label>
                            <input type="date" 
                                   id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-confirmation-date" 
                                   x-model="<?php echo $form_model; ?>.confirmation_date" 
                                   :disabled="loading">
                        </div>
                        
                        <div class="parish-portal-field parish-portal-field-half">
                            <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-confirmation-parish"><?php _e('Parish', 'parish-portal'); ?></label>
                            <input type="text" 
                                   id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-confirmation-parish" 
                                   x-model="<?php echo $form_model; ?>.confirmation_parish" 
                                   :disabled="loading">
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
                        
                        <!-- Only show upload section when member has an ID (not when adding new member) -->
                        <div x-show="<?php echo $form_model; ?>.id">
                            <small class="parish-portal-help-text">
                                <?php _e('Upload a Confirmation certificate (PDF, JPG, JPEG, PNG)', 'parish-portal'); ?>
                            </small>
                            <input type="file" 
                                   id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-confirmation-certificate" 
                                   class="parish-portal-certificate-upload" 
                                   accept=".pdf,.jpg,.jpeg,.png"
                                   :disabled="loading"
                                   @change="handleCertificateUpload('confirmation', $event)">
                        </div>
                        
                        <!-- Show message when adding new member (no ID available) -->
                        <div x-show="!<?php echo $form_model; ?>.id" class="parish-portal-help-text">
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
                    <input :type="getPasswordFieldType('registerPassword')" 
                           id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-password" 
                           x-model="<?php echo $form_model; ?>.password" 
                           required 
                           :disabled="loading">
                    <button type="button" 
                            class="parish-portal-password-toggle" 
                            @click="togglePasswordVisibility('registerPassword')"
                            :disabled="loading"
                            :title="passwordVisibility.registerPassword ? '<?php _e('Hide password', 'parish-portal'); ?>' : '<?php _e('Show password', 'parish-portal'); ?>'">
                        <span class="dashicons" :class="getPasswordToggleIcon('registerPassword')"></span>
                    </button>
                </div>
            </div>
            
            <div class="parish-portal-field">
                <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-confirm-password">
                    <?php _e('Confirm Password', 'parish-portal'); ?> <span class="required">*</span>
                </label>
                <div class="parish-portal-password-wrapper">
                    <input :type="getPasswordFieldType('registerConfirmPassword')" 
                           id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-confirm-password" 
                           x-model="<?php echo $form_model; ?>.confirm_password" 
                           required 
                           :disabled="loading">
                    <button type="button" 
                            class="parish-portal-password-toggle" 
                            @click="togglePasswordVisibility('registerConfirmPassword')"
                            :disabled="loading"
                            :title="passwordVisibility.registerConfirmPassword ? '<?php _e('Hide password', 'parish-portal'); ?>' : '<?php _e('Show password', 'parish-portal'); ?>'">
                        <span class="dashicons" :class="getPasswordToggleIcon('registerConfirmPassword')"></span>
                    </button>
                </div>
            </div>
            
            <div class="parish-portal-field parish-portal-checkbox-field">
                <label class="parish-portal-checkbox-label">
                    <input type="checkbox" 
                           id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-terms" 
                           x-model="<?php echo $form_model; ?>.terms_accepted" 
                           required 
                           :disabled="loading">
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
        
        <form class="parish-portal-form" @submit.prevent="submitForgotPassword()">
            <div class="parish-portal-field">
                <label for="<?php echo esc_attr($unique_id); ?>-forgot-email"><?php _e('Email Address', 'parish-portal'); ?></label>
                <input type="email" 
                       id="<?php echo esc_attr($unique_id); ?>-forgot-email" 
                       x-model="forms.forgotPassword.email" 
                       required 
                       :disabled="loading">
                <p class="description"><?php _e('Enter your email address and we\'ll send you a password reset link.', 'parish-portal'); ?></p>
            </div>
            <div class="parish-portal-actions">
                <button type="submit" 
                        class="parish-portal-submit" 
                        :disabled="loading">
                    <span x-show="!loading"><?php _e('Send Reset Link', 'parish-portal'); ?></span>
                    <span x-show="loading" class="parish-portal-spinner"></span>
                    <span x-show="loading"><?php _e('Sending...', 'parish-portal'); ?></span>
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
        <form class="parish-portal-form" @submit.prevent="submitResetPassword()">
            <!-- Hidden email field -->
            <input type="hidden" x-model="forms.resetPassword.email">
            
            <div class="parish-portal-info-box parish-portal-info-info">
                <p><?php _e('Please enter your new password below. This password will replace your current password.', 'parish-portal'); ?></p>
            </div>
            
            <div class="parish-portal-field">
                <label for="<?php echo esc_attr($unique_id); ?>-reset-password">
                    <?php _e('New Password', 'parish-portal'); ?> <span class="required">*</span>
                </label>
                <div class="parish-portal-password-wrapper">
                    <input :type="getPasswordFieldType('resetNewPassword')" 
                           id="<?php echo esc_attr($unique_id); ?>-reset-password" 
                           x-model="forms.resetPassword.password" 
                           required 
                           :disabled="loading">
                    <button type="button" 
                            class="parish-portal-password-toggle" 
                            @click="togglePasswordVisibility('resetNewPassword')"
                            :disabled="loading"
                            :title="passwordVisibility.resetNewPassword ? '<?php _e('Hide password', 'parish-portal'); ?>' : '<?php _e('Show password', 'parish-portal'); ?>'">
                        <span class="dashicons" :class="getPasswordToggleIcon('resetNewPassword')"></span>
                    </button>
                </div>
            </div>
            
            <div class="parish-portal-field">
                <label for="<?php echo esc_attr($unique_id); ?>-reset-password-confirm">
                    <?php _e('Confirm New Password', 'parish-portal'); ?> <span class="required">*</span>
                </label>
                <div class="parish-portal-password-wrapper">
                    <input :type="getPasswordFieldType('resetConfirmPassword')" 
                           id="<?php echo esc_attr($unique_id); ?>-reset-password-confirm" 
                           x-model="forms.resetPassword.password_confirmation" 
                           required 
                           :disabled="loading">
                    <button type="button" 
                            class="parish-portal-password-toggle" 
                            @click="togglePasswordVisibility('resetConfirmPassword')"
                            :disabled="loading"
                            :title="passwordVisibility.resetConfirmPassword ? '<?php _e('Hide password', 'parish-portal'); ?>' : '<?php _e('Show password', 'parish-portal'); ?>'">
                        <span class="dashicons" :class="getPasswordToggleIcon('resetConfirmPassword')"></span>
                    </button>
                </div>
            </div>
            
            <div class="parish-portal-actions">
                <button type="submit" 
                        class="parish-portal-submit" 
                        :disabled="loading">
                    <span x-show="!loading"><?php _e('Reset Password', 'parish-portal'); ?></span>
                    <span x-show="loading" class="parish-portal-spinner"></span>
                    <span x-show="loading"><?php _e('Resetting...', 'parish-portal'); ?></span>
                </button>
                
                <button type="button" 
                        class="parish-portal-submit parish-portal-secondary" 
                        @click="cancelReset()"
                        :disabled="loading">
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
            <div x-show="dashboard.loading" class="parish-portal-loading">
                <p><?php _e('Loading dashboard...', 'parish-portal'); ?></p>
            </div>
            
            <!-- Dashboard Content Areas (navigation is now in main nav) -->
            <div x-show="!dashboard.loading" class="parish-portal-dashboard-content">
                <!-- Members View -->
                <div x-show="dashboardTab === 'members'" class="parish-portal-dashboard-section">
                    <?php $this->render_members_view($unique_id); ?>
                </div>
                
                <!-- Household View -->
                <div x-show="dashboardTab === 'household'" class="parish-portal-dashboard-section">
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
            <div x-show="showMemberForm" class="parish-portal-member-form-container">
                <?php $this->render_add_member_form($unique_id); ?>
            </div>
            
            <!-- Members List (hidden when form is showing) -->
            <div x-show="!showMemberForm">
                <div x-show="dashboard.members.length === 0">
                    <p><?php _e('No members found in your household.', 'parish-portal'); ?></p>
                    <button type="button" 
                            class="parish-portal-submit parish-portal-secondary"
                            @click="showAddMemberForm()">
                        <?php _e('Add New Member', 'parish-portal'); ?>
                    </button>
                </div>
            
                <div x-show="dashboard.members && dashboard.members.length">
                    <table class="parish-portal-members-table">
                        <thead>
                            <tr>
                                <th><?php _e('Name', 'parish-portal'); ?></th>
                                <th><?php _e('Actions', 'parish-portal'); ?></th>
                            </tr>
                        </thead>
                        <tbody>
                            <template x-for="member in dashboard.members" :key="member.id">
                                <tr>
                                    <td>
                                        <span x-text="member.first_name + ' ' + member.last_name"></span>
                                    </td>
                                    <td>
                                        <button type="button" 
                                                class="parish-portal-edit-btn"
                                                @click="editMember(member)">
                                            <span class="dashicons dashicons-edit"></span>
                                            <?php _e('Edit', 'parish-portal'); ?>
                                        </button>
                                    </td>
                                </tr>
                            </template>
                        </tbody>
                    </table>
                    
                    <div class="parish-portal-members-actions">
                        <button type="button" 
                                class="parish-portal-submit parish-portal-secondary"
                                @click="showAddMemberForm()">
                            <?php _e('Add New Member', 'parish-portal'); ?>
                        </button>
                    </div>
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
            
            <form class="parish-portal-form" @submit.prevent="updateHousehold()">
                <div class="parish-portal-field">
                    <label for="<?php echo esc_attr($unique_id); ?>-household-name"><?php _e('Household Name', 'parish-portal'); ?></label>
                    <input type="text" 
                           id="<?php echo esc_attr($unique_id); ?>-household-name" 
                           x-model="householdForm.name" 
                           required 
                           :disabled="loading">
                </div>
                
                <div class="parish-portal-field">
                    <label for="<?php echo esc_attr($unique_id); ?>-household-email"><?php _e('Email Address', 'parish-portal'); ?></label>
                    <input type="email" 
                           id="<?php echo esc_attr($unique_id); ?>-household-email" 
                           x-model="householdForm.email" 
                           required 
                           :disabled="loading">
                </div>
                
                <div class="parish-portal-field">
                    <label for="<?php echo esc_attr($unique_id); ?>-household-mobile"><?php _e('Mobile Number', 'parish-portal'); ?></label>
                    <input type="tel" 
                           id="<?php echo esc_attr($unique_id); ?>-household-mobile" 
                           x-model="householdForm.mobile" 
                           :disabled="loading">
                </div>
                
                <div class="parish-portal-field">
                    <label for="<?php echo esc_attr($unique_id); ?>-household-address"><?php _e('Address', 'parish-portal'); ?></label>
                    <textarea id="<?php echo esc_attr($unique_id); ?>-household-address" 
                              x-model="householdForm.address" 
                              :disabled="loading"
                              rows="3"></textarea>
                </div>
                
                <div class="parish-portal-actions">
                    <button type="submit" 
                            class="parish-portal-submit" 
                            :disabled="loading">
                        <span x-show="!loading"><?php _e('Update Household', 'parish-portal'); ?></span>
                        <span x-show="loading" class="parish-portal-spinner"></span>
                        <span x-show="loading"><?php _e('Updating...', 'parish-portal'); ?></span>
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
                <h4 x-text="editingMember ? '<?php _e('Edit Member', 'parish-portal'); ?>' : '<?php _e('Add New Member', 'parish-portal'); ?>'">
                    <?php _e('Add New Member', 'parish-portal'); ?>
                </h4>
                <button type="button" 
                        class="parish-portal-close-btn" 
                        @click="hideMemberForm()">
                    <span class="dashicons dashicons-no-alt"></span>
                </button>
            </div>
            
            <form class="parish-portal-form" @submit.prevent="submitMemberForm()">
                <?php 
                // Use reusable member form without household fields and without authentication
                $this->render_member_form($unique_id, 'member', 'memberForm', false, false); 
                ?>
                
                <div class="parish-portal-actions">
                    <button type="submit" 
                            class="parish-portal-submit" 
                            :disabled="loading">
                        <span x-show="!loading" x-text="editingMember ? '<?php _e('Update Member', 'parish-portal'); ?>' : '<?php _e('Add Member', 'parish-portal'); ?>'">
                            <?php _e('Add Member', 'parish-portal'); ?>
                        </span>
                        <span x-show="loading" class="parish-portal-spinner"></span>
                        <span x-show="loading" x-text="editingMember ? '<?php _e('Updating...', 'parish-portal'); ?>' : '<?php _e('Adding...', 'parish-portal'); ?>'">
                            <?php _e('Adding...', 'parish-portal'); ?>
                        </span>
                    </button>
                    
                    <button type="button" 
                            class="parish-portal-submit parish-portal-secondary" 
                            @click="hideMemberForm()"
                            :disabled="loading">
                        <?php _e('Cancel', 'parish-portal'); ?>
                    </button>
                </div>
            </form>
        </div>
        <?php
    }
    
}
