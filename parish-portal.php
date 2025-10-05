<?php
/**
 * Plugin Name: Parish Portal
 * Description: Parish registration and household management system connector
 * Version: 1.0.0
 * Author: NettSite
 * Requires at least: 6.0
 * Requires PHP: 8.2
 */

if (!defined('ABSPATH')) {
    exit;
}

// Define plugin constants
define('PARISH_PORTAL_VERSION', '1.4.1');
define('PARISH_PORTAL_PLUGIN_DIR', plugin_dir_path(__FILE__));
define('PARISH_PORTAL_PLUGIN_URL', plugin_dir_url(__FILE__));

// Register activation hook
register_activation_hook(__FILE__, function() {
    // Create necessary database tables or options
    add_option('parish_portal_api_url', '');
});


// Load the plugin
require_once PARISH_PORTAL_PLUGIN_DIR . 'includes/class-parish-portal.php';

// Initialize the plugin
function init_parish_portal() {
    $parish_portal = Parish_Portal::get_instance();
    add_shortcode('parish-portal', array($parish_portal, 'parish_portal_shortcode'));
}
add_action('init', 'init_parish_portal');
