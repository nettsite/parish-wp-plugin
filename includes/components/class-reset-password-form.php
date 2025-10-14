<?php
/**
 * Reset Password Form Component
 *
 * Handles the rendering of the reset password form
 *
 * @package ParishPortal
 * @since 1.0.0
 */

if (!defined('ABSPATH')) {
    exit; // Exit if accessed directly
}

class Parish_Portal_Reset_Password_Form_Component {

    /**
     * Unique container ID
     *
     * @var string
     */
    private $unique_id;

    /**
     * Constructor
     *
     * @param string $unique_id Unique container ID
     */
    public function __construct($unique_id) {
        $this->unique_id = $unique_id;
    }

    /**
     * Render the reset password form
     */
    public function render() {
        ?>
        <form id="parish-portal-reset-password-form" class="parish-portal-form">
            <!-- Hidden email field -->
            <input type="hidden" name="email">

            <div class="parish-portal-info-box parish-portal-info-info">
                <p><?php _e('Please enter your new password below. This password will replace your current password.', 'parish-portal'); ?></p>
            </div>

            <div class="parish-portal-field">
                <label for="<?php echo esc_attr($this->unique_id); ?>-reset-password">
                    <?php _e('New Password', 'parish-portal'); ?> <span class="required">*</span>
                </label>
                <div class="parish-portal-password-wrapper">
                    <input type="password"
                           id="<?php echo esc_attr($this->unique_id); ?>-reset-password"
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
                <label for="<?php echo esc_attr($this->unique_id); ?>-reset-password-confirm">
                    <?php _e('Confirm New Password', 'parish-portal'); ?> <span class="required">*</span>
                </label>
                <div class="parish-portal-password-wrapper">
                    <input type="password"
                           id="<?php echo esc_attr($this->unique_id); ?>-reset-password-confirm"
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
                    <span class="parish-portal-button-text">
                        <?php _e('Reset Password', 'parish-portal'); ?>
                    </span>
                    <span class="parish-portal-spinner" style="display: none;"></span>
                    <span class="parish-portal-loading-text" style="display: none;">
                        <?php _e('Resetting...', 'parish-portal'); ?>
                    </span>
                </button>

                <button type="button" class="parish-portal-submit parish-portal-secondary parish-portal-cancel-reset">
                    <?php _e('Cancel', 'parish-portal'); ?>
                </button>
            </div>
        </form>
        <?php
    }
}
