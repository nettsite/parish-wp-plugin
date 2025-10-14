<?php
/**
 * Forgot Password Form Component
 *
 * Handles the rendering of the forgot password form
 *
 * @package ParishPortal
 * @since 1.0.0
 */

if (!defined('ABSPATH')) {
    exit; // Exit if accessed directly
}

class Parish_Portal_Forgot_Password_Form_Component {

    /**
     * Unique container ID
     *
     * @var string
     */
    private $unique_id;

    /**
     * Constructor=
     *
     * @param string $unique_id Unique container ID
     */
    public function __construct($unique_id) {
        $this->unique_id = $unique_id;
    }

    /**
     * Render the forgot password form
     */
    public function render() {
        ?>
        <div class="parish-portal-forgot-password-info">
            <div class="parish-portal-info-box parish-portal-info-warning">
                <p><strong><?php _e('Mobile-Only Users:', 'parish-portal'); ?></strong></p>
                <p><?php _e('If you registered using only a mobile phone number (no email address), please contact the parish office directly for password recovery assistance. We cannot send password reset links to mobile numbers at this time.', 'parish-portal'); ?></p>
            </div>
        </div>

        <form id="parish-portal-forgot-password-form" class="parish-portal-form">
            <div class="parish-portal-field">
                <label for="<?php echo esc_attr($this->unique_id); ?>-forgot-email">
                    <?php _e('Email Address', 'parish-portal'); ?>
                </label>
                <input type="email"
                       id="<?php echo esc_attr($this->unique_id); ?>-forgot-email"
                       name="email"
                       required>
                <p class="description">
                    <?php _e('Enter your email address and we\'ll send you a password reset link.', 'parish-portal'); ?>
                </p>
            </div>

            <div class="parish-portal-actions">
                <button type="submit" class="parish-portal-submit">
                    <span class="parish-portal-button-text">
                        <?php _e('Send Reset Link', 'parish-portal'); ?>
                    </span>
                    <span class="parish-portal-spinner" style="display: none;"></span>
                    <span class="parish-portal-loading-text" style="display: none;">
                        <?php _e('Sending...', 'parish-portal'); ?>
                    </span>
                </button>
            </div>
        </form>
        <?php
    }
}
