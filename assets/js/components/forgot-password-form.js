/**
 * Forgot Password Form Component
 * Handles the forgot password form functionality
 */

(function($) {
    'use strict';

class ForgotPasswordForm {
    constructor(container, options = {}) {
        this.container = container;
        this.options = {
            onSubmit: null,
            onCancel: null,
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
        $(this.container).off('.forgotPasswordForm');

        // Form submission
        $(this.container).on('submit.forgotPasswordForm', (e) => {
            e.preventDefault();
            this.handleSubmit();
        });

        // Back to login link if present
        $(this.container).on('click.forgotPasswordForm', '.parish-portal-back-to-login', (e) => {
            e.preventDefault();
            if (this.options.onCancel) {
                this.options.onCancel();
            }
        });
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

        // Find the email input - it may have a dynamic ID
        const emailInput = container.find('input[type="email"], input[name*="email"]').first();

        return {
            email: emailInput.val() || ''
        };
    }

    validateFormData(data) {
        // Check if email is provided
        if (!data.email || !data.email.trim()) {
            this.showError('Please enter your email address.');
            return false;
        }

        // Validate email format
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        const trimmedEmail = data.email.trim();
        if (!emailRegex.test(trimmedEmail)) {
            this.showError('Please enter a valid email address.');
            return false;
        }

        // Update data with trimmed email
        data.email = trimmedEmail;

        return true;
    }

    showError(message) {
        // Dispatch custom event for parent to handle
        $(this.container).trigger('forgotPassword:error', [message]);
    }

    showSuccess(message) {
        // Dispatch custom event for parent to handle
        $(this.container).trigger('forgotPassword:success', [message]);
    }

    clearForm() {
        const container = $(this.container);
        container.find('input[type="email"], input[name*="email"]').val('');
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
        $(this.container).off('.forgotPasswordForm');
    }
}

// Export for use in other files
if (typeof window !== 'undefined') {
    window.ForgotPasswordForm = ForgotPasswordForm;
}

})(jQuery);
