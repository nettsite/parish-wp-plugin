/**
 * Reset Password Form Component
 * Handles the password reset form functionality
 */

(function($) {
    'use strict';

class ResetPasswordForm {
    constructor(container, options = {}) {
        this.container = container;
        this.options = {
            onSubmit: null,
            onCancel: null,
            token: null,
            email: null,
            ...options
        };

        this.isLoading = false;

        this.init();
    }

    init() {
        this.bindEvents();
    }

    bindEvents() {
        // Unbind existing events to prevent duplicates
        $(this.container).off('.resetPasswordForm');

        // Form submission
        $(this.container).on('submit.resetPasswordForm', (e) => {
            e.preventDefault();
            this.handleSubmit();
        });

        // Password visibility toggles
        $(this.container).on('click.resetPasswordForm', '.parish-portal-password-toggle', (e) => {
            e.preventDefault();
            this.togglePasswordVisibility(e.target);
        });

        // Back to login link if present
        $(this.container).on('click.resetPasswordForm', '.parish-portal-back-to-login', (e) => {
            e.preventDefault();
            if (this.options.onCancel) {
                this.options.onCancel();
            }
        });
    }

    togglePasswordVisibility(toggleButton) {
        const $toggle = $(toggleButton).closest('.parish-portal-password-toggle');
        const $wrapper = $toggle.closest('.parish-portal-password-wrapper');
        const $input = $wrapper.find('input');
        const $icon = $toggle.find('.dashicons');

        if ($input.attr('type') === 'password') {
            $input.attr('type', 'text');
            $icon.removeClass('dashicons-hidden').addClass('dashicons-visibility');
            $toggle.attr('title', 'Hide password');
        } else {
            $input.attr('type', 'password');
            $icon.removeClass('dashicons-visibility').addClass('dashicons-hidden');
            $toggle.attr('title', 'Show password');
        }
    }

    handleSubmit() {
        if (this.isLoading) return;

        const formData = this.collectFormData();

        if (!this.validateFormData(formData)) {
            return;
        }

        if (this.options.onSubmit) {
            this.options.onSubmit(formData);
        }
    }

    collectFormData() {
        const container = $(this.container);

        // Find password inputs - they may have dynamic IDs
        const passwordInput = container.find('input[name*="password"]:not([name*="confirm"])').first();
        const confirmPasswordInput = container.find('input[name*="confirm"]').first();

        return {
            token: this.options.token,
            email: this.options.email,
            password: passwordInput.val() || '',
            password_confirmation: confirmPasswordInput.val() || ''
        };
    }

    validateFormData(data) {
        // Check if token and email are provided
        if (!data.token) {
            this.showError('Invalid or missing reset token. Please request a new password reset link.');
            return false;
        }

        if (!data.email) {
            this.showError('Email address is required.');
            return false;
        }

        // Check if passwords are provided
        if (!data.password || !data.password.trim()) {
            this.showError('Please enter a new password.');
            return false;
        }

        if (!data.password_confirmation || !data.password_confirmation.trim()) {
            this.showError('Please confirm your new password.');
            return false;
        }

        // Check if passwords match
        if (data.password !== data.password_confirmation) {
            this.showError('Passwords do not match.');
            return false;
        }

        // Check password length
        if (data.password.length < 6) {
            this.showError('Password must be at least 6 characters long.');
            return false;
        }

        return true;
    }

    showError(message) {
        // Dispatch custom event for parent to handle
        $(this.container).trigger('resetPassword:error', [message]);
    }

    showSuccess(message) {
        // Dispatch custom event for parent to handle
        $(this.container).trigger('resetPassword:success', [message]);
    }

    clearForm() {
        const container = $(this.container);
        container.find('input[type="password"]').val('');
    }

    setToken(token) {
        this.options.token = token;
    }

    setEmail(email) {
        this.options.email = email;
    }

    setLoading(loading) {
        this.isLoading = loading;

        const $submitButton = $(this.container).find('button[type="submit"]');
        const $buttonText = $submitButton.find('.parish-portal-button-text');
        const $spinner = $submitButton.find('.parish-portal-spinner');
        const $loadingText = $submitButton.find('.parish-portal-loading-text');

        if (loading) {
            $buttonText.hide();
            $spinner.show();
            $loadingText.show();
            $submitButton.prop('disabled', true);
        } else {
            $buttonText.show();
            $spinner.hide();
            $loadingText.hide();
            $submitButton.prop('disabled', false);
        }
    }

    destroy() {
        $(this.container).off('.resetPasswordForm');
    }
}

// Export for use in other files
if (typeof window !== 'undefined') {
    window.ResetPasswordForm = ResetPasswordForm;
}

})(jQuery);
