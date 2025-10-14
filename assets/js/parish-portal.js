/**
 * Parish Portal jQuery Component
 * Replaces Alpine.js implementation with more predictable jQuery approach
 */

(function($) {
    'use strict';

    // Global Parish Portal object
    window.ParishPortal = {
        // Component state
        state: {
            initialized: false,
            loggedIn: false,
            activeTab: 'login',
            dashboardTab: 'members',
            loading: false,
            isResetMode: false,
            resetToken: null,
            
            // Message system
            message: {
                text: '',
                type: ''
            },

            // Form data
            forms: {
                login: {
                    email: '',
                    password: '',
                    rememberMe: false
                },
                register: {
                    household_name: '',
                    address: '',
                    first_name: '',
                    last_name: '',
                    email: '',
                    mobile: '',
                    date_of_birth: '',
                    occupation: '',
                    skills: '',
                    id_number: '',
                    baptised: false,
                    baptism_date: '',
                    baptism_parish: '',
                    first_communion: false,
                    first_communion_date: '',
                    first_communion_parish: '',
                    confirmed: false,
                    confirmation_date: '',
                    confirmation_parish: '',
                    married: false,
                    marriage_date: '',
                    marriage_parish: '',
                    password: '',
                    confirm_password: '',
                    terms_accepted: false
                },
                forgotPassword: {
                    email: ''
                },
                resetPassword: {
                    token: '',
                    email: '',
                    password: '',
                    password_confirmation: ''
                }
            },

            // Dashboard data
            dashboard: {
                user: null,
                household: null,
                members: [],
                loading: false
            },

            // Household form data
            householdForm: {
                name: '',
                email: '',
                mobile: '',
                address: ''
            },

            // Member form data
            memberForm: {
                id: null,
                first_name: '',
                last_name: '',
                email: '',
                phone: '',
                mobile: '',
                date_of_birth: '',
                occupation: '',
                skills: '',
                id_number: '',
                baptised: false,
                baptism_date: '',
                baptism_parish: '',
                baptism_certificate_exists: false,
                baptism_certificate_filename: '',
                baptism_certificate_uploaded_at: '',
                first_communion: false,
                first_communion_date: '',
                first_communion_parish: '',
                first_communion_certificate_exists: false,
                first_communion_certificate_filename: '',
                first_communion_certificate_uploaded_at: '',
                confirmed: false,
                confirmation_date: '',
                confirmation_parish: '',
                confirmation_certificate_exists: false,
                confirmation_certificate_filename: '',
                confirmation_certificate_uploaded_at: '',
                married: false,
                marriage_date: '',
                marriage_parish: '',
                marriage_certificate_exists: false,
                marriage_certificate_filename: '',
                marriage_certificate_uploaded_at: ''
            },

            // Form states
            showMemberForm: false,
            editingMember: false,

            // Password visibility states
            passwordVisibility: {
                loginPassword: false,
                registerPassword: false,
                registerConfirmPassword: false,
                resetNewPassword: false,
                resetConfirmPassword: false
            }
        },

        // Configuration - will be loaded when needed
        config: null,
        
        // Message timeout reference
        messageTimeout: null,

        // Get configuration (loads it if not already loaded)
        getConfig: function() {
            if (!this.config) {
                this.config = window.parishPortalConfig || {};
            }
            return this.config;
        },

        // Initialize the component
        init: function() {
            const config = this.getConfig();

            if (this.state.initialized) {
                return;
            }

            this.state.initialized = true;

            // Check login state
            this.state.loggedIn = this.hasToken();

            // Set initial tab state
            if (this.state.loggedIn) {
                this.state.activeTab = 'dashboard';
                this.state.dashboardTab = 'members';
                this.loadDashboard();
            }

            // Initialize component instances first
            this.initializeComponents();

            // Then check for password reset (so components can receive token/email)
            this.checkForPasswordReset();

            // Bind all event handlers
            this.bindEvents();

            // Initialize sacrament details visibility
            this.initializeSacramentDetails();

            // Update UI to reflect current state
            this.updateUI();
        },
        
        // Initialize JavaScript components
        initializeComponents: function() {
            var self = this;
            
            // Initialize MemberTable component
            if (typeof MemberTable !== 'undefined') {
                this.memberTable = new MemberTable('#parish-portal-members-table-container', {
                    onEdit: function(member) {
                        self.editMember(member);
                    }
                });
            } else {
                console.warn('MemberTable component not available');
            }

            // Initialize MemberForm component
            if (typeof MemberForm !== 'undefined') {
                this.memberForm = new MemberForm('#parish-portal-member-form', {
                    mode: 'add',
                    onSubmit: function(formData, mode) {
                        self.handleMemberFormSubmit(formData, mode);
                    },
                    onCancel: function() {
                        self.hideMemberForm();
                    }
                });
            } else {
                console.warn('MemberForm component not available');
            }

            // Initialize ForgotPasswordForm component
            if (typeof ForgotPasswordForm !== 'undefined') {
                this.forgotPasswordForm = new ForgotPasswordForm('#parish-portal-forgot-password-form', {
                    onSubmit: function(formData) {
                        self.handleForgotPasswordSubmit(formData);
                    },
                    onCancel: function() {
                        self.switchTab('login');
                    }
                });

                // Listen for error/success events
                $('#parish-portal-forgot-password-form').on('forgotPassword:error', function(e, message) {
                    self.showMessage('error', message);
                });
            } else {
                console.warn('ForgotPasswordForm component not available');
            }

            // Initialize ResetPasswordForm component
            if (typeof ResetPasswordForm !== 'undefined') {
                this.resetPasswordForm = new ResetPasswordForm('#parish-portal-reset-password-form', {
                    token: this.state.resetToken || null,
                    email: this.state.resetEmail || null,
                    onSubmit: function(formData) {
                        self.handleResetPasswordSubmit(formData);
                    },
                    onCancel: function() {
                        self.switchTab('login');
                    }
                });

                // Listen for error/success events
                $('#parish-portal-reset-password-form').on('resetPassword:error', function(e, message) {
                    self.showMessage('error', message);
                });
            } else {
                console.warn('ResetPasswordForm component not available');
            }
        },

        // Bind all event handlers
        bindEvents: function() {
            var self = this;

            // Navigation tab clicks
            $(document).on('click', '.parish-portal-tab', function(e) {
                e.preventDefault();
                var $tab = $(this);
                var tabName = '';

                // Determine tab name from context
                if ($tab.parent().hasClass('parish-portal-nav-logged-out')) {
                    // Login/Register tabs
                    if ($tab.find('.dashicons-admin-users').length) tabName = 'login';
                    else if ($tab.find('.dashicons-plus-alt').length) tabName = 'register';
                    else if ($tab.find('.dashicons-unlock').length) tabName = 'forgot-password';
                    else if ($tab.find('.dashicons-admin-network').length) tabName = 'reset-password';
                } else if ($tab.parent().hasClass('parish-portal-nav-logged-in')) {
                    // Dashboard tabs
                    if ($tab.find('.dashicons-groups').length) tabName = 'members';
                    else if ($tab.find('.dashicons-admin-home').length) tabName = 'household';
                    else if ($tab.find('.dashicons-exit').length) {
                        self.logout();
                        return;
                    }
                }

                if (tabName) {
                    if (self.state.loggedIn && (tabName === 'members' || tabName === 'household')) {
                        self.switchDashboardTab(tabName);
                    } else {
                        self.switchTab(tabName);
                    }
                }
            });

            // Form submissions
            $(document).on('submit', '#parish-portal-login-form', function(e) {
                e.preventDefault();
                self.submitLogin();
            });

            $(document).on('submit', '#parish-portal-register-form', function(e) {
                e.preventDefault();
                self.submitRegister();
            });

            // Note: Forgot password and reset password forms are handled by their respective components

            $(document).on('submit', '#parish-portal-household-form', function(e) {
                e.preventDefault();
                self.updateHousehold();
            });

            // Note: Member form submission is handled by MemberForm component callback
            // Do not add a direct submit handler here as it would cause duplicate submissions

            // Password visibility toggles for login/register forms
            // Note: ResetPasswordForm and MemberForm components handle their own toggles
            $(document).on('click', '#parish-portal-login-form .parish-portal-password-toggle, #parish-portal-register-form .parish-portal-password-toggle', function(e) {
                e.preventDefault();
                var $toggle = $(this);
                var $wrapper = $toggle.closest('.parish-portal-password-wrapper');
                var $input = $wrapper.find('input');
                var $icon = $toggle.find('.dashicons');

                if ($input.attr('type') === 'password') {
                    $input.attr('type', 'text');
                    $icon.removeClass('dashicons-hidden').addClass('dashicons-visibility');
                    $toggle.attr('title', 'Hide password');
                } else {
                    $input.attr('type', 'password');
                    $icon.removeClass('dashicons-visibility').addClass('dashicons-hidden');
                    $toggle.attr('title', 'Show password');
                }
            });

            // Member form buttons
            $(document).on('click', '.parish-portal-add-member-btn', function(e) {
                e.preventDefault();
                self.showAddMemberForm();
            });

            $(document).on('click', '.parish-portal-edit-member-btn', function(e) {
                e.preventDefault();
                var memberId = $(this).data('member-id');
                var member = self.state.dashboard.members.find(m => m.id == memberId);
                if (member) {
                    self.editMember(member);
                }
            });

            $(document).on('click', '.parish-portal-cancel-member-btn', function(e) {
                e.preventDefault();
                self.hideMemberForm();
            });

            // Form field updates (for state management)
            $(document).on('input change', 'input, textarea, select', function() {
                self.updateFormState(this);
            });
            
            // Sacrament checkbox handlers for registration form
            $(document).on('change', 'input[name="baptised"]', function() {
                self.toggleSacramentDetail('baptism', $(this).is(':checked'));
            });
            
            $(document).on('change', 'input[name="first_communion"]', function() {
                self.toggleSacramentDetail('first-communion', $(this).is(':checked'));
            });
            
            $(document).on('change', 'input[name="confirmed"]', function() {
                self.toggleSacramentDetail('confirmation', $(this).is(':checked'));
            });
            
            $(document).on('change', 'input[name="married"]', function() {
                self.toggleSacramentDetail('marriage', $(this).is(':checked'));
            });
        },

        // Update form state when inputs change
        updateFormState: function(input) {
            var $input = $(input);
            var name = $input.attr('name');
            var value = $input.val();
            var isCheckbox = $input.attr('type') === 'checkbox';
            
            if (isCheckbox) {
                value = $input.is(':checked');
            }

            // Update state based on form context
            if ($input.closest('#parish-portal-login-form').length) {
                if (this.state.forms.login.hasOwnProperty(name)) {
                    this.state.forms.login[name] = value;
                }
            } else if ($input.closest('#parish-portal-register-form').length) {
                if (this.state.forms.register.hasOwnProperty(name)) {
                    this.state.forms.register[name] = value;
                }
            } else if ($input.closest('#parish-portal-household-form').length) {
                if (this.state.householdForm.hasOwnProperty(name)) {
                    this.state.householdForm[name] = value;
                }
            } else if ($input.closest('#parish-portal-member-form').length) {
                if (this.state.memberForm.hasOwnProperty(name)) {
                    this.state.memberForm[name] = value;
                }
            }
        },

        // Switch main tabs (login, register, etc.)
        switchTab: function(tab) {
            if (tab === 'reset-password' && !this.state.isResetMode) {
                return;
            }

            this.state.activeTab = tab;
            this.clearMessage();
            this.updateUI();
        },

        // Switch dashboard sub-tabs
        switchDashboardTab: function(tab) {
            this.state.dashboardTab = tab;
            this.clearMessage();
            this.updateUI();
        },

        // Update UI based on current state
        updateUI: function() {

            // Show/hide main sections based on login state
            if (this.state.loggedIn) {
                $('.parish-portal-nav-logged-out').hide();
                $('.parish-portal-nav-logged-in').show();
                $('.parish-portal-auth-content').hide();
                $('.parish-portal-dashboard-wrapper').show();
            } else {
                $('.parish-portal-nav-logged-out').show();
                $('.parish-portal-nav-logged-in').hide();
                $('.parish-portal-auth-content').show();
                $('.parish-portal-dashboard-wrapper').hide();
            }

            // Handle tab active states and content visibility
            if (!this.state.loggedIn) {
                // Update login/register tab states
                $('.parish-portal-nav-logged-out .parish-portal-tab').removeClass('active');
                $('.parish-portal-tab-content').hide();
                
                // Show active tab
                this.showTabContent(this.state.activeTab);
                this.setTabActive(this.state.activeTab);
            } else {
                // Update dashboard tab states
                $('.parish-portal-nav-logged-in .parish-portal-tab').removeClass('active');
                $('.parish-portal-dashboard-section').hide();
                
                // Show active dashboard section
                this.showDashboardSection(this.state.dashboardTab);
                this.setDashboardTabActive(this.state.dashboardTab);
                
                // Handle dashboard loading state
                if (this.state.dashboard.loading) {
                    $('.parish-portal-loading').show();
                    $('.parish-portal-dashboard-content').hide();
                } else {
                    $('.parish-portal-loading').hide();
                    $('.parish-portal-dashboard-content').show();
                }
            }

            // Update loading states
            if (this.state.loading) {
                $('button[type="submit"]').prop('disabled', true);
                $('.parish-portal-spinner').show();
            } else {
                $('button[type="submit"]').prop('disabled', false);
                $('.parish-portal-spinner').hide();
            }

            // Update member form visibility
            if (this.state.showMemberForm) {
                $('.parish-portal-member-form-container').show();
                $('.parish-portal-members-list').hide();
            } else {
                $('.parish-portal-member-form-container').hide();
                $('.parish-portal-members-list').show();
            }
        },

        // Show specific tab content
        showTabContent: function(tab) {
            $('.parish-portal-tab-content').hide();
            $('.parish-portal-tab-content[data-tab="' + tab + '"]').show();
        },

        // Set tab as active
        setTabActive: function(tab) {
            $('.parish-portal-nav-logged-out .parish-portal-tab').removeClass('active');
            $('.parish-portal-nav-logged-out .parish-portal-tab[data-tab="' + tab + '"]').addClass('active');
        },

        // Show specific dashboard section
        showDashboardSection: function(section) {
            $('.parish-portal-dashboard-section').hide();
            $('.parish-portal-dashboard-section[data-section="' + section + '"]').show();
        },

        // Set dashboard tab as active
        setDashboardTabActive: function(tab) {
            $('.parish-portal-nav-logged-in .parish-portal-tab').removeClass('active');
            $('.parish-portal-nav-logged-in .parish-portal-tab[data-tab="' + tab + '"]').addClass('active');
        },

        // Check if token exists
        hasToken: function() {
            return !!localStorage.getItem('parish_portal_token');
        },

        // Show message in modal
        showMessage: function(type, text) {
            this.state.message = {type: type, text: text};
            
            // Create modal if it doesn't exist
            if (!$('#parish-portal-message-modal').length) {
                $('body').append(`
                    <div id="parish-portal-message-modal" class="parish-portal-modal" style="display: none;">
                        <div class="parish-portal-modal-overlay"></div>
                        <div class="parish-portal-modal-content">
                            <div class="parish-portal-modal-header">
                                <span class="parish-portal-modal-icon"></span>
                                <button type="button" class="parish-portal-modal-close">&times;</button>
                            </div>
                            <div class="parish-portal-modal-body">
                                <p class="parish-portal-modal-text"></p>
                            </div>
                        </div>
                    </div>
                `);
                
                // Add modal styles
                $('head').append(`
                    <style>
                    .parish-portal-modal {
                        position: fixed;
                        top: 0;
                        left: 0;
                        width: 100%;
                        height: 100%;
                        z-index: 999999;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                    }
                    .parish-portal-modal-overlay {
                        position: absolute;
                        top: 0;
                        left: 0;
                        width: 100%;
                        height: 100%;
                        background: rgba(0, 0, 0, 0.5);
                    }
                    .parish-portal-modal-content {
                        position: relative;
                        background: white;
                        border-radius: 8px;
                        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
                        max-width: 400px;
                        width: 90%;
                        margin: 20px;
                        animation: parish-portal-modal-fade-in 0.3s ease;
                    }
                    @keyframes parish-portal-modal-fade-in {
                        from { opacity: 0; transform: scale(0.9); }
                        to { opacity: 1; transform: scale(1); }
                    }
                    .parish-portal-modal-header {
                        display: flex;
                        align-items: center;
                        justify-content: space-between;
                        padding: 20px;
                        border-bottom: 1px solid #eee;
                    }
                    .parish-portal-modal-icon {
                        width: 24px;
                        height: 24px;
                        border-radius: 50%;
                        display: inline-block;
                        margin-right: 10px;
                    }
                    .parish-portal-modal.success .parish-portal-modal-icon {
                        background: #28a745;
                    }
                    .parish-portal-modal.error .parish-portal-modal-icon {
                        background: #dc3545;
                    }
                    .parish-portal-modal.info .parish-portal-modal-icon {
                        background: #17a2b8;
                    }
                    .parish-portal-modal.warning .parish-portal-modal-icon {
                        background: #ffc107;
                    }
                    .parish-portal-modal-close {
                        background: none;
                        border: none;
                        font-size: 24px;
                        cursor: pointer;
                        color: #999;
                        padding: 0;
                        width: 30px;
                        height: 30px;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                    }
                    .parish-portal-modal-close:hover {
                        color: #333;
                    }
                    .parish-portal-modal-body {
                        padding: 20px;
                    }
                    .parish-portal-modal-text {
                        margin: 0;
                        font-size: 16px;
                        line-height: 1.5;
                    }
                    </style>
                `);
                
                // Bind close events
                $(document).on('click', '#parish-portal-message-modal .parish-portal-modal-close, #parish-portal-message-modal .parish-portal-modal-overlay', function() {
                    window.ParishPortal.clearMessage();
                });
            }
            
            var $modal = $('#parish-portal-message-modal');
            var $text = $modal.find('.parish-portal-modal-text');
            
            // Update modal content
            $modal.removeClass('success error info warning').addClass(type);
            $text.text(text);
            
            // Show modal
            $modal.fadeIn(300);
            
            // Auto-close after 3 seconds
            clearTimeout(this.messageTimeout);
            this.messageTimeout = setTimeout(() => {
                this.clearMessage();
            }, 3000);
        },

        // Clear message (hide modal)
        clearMessage: function() {
            this.state.message = {type: '', text: ''};
            $('#parish-portal-message-modal').fadeOut(300);
            clearTimeout(this.messageTimeout);
        },

        // Scroll to the parish portal container
        scrollToPortal: function() {
            const $container = $('.parish-portal-container');
            if ($container.length > 0) {
                $('html, body').animate({
                    scrollTop: $container.offset().top - 50 // 50px padding from top
                }, 400, 'swing'); // 400ms smooth animation
            }
        },

        // Submit login form
        submitLogin: function() {
            // Get form values
            var email = $('#parish-portal-login-email').val();
            var password = $('#parish-portal-login-password').val();
            var rememberMe = $('#parish-portal-login-remember').is(':checked');

            if (!this.validateLogin(email, password)) {
                return;
            }

            this.state.loading = true;
            this.updateUI();
            this.clearMessage();
            
            // Update register button text to show loading state
            var $button = $('#parish-portal-register-form button[type="submit"]');
            var $buttonText = $button.find('.parish-portal-button-text');
            var $spinner = $button.find('.parish-portal-spinner');
            var $loadingText = $button.find('.parish-portal-loading-text');
            
            $buttonText.hide();
            $spinner.show();
            $loadingText.show();
            $button.prop('disabled', true);

            this.makeApiRequest('/household/login', {
                email: email,
                password: password
            }, 'POST', (error, response) => {
                this.state.loading = false;
                
                if (error) {
                    this.showMessage('error', error.message || 'Login failed. Please try again.');
                    this.updateUI();
                    return;
                }

                // Check for token
                const token = response.data?.token || response.token || response.data?.access_token;
                
                if (token) {
                    // Store token and update state
                    localStorage.setItem('parish_portal_token', token);
                    this.state.loggedIn = true;
                    this.state.activeTab = 'dashboard';
                    this.state.dashboardTab = 'members';
                    
                    this.showMessage('success', 'Login successful!');
                    this.updateUI();
                    this.loadDashboard();
                } else {
                    this.showMessage('error', 'Login successful but no token received.');
                }
                
                this.updateUI();
            });
        },

        // Validate login
        validateLogin: function(email, password) {
            if (!email || !password) {
                this.showMessage('error', 'Please fill in all fields.');
                return false;
            }

            // Basic email/mobile validation
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            const mobileRegex = /^[\+]?[0-9\s\-\(\)]{7,15}$/;
            
            if (!emailRegex.test(email) && !mobileRegex.test(email)) {
                this.showMessage('error', 'Please enter a valid email address or mobile number.');
                return false;
            }

            return true;
        },
        
        // Validate register form
        validateRegister: function() {
            const form = this.state.forms.register;
            
            // Check required fields
            if (!form.household_name || !form.first_name || !form.last_name || !form.password || !form.confirm_password) {
                this.showMessage('error', 'Please fill in all required fields.');
                return false;
            }
            
            // Check terms acceptance
            if (!form.terms_accepted) {
                this.showMessage('error', 'You must accept the terms and conditions to register.');
                return false;
            }
            
            // Check household contact - must have at least email or mobile
            if (!form.email && !form.mobile) {
                this.showMessage('error', 'The household must have at least one of email or mobile contact.');
                return false;
            }
            
            if (form.password !== form.confirm_password) {
                this.showMessage('error', 'Passwords do not match.');
                return false;
            }
            
            if (form.password.length < 6) {
                this.showMessage('error', 'Password must be at least 6 characters long.');
                return false;
            }
            
            return true;
        },
        
        // Validate registration data (from form fields)
        validateRegistrationData: function(data) {
            const missingFields = [];
            const requiredFields = {
                'household_name': 'Household Name',
                'first_name': 'First Name',
                'last_name': 'Last Name',
                'password': 'Password',
                'password_confirmation': 'Confirm Password'
            };

            // Check each required field
            for (const [fieldName, displayName] of Object.entries(requiredFields)) {
                if (!data[fieldName] || data[fieldName].trim() === '') {
                    missingFields.push(displayName);
                }
            }

            // Check terms acceptance
            if (!data.terms_accepted) {
                missingFields.push('Terms and Conditions acceptance');
            }

            if (missingFields.length > 0) {
                this.showMessage('error', 'Please fill in the following required fields: ' + missingFields.join(', '));
                return false;
            }

            // Check household contact - must have at least email or mobile
            if (!data.household_email && !data.household_mobile) {
                this.showMessage('error', 'The household must have at least one of email or mobile contact.');
                return false;
            }

            if (data.password !== data.password_confirmation) {
                this.showMessage('error', 'Passwords do not match.');
                return false;
            }

            if (data.password.length < 6) {
                this.showMessage('error', 'Password must be at least 6 characters long.');
                return false;
            }

            return true;
        },
        
        // Reset register form
        resetRegisterForm: function() {
            this.state.forms.register = {
                // Household fields
                household_name: '',
                address: '',
                
                // Member personal information
                first_name: '',
                last_name: '',
                email: '',
                mobile: '',
                date_of_birth: '',
                occupation: '',
                skills: '',
                id_number: '',
                
                // Sacraments
                baptised: false,
                baptism_date: '',
                baptism_parish: '',
                first_communion: false,
                first_communion_date: '',
                first_communion_parish: '',
                confirmed: false,
                confirmation_date: '',
                confirmation_parish: '',
                married: false,
                marriage_date: '',
                marriage_parish: '',
                
                // Authentication
                password: '',
                confirm_password: '',
                
                // Terms acceptance
                terms_accepted: false
            };
        },

        // Submit register form
        submitRegister: function() {
            
            const registrationData = {
                // Household data
                household_name: $('#parish-portal-register-form input[name="household_name"]').val() || '',
                household_address: $('#parish-portal-register-form textarea[name="address"]').val() || '',
                household_email: $('#parish-portal-register-form input[name="email"]').val() || '',
                household_mobile: $('#parish-portal-register-form input[name="mobile"]').val() || '',
                
                // Member personal information
                first_name: $('#parish-portal-register-form input[name="first_name"]').val() || '',
                last_name: $('#parish-portal-register-form input[name="last_name"]').val() || '',
                date_of_birth: $('#parish-portal-register-form input[name="date_of_birth"]').val() || null,
                occupation: $('#parish-portal-register-form input[name="occupation"]').val() || null,
                skills: $('#parish-portal-register-form textarea[name="skills"]').val() || null,
                id_number: $('#parish-portal-register-form input[name="id_number"]').val() || null,
                
                // Contact information (member-specific)
                email: $('#parish-portal-register-form input[name="email"]').val() || '',
                mobile: $('#parish-portal-register-form input[name="mobile"]').val() || '',
                
                // Sacramental information (get actual checkbox states)
                baptised: $('#parish-portal-register-form input[name="baptised"]').is(':checked'),
                baptism_date: $('#parish-portal-register-form input[name="baptism_date"]').val() || null,
                baptism_parish: $('#parish-portal-register-form input[name="baptism_parish"]').val() || null,
                first_communion: $('#parish-portal-register-form input[name="first_communion"]').is(':checked'),
                first_communion_date: $('#parish-portal-register-form input[name="first_communion_date"]').val() || null,
                first_communion_parish: $('#parish-portal-register-form input[name="first_communion_parish"]').val() || null,
                confirmed: $('#parish-portal-register-form input[name="confirmed"]').is(':checked'),
                confirmation_date: $('#parish-portal-register-form input[name="confirmation_date"]').val() || null,
                confirmation_parish: $('#parish-portal-register-form input[name="confirmation_parish"]').val() || null,
                married: $('#parish-portal-register-form input[name="married"]').is(':checked'),
                marriage_date: $('#parish-portal-register-form input[name="marriage_date"]').val() || null,
                marriage_parish: $('#parish-portal-register-form input[name="marriage_parish"]').val() || null,
                
                // Authentication
                password: $('#parish-portal-register-form input[name="password"]').val() || '',
                password_confirmation: $('#parish-portal-register-form input[name="confirm_password"]').val() || '',
                
                // Terms acceptance
                terms_accepted: $('#parish-portal-register-form input[name="terms_accepted"]').is(':checked')
            };
            
            // Validate registration data
            if (!this.validateRegistrationData(registrationData)) return;

            this.state.loading = true;
            this.updateUI();
            this.clearMessage();

            // Update register button text to show loading state
            var $button = $('#parish-portal-register-form button[type="submit"]');
            var $buttonText = $button.find('.parish-portal-button-text');
            var $spinner = $button.find('.parish-portal-spinner');
            var $loadingText = $button.find('.parish-portal-loading-text');

            $buttonText.hide();
            $spinner.show();
            $loadingText.show();
            $button.prop('disabled', true);
            
            this.makeApiRequest('/register', registrationData, 'POST', (error, response) => {
                this.state.loading = false;
                
                // Reset button state
                var $button = $('#parish-portal-register-form button[type="submit"]');
                var $buttonText = $button.find('.parish-portal-button-text');
                var $spinner = $button.find('.parish-portal-spinner');
                var $loadingText = $button.find('.parish-portal-loading-text');
                
                $buttonText.show();
                $spinner.hide();
                $loadingText.hide();
                $button.prop('disabled', false);
                
                this.updateUI();
                
                if (error) {
                    console.error('Registration failed:', error);
                    this.showMessage('error', error.message || 'Registration failed. Please try again.');
                    return;
                }

                // Check for token in the response (should be provided after successful registration)
                const token = response.data?.token || response.token || response.data?.access_token;
                
                if (token) {
                    // Store token and log in automatically
                    localStorage.setItem('parish_portal_token', token);
                    
                    // Update login state
                    this.state.loggedIn = true;
                    
                    const config = this.getConfig();
                    this.showMessage('success', config.messages?.registerSuccess || 'Thank you for registering! Please go ahead and add any other members of your household.');

                    // Switch to dashboard and load data
                    this.state.activeTab = 'dashboard';
                    this.state.dashboardTab = 'members';

                    this.updateUI();

                    // Load dashboard data
                    setTimeout(() => {
                        this.loadDashboard();
                    }, 50);
                    
                } else {
                    // Fallback if no token is provided - should not happen with proper registration
                    this.showMessage('success', 'Registration successful! You can now log in.');
                    this.state.activeTab = 'login';
                    this.updateUI();
                }
                
                // Reset form like Alpine.js version
                this.resetRegisterForm();
            });
        },

        // Handle forgot password form submission from component
        handleForgotPasswordSubmit: function(formData) {
            this.state.loading = true;
            this.updateUI();
            this.clearMessage();

            if (this.forgotPasswordForm) {
                this.forgotPasswordForm.setLoading(true);
            }

            const requestData = {
                email: formData.email,
                reset_url: window.location.origin + window.location.pathname
            };

            this.makeApiRequest('/household/forgot-password', requestData, 'POST', (error, response) => {
                this.state.loading = false;
                this.updateUI();

                if (this.forgotPasswordForm) {
                    this.forgotPasswordForm.setLoading(false);
                }

                if (error) {
                    console.error('Forgot password failed:', error);
                    this.showMessage('error', error.message || 'Failed to send password reset email. Please try again.');
                    return;
                }

                this.showMessage('success', 'Password reset link has been sent to your email address. Please check your inbox and spam folder.');

                // Clear the form
                if (this.forgotPasswordForm) {
                    this.forgotPasswordForm.clearForm();
                }

                // Switch back to login tab after successful submission
                setTimeout(() => {
                    this.state.activeTab = 'login';
                    this.updateUI();
                }, 2000);
            });
        },

        // Submit reset password form
        submitResetPassword: function() {
            
            // Get form values
            const password = $('#parish-portal-reset-password').val() || '';
            const passwordConfirmation = $('#parish-portal-reset-password-confirm').val() || '';
            const token = this.state.resetToken;
            const email = this.state.forms.resetPassword.email || '';
            
            // Validate inputs
            if (!password || !passwordConfirmation) {
                this.showMessage('error', 'Please fill in all password fields.');
                return;
            }
            
            if (password !== passwordConfirmation) {
                this.showMessage('error', 'Passwords do not match.');
                return;
            }
            
            if (password.length < 8) {
                this.showMessage('error', 'Password must be at least 8 characters long.');
                return;
            }
            
            if (!token) {
                this.showMessage('error', 'Invalid or missing reset token. Please request a new password reset link.');
                return;
            }
            
            this.state.loading = true;
            this.updateUI();
            this.clearMessage();

            const resetData = {
                token: token,
                email: email,
                password: password,
                password_confirmation: passwordConfirmation
            };
            
            this.makeApiRequest('/household/reset-password', resetData, 'POST', (error, response) => {
                this.state.loading = false;
                this.updateUI();
                
                if (error) {
                    console.error('Password reset failed:', error);
                    this.showMessage('error', error.message || 'Failed to reset password. Please try again or request a new reset link.');
                    return;
                }

                this.showMessage('success', 'Password has been reset successfully! You can now log in with your new password.');
                
                // Clear reset state and switch to login
                this.state.isResetMode = false;
                this.state.resetToken = null;
                this.state.forms.resetPassword = {
                    token: '',
                    email: '',
                    password: '',
                    password_confirmation: ''
                };
                
                setTimeout(() => {
                    this.state.activeTab = 'login';
                    this.updateUI();
                }, 2000);
            });
        },

        // Handle reset password form submission from component
        handleResetPasswordSubmit: function(formData) {
            this.state.loading = true;
            this.updateUI();
            this.clearMessage();

            if (this.resetPasswordForm) {
                this.resetPasswordForm.setLoading(true);
            }

            const resetData = {
                token: formData.token,
                email: formData.email,
                password: formData.password,
                password_confirmation: formData.password_confirmation
            };

            this.makeApiRequest('/household/reset-password', resetData, 'POST', (error, response) => {
                if (error) {
                    this.state.loading = false;
                    this.updateUI();

                    if (this.resetPasswordForm) {
                        this.resetPasswordForm.setLoading(false);
                    }

                    console.error('Password reset failed:', error);
                    this.showMessage('error', error.message || 'Failed to reset password. Please try again or request a new reset link.');
                    return;
                }

                this.showMessage('success', 'Password has been reset successfully! Logging you in...');

                // Clear the form
                if (this.resetPasswordForm) {
                    this.resetPasswordForm.clearForm();
                }

                // Automatically log in with the new password
                const loginData = {
                    email: formData.email,
                    password: formData.password
                };

                this.makeApiRequest('/household/login', loginData, 'POST', (loginError, loginResponse) => {
                    this.state.loading = false;
                    this.updateUI();

                    if (this.resetPasswordForm) {
                        this.resetPasswordForm.setLoading(false);
                    }

                    if (loginError) {
                        console.error('Auto-login failed after password reset:', loginError);
                        // Switch to login tab so user can log in manually
                        this.showMessage('success', 'Password has been reset successfully! Please log in with your new password.');
                        setTimeout(() => {
                            this.state.isResetMode = false;
                            this.state.resetToken = null;
                            this.state.activeTab = 'login';
                            this.updateUI();
                        }, 2000);
                        return;
                    }

                    // Login successful - save token and update state
                    const token = loginResponse.token || loginResponse.data?.token;
                    if (token) {
                        localStorage.setItem('parish_portal_token', token);
                        this.state.loggedIn = true;
                    }

                    // Clear reset mode
                    this.state.isResetMode = false;
                    this.state.resetToken = null;
                    this.state.activeTab = 'dashboard';
                    this.state.dashboardTab = 'members';

                    this.updateUI();

                    // Load dashboard data
                    this.loadDashboard();
                });
            });
        },

        // Load dashboard data
        loadDashboard: function() {
            this.state.dashboard.loading = true;
            this.updateUI();

            // Load household data
            this.makeApiRequest('/household', null, 'GET', (error, householdResponse) => {
                if (error) {
                    console.error('Failed to load household data:', error);
                    this.showMessage('error', 'Failed to load dashboard data.');
                    this.state.dashboard.loading = false;
                    this.updateUI();
                    return;
                }

                const householdData = householdResponse.household || householdResponse.data || householdResponse;
                this.state.dashboard.household = householdData;
                
                // Populate household form
                this.state.householdForm = {
                    name: householdData.household_name || householdData.name || '',
                    email: householdData.email || '',
                    mobile: householdData.mobile || '',
                    address: householdData.address || ''
                };

                // Update form fields
                this.populateHouseholdForm();

                // Load members
                this.makeApiRequest('/household/members', null, 'GET', (error, membersResponse) => {
                    this.state.dashboard.loading = false;
                    
                    if (error) {
                        console.error('Failed to load members data:', error);
                        this.showMessage('error', 'Failed to load members data.');
                        this.updateUI();
                        return;
                    }

                    // Handle different response formats
                    let membersArray = [];
                    if (membersResponse.members) {
                        membersArray = membersResponse.members;
                    } else if (membersResponse.data && Array.isArray(membersResponse.data)) {
                        membersArray = membersResponse.data;
                    } else if (Array.isArray(membersResponse)) {
                        membersArray = membersResponse;
                    }

                    this.state.dashboard.members = membersArray;
                    this.populateMembersTable();
                    this.updateUI();
                });
            });
        },

        // Populate household form fields
        populateHouseholdForm: function() {
            $('#parish-portal-household-name').val(this.state.householdForm.name);
            $('#parish-portal-household-email').val(this.state.householdForm.email);
            $('#parish-portal-household-mobile').val(this.state.householdForm.mobile);
            $('#parish-portal-household-address').val(this.state.householdForm.address);
        },

        // Populate members table
        populateMembersTable: function() {
            if (this.memberTable) {
                // Use MemberTable component to handle the display
                this.memberTable.setMembers(this.state.dashboard.members);
            } else {
                // Fallback to legacy method if component not available
                console.warn('MemberTable component not available, using fallback method');
                this.populateMembersTableLegacy();
            }
        },
        
        // Legacy members table population (fallback)
        populateMembersTableLegacy: function() {
            var $tbody = $('.parish-portal-members-table tbody');
            $tbody.empty();

            if (this.state.dashboard.members.length === 0) {
                $('.parish-portal-no-members').show();
                $('.parish-portal-members-table').hide();
            } else {
                $('.parish-portal-no-members').hide();
                $('.parish-portal-members-table').show();

                this.state.dashboard.members.forEach(member => {
                    var $row = $(`
                        <tr>
                            <td>${member.first_name} ${member.last_name}</td>
                            <td>
                                <button type="button" 
                                        class="parish-portal-edit-member-btn"
                                        data-member-id="${member.id}">
                                    <span class="dashicons dashicons-edit"></span>
                                    Edit
                                </button>
                            </td>
                        </tr>
                    `);
                    $tbody.append($row);
                });
            }
        },

        // Update household information
        updateHousehold: function() {
            
            // Get form values
            var name = $('#parish-portal-household-name').val();
            var email = $('#parish-portal-household-email').val();
            var mobile = $('#parish-portal-household-mobile').val();
            var address = $('#parish-portal-household-address').val();

            // Basic validation
            if (!name || !email) {
                this.showMessage('error', 'Household name and email are required.');
                return;
            }

            // Validate email format
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(email)) {
                this.showMessage('error', 'Please enter a valid email address.');
                return;
            }

            this.state.loading = true;
            this.updateUI();
            this.clearMessage();
            
            // Update button text to show loading state
            var $button = $('#parish-portal-household-form button[type="submit"]');
            var $buttonText = $button.find('.parish-portal-button-text');
            var $spinner = $button.find('.parish-portal-spinner');
            var $loadingText = $button.find('.parish-portal-loading-text');
            
            $buttonText.hide();
            $spinner.show();
            $loadingText.show();
            $button.prop('disabled', true);

            // Prepare data for API
            const householdData = {
                name: name,  // Laravel controller expects 'name', not 'household_name'
                email: email,
                mobile: mobile,
                address: address
            };

            this.makeApiRequest('/household', householdData, 'PUT', (error, response) => {
                this.state.loading = false;
                
                // Reset button state
                var $button = $('#parish-portal-household-form button[type="submit"]');
                var $buttonText = $button.find('.parish-portal-button-text');
                var $spinner = $button.find('.parish-portal-spinner');
                var $loadingText = $button.find('.parish-portal-loading-text');
                
                $buttonText.show();
                $spinner.hide();
                $loadingText.hide();
                $button.prop('disabled', false);
                
                this.updateUI();
                
                if (error) {
                    console.error('Failed to update household:', error);
                    this.showMessage('error', error.message || 'Failed to update household information.');
                    return;
                }
                
                // Update local state
                const updatedHousehold = response.household || response.data || response;
                this.state.dashboard.household = updatedHousehold;
                
                // Update form state
                this.state.householdForm = {
                    name: updatedHousehold.household_name || updatedHousehold.name || name,
                    email: updatedHousehold.email || email,
                    mobile: updatedHousehold.mobile || mobile,
                    address: updatedHousehold.address || address
                };
                
                this.showMessage('success', 'Household information updated successfully!');
            });
        },

        // Show add member form
        showAddMemberForm: function() {
            this.state.showMemberForm = true;
            this.state.editingMember = false;
            this.resetMemberForm();
            
            // Set MemberForm component to add mode
            if (this.memberForm) {
                this.memberForm.options.mode = 'add';
                this.memberForm.clearForm();
            }
            
            // Update form title and button text for adding
            this.updateMemberFormLabels('add');
            
            this.updateUI();
        },

        // Edit member
        editMember: function(member) {
            this.state.showMemberForm = true;
            this.state.editingMember = true;

            // Get the most up-to-date member data from the state
            const freshMemberData = this.state.dashboard.members.find(m => m.id == member.id);
            const memberToEdit = freshMemberData || member;

            // Set MemberForm component to edit mode and populate with member data
            if (this.memberForm) {
                this.memberForm.options.mode = 'edit';
                
                // Use MemberForm's setMemberData method to properly populate the form
                const memberData = {
                    id: memberToEdit.id,
                    first_name: memberToEdit.first_name || '',
                    last_name: memberToEdit.last_name || '',
                    email: memberToEdit.email || '',
                    phone: memberToEdit.phone || '',
                    mobile: memberToEdit.mobile || '',
                    date_of_birth: memberToEdit.date_of_birth || '',
                    occupation: memberToEdit.occupation || '',
                    skills: memberToEdit.skills || '',
                    id_number: memberToEdit.id_number || '',
                    baptised: memberToEdit.baptised || false,
                    baptism_date: memberToEdit.baptism_date || '',
                    baptism_parish: memberToEdit.baptism_parish || '',
                    first_communion: memberToEdit.first_communion || false,
                    first_communion_date: memberToEdit.first_communion_date || '',
                    first_communion_parish: memberToEdit.first_communion_parish || '',
                    confirmed: memberToEdit.confirmed || false,
                    confirmation_date: memberToEdit.confirmation_date || '',
                    confirmation_parish: memberToEdit.confirmation_parish || '',
                    married: memberToEdit.married || false,
                    marriage_date: memberToEdit.marriage_date || '',
                    marriage_parish: memberToEdit.marriage_parish || ''
                };
                
                this.memberForm.setMemberData(memberData);
                
                // Ensure sacrament details are visible after a short delay
                setTimeout(() => {
                    this.toggleSacramentDetails();
                }, 100);
            } else {
                // Fallback to legacy method
                this.populateMemberForm(memberToEdit);
            }
            
            // Update form title and button text for editing
            this.updateMemberFormLabels('edit');
            
            this.updateUI();
        },

        // Hide member form
        hideMemberForm: function() {
            this.state.showMemberForm = false;
            this.state.editingMember = false;
            this.resetMemberForm();

            // Reset MemberForm component to add mode
            if (this.memberForm) {
                this.memberForm.options.mode = 'add';
                this.memberForm.clearForm();
            }

            this.updateUI();

            // Scroll back to the portal container
            this.scrollToPortal();
        },
        
        // Update member form labels and button text
        updateMemberFormLabels: function(mode) {
            if (mode === 'edit') {
                $('#parish-portal-member-form-title').text('Edit Member');
                $('#parish-portal-member-submit-text').text('Save Changes');
                $('#parish-portal-member-loading-text').text('Saving...');
            } else {
                $('#parish-portal-member-form-title').text('Add New Member');
                $('#parish-portal-member-submit-text').text('Add Member');
                $('#parish-portal-member-loading-text').text('Adding...');
            }
        },

        // Reset member form
        resetMemberForm: function() {
            this.state.memberForm = {
                id: null,
                first_name: '',
                last_name: '',
                email: '',
                phone: '',
                mobile: '',
                date_of_birth: '',
                occupation: '',
                skills: '',
                id_number: '',
                baptised: false,
                baptism_date: '',
                baptism_parish: '',
                first_communion: false,
                first_communion_date: '',
                first_communion_parish: '',
                confirmed: false,
                confirmation_date: '',
                confirmation_parish: '',
                married: false,
                marriage_date: '',
                marriage_parish: ''
            };
        },

        // Populate member form
        populateMemberForm: function(member) {
            if (!member) {
                console.warn('No member data provided to populate form');
                return;
            }
            
            // Update internal state
            this.state.memberForm = {
                id: member.id || null,
                first_name: member.first_name || '',
                last_name: member.last_name || '',
                email: member.email || '',
                phone: member.phone || '',
                mobile: member.mobile || '',
                date_of_birth: member.date_of_birth || '',
                occupation: member.occupation || '',
                skills: member.skills || '',
                id_number: member.id_number || '',
                
                // Sacraments
                baptised: member.baptised || false,
                baptism_date: member.baptism_date || '',
                baptism_parish: member.baptism_parish || '',
                baptism_certificate_exists: member.baptism_certificate_exists || false,
                baptism_certificate_filename: member.baptism_certificate_filename || '',
                baptism_certificate_uploaded_at: member.baptism_certificate_uploaded_at || '',
                
                first_communion: member.first_communion || false,
                first_communion_date: member.first_communion_date || '',
                first_communion_parish: member.first_communion_parish || '',
                first_communion_certificate_exists: member.first_communion_certificate_exists || false,
                first_communion_certificate_filename: member.first_communion_certificate_filename || '',
                first_communion_certificate_uploaded_at: member.first_communion_certificate_uploaded_at || '',
                
                confirmed: member.confirmed || false,
                confirmation_date: member.confirmation_date || '',
                confirmation_parish: member.confirmation_parish || '',
                confirmation_certificate_exists: member.confirmation_certificate_exists || false,
                confirmation_certificate_filename: member.confirmation_certificate_filename || '',
                confirmation_certificate_uploaded_at: member.confirmation_certificate_uploaded_at || '',
                
                married: member.married || false,
                marriage_date: member.marriage_date || '',
                marriage_parish: member.marriage_parish || '',
                marriage_certificate_exists: member.marriage_certificate_exists || false,
                marriage_certificate_filename: member.marriage_certificate_filename || '',
                marriage_certificate_uploaded_at: member.marriage_certificate_uploaded_at || ''
            };
            
            // Populate form fields (assuming they exist in the HTML)
            $('#parish-portal-member-first-name').val(this.state.memberForm.first_name);
            $('#parish-portal-member-last-name').val(this.state.memberForm.last_name);
            $('#parish-portal-member-email').val(this.state.memberForm.email);
            $('#parish-portal-member-phone').val(this.state.memberForm.phone);
            $('#parish-portal-member-mobile').val(this.state.memberForm.mobile);
            $('#parish-portal-member-dob').val(this.state.memberForm.date_of_birth);
            $('#parish-portal-member-occupation').val(this.state.memberForm.occupation);
            $('#parish-portal-member-skills').val(this.state.memberForm.skills);
            $('#parish-portal-member-id-number').val(this.state.memberForm.id_number);
            
            // Populate sacrament checkboxes and fields
            $('#parish-portal-member-baptised').prop('checked', this.state.memberForm.baptised);
            $('#parish-portal-member-baptism-date').val(this.state.memberForm.baptism_date);
            $('#parish-portal-member-baptism-parish').val(this.state.memberForm.baptism_parish);
            
            $('#parish-portal-member-first-communion').prop('checked', this.state.memberForm.first_communion);
            $('#parish-portal-member-first-communion-date').val(this.state.memberForm.first_communion_date);
            $('#parish-portal-member-first-communion-parish').val(this.state.memberForm.first_communion_parish);
            
            $('#parish-portal-member-confirmed').prop('checked', this.state.memberForm.confirmed);
            $('#parish-portal-member-confirmation-date').val(this.state.memberForm.confirmation_date);
            $('#parish-portal-member-confirmation-parish').val(this.state.memberForm.confirmation_parish);
            
            $('#parish-portal-member-married').prop('checked', this.state.memberForm.married);
            $('#parish-portal-member-marriage-date').val(this.state.memberForm.marriage_date);
            $('#parish-portal-member-marriage-parish').val(this.state.memberForm.marriage_parish);
            
            // Show/hide sacrament details based on checkboxes
            this.toggleSacramentDetails();
        },
        
        // Toggle sacrament details visibility (for member form)
        toggleSacramentDetails: function() {
            // Show/hide baptism details
            if ($('#parish-portal-member-baptised').is(':checked')) {
                $('.parish-portal-baptism-details').show();
            } else {
                $('.parish-portal-baptism-details').hide();
            }
            
            // Show/hide first communion details
            if ($('#parish-portal-member-first-communion').is(':checked')) {
                $('.parish-portal-first-communion-details').show();
            } else {
                $('.parish-portal-first-communion-details').hide();
            }
            
            // Show/hide confirmation details
            if ($('#parish-portal-member-confirmed').is(':checked')) {
                $('.parish-portal-confirmation-details').show();
            } else {
                $('.parish-portal-confirmation-details').hide();
            }
            
            // Show/hide marriage details
            if ($('#parish-portal-member-married').is(':checked')) {
                $('.parish-portal-marriage-details').show();
            } else {
                $('.parish-portal-marriage-details').hide();
            }
        },
        
        // Toggle sacrament detail section for registration form
        toggleSacramentDetail: function(sacramentType, isChecked) {
            var detailsId = '#' + sacramentType + '-details';
            
            if (isChecked) {
                $(detailsId).show();
            } else {
                $(detailsId).hide();
                // Clear the fields when hiding
                $(detailsId + ' input').val('');
            }
        },
        
        // Initialize sacrament details visibility on page load
        initializeSacramentDetails: function() {
            // Set initial visibility based on checkbox states
            this.toggleSacramentDetail('baptism', $('input[name="baptised"]').is(':checked'));
            this.toggleSacramentDetail('first-communion', $('input[name="first_communion"]').is(':checked'));
            this.toggleSacramentDetail('confirmation', $('input[name="confirmed"]').is(':checked'));
            this.toggleSacramentDetail('marriage', $('input[name="married"]').is(':checked'));
        },

        // Handle member form submission from MemberForm component
        handleMemberFormSubmit: function(formData, mode) {
            
            // Validate required fields
            if (!formData.first_name || !formData.last_name) {
                this.showMessage('error', 'First name and last name are required.');
                return;
            }
            
            // Validate email format if provided
            if (formData.email && formData.email.trim()) {
                const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                const trimmedEmail = formData.email.trim();
                if (!emailRegex.test(trimmedEmail)) {
                    console.error('Email validation failed for:', formData.email, 'trimmed:', trimmedEmail);
                    this.showMessage('error', 'Please enter a valid email address.');
                    return;
                }
                // Use the trimmed email
                formData.email = trimmedEmail;
            }
            
            this.state.loading = true;
            this.updateUI();
            this.clearMessage();
            
            const isEditing = mode === 'edit' && formData.id;
            const endpoint = isEditing ? `/members/${formData.id}` : '/household/members';
            const method = isEditing ? 'PUT' : 'POST';

            this.makeApiRequest(endpoint, formData, method, (error, response) => {
                this.state.loading = false;
                this.updateUI();

                if (error) {
                    console.error('Member form submission failed:', error);
                    this.showMessage('error', error.message || `Failed to ${isEditing ? 'update' : 'create'} member. Please try again.`);
                    return;
                }

                const memberData = response.member || response.data || response;

                if (isEditing) {
                    // Update existing member in the list
                    const memberIndex = this.state.dashboard.members.findIndex(m => m.id == formData.id);
                    if (memberIndex !== -1) {
                        this.state.dashboard.members[memberIndex] = memberData;
                    }
                } else {
                    // Add new member to the list
                    this.state.dashboard.members.push(memberData);
                }

                // Check if there are certificates to upload
                if (this.memberForm && typeof this.memberForm.uploadCertificates === 'function') {
                    // Check if there are any certificate files selected
                    const formDataWithFiles = this.memberForm.collectFormDataWithFiles();

                    if (formDataWithFiles.hasFiles) {
                        // Upload certificates
                        this.memberForm.uploadCertificates(memberData.id, (uploadError, uploadResult) => {
                            if (uploadError) {
                                console.error('Certificate upload failed:', uploadError);
                                this.showMessage('warning', `${memberData.first_name} ${memberData.last_name} was saved successfully, but some certificate uploads failed: ${uploadError.message}`);
                            } else {
                                this.showMessage('success', `${memberData.first_name} ${memberData.last_name} and ${uploadResult.successful} certificate(s) were saved successfully!`);
                            }

                            // Update the table with the latest state
                            if (this.memberTable) {
                                this.memberTable.setMembers(this.state.dashboard.members);
                            } else {
                                this.populateMembersTableLegacy();
                            }

                            this.hideMemberForm();
                        });
                    } else {
                        // No certificates to upload
                        this.showMessage('success', `${memberData.first_name} ${memberData.last_name} has been ${isEditing ? 'updated' : 'added'} successfully!`);

                        // Update the table with the latest state
                        if (this.memberTable) {
                            this.memberTable.setMembers(this.state.dashboard.members);
                        } else {
                            this.populateMembersTableLegacy();
                        }

                        this.hideMemberForm();
                    }
                } else {
                    // No certificate upload functionality available
                    this.showMessage('success', `${memberData.first_name} ${memberData.last_name} has been ${isEditing ? 'updated' : 'added'} successfully!`);

                    // Update the table with the latest state
                    if (this.memberTable) {
                        this.memberTable.setMembers(this.state.dashboard.members);
                    } else {
                        this.populateMembersTableLegacy();
                    }

                    this.hideMemberForm();
                }
            });
        },
        
        // Submit member form (legacy method for direct form submission)
        submitMemberForm: function() {
            
            let formData;
            let hasCertificatesToUpload = false;

            // Use MemberForm component's data collection if available
            if (this.memberForm) {
                // Check if form has files and use appropriate collection method
                const formDataResult = this.memberForm.collectFormDataWithFiles();
                hasCertificatesToUpload = formDataResult.hasFiles;

                // Always use regular data for member creation/update
                // Certificates will be uploaded separately using the certificate API
                formData = formDataResult.regularData;

                // Add member ID if editing
                if (this.state.editingMember && this.memberForm.formData.id) {
                    formData.id = this.memberForm.formData.id;
                }
            } else {
                // Legacy data collection method
                formData = {
                    first_name: $('#parish-portal-member-first-name').val() || '',
                    last_name: $('#parish-portal-member-last-name').val() || '',
                    email: $('#parish-portal-member-email').val() || '',
                    phone: $('#parish-portal-member-phone').val() || '',
                    mobile: $('#parish-portal-member-mobile').val() || '',
                    date_of_birth: $('#parish-portal-member-dob').val() || '',
                    occupation: $('#parish-portal-member-occupation').val() || '',
                    skills: $('#parish-portal-member-skills').val() || '',
                    id_number: $('#parish-portal-member-id-number').val() || '',
                    
                    // Sacraments
                    baptised: $('#parish-portal-member-baptised').is(':checked'),
                    baptism_date: $('#parish-portal-member-baptism-date').val() || '',
                    baptism_parish: $('#parish-portal-member-baptism-parish').val() || '',
                    
                    first_communion: $('#parish-portal-member-first-communion').is(':checked'),
                    first_communion_date: $('#parish-portal-member-first-communion-date').val() || '',
                    first_communion_parish: $('#parish-portal-member-first-communion-parish').val() || '',
                    
                    confirmed: $('#parish-portal-member-confirmed').is(':checked'),
                    confirmation_date: $('#parish-portal-member-confirmation-date').val() || '',
                    confirmation_parish: $('#parish-portal-member-confirmation-parish').val() || '',
                    
                    married: $('#parish-portal-member-married').is(':checked'),
                    marriage_date: $('#parish-portal-member-marriage-date').val() || '',
                    marriage_parish: $('#parish-portal-member-marriage-parish').val() || ''
                };
            }

            // Validation helper function for both FormData and regular objects
            const getFormValue = (key) => {
                if (formData instanceof FormData) {
                    return formData.get(key);
                }
                return formData[key];
            };

            // Validate required fields
            const firstName = getFormValue('first_name');
            const lastName = getFormValue('last_name');
            if (!firstName || !lastName) {
                this.showMessage('error', 'First name and last name are required.');
                return;
            }

            // Validate email format if provided
            const email = getFormValue('email');
            if (email) {
                const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                if (!emailRegex.test(email)) {
                    this.showMessage('error', 'Please enter a valid email address.');
                    return;
                }
            }

            this.state.loading = true;
            this.updateUI();
            this.clearMessage();

            // Determine if we're editing based on form data ID
            const formDataId = getFormValue('id');
            const isEditing = (this.state.editingMember && formDataId) || (this.memberForm && this.memberForm.formData.id);
            const memberId = formDataId || (this.memberForm && this.memberForm.formData.id) || this.state.memberForm.id;
            const endpoint = isEditing ? `/members/${memberId}` : '/household/members';
            const method = isEditing ? 'PUT' : 'POST';
            
            this.makeApiRequest(endpoint, formData, method, (error, response) => {
                this.state.loading = false;
                this.updateUI();
                
                if (error) {
                    console.error('Member form submission failed:', error);
                    this.showMessage('error', error.message || `Failed to ${isEditing ? 'update' : 'create'} member. Please try again.`);
                    return;
                }
                
                console.log('Member form submission successful:', response);
                
                const memberData = response.member || response.data || response;
                
                if (isEditing) {
                    // Update existing member in the list
                    const memberIndex = this.state.dashboard.members.findIndex(m => m.id == memberId);
                    if (memberIndex !== -1) {
                        this.state.dashboard.members[memberIndex] = memberData;
                    } else {
                        console.warn(`Could not find member with ID ${memberId} to update`);
                    }
                    this.showMessage('success', `${memberData.first_name} ${memberData.last_name} has been updated successfully!`);
                } else {
                    // Add new member to the list
                    this.state.dashboard.members.push(memberData);
                    this.showMessage('success', `${memberData.first_name} ${memberData.last_name} has been added successfully!`);
                }

                // Handle certificate uploads if there are any
                if (hasCertificatesToUpload && this.memberForm && typeof this.memberForm.uploadCertificates === 'function') {
                    this.memberForm.uploadCertificates(memberData.id, (uploadError, uploadResult) => {
                        if (uploadError) {
                            console.error('Certificate upload failed:', uploadError);
                            this.showMessage('warning', `${memberData.first_name} ${memberData.last_name} was saved successfully, but some certificate uploads failed: ${uploadError.message}`);
                        } else {
                            this.showMessage('success', `${memberData.first_name} ${memberData.last_name} and ${uploadResult.successful} certificates were saved successfully!`);
                        }

                        // Refresh certificate display after upload
                        if (this.memberForm && typeof this.memberForm.fetchCertificates === 'function') {
                            this.memberForm.fetchCertificates(memberData.id, (fetchError, certificates) => {
                                if (!fetchError) {
                                    this.memberForm.updateCertificateDisplay(certificates);
                                }
                            });
                        }

                        // Refresh the table after certificates are processed
                        this.populateMembersTable();
                        if (this.memberTable && typeof this.memberTable.refresh === 'function') {
                            this.memberTable.refresh();
                        }
                    });
                } else {
                    // No certificates to upload, proceed with normal refresh
                    this.populateMembersTable();
                    if (this.memberTable && typeof this.memberTable.refresh === 'function') {
                        this.memberTable.refresh();
                    }
                }

                // Hide the form
                this.hideMemberForm();
            });
        },

        // Logout
        logout: function() {
            
            localStorage.removeItem('parish_portal_token');
            this.state.loggedIn = false;
            this.state.activeTab = 'login';
            this.state.dashboardTab = 'members';
            this.state.isResetMode = false;
            this.state.resetToken = null;
            
            // Reset all form data
            this.state.forms.login = {email: '', password: '', rememberMe: false};
            this.state.dashboard = {user: null, household: null, members: [], loading: false};
            this.state.householdForm = {name: '', email: '', mobile: '', address: ''};
            this.resetMemberForm();
            
            this.clearMessage();
            this.updateUI();
            
            // Clear form fields
            $('form')[0]?.reset();
        },

        // Check for password reset parameters
        checkForPasswordReset: function() {
            const urlParams = new URLSearchParams(window.location.search);
            const token = urlParams.get('token');
            const email = urlParams.get('email');

            if (token) {
                this.state.isResetMode = true;
                this.state.resetToken = token;
                this.state.resetEmail = email;
                this.state.activeTab = 'reset-password';

                // Update ResetPasswordForm component with token and email if it exists
                if (this.resetPasswordForm) {
                    this.resetPasswordForm.setToken(token);
                    this.resetPasswordForm.setEmail(email);
                }
            }
        },

        // Make API request
        makeApiRequest: function(endpoint, data, method, callback) {
            const self = this;
            method = method || 'POST';
            
            const config = this.getConfig();
            if (!config || !config.apiUrl) {
                callback(new Error('API URL not configured'), null);
                return;
            }

            const token = localStorage.getItem('parish_portal_token');
            let baseUrl = config.apiUrl.replace(/\/+$/, '');
            let url = baseUrl.includes('/api') ? baseUrl + endpoint : baseUrl + '/api' + endpoint;

            const isFormData = data instanceof FormData;

            const ajaxSettings = {
                url: url,
                method: method,
                dataType: 'json',
                headers: {
                    'Accept': 'application/json'
                },
                success: function(response) {
                    callback(null, response);
                },
                error: function(xhr, status, error) {
                    let errorMessage = `HTTP ${xhr.status}: ${xhr.statusText}`;
                    try {
                        const errorData = JSON.parse(xhr.responseText);
                        errorMessage = errorData.message || errorMessage;
                    } catch (e) {
                        // Use default error message
                    }
                    callback(new Error(errorMessage), null);
                }
            };

            // Only set Content-Type for non-FormData requests
            if (!isFormData) {
                ajaxSettings.headers['Content-Type'] = 'application/json';
            }

            if (token && !endpoint.includes('/login') && !endpoint.includes('/register') && !endpoint.includes('/forgot-password')) {
                ajaxSettings.headers['Authorization'] = 'Bearer ' + token;
            }

            if (data && method !== 'GET') {
                if (isFormData) {
                    // For FormData, pass directly and let browser set Content-Type
                    ajaxSettings.data = data;
                    ajaxSettings.processData = false;
                    ajaxSettings.contentType = false;
                } else {
                    // For regular objects, stringify as JSON
                    ajaxSettings.data = JSON.stringify(data);
                }
            }

            $.ajax(ajaxSettings);
        }
    };

    // Initialize when document ready
    $(document).ready(function() {
        window.ParishPortal.init();
    });

})(jQuery);