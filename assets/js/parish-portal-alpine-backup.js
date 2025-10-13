/**
 * Parish Portal Alpine.js Component
 */


function parishPortal() {
    console.log('=== PARISH PORTAL COMPONENT FACTORY CALLED ===');
    
    // Prevent multiple instances, but ensure state is synchronized with localStorage
    if (window.parishPortalComponent) {
        console.log('Existing component found, checking state...');
        const existingComponent = window.parishPortalComponent;
        const currentTokenExists = !!localStorage.getItem('parish_portal_token');
        
        console.log('Existing component state check:', {
            existingLoggedIn: existingComponent.loggedIn,
            currentTokenExists: currentTokenExists,
            needsSync: existingComponent.loggedIn !== currentTokenExists
        });
        
        // If login state is out of sync with localStorage, fix it
        if (existingComponent.loggedIn !== currentTokenExists) {
            console.log('Synchronizing stale component state - localStorage has token:', currentTokenExists, 'component loggedIn:', existingComponent.loggedIn);
            existingComponent.loggedIn = currentTokenExists;
            
            if (currentTokenExists) {
                existingComponent.activeTab = 'dashboard';
                existingComponent.loadDashboard();
            } else {
                existingComponent.activeTab = 'login';
            }
            
            // Force DOM state correction to ensure UI reflects the corrected state
            setTimeout(() => {
                existingComponent.checkAndFixDOMState();
            }, 10);
            console.log('Component state synchronized');
        } else {
            console.log('Component state already in sync');
        }
        
        return existingComponent;
    }
    
    const component = {
        // Component state
        initialized: false,
        activeTab: 'login',
        dashboardTab: 'members', // Sub-navigation for dashboard: members, household, logout
        loading: false,
        loggedIn: false, // Reactive login state
        forceUpdateCounter: 0, // Used to force Alpine.js updates
        isResetMode: false, // Whether we're in password reset mode
        resetToken: null, // Password reset token from URL
        message: {
            text: '',
            type: ''
        },
        
        // API configuration cache
        apiConfig: null,
        _cachedApiConfig: null,
        
        // Form data
        forms: {
            login: {
                email: '',
                password: '',
                rememberMe: false
            },
            register: {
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
                
                // Authentication
                password: '',
                confirm_password: '',
                
                // Terms acceptance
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
            loading: false,
            editing: false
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
            confirmation_certificate_uploaded_at: ''
        },
        
        // Member form state
        showMemberForm: false,
        editingMember: false, // true when editing, false when adding
        
        // Configuration from WordPress
        config: window.parishPortalConfig || {},
        
        // Password visibility state
        passwordVisibility: {
            loginPassword: false,
            registerPassword: false,
            registerConfirmPassword: false,
            resetNewPassword: false,
            resetConfirmPassword: false
        },
        
        // Initialize component
        init() {
            console.log('=== ALPINE COMPONENT INIT CALLED ===');
            
            // Prevent double initialization
            if (this.initialized) {
                console.log('Component already initialized, skipping');
                return;
            }
            
            this.initialized = true;
            
            // Make component globally accessible for debugging/fallback
            if (!window.parishPortalComponent) {
                window.parishPortalComponent = this;
                console.log('Component registered globally');
            } else {
                console.log('Global component already exists');
            }
            
            // Set initial login state
            const tokenExists = this.hasToken();
            this.loggedIn = tokenExists;
            
            console.log('Component initialization:', {
                tokenExists: tokenExists,
                loggedIn: this.loggedIn,
                activeTab: this.activeTab
            });
            
            // Check for password reset parameters in URL
            this.checkForPasswordReset();
            
            // Check if user is already logged in
            if (this.loggedIn) {
                this.activeTab = 'dashboard';
                this.loadDashboard();
                console.log('User is logged in, switching to dashboard');
            } else {
                console.log('User is logged out, staying on login');
            }
            
            // Ensure display state is correct after Alpine initialization
            // This fixes issues with bfcache and return visits
            this.$nextTick(() => {
                console.log('Running nextTick DOM state check');
                this.checkAndFixDOMState();
            });
        },
        
        // Switch between tabs
        switchTab(tab) {
            // Prevent access to reset-password tab without valid token
            if (tab === 'reset-password' && !this.isResetMode) {
                return;
            }
            
            this.activeTab = tab;
            this.clearMessage();
            
            // Reset dashboard tab when switching to dashboard
            if (tab === 'dashboard') {
                this.dashboardTab = 'members';
                // Load dashboard data if switching to dashboard and logged in
                if (this.loggedIn) {
                    this.loadDashboard();
                }
            }
        },
        
        // Switch dashboard sub-tabs
        switchDashboardTab(tab) {
            if (tab === 'logout') {
                this.logout();
                return;
            }
            this.dashboardTab = tab;
            this.clearMessage();
        },
        
        // Clear message
        clearMessage() {
            this.message = { text: '', type: '' };
        },
        
        // Show message
        showMessage(type, text) {
            this.message = { type, text };
            
            // Auto-hide success messages
            if (type === 'success') {
                setTimeout(() => {
                    this.clearMessage();
                }, 5000);
            }
        },
        
        // Validate login form
        validateLogin() {
            if (!this.forms.login.email || !this.forms.login.password) {
                this.showMessage('error', 'Please fill in all fields.');
                return false;
            }
            
            // Validate email or mobile format
            const emailOrMobile = this.forms.login.email.trim();
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            const mobileRegex = /^[\+]?[0-9\s\-\(\)]{7,15}$/;
            
            if (!emailRegex.test(emailOrMobile) && !mobileRegex.test(emailOrMobile)) {
                this.showMessage('error', 'Please enter a valid email address or mobile number.');
                return false;
            }
            
            return true;
        },
        
        // Validate register form
        validateRegister() {
            const form = this.forms.register;
            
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
        
        // Validate forgot password form
        validateForgotPassword() {
            if (!this.forms.forgotPassword.email) {
                this.showMessage('error', 'Please enter your email address.');
                return false;
            }
            return true;
        },
        
        // Password visibility methods
        togglePasswordVisibility(fieldName) {
            this.passwordVisibility[fieldName] = !this.passwordVisibility[fieldName];
        },
        
        getPasswordFieldType(fieldName) {
            return this.passwordVisibility[fieldName] ? 'text' : 'password';
        },
        
        getPasswordToggleIcon(fieldName) {
            return this.passwordVisibility[fieldName] ? 'dashicons-visibility' : 'dashicons-hidden';
        },
        
        // Submit login form
        submitLogin() {
            if (!this.validateLogin()) return;
            
            this.loading = true;
            this.clearMessage();
            
            
            this.makeApiRequest('/household/login', {
                email: this.forms.login.email,
                password: this.forms.login.password
            }, 'POST', (error, response) => {
                this.loading = false;
                
                if (error) {
                    this.showMessage('error', error.message || this.config.messages?.error || 'Login failed. Please try again.');
                    return;
                }
                
                // Check for token in multiple possible locations
                const token = response.data?.token || response.token || response.data?.access_token;
                
                if (token) {
                    // Store token
                    localStorage.setItem('parish_portal_token', token);
                    
                    // Update reactive login state
                    this.loggedIn = true;
                    
                    this.showMessage('success', this.config.messages?.loginSuccess || 'Login successful!');
                    
                    // Switch to dashboard and load data
                    this.activeTab = 'dashboard';
                    this.dashboardTab = 'members';
                    
                    this.loadDashboard();
                    
                    // Force DOM state update after brief delay to ensure Alpine.js has updated
                    this.$nextTick(() => {
                        this.checkAndFixDOMState();
                    });
                    
                    // Clear success message after a short delay
                    setTimeout(() => {
                        this.clearMessage();
                    }, 3000);
                } else {
                    // Show appropriate error message based on response
                    if (response.success === false) {
                        this.showMessage('error', response.message || 'Login failed. Please check your credentials.');
                    } else {
                        this.showMessage('error', 'Login successful but no token received.');
                    }
                }
            });
        },
        
        // Submit register form
        submitRegister() {
            if (!this.validateRegister()) return;
            
            this.loading = true;
            this.clearMessage();
            
            this.makeApiRequest('/register', {
                // Household data
                household_name: this.forms.register.household_name,
                household_address: this.forms.register.address,
                household_email: this.forms.register.email,
                household_mobile: this.forms.register.mobile,
                
                // Member personal information
                first_name: this.forms.register.first_name,
                last_name: this.forms.register.last_name,
                date_of_birth: this.forms.register.date_of_birth || null,
                occupation: this.forms.register.occupation || null,
                skills: this.forms.register.skills || null,
                id_number: this.forms.register.id_number || null,
                
                // Contact information (member-specific)
                email: this.forms.register.email,
                mobile: this.forms.register.mobile,
                
                // Sacramental information (required as booleans)
                baptised: !!this.forms.register.baptised,
                baptism_date: this.forms.register.baptism_date || null,
                baptism_parish: this.forms.register.baptism_parish || null,
                first_communion: !!this.forms.register.first_communion,
                first_communion_date: this.forms.register.first_communion_date || null,
                first_communion_parish: this.forms.register.first_communion_parish || null,
                confirmed: !!this.forms.register.confirmed,
                confirmation_date: this.forms.register.confirmation_date || null,
                confirmation_parish: this.forms.register.confirmation_parish || null,
                
                // Authentication
                password: this.forms.register.password,
                password_confirmation: this.forms.register.confirm_password,
                
                // Terms acceptance
                terms_accepted: !!this.forms.register.terms_accepted
            }, 'POST', (error, response) => {
                this.loading = false;
                
                if (error) {
                    this.showMessage('error', error.message || this.config.messages?.error || 'Registration failed. Please try again.');
                    return;
                }
                
                console.log('=== REGISTRATION SUCCESS ===');
                console.log('Full response:', response);
                console.log('response.data:', response.data);
                
                // Check for token in the response (should be provided after successful registration)
                const token = response.data?.token || response.token || response.data?.access_token;
                console.log('Registration token:', token);
                
                if (token) {
                    // Store token and log in automatically
                    localStorage.setItem('parish_portal_token', token);
                    
                    // Update reactive login state
                    this.loggedIn = true;
                    
                    // Force DOM state update after Alpine.js state change
                    setTimeout(() => {
                        this.checkAndFixDOMState();
                    }, 100);
                    
                    this.showMessage('success', this.config.messages?.registerSuccess || 'Thank you for registering! Please go ahead and add any other members of your household.');
                    
                    // Switch to dashboard and load data
                    console.log('Switching to dashboard after registration');
                    this.activeTab = 'dashboard';
                    this.dashboardTab = 'members';
                    
                    // Use setTimeout to ensure Alpine.js has time to update the UI
                    setTimeout(() => {
                        this.loadDashboard();
                        
                        // Force DOM state update to ensure dashboard is visible
                        this.$nextTick(() => {
                            this.checkAndFixDOMState();
                        });
                        
                        // Clear success message after a short delay
                        setTimeout(() => {
                            this.clearMessage();
                        }, 3000);
                    }, 50);
                } else {
                    // Fallback if no token is provided - should not happen with proper registration
                    this.showMessage('success', 'Registration successful! You can now log in.');
                    this.activeTab = 'login';
                }
                
                // Reset form
                this.forms.register = {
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
                    
                    // Authentication
                    password: '',
                    confirm_password: '',
                    
                    // Terms acceptance
                    terms_accepted: false
                };
            });
        },
        
        // Submit forgot password form
        submitForgotPassword() {
            if (!this.validateForgotPassword()) return;
            
            this.loading = true;
            this.clearMessage();
            
            this.makeApiRequest('/household/forgot-password', {
                email: this.forms.forgotPassword.email,
                reset_url: window.location.origin + window.location.pathname
            }, 'POST', (error, response) => {
                this.loading = false;
                
                if (error) {
                    this.showMessage('error', error.message || this.config.messages?.error || 'Failed to send reset link. Please try again.');
                    return;
                }
                
                this.showMessage('success', this.config.messages?.forgotPasswordSuccess || 'Password reset link sent to your email.');
                
                // Reset form
                this.forms.forgotPassword.email = '';
            });
        },
        
        // Check for password reset parameters in URL
        checkForPasswordReset() {
            const urlParams = new URLSearchParams(window.location.search);
            const token = urlParams.get('token');
            
            console.log('Checking URL parameters...');
            console.log('URL search:', window.location.search);
            console.log('Token found:', token);
            
            if (token) {
                console.log('Password reset token detected in URL:', token);
                this.validateResetToken(token);
            } else {
                console.log('No token found in URL');
            }
        },
        
        // Validate reset token with backend
        validateResetToken(token) {
            console.log('=== VALIDATING RESET TOKEN ===');
            this.loading = true;
            
            this.makeApiRequest('/household/validate-reset-token', {
                token: token
            }, 'POST', (error, response) => {
                this.loading = false;
                
                if (error) {
                    console.error('Token validation failed:', error);
                    this.showMessage('error', error.message || 'Invalid or expired reset token.');
                    return;
                }
                
                if (response.success) {
                    console.log('Token validation successful:', response.data);
                    
                    // Activate reset mode
                    this.isResetMode = true;
                    this.resetToken = token;
                    this.activeTab = 'reset-password';
                    
                    // Populate reset form with validated email
                    this.forms.resetPassword = {
                        token: token,
                        email: response.data.email,
                        password: '',
                        password_confirmation: ''
                    };
                    
                    console.log('Reset mode activated for email:', response.data.email);
                } else {
                    console.error('Token validation failed:', response.message);
                    this.showMessage('error', response.message || 'Invalid or expired reset token.');
                }
            });
        },
        
        // Validate reset password form
        validateResetPassword() {
            const form = this.forms.resetPassword;
            
            if (!form.token || !form.email || !form.password || !form.password_confirmation) {
                this.showMessage('error', 'Please fill in all required fields.');
                return false;
            }
            
            if (form.password !== form.password_confirmation) {
                this.showMessage('error', 'Passwords do not match.');
                return false;
            }
            
            if (form.password.length < 8) {
                this.showMessage('error', 'Password must be at least 8 characters long.');
                return false;
            }
            
            return true;
        },
        
        // Submit reset password form
        submitResetPassword() {
            if (!this.validateResetPassword()) return;
            
            this.loading = true;
            this.clearMessage();
            
            console.log('=== PASSWORD RESET ATTEMPT ===');
            console.log('Token:', this.forms.resetPassword.token);
            console.log('Email:', this.forms.resetPassword.email);
            
            this.makeApiRequest('/household/reset-password', {
                token: this.forms.resetPassword.token,
                email: this.forms.resetPassword.email,
                password: this.forms.resetPassword.password,
                password_confirmation: this.forms.resetPassword.password_confirmation
            }, 'POST', (error, response) => {
                this.loading = false;
                
                if (error) {
                    this.showMessage('error', error.message || 'Password reset failed. Please try again.');
                    return;
                }
                
                console.log('=== PASSWORD RESET SUCCESS ===');
                console.log('Response:', response);
                
                // Check if we received a login token
                const token = response.data?.token || response.token;
                
                if (token) {
                    console.log('Auto-login token received:', token);
                    
                    // Store token and log in automatically
                    localStorage.setItem('parish_portal_token', token);
                    
                    // Update reactive login state
                    this.loggedIn = true;
                    
                    // Force Alpine.js to update
                    this.forceUpdate();
                    
                    this.showMessage('success', 'Password has been reset successfully! You are now logged in.');
                    
                    // Reset form and exit reset mode, then switch to dashboard
                    setTimeout(() => {
                        this.cancelReset();
                        this.activeTab = 'dashboard';
                        this.dashboardTab = 'members';
                        
                        // Load dashboard data
                        setTimeout(() => {
                            this.loadDashboard();
                        }, 100);
                    }, 2000);
                } else {
                    // Fallback if no token provided
                    this.showMessage('success', 'Password has been reset successfully! You can now log in with your new password.');
                    
                    // Reset form and exit reset mode
                    setTimeout(() => {
                        this.cancelReset();
                    }, 3000);
                }
            });
        },
        
        // Cancel password reset and return to login
        cancelReset() {
            this.isResetMode = false;
            this.resetToken = null;
            this.activeTab = 'login';
            
            // Reset form
            this.forms.resetPassword = {
                token: '',
                email: '',
                password: '',
                password_confirmation: ''
            };
            
            // Clear URL parameters
            if (window.history && window.history.replaceState) {
                window.history.replaceState({}, document.title, window.location.pathname);
            }
            
            this.clearMessage();
            console.log('Reset mode cancelled, returned to login');
        },
        
        // Logout user
        logout() {
            // Clear token immediately
            localStorage.removeItem('parish_portal_token');
            
            // Update state immediately 
            this.loggedIn = false;
            this.activeTab = 'login';
            this.dashboardTab = 'members';
            this.isResetMode = false;
            this.resetToken = null;
            this.clearMessage();
            
            // Reset all forms and data
            this.forms.login = { email: '', password: '', rememberMe: false };
            this.dashboard = { 
                user: null,
                household: null, 
                members: [], 
                loading: false,
                editing: false
            };
            this.householdForm = {
                name: '',
                email: '',
                mobile: '',
                address: ''
            };
            
            // Force DOM state update after brief delay
            setTimeout(() => {
                this.checkAndFixDOMState();
            }, 10);
        },
        
        // Check if token exists in localStorage (non-reactive)
        hasToken() {
            const token = localStorage.getItem('parish_portal_token');
            return !!token;
        },
        
        // Check if user is logged in (reactive)
        isLoggedIn() {
            return this.loggedIn;
        },
        
        // Get current view for template reactivity
        get currentView() {
            if (this.loggedIn) {
                return 'dashboard';
            }
            return this.activeTab;
        },
        
        // Force Alpine.js to update by incrementing counter and triggering reactivity
        forceUpdate() {
            this.forceUpdateCounter++;
            
            // Also trigger reactivity on key state properties by reassigning them
            const currentLoggedIn = this.loggedIn;
            const currentActiveTab = this.activeTab;
            
            // Brief toggle to trigger Alpine.js watchers
            this.loggedIn = !currentLoggedIn;
            this.loggedIn = currentLoggedIn;
            
            this.activeTab = currentActiveTab === 'login' ? 'dashboard' : 'login';
            this.activeTab = currentActiveTab;
        },
        
        // Debug method to check current state
        debugState() {
            console.log('=== COMPONENT DEBUG STATE ===');
            console.log('loggedIn:', this.loggedIn);
            console.log('activeTab:', this.activeTab);
            console.log('dashboardTab:', this.dashboardTab);
            console.log('hasToken():', this.hasToken());
            console.log('localStorage token:', localStorage.getItem('parish_portal_token'));
            console.log('forceUpdateCounter:', this.forceUpdateCounter);
            console.log('================================');
            return {
                loggedIn: this.loggedIn,
                activeTab: this.activeTab,
                dashboardTab: this.dashboardTab,
                hasToken: this.hasToken(),
                forceUpdateCounter: this.forceUpdateCounter
            };
        },
        
        // Debug dashboard visibility
        debugDashboardVisibility() {
            console.log('=== DASHBOARD VISIBILITY DEBUG ===');
            console.log('Component state:');
            console.log('  loggedIn:', this.loggedIn);
            console.log('  activeTab:', this.activeTab);
            console.log('  dashboardTab:', this.dashboardTab);
            console.log('  dashboard.loading:', this.dashboard.loading);
            
            console.log('DOM elements:');
            const dashboardWrapper = document.querySelector('.parish-portal-dashboard-wrapper');
            const dashboardContent = document.querySelector('.parish-portal-dashboard-content');
            const membersSection = document.querySelector('.parish-portal-dashboard-section[x-show*="members"]');
            const householdSection = document.querySelector('.parish-portal-dashboard-section[x-show*="household"]');
            const loadingIndicator = document.querySelector('[x-show="dashboard.loading"]');
            
            console.log('  dashboardWrapper:', !!dashboardWrapper, dashboardWrapper ? dashboardWrapper.style.display : 'N/A');
            console.log('  dashboardContent:', !!dashboardContent, dashboardContent ? dashboardContent.style.display : 'N/A');
            console.log('  membersSection:', !!membersSection, membersSection ? membersSection.style.display : 'N/A');
            console.log('  householdSection:', !!householdSection, householdSection ? householdSection.style.display : 'N/A');
            console.log('  loadingIndicator:', !!loadingIndicator, loadingIndicator ? loadingIndicator.style.display : 'N/A');
            
            console.log('Alpine.js state:');
            console.log('  window.Alpine available:', !!window.Alpine);
            console.log('  Alpine initialized on container:', !!(document.querySelector('[x-data]') && document.querySelector('[x-data]').__x));
            
            console.log('===================================');
            
            // Try to force fix the state
            this.checkAndFixDOMState();
        },
        
        // Emergency logout fallback
        emergencyLogout() {
            localStorage.removeItem('parish_portal_token');
            this.loggedIn = false;
            this.activeTab = 'login';
            // Force DOM state correction instead of problematic forceUpdate
            setTimeout(() => {
                this.checkAndFixDOMState();
            }, 10);
        },
        
        // Check and fix DOM state if Alpine.js reactivity fails
        checkAndFixDOMState() {
            console.log('Checking DOM state - loggedIn:', this.loggedIn, 'activeTab:', this.activeTab, 'dashboardTab:', this.dashboardTab);
            
            // Find the elements that should be visible/hidden
            const loggedOutSections = document.querySelectorAll('[x-show="!isLoggedIn()"]');
            const loggedInSections = document.querySelectorAll('[x-show="isLoggedIn()"]');
            
            console.log('Found loggedOutSections:', loggedOutSections.length);
            console.log('Found loggedInSections:', loggedInSections.length);
            
            // Fix display state based on current login status
            if (!this.loggedIn) {
                // User should be logged out - show login sections, hide dashboard sections
                loggedOutSections.forEach(el => {
                    if (el.style.display === 'none') {
                        console.log('Showing logged-out section:', el);
                        el.style.display = 'block';
                    }
                });
                
                loggedInSections.forEach(el => {
                    if (el.style.display !== 'none') {
                        console.log('Hiding logged-in section:', el);
                        el.style.display = 'none';
                    }
                });
                
                // Ensure the active tab content is visible when logged out
                const activeTabContent = document.querySelector(`[x-show="activeTab === '${this.activeTab}'"`);
                if (activeTabContent && activeTabContent.style.display === 'none') {
                    console.log('Showing active tab content:', this.activeTab);
                    activeTabContent.style.display = 'block';
                }
                
                console.log('DOM state corrected for logged-out user');
            } else {
                // User should be logged in - show dashboard sections, hide login sections
                loggedOutSections.forEach(el => {
                    if (el.style.display !== 'none') {
                        console.log('Hiding logged-out section:', el);
                        el.style.display = 'none';
                    }
                });
                
                loggedInSections.forEach(el => {
                    if (el.style.display === 'none') {
                        console.log('Showing logged-in section:', el);
                        el.style.display = 'block';
                    }
                });
                
                // Fix dashboard tab content visibility when logged in
                const membersDashboardSection = document.querySelector('.parish-portal-dashboard-section[x-show*="members"]');
                const householdDashboardSection = document.querySelector('.parish-portal-dashboard-section[x-show*="household"]');
                
                console.log('Found members dashboard section:', !!membersDashboardSection);
                console.log('Found household dashboard section:', !!householdDashboardSection);
                console.log('Current dashboardTab:', this.dashboardTab);
                
                if (membersDashboardSection) {
                    console.log('Members section x-show attribute:', membersDashboardSection.getAttribute('x-show'));
                }
                if (householdDashboardSection) {
                    console.log('Household section x-show attribute:', householdDashboardSection.getAttribute('x-show'));
                }
                
                // Show/hide members section
                if (membersDashboardSection) {
                    console.log('Members section current display:', membersDashboardSection.style.display, 'should show:', this.dashboardTab === 'members');
                    if (this.dashboardTab === 'members') {
                        if (membersDashboardSection.style.display === 'none' || membersDashboardSection.style.display === '') {
                            console.log('Showing members dashboard section');
                            membersDashboardSection.style.display = 'block';
                        }
                    } else {
                        if (membersDashboardSection.style.display !== 'none') {
                            console.log('Hiding members dashboard section');
                            membersDashboardSection.style.display = 'none';
                        }
                    }
                }
                
                // Show/hide household section
                if (householdDashboardSection) {
                    console.log('Household section current display:', householdDashboardSection.style.display, 'should show:', this.dashboardTab === 'household');
                    if (this.dashboardTab === 'household') {
                        if (householdDashboardSection.style.display === 'none' || householdDashboardSection.style.display === '') {
                            console.log('Showing household dashboard section');
                            householdDashboardSection.style.display = 'block';
                        }
                    } else {
                        if (householdDashboardSection.style.display !== 'none') {
                            console.log('Hiding household dashboard section');
                            householdDashboardSection.style.display = 'none';
                        }
                    }
                }
                
                // Also check for the dashboard content wrapper that might be hidden by loading state
                const dashboardContent = document.querySelector('.parish-portal-dashboard-content');
                const dashboardLoading = document.querySelector('[x-show="dashboard.loading"]');
                console.log('Dashboard content element found:', !!dashboardContent);
                console.log('Dashboard loading element found:', !!dashboardLoading);
                console.log('Dashboard loading state:', this.dashboard.loading);
                
                // Force show dashboard content if loading is false
                if (dashboardContent && !this.dashboard.loading) {
                    if (dashboardContent.style.display === 'none' || dashboardContent.style.display === '') {
                        console.log('Showing dashboard content (was hidden)');
                        dashboardContent.style.display = 'block';
                    }
                }
                
                // Hide loading indicator if not loading
                if (dashboardLoading && !this.dashboard.loading) {
                    if (dashboardLoading.style.display !== 'none') {
                        console.log('Hiding dashboard loading indicator');
                        dashboardLoading.style.display = 'none';
                    }
                }
                
                console.log('DOM state corrected for logged-in user');
            }
        },
        
        // Load dashboard data
        loadDashboard() {
            this.dashboard.loading = true;
            
            // Load household data first
            this.makeApiRequest('/household', null, 'GET', (error, householdResponse) => {
                if (error) {
                    console.error('Failed to load household data:', error);
                    this.showMessage('error', 'Failed to load dashboard data.');
                    this.dashboard.loading = false;
                    return;
                }
                
                // Handle different response formats: {household: {...}}, {data: {...}}, or direct {...}
                const householdData = householdResponse.household || householdResponse.data || householdResponse;
                this.dashboard.household = householdData;
                
                // Populate household form with current data - check different possible field names
                this.householdForm = {
                    name: householdData.household_name || householdData.name || '',
                    email: householdData.email || '',
                    mobile: householdData.mobile || '',
                    address: householdData.address || ''
                };
                
                // Load household members
                this.makeApiRequest('/household/members', null, 'GET', (error, membersResponse) => {
                    this.dashboard.loading = false;
                    
                    if (error) {
                        console.error('Failed to load members data:', error);
                        this.showMessage('error', 'Failed to load members data.');
                        return;
                    }
                    
                    // Handle different response formats: {members: [...]}, {data: [...]}, or direct [...]
                    let membersArray;
                    if (membersResponse.members) {
                        membersArray = membersResponse.members;
                    } else if (membersResponse.data && Array.isArray(membersResponse.data)) {
                        membersArray = membersResponse.data;
                    } else if (Array.isArray(membersResponse)) {
                        membersArray = membersResponse;
                    } else {
                        membersArray = [];
                    }
                    
                    this.dashboard.members = membersArray;
                });
            });
        },
        
        // Update household information
        updateHousehold() {
            this.loading = true;
            this.clearMessage();
            
            this.makeApiRequest('/household', {
                name: this.householdForm.name,
                email: this.householdForm.email,
                mobile: this.householdForm.mobile,
                address: this.householdForm.address
            }, 'PUT', (error, response) => {
                this.loading = false;
                
                if (error) {
                    this.showMessage('error', error.message || 'Failed to update household information.');
                    return;
                }
                
                console.log('Update household response:', response);
                
                // Update local data - handle different response formats
                const updatedHouseholdData = response.household || response.data || response;
                this.dashboard.household = updatedHouseholdData;
                
                console.log('Updated household data:', updatedHouseholdData);
                
                // Update the form with the response data to ensure consistency
                this.householdForm = {
                    name: updatedHouseholdData.household_name || updatedHouseholdData.name || this.householdForm.name,
                    email: updatedHouseholdData.email || this.householdForm.email,
                    mobile: updatedHouseholdData.mobile || this.householdForm.mobile,
                    address: updatedHouseholdData.address || this.householdForm.address
                };
                
                this.showMessage('success', 'Household information updated successfully.');
            });
        },
        
        // Show add member form
        showAddMemberForm() {
            this.showMemberForm = true;
            this.editingMember = false;
            this.memberForm = {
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
                confirmation_certificate_uploaded_at: ''
            };
            this.clearMessage();
        },
        
        // Show edit member form
        showEditMemberForm(member) {
            this.showMemberForm = true;
            this.editingMember = true;
            this.memberForm = {
                id: member.id,
                first_name: member.first_name || '',
                last_name: member.last_name || '',
                email: member.email || '',
                phone: member.phone || '',
                mobile: member.mobile || '',
                date_of_birth: this.formatDateForInput(member.date_of_birth),
                occupation: member.occupation || '',
                skills: member.skills || '',
                id_number: member.id_number || '',
                baptised: !!member.baptised,
                baptism_date: this.formatDateForInput(member.baptism_date),
                baptism_parish: member.baptism_parish || '',
                baptism_certificate_exists: !!member.baptism_certificate_exists,
                baptism_certificate_filename: '',
                baptism_certificate_uploaded_at: '',
                first_communion: !!member.first_communion,
                first_communion_date: this.formatDateForInput(member.first_communion_date),
                first_communion_parish: member.first_communion_parish || '',
                first_communion_certificate_exists: !!member.first_communion_certificate_exists,
                first_communion_certificate_filename: '',
                first_communion_certificate_uploaded_at: '',
                confirmed: !!member.confirmed,
                confirmation_date: this.formatDateForInput(member.confirmation_date),
                confirmation_parish: member.confirmation_parish || '',
                confirmation_certificate_exists: !!member.confirmation_certificate_exists,
                confirmation_certificate_filename: '',
                confirmation_certificate_uploaded_at: ''
            };
            this.clearMessage();
            
            // Load certificate information if member exists
            if (member.id) {
                this.loadMemberCertificates(member.id);
            }
        },
        
        // Hide member form
        hideMemberForm() {
            this.showMemberForm = false;
            this.editingMember = false;
            this.memberForm = {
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
                confirmation_certificate_uploaded_at: ''
            };
            this.clearMessage();
        },
        
        // Validate member form
        validateMemberForm() {
            if (!this.memberForm.first_name || !this.memberForm.last_name) {
                this.showMessage('error', 'First name and last name are required.');
                return false;
            }
            return true;
        },
        
        // Submit member form (handles both add and edit)
        submitMemberForm() {
            if (!this.validateMemberForm()) return;
            
            this.loading = true;
            this.clearMessage();
            
            const isEditing = this.editingMember && this.memberForm.id;
            const endpoint = isEditing ? `/members/${this.memberForm.id}` : '/household/members';
            const method = isEditing ? 'PUT' : 'POST';
            const operation = isEditing ? 'UPDATE' : 'ADD';
            
            console.log(`=== ${operation} MEMBER ATTEMPT ===`);
            console.log('Member data:', this.memberForm);
            console.log('Endpoint:', endpoint);
            console.log('Method:', method);
            
            this.makeApiRequest(endpoint, {
                first_name: this.memberForm.first_name,
                last_name: this.memberForm.last_name,
                email: this.memberForm.email || null,
                phone: this.memberForm.phone || null,
                mobile: this.memberForm.mobile || null,
                date_of_birth: this.memberForm.date_of_birth || null,
                occupation: this.memberForm.occupation || null,
                skills: this.memberForm.skills || null,
                id_number: this.memberForm.id_number || null,
                baptised: this.memberForm.baptised ? 1 : 0,
                baptism_date: this.memberForm.baptism_date || null,
                baptism_parish: this.memberForm.baptism_parish || null,
                first_communion: this.memberForm.first_communion ? 1 : 0,
                first_communion_date: this.memberForm.first_communion_date || null,
                first_communion_parish: this.memberForm.first_communion_parish || null,
                confirmed: this.memberForm.confirmed ? 1 : 0,
                confirmation_date: this.memberForm.confirmation_date || null,
                confirmation_parish: this.memberForm.confirmation_parish || null
            }, method, (error, response) => {
                this.loading = false;
                
                if (error) {
                    console.log(`${operation.toLowerCase()} member error:`, error);
                    this.showMessage('error', error.message || `Failed to ${operation.toLowerCase()} member. Please try again.`);
                    return;
                }
                
                console.log(`${operation.toLowerCase()} member response:`, response);
                
                const successMessage = isEditing ? 'Member updated successfully!' : 'Member added successfully!';
                this.showMessage('success', successMessage);
                
                // Reset form and hide it
                this.hideMemberForm();
                
                // Reload members list to show the changes
                this.loadMembers();
            });
        },
        
        // Load only members (separate from full dashboard load)
        loadMembers() {
            this.makeApiRequest('/household/members', null, 'GET', (error, membersResponse) => {
                if (error) {
                    console.error('Failed to load members:', error);
                    this.showMessage('error', 'Failed to reload members list.');
                    return;
                }
                
                console.log('Members reload response:', membersResponse);
                
                // Handle different response formats
                let membersArray;
                if (membersResponse.members) {
                    membersArray = membersResponse.members;
                } else if (membersResponse.data && Array.isArray(membersResponse.data)) {
                    membersArray = membersResponse.data;
                } else if (Array.isArray(membersResponse)) {
                    membersArray = membersResponse;
                } else {
                    membersArray = [];
                }
                
                this.dashboard.members = membersArray;
                console.log('Members reloaded:', this.dashboard.members);
            });
        },
        
        // Edit member
        editMember(member) {
            console.log('Edit member:', member);
            this.showEditMemberForm(member);
        },
        
        // Load member certificates
        loadMemberCertificates(memberId) {
            console.log(`=== LOADING CERTIFICATES FOR MEMBER ${memberId} ===`);
            
            this.makeApiRequest(`/members/${memberId}/certificates`, null, 'GET', (error, response) => {
                if (error) {
                    console.log('Failed to load certificates:', error);
                    // Don't show error to user - certificates are optional
                    return;
                }
                
                console.log('Certificates response:', response);
                
                // Handle certificate data structure - certificates are organized by type
                const certificateData = response.data || response;
                
                console.log('Certificate data:', certificateData);
                
                // Check each certificate type
                const certificateTypes = ['baptism', 'first_communion', 'confirmation'];
                
                certificateTypes.forEach(certType => {
                    const cert = certificateData[certType];
                    if (cert && cert !== null) {
                        // Set the exists flag
                        this.memberForm[certType + '_certificate_exists'] = true;
                        
                        // Store certificate details for display
                        this.memberForm[certType + '_certificate_filename'] = cert.file_name || cert.original_name || cert.filename || 'Certificate';
                        this.memberForm[certType + '_certificate_uploaded_at'] = cert.uploaded_at || cert.created_at;
                        
                        console.log(`Found ${certType} certificate:`, cert.file_name || cert.original_name || cert.filename);
                    } else {
                        // Ensure flags are properly set to false if no certificate
                        this.memberForm[certType + '_certificate_exists'] = false;
                        this.memberForm[certType + '_certificate_filename'] = '';
                        this.memberForm[certType + '_certificate_uploaded_at'] = '';
                    }
                });
            });
        },
        
        // Handle certificate upload
        handleCertificateUpload(certificateType, event) {
            const file = event.target.files[0];
            if (!file) return;
            
            console.log(`=== CERTIFICATE UPLOAD: ${certificateType} ===`);
            console.log('File:', file.name, 'Size:', file.size, 'Type:', file.type);
            
            // Validate file type
            const allowedTypes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
            if (!allowedTypes.includes(file.type)) {
                this.showMessage('error', 'Please upload a PDF, JPG, JPEG, or PNG file.');
                return;
            }
            
            // Validate file size (10MB limit)
            const maxSize = 10 * 1024 * 1024; // 10MB
            if (file.size > maxSize) {
                this.showMessage('error', 'File size must be less than 10MB.');
                return;
            }
            
            if (!this.memberForm.id) {
                this.showMessage('error', 'Please save the member first before uploading certificates.');
                return;
            }
            
            this.uploadCertificate(certificateType, file);
        },
        
        // Upload certificate to API
        uploadCertificate(certificateType, file) {
            this.loading = true;
            
            const formData = new FormData();
            formData.append('file', file);
            formData.append('certificate_type', certificateType);
            
            console.log(`Uploading ${certificateType} certificate with form data:`, {
                file: file.name,
                certificate_type: certificateType
            });
            
            const xhr = new XMLHttpRequest();
            const endpoint = `/members/${this.memberForm.id}/certificates`;
            
            this.getApiConfig((configError, apiConfig) => {
                if (configError) {
                    console.error('Failed to get API config:', configError);
                    this.loading = false;
                    this.showMessage('error', 'Failed to upload certificate.');
                    return;
                }
                
                const token = localStorage.getItem('parish_portal_token');
                
                // Construct URL with proper API prefix handling (same logic as makeApiRequest)
                let baseUrl = apiConfig.apiUrl.replace(/\/+$/, ''); // Remove trailing slashes
                let url;
                if (baseUrl.includes('/api')) {
                    // URL already has /api somewhere, use baseUrl + endpoint
                    url = baseUrl + endpoint;
                } else {
                    // URL doesn't have /api, add it
                    url = baseUrl + '/api' + endpoint;
                }
                
                xhr.open('POST', url, true);
                xhr.setRequestHeader('Authorization', 'Bearer ' + token);
                // Don't set Content-Type - let browser set it for FormData
                
                xhr.onload = () => {
                    this.loading = false;
                    
                    if (xhr.status >= 200 && xhr.status < 300) {
                        try {
                            const response = JSON.parse(xhr.responseText);
                            console.log('Certificate upload response:', response);
                            
                            // Update certificate exists flag
                            this.memberForm[certificateType + '_certificate_exists'] = true;
                            
                            // Store filename information
                            const filename = response.filename || response.data?.filename || response.original_name || file.name;
                            this.memberForm[certificateType + '_certificate_filename'] = filename;
                            this.memberForm[certificateType + '_certificate_uploaded_at'] = new Date().toISOString();
                            
                            console.log(`Certificate filename stored: ${filename}`);
                            
                            this.showMessage('success', `${this.formatCertificateType(certificateType)} certificate uploaded successfully.`);
                        } catch (e) {
                            console.error('Failed to parse upload response:', e);
                            this.showMessage('error', 'Failed to upload certificate.');
                        }
                    } else {
                        let errorMessage = `HTTP ${xhr.status}: ${xhr.statusText}`;
                        try {
                            const errorData = JSON.parse(xhr.responseText);
                            errorMessage = errorData.message || errorMessage;
                        } catch (e) {
                            // Use default error message
                        }
                        this.showMessage('error', errorMessage);
                    }
                };
                
                xhr.onerror = () => {
                    this.loading = false;
                    this.showMessage('error', 'Network error occurred while uploading certificate.');
                };
                
                xhr.send(formData);
            });
        },
        
        // Download certificate
        downloadCertificate(certificateType) {
            if (!this.memberForm.id) {
                this.showMessage('error', 'No member selected.');
                return;
            }
            
            console.log(`=== DOWNLOAD CERTIFICATE: ${certificateType} ===`);
            
            this.getApiConfig((configError, apiConfig) => {
                if (configError) {
                    console.error('Failed to get API config:', configError);
                    this.showMessage('error', 'Failed to download certificate.');
                    return;
                }
                
                const token = localStorage.getItem('parish_portal_token');
                const endpoint = `/members/${this.memberForm.id}/certificates/${certificateType}/download`;
                
                // Construct URL with proper API prefix handling (same logic as makeApiRequest)
                let baseUrl = apiConfig.apiUrl.replace(/\/+$/, ''); // Remove trailing slashes
                let url;
                if (baseUrl.includes('/api')) {
                    // URL already has /api somewhere, use baseUrl + endpoint
                    url = baseUrl + endpoint;
                } else {
                    // URL doesn't have /api, add it
                    url = baseUrl + '/api' + endpoint;
                }
                
                // Create a temporary link to download the file
                const link = document.createElement('a');
                link.href = url;
                link.style.display = 'none';
                link.target = '_blank';
                
                // Add authorization header by making a request and creating blob URL
                const xhr = new XMLHttpRequest();
                xhr.open('GET', url, true);
                xhr.setRequestHeader('Authorization', 'Bearer ' + token);
                xhr.responseType = 'blob';
                
                xhr.onload = () => {
                    if (xhr.status >= 200 && xhr.status < 300) {
                        const blob = xhr.response;
                        const downloadUrl = window.URL.createObjectURL(blob);
                        
                        link.href = downloadUrl;
                        link.download = `${this.formatCertificateType(certificateType)}_Certificate.pdf`;
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                        
                        // Clean up the object URL
                        setTimeout(() => window.URL.revokeObjectURL(downloadUrl), 100);
                    } else {
                        this.showMessage('error', 'Failed to download certificate.');
                    }
                };
                
                xhr.onerror = () => {
                    this.showMessage('error', 'Network error occurred while downloading certificate.');
                };
                
                xhr.send();
            });
        },
        
        // Remove certificate
        removeCertificate(certificateType) {
            if (!this.memberForm.id) {
                this.showMessage('error', 'No member selected.');
                return;
            }
            
            if (!confirm(`Are you sure you want to remove the ${this.formatCertificateType(certificateType)} certificate?`)) {
                return;
            }
            
            console.log(`=== REMOVE CERTIFICATE: ${certificateType} ===`);
            
            this.loading = true;
            
            const endpoint = `/members/${this.memberForm.id}/certificates/${certificateType}`;
            
            this.makeApiRequest(endpoint, null, 'DELETE', (error, response) => {
                this.loading = false;
                
                if (error) {
                    console.log('Remove certificate error:', error);
                    this.showMessage('error', error.message || 'Failed to remove certificate.');
                    return;
                }
                
                console.log('Remove certificate response:', response);
                
                // Update certificate exists flag
                this.memberForm[certificateType + '_certificate_exists'] = false;
                
                // Clear filename information
                this.memberForm[certificateType + '_certificate_filename'] = '';
                this.memberForm[certificateType + '_certificate_uploaded_at'] = '';
                
                this.showMessage('success', `${this.formatCertificateType(certificateType)} certificate removed successfully.`);
            });
        },
        
        // Format certificate type for display
        formatCertificateType(certificateType) {
            switch (certificateType) {
                case 'baptism':
                    return 'Baptism';
                case 'first_communion':
                    return 'First Communion';
                case 'confirmation':
                    return 'Confirmation';
                default:
                    return certificateType;
            }
        },
        
        // Date formatting utility to handle timezone issues
        formatDateForInput(dateValue) {
            if (!dateValue) return '';
            
            // If it's already in YYYY-MM-DD format, return as is
            if (/^\d{4}-\d{2}-\d{2}$/.test(dateValue)) {
                return dateValue;
            }
            
            // If it's an ISO string (with timezone), extract just the date part
            if (typeof dateValue === 'string' && dateValue.includes('T')) {
                return dateValue.split('T')[0];
            }
            
            // If it's a Date object, format it
            if (dateValue instanceof Date) {
                const year = dateValue.getFullYear();
                const month = String(dateValue.getMonth() + 1).padStart(2, '0');
                const day = String(dateValue.getDate()).padStart(2, '0');
                return `${year}-${month}-${day}`;
            }
            
            // Try to parse as date and format
            try {
                const date = new Date(dateValue);
                if (!isNaN(date.getTime())) {
                    const year = date.getFullYear();
                    const month = String(date.getMonth() + 1).padStart(2, '0');
                    const day = String(date.getDate()).padStart(2, '0');
                    return `${year}-${month}-${day}`;
                }
            } catch (e) {
                console.warn('Failed to parse date:', dateValue, e);
            }
            
            return '';
        },
        
        // Format date for display (can be customized for locale)
        formatDateForDisplay(dateValue) {
            if (!dateValue) return '';
            
            try {
                // Parse the date (handling both ISO strings and simple dates)
                let date;
                if (typeof dateValue === 'string' && dateValue.includes('T')) {
                    // ISO string - extract date part and parse as local date
                    const datePart = dateValue.split('T')[0];
                    const [year, month, day] = datePart.split('-');
                    date = new Date(year, month - 1, day); // month is 0-indexed
                } else if (typeof dateValue === 'string') {
                    const [year, month, day] = dateValue.split('-');
                    date = new Date(year, month - 1, day); // month is 0-indexed
                } else {
                    date = new Date(dateValue);
                }
                
                if (isNaN(date.getTime())) {
                    return dateValue; // Return original if can't parse
                }
                
                // Format for display (DD/MM/YYYY format)
                const day = String(date.getDate()).padStart(2, '0');
                const month = String(date.getMonth() + 1).padStart(2, '0');
                const year = date.getFullYear();
                return `${day}/${month}/${year}`;
            } catch (e) {
                console.warn('Failed to format date for display:', dateValue, e);
                return dateValue;
            }
        },
        
        // Force refresh component state (useful for debugging)
        refreshComponent() {
            console.log('Refreshing component state...');
            // Update reactive login state from localStorage
            this.loggedIn = this.hasToken();
            
            if (this.loggedIn) {
                this.activeTab = 'dashboard';
                this.loadDashboard();
            } else {
                this.activeTab = 'login';
                this.dashboard = {
                    user: null,
                    household: null,
                    members: [],
                    loading: false,
                    editing: false
                };
                this.householdForm = {
                    name: '',
                    email: '',
                    mobile: '',
                    address: ''
                };
            }
        },
        
        // Get API configuration from direct config (no AJAX needed)
        getApiConfig(callback) {
            // Return cached config if available
            if (this._cachedApiConfig) {
                callback(null, this._cachedApiConfig);
                return;
            }
            
            if (!this.config || !this.config.apiUrl) {
                callback(new Error('API URL not configured'), null);
                return;
            }
            
            // Cache the config for future use
            this._cachedApiConfig = {
                apiUrl: this.config.apiUrl
            };
            
            callback(null, this._cachedApiConfig);
        },
        
        // Make direct API request to Laravel (like matthew-connector)
        makeApiRequest(endpoint, data, method = 'POST', callback) {
            this.getApiConfig((configError, apiConfig) => {
                if (configError) {
                    console.error('Failed to get API config:', configError);
                    callback(configError, null);
                    return;
                }
                
                const token = localStorage.getItem('parish_portal_token');
                const xhr = new XMLHttpRequest();
                // Construct full API URL
                let baseUrl = apiConfig.apiUrl.replace(/\/+$/, ''); // Remove trailing slashes
                
                // Handle various URL formats:
                // If URL already contains /api, use it as is
                // If URL doesn't contain /api, add it
                let url;
                if (baseUrl.includes('/api')) {
                    // URL already has /api somewhere, use baseUrl + endpoint
                    url = baseUrl + endpoint;
                } else {
                    // URL doesn't have /api, add it
                    url = baseUrl + '/api' + endpoint;
                }
                
                xhr.open(method, url, true);
                xhr.setRequestHeader('Accept', 'application/json');
                xhr.setRequestHeader('Content-Type', 'application/json');
                
                if (token && !endpoint.includes('/login') && !endpoint.includes('/register') && !endpoint.includes('/forgot-password')) {
                    xhr.setRequestHeader('Authorization', 'Bearer ' + token);
                }
                
                xhr.onreadystatechange = () => {
                    if (xhr.readyState === 4) {
                        if (xhr.status >= 200 && xhr.status < 300) {
                            try {
                                const responseData = JSON.parse(xhr.responseText);
                                callback(null, responseData);
                            } catch (e) {
                                console.error('Failed to parse response JSON:', e);
                                callback(new Error('Failed to parse response'), null);
                            }
                        } else {
                            let errorMessage = `HTTP ${xhr.status}: ${xhr.statusText}`;
                            try {
                                const errorData = JSON.parse(xhr.responseText);
                                errorMessage = errorData.message || errorMessage;
                            } catch (e) {
                                // Use default error message
                            }
                            callback(new Error(errorMessage), null);
                        }
                    }
                };
                
                xhr.onerror = () => {
                    console.error('Network error occurred');
                    callback(new Error('Network error occurred'), null);
                };
                
                if (data && method !== 'GET') {
                    xhr.send(JSON.stringify(data));
                } else {
                    xhr.send();
                }
            });
        }
    };
    
    // Store as global component and return
    window.parishPortalComponent = component;
    return component;
}

// Initialize Alpine.js component when page loads
document.addEventListener('DOMContentLoaded', function() {
    console.log('Parish Portal: Initializing component...');
    
    // Wait for Alpine.js to be available
    const waitForAlpine = setInterval(() => {
        if (typeof Alpine !== 'undefined') {
            clearInterval(waitForAlpine);
            
            // Initialize the Parish Portal component
            const component = parishPortal();
            
            // Make formatting functions globally available for Alpine expressions
            window.formatDateForDisplay = component.formatDateForDisplay.bind(component);
            window.formatDateForInput = component.formatDateForInput.bind(component);
            
            console.log('Parish Portal: Component initialized with date formatting');
        }
    }, 50);
});
