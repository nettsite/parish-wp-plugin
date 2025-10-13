/**
 * Member Form Component
 * Handles member form functionality for registration, adding, and editing members
 */

(function($) {
    'use strict';

class MemberForm {
    constructor(container, options = {}) {
        this.container = container;
        this.options = {
            mode: 'add', // 'add', 'edit', 'register'
            onSubmit: null,
            onCancel: null,
            ...options
        };
        
        this.formData = this.getEmptyMemberData();
        this.isLoading = false;
        this.currentMemberId = null;

        this.init();
    }
    
    init() {
        this.bindEvents();
        this.initializeSacramentToggles();
        this.initializeCertificateHandlers();
    }
    
    bindEvents() {
        // Unbind existing events to prevent duplicates
        $(this.container).off('.memberForm');

        // Form submission
        $(this.container).on('submit.memberForm', (e) => {
            e.preventDefault();
            this.handleSubmit();
        });

        // Sacrament checkboxes - use event delegation
        $(this.container).on('change.memberForm', 'input[type="checkbox"][data-sacrament]', (e) => {
            const sacramentType = $(e.target).data('sacrament');
            const isChecked = $(e.target).is(':checked');
            this.toggleSacramentDetails(sacramentType, isChecked);
        });

        // Password toggles
        $(this.container).on('click.memberForm', '.parish-portal-password-toggle', (e) => {
            e.preventDefault();
            this.togglePasswordVisibility(e.target);
        });

        // Cancel button
        $(this.container).on('click.memberForm', '.parish-portal-cancel-btn', (e) => {
            e.preventDefault();
            this.handleCancel();
        });
    }
    
    initializeSacramentToggles() {
        const sacraments = ['baptism', 'first_communion', 'confirmation', 'marriage'];
        sacraments.forEach(sacrament => {
            const checkbox = $(this.container).find(`input[data-sacrament="${sacrament}"]`);
            const isChecked = checkbox.is(':checked');
            
            if (checkbox.length) {
                this.toggleSacramentDetails(sacrament, isChecked);
            } else {
                // If no checkbox found in container, try global selector
                const globalCheckbox = $(`input[data-sacrament="${sacrament}"]`);
                if (globalCheckbox.length) {
                    this.toggleSacramentDetails(sacrament, globalCheckbox.is(':checked'));
                }
            }
        });
    }

    initializeCertificateHandlers() {
        const container = $(this.container);

        // Handle certificate download
        container.off('click.certificateDownload').on('click.certificateDownload', '.parish-portal-certificate-download', (e) => {
            e.preventDefault();
            const sacramentType = $(e.currentTarget).data('sacrament');
            this.downloadCertificate(sacramentType);
        });

        // Handle certificate removal
        container.off('click.certificateRemove').on('click.certificateRemove', '.parish-portal-certificate-remove', (e) => {
            e.preventDefault();
            const sacramentType = $(e.currentTarget).data('sacrament');
            this.handleCertificateRemoval(sacramentType);
        });
    }

    downloadCertificate(sacramentType) {

        if (!this.currentMemberId) {
            console.error('No member ID available for download');
            return;
        }

        // Use the Parish Portal API to get the download URL or initiate download
        if (window.ParishPortal && window.ParishPortal.makeApiRequest) {
            const config = window.ParishPortal.getConfig();
            if (config && config.apiUrl) {
                const token = localStorage.getItem('parish_portal_token');
                let baseUrl = config.apiUrl.replace(/\/+$/, '');
                let downloadUrl = baseUrl.includes('/api') ?
                    `${baseUrl}/members/${this.currentMemberId}/certificates/${sacramentType}/download` :
                    `${baseUrl}/api/members/${this.currentMemberId}/certificates/${sacramentType}/download`;

                // Create a form to submit with proper authentication
                const form = document.createElement('form');
                form.method = 'GET';
                form.action = downloadUrl;
                form.target = '_blank';
                form.style.display = 'none';

                // Add authorization header via hidden input (if the API supports it)
                // Alternatively, we can use fetch to download and create blob URL
                this.downloadWithFetch(downloadUrl, token, sacramentType);
            }
        }
    }

    downloadWithFetch(url, token, sacramentType) {
        fetch(url, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Accept': '*/*'
            }
        })
        .then(response => {
            if (!response.ok) {
                throw new Error(`Download failed: ${response.status} ${response.statusText}`);
            }
            return response.blob();
        })
        .then(blob => {
            // Create a blob URL and trigger download
            const blobUrl = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = blobUrl;
            link.download = `${sacramentType}_certificate`;
            link.style.display = 'none';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(blobUrl);

        })
        .catch(error => {
            console.error('Download failed:', error);
            if (window.ParishPortal?.showMessage) {
                window.ParishPortal.showMessage('error', `Failed to download ${sacramentType} certificate: ${error.message}`);
            }
        });
    }

    handleCertificateRemoval(sacramentType) {

        if (!this.currentMemberId) {
            console.error('No member ID available for removal');
            return;
        }

        // Show confirmation dialog
        if (!confirm(`Are you sure you want to remove the ${sacramentType} certificate? This action cannot be undone.`)) {
            return;
        }

        // Remove certificate via API
        this.removeCertificate(this.currentMemberId, sacramentType, (error, result) => {
            if (error) {
                console.error('Certificate removal failed:', error);
                if (window.ParishPortal?.showMessage) {
                    window.ParishPortal.showMessage('error', `Failed to remove ${sacramentType} certificate: ${error.message}`);
                }
            } else {
                if (window.ParishPortal?.showMessage) {
                    window.ParishPortal.showMessage('success', `${sacramentType} certificate removed successfully`);
                }

                // Update the UI to show upload field
                const container = $(this.container);
                const certificateSection = container.find(`#${sacramentType}-details .certificate-upload-section`);
                this.showUploadField(certificateSection, sacramentType);
            }
        });
    }

    setSacramentVisibilityWhenReady() {

        // Use multiple strategies to detect when the parent becomes visible
        this.waitForParentVisibility();
    }

    waitForParentVisibility() {
        const container = $(this.container);
        const maxAttempts = 20;
        let attempts = 0;

        const checkAndApply = () => {
            attempts++;

            // Check if any parent has display: none
            let hasHiddenParent = false;
            let currentElement = container;
            for (let i = 0; i < 10; i++) {
                currentElement = currentElement.parent();
                if (currentElement.length === 0) break;

                const display = currentElement.css('display');
                if (display === 'none') {
                    hasHiddenParent = true;
                    break;
                }
            }

            if (!hasHiddenParent) {
                this.applySacramentVisibility();
                return true; // Success
            } else if (attempts >= maxAttempts) {
                        this.applySacramentVisibility();
                return true; // Give up
            } else {
                // Try again after a delay
                setTimeout(checkAndApply, 100);
                return false; // Continue trying
            }
        };

        // Start checking
        checkAndApply();
    }

    applySacramentVisibility() {
        if (!this.pendingSacramentVisibility) {
            return;
        }

        Object.keys(this.pendingSacramentVisibility).forEach(sacramentType => {
            const isVisible = this.pendingSacramentVisibility[sacramentType];
            this.setSacramentVisibility(sacramentType, isVisible);
        });
    }

    setSacramentVisibility(sacramentType, isVisible) {
        const detailsElement = $(`#${sacramentType}-details`);

        if (detailsElement.length === 0) {
            console.warn(`No sacrament details element found for ${sacramentType}`);
            return;
        }

        if (isVisible) {
            // Method 1: Remove classes and add visible class
            detailsElement.removeClass('sacrament-details-hidden').addClass('sacrament-details-visible');

            // Method 2: Remove any conflicting inline styles
            detailsElement.css('display', '');

            // Method 3: Force inline display block with highest specificity
            detailsElement[0].style.setProperty('display', 'block', 'important');

            // Method 4: Use jQuery show() as backup
            detailsElement.show();

            // Method 5: Add a forcing CSS class if the visible class isn't working
            detailsElement.addClass('force-visible-sacrament');

            // Method 6: Try to force visibility with multiple approaches
            setTimeout(() => {
                if (detailsElement[0].offsetHeight === 0) {
                    detailsElement[0].style.cssText = 'display: block !important; height: auto !important; overflow: visible !important;';
                }
            }, 10);

            // Check parent containers for debugging purposes
            const element = detailsElement[0];
            let parent = element.parentElement;
            let level = 1;
            while (parent && level <= 6) {
                const parentStyle = window.getComputedStyle(parent);

                // Look for specific hiding CSS
                if (parent.offsetHeight === 0 || parent.offsetWidth === 0) {
                    console.warn(`Zero dimensions found at parent level ${level} for ${sacramentType}`);
                }

                parent = parent.parentElement;
                level++;
            }

            // Check if form container is inside a hidden tab
            const formContainer = detailsElement.closest('.parish-portal-member-form-container');
            if (formContainer.length > 0) {
                const tabContainer = formContainer.closest('.parish-portal-tab-content');
                if (tabContainer.length > 0 && !tabContainer.hasClass('active')) {
                    // Force the tab to be active
                    $('.parish-portal-tab-content').removeClass('active');
                    tabContainer.addClass('active');

                    // Also update any corresponding tab buttons
                    const tabButtons = $('.parish-portal-tab, .parish-portal-dashboard-tab');
                    tabButtons.removeClass('active');

                    // Try to find and activate the corresponding tab button
                    const memberTab = tabButtons.filter('[data-tab*="member"], [onclick*="member"]').first();
                    if (memberTab.length > 0) {
                        memberTab.addClass('active');
                    }

                    // Retry the visibility setting after tab activation
                    setTimeout(() => {
                        this.setSacramentVisibility(sacramentType, isVisible);
                    }, 100);

                    return; // Exit early to let the retry handle it
                }
            }

        } else {
            detailsElement.removeClass('sacrament-details-visible').addClass('sacrament-details-hidden');
            detailsElement.css('display', 'none');
        }
    }

    toggleSacramentDetails(sacramentType, isChecked, clearFields = true) {
        const detailsElement = $(`#${sacramentType}-details`);

        if (isChecked) {
            // Method 0: Add sacrament-checked class to parent group for CSS fallback
            const sacramentGroup = detailsElement.closest('.parish-portal-sacrament-group');
            sacramentGroup.addClass('sacrament-checked');

            // Method 1: Remove classes and add visible class
            detailsElement.removeClass('sacrament-details-hidden').addClass('sacrament-details-visible');

            // Method 2: Remove any conflicting inline styles
            detailsElement.css('display', '');

            // Method 3: Force inline display block
            detailsElement.css('display', 'block');

            // Method 4: Use jQuery show()
            detailsElement.show();

            // Method 5: Force with important
            detailsElement[0].style.setProperty('display', 'block', 'important');

        } else {
            // Remove sacrament-checked class from parent group
            const sacramentGroup = detailsElement.closest('.parish-portal-sacrament-group');
            sacramentGroup.removeClass('sacrament-checked');

            detailsElement.removeClass('sacrament-details-visible').addClass('sacrament-details-hidden');
            detailsElement.css('display', 'none');
            // Clear the fields when hiding (unless we're in edit mode)
            if (clearFields) {
                detailsElement.find('input').val('');
            }
        }
    }
    
    
    togglePasswordVisibility(toggleButton) {
        const $toggle = $(toggleButton);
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
            this.options.onSubmit(formData, this.options.mode);
        }
    }
    
    handleCancel() {
        if (this.options.onCancel) {
            this.options.onCancel();
        }
    }
    
    collectFormData() {
        const container = $(this.container);

        const firstName = container.find('input[name="first_name"]').val() || '';
        const lastName = container.find('input[name="last_name"]').val() || '';
        
        return {
            // Personal Information
            first_name: firstName,
            last_name: lastName,
            date_of_birth: container.find('input[name="date_of_birth"]').val() || null,
            id_number: container.find('input[name="id_number"]').val() || null,
            
            // Contact Information
            email: container.find('input[name="email"]').val() || '',
            phone: container.find('input[name="phone"]').val() || '',
            mobile: container.find('input[name="mobile"]').val() || '',
            
            // Professional Information
            occupation: container.find('input[name="occupation"]').val() || '',
            skills: container.find('textarea[name="skills"]').val() || '',
            
            // Household Information (if present)
            household_name: container.find('input[name="household_name"]').val() || '',
            address: container.find('textarea[name="address"]').val() || '',
            
            // Sacraments
            baptised: container.find('input[name="baptised"]').is(':checked'),
            baptism_date: container.find('input[name="baptism_date"]').val() || null,
            baptism_parish: container.find('input[name="baptism_parish"]').val() || '',
            
            first_communion: container.find('input[name="first_communion"]').is(':checked'),
            first_communion_date: container.find('input[name="first_communion_date"]').val() || null,
            first_communion_parish: container.find('input[name="first_communion_parish"]').val() || '',
            
            confirmed: container.find('input[name="confirmed"]').is(':checked'),
            confirmation_date: container.find('input[name="confirmation_date"]').val() || null,
            confirmation_parish: container.find('input[name="confirmation_parish"]').val() || '',
            
            married: container.find('input[name="married"]').is(':checked'),
            marriage_date: container.find('input[name="marriage_date"]').val() || null,
            marriage_parish: container.find('input[name="marriage_parish"]').val() || '',

            // Authentication (if present)
            password: container.find('input[name="password"]').val() || '',
            password_confirmation: container.find('input[name="confirm_password"]').val() || '',
            terms_accepted: container.find('input[name="terms_accepted"]').is(':checked')
        };
    }

    collectFormDataWithFiles() {
        const container = $(this.container);

        // Get basic form data
        const formData = this.collectFormData();

        // Create FormData object for file uploads
        const formDataObj = new FormData();

        // Add all basic form data
        Object.keys(formData).forEach(key => {
            if (formData[key] !== null && formData[key] !== undefined) {
                formDataObj.append(key, formData[key]);
            }
        });

        // Add certificate files
        const sacraments = ['baptism', 'first_communion', 'confirmation', 'marriage'];
        let hasFiles = false;

        sacraments.forEach(sacrament => {
            const fileInput = container.find(`input[name="${sacrament}_certificate"]`)[0];
            if (fileInput && fileInput.files && fileInput.files.length > 0) {
                const file = fileInput.files[0];
                formDataObj.append(`${sacrament}_certificate`, file);
                hasFiles = true;
            }
        });

        return {
            data: formDataObj,
            hasFiles: hasFiles,
            regularData: formData
        };
    }

    uploadCertificates(memberId, callback) {
        const container = $(this.container);
        const sacraments = ['baptism', 'first_communion', 'confirmation', 'marriage'];

        const uploadPromises = [];
        let uploadCount = 0;

        sacraments.forEach(sacrament => {
            const fileInput = container.find(`input[name="${sacrament}_certificate"]`)[0];
            if (fileInput && fileInput.files && fileInput.files.length > 0) {
                const file = fileInput.files[0];
                uploadCount++;

                const uploadPromise = new Promise((resolve, reject) => {
                    const formData = new FormData();
                    formData.append('certificate_type', sacrament);
                    formData.append('file', file);

                    // Use global Parish Portal instance to make API request
                    if (window.ParishPortal && window.ParishPortal.makeApiRequest) {
                        window.ParishPortal.makeApiRequest(
                            `/members/${memberId}/certificates`,
                            formData,
                            'POST',
                            (error, response) => {
                                if (error) {
                                    console.error(`Error uploading ${sacrament} certificate:`, error);
                                    reject(error);
                                } else {
                                    resolve(response);
                                }
                            }
                        );
                    } else {
                        reject(new Error('Parish Portal API not available'));
                    }
                });

                uploadPromises.push(uploadPromise);
            }
        });

        if (uploadCount === 0) {
            callback(null, { message: 'No certificates to upload' });
            return;
        }

        Promise.allSettled(uploadPromises).then(results => {
            const successful = results.filter(result => result.status === 'fulfilled');
            const failed = results.filter(result => result.status === 'rejected');

            if (failed.length > 0) {
                const errorMessages = failed.map(result => result.reason.message).join(', ');
                callback(new Error(`Some certificate uploads failed: ${errorMessages}`), {
                    successful: successful.length,
                    failed: failed.length,
                    details: results
                });
            } else {
                callback(null, {
                    message: `Successfully uploaded ${successful.length} certificates`,
                    successful: successful.length,
                    details: results
                });
            }
        });
    }

    fetchCertificates(memberId, callback) {
        if (!memberId) {
            callback(null, {});
            return;
        }

        // Use global Parish Portal instance to make API request
        if (window.ParishPortal && window.ParishPortal.makeApiRequest) {
            window.ParishPortal.makeApiRequest(
                `/members/${memberId}/certificates`,
                null,
                'GET',
                (error, response) => {
                    if (error) {
                        console.error('Error fetching certificates:', error);
                        callback(error, null);
                    } else {
                        callback(null, response.certificates || response.data || response);
                    }
                }
            );
        } else {
            callback(new Error('Parish Portal API not available'), null);
        }
    }

    removeCertificate(memberId, certificateType, callback) {
        if (!memberId || !certificateType) {
            callback(new Error('Member ID and certificate type are required'), null);
            return;
        }

        // Use global Parish Portal instance to make API request
        if (window.ParishPortal && window.ParishPortal.makeApiRequest) {
            window.ParishPortal.makeApiRequest(
                `/members/${memberId}/certificates/${certificateType}`,
                null,
                'DELETE',
                (error, response) => {
                    if (error) {
                        console.error(`Error removing ${certificateType} certificate:`, error);
                        callback(error, null);
                    } else {
                        callback(null, response);
                    }
                }
            );
        } else {
            callback(new Error('Parish Portal API not available'), null);
        }
    }

    updateCertificateDisplay(certificates) {
        const container = $(this.container);
        const sacraments = ['baptism', 'first_communion', 'confirmation', 'marriage'];

        sacraments.forEach(sacrament => {
            const certificate = certificates[sacrament];
            const sacramentDetails = container.find(`#${sacrament}-details`);
            let certificateSection = container.find(`#${sacrament}-details .certificate-upload-section`);

            // If certificate section doesn't exist, create it
            if (certificateSection.length === 0 && sacramentDetails.length > 0) {
                sacramentDetails.append('<div class="parish-portal-field certificate-upload-section"></div>');
                certificateSection = sacramentDetails.find('.certificate-upload-section');
            }

            if (certificateSection.length > 0) {
                if (certificate && certificate !== null) {
                    this.showCertificateInfo(certificateSection, sacrament, certificate);
                } else {
                    this.showUploadField(certificateSection, sacrament);
                }
            } else {
                console.warn(`Could not find or create certificate section for ${sacrament}`);
            }
        });
    }

    showCertificateInfo(certificateSection, sacramentType, certificate) {
        const fileName = certificate.file_name || certificate.original_name || certificate.filename || 'Certificate';
        const uploadedAt = certificate.uploaded_at || certificate.created_at;

        const certificateHtml = `
            <label>Certificate</label>
            <div class="parish-portal-certificate-info">
                <div class="parish-portal-certificate-file">
                    <span class="parish-portal-file-icon">📄</span>
                    <span class="parish-portal-file-name">${fileName}</span>
                    ${uploadedAt ? `<span class="parish-portal-file-date">(${new Date(uploadedAt).toLocaleDateString()})</span>` : ''}
                </div>
                <div class="parish-portal-certificate-actions">
                    <button type="button" class="parish-portal-btn parish-portal-btn-secondary parish-portal-certificate-download"
                            data-sacrament="${sacramentType}">
                        Download
                    </button>
                    <button type="button" class="parish-portal-btn parish-portal-btn-danger parish-portal-certificate-remove"
                            data-sacrament="${sacramentType}">
                        Remove
                    </button>
                </div>
            </div>
        `;

        // Replace the file input with certificate info
        certificateSection.html(certificateHtml);
    }

    showUploadField(certificateSection, sacramentType) {
        // Generate unique ID for the file input
        const containerId = $(this.container).attr('id') || 'parish-portal-member-form';
        const inputId = `${containerId}-${sacramentType}-certificate`;

        const uploadHtml = `
            <label for="${inputId}">Certificate</label>
            <input type="file"
                   id="${inputId}"
                   name="${sacramentType}_certificate"
                   accept=".pdf,.jpg,.jpeg,.png"
                   class="parish-portal-file-input">
            <div class="parish-portal-help-text">
                <small>Upload certificate (PDF, JPG, PNG)</small>
            </div>
        `;

        // Replace certificate info with file input
        certificateSection.html(uploadHtml);
    }

    validateFormData(data) {
        const missingFields = [];
        
        // Always required fields
        const requiredFields = {
            'first_name': 'First Name',
            'last_name': 'Last Name'
        };
        
        // Add registration-specific required fields
        if (this.options.mode === 'register') {
            requiredFields.household_name = 'Household Name';
            requiredFields.password = 'Password';
            requiredFields.password_confirmation = 'Confirm Password';
        }
        
        // Check each required field
        for (const [fieldName, displayName] of Object.entries(requiredFields)) {
            if (!data[fieldName] || data[fieldName].trim() === '') {
                missingFields.push(displayName);
            }
        }
        
        // Check terms acceptance for registration
        if (this.options.mode === 'register' && !data.terms_accepted) {
            missingFields.push('Terms and Conditions acceptance');
        }
        
        if (missingFields.length > 0) {
            this.showError('Please fill in the following required fields: ' + missingFields.join(', '));
            return false;
        }
        
        // Validate passwords for registration
        if (this.options.mode === 'register') {
            if (data.password !== data.password_confirmation) {
                this.showError('Passwords do not match.');
                return false;
            }
            
            if (data.password.length < 6) {
                this.showError('Password must be at least 6 characters long.');
                return false;
            }
            
            // Check household contact - must have at least email or mobile
            if (!data.email && !data.mobile) {
                this.showError('The household must have at least one of email or mobile contact.');
                return false;
            }
        }
        
        // Validate email format if provided
        if (data.email) {
            const emailRegex = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;
            if (!emailRegex.test(data.email)) {
                this.showError('Please enter a valid email address.');
                return false;
            }
        }
        
        return true;
    }
    
    populateForm(memberData) {
        const container = $(this.container);

        if (!memberData) {
            return;
        }
        
        // Personal Information
        const firstNameField = container.find('input[name="first_name"]');
        firstNameField.val(memberData.first_name || '');

        const lastNameField = container.find('input[name="last_name"]');
        lastNameField.val(memberData.last_name || '');

        const dobField = container.find('input[name="date_of_birth"]');
        const formattedDob = this.formatDateForInput(memberData.date_of_birth) || '';
        dobField.val(formattedDob);
        
        container.find('input[name="id_number"]').val(memberData.id_number || '');
        
        // Contact Information
        container.find('input[name="email"]').val(memberData.email || '');
        container.find('input[name="phone"]').val(memberData.phone || '');
        container.find('input[name="mobile"]').val(memberData.mobile || '');
        
        // Professional Information
        container.find('input[name="occupation"]').val(memberData.occupation || '');
        container.find('textarea[name="skills"]').val(memberData.skills || '');
        
        // Household Information (if present)
        container.find('input[name="household_name"]').val(memberData.household_name || '');
        container.find('textarea[name="address"]').val(memberData.address || '');
        
        // Sacraments
        this.setSacramentData('baptised', 'baptism', memberData);
        this.setSacramentData('first_communion', 'first_communion', memberData);
        this.setSacramentData('confirmed', 'confirmation', memberData);
        this.setSacramentData('married', 'marriage', memberData);

        // Store sacrament visibility state for when tab becomes visible
        this.pendingSacramentVisibility = {
            baptism: memberData.baptised || false,
            first_communion: memberData.first_communion || false,
            confirmation: memberData.confirmed || false,
            marriage: memberData.married || false
        };

        // Try to set visibility immediately, but also set up observer for when tab becomes visible
        this.setSacramentVisibilityWhenReady();

        // Also initialize toggles as backup
        this.initializeSacramentToggles();
        
        // Store member data for editing mode
        this.formData = { ...memberData };
    }
    
    setSacramentData(checkboxName, sacramentPrefix, memberData) {
        const container = $(this.container);

        const isCompleted = memberData[checkboxName] || false;
        const date = this.formatDateForInput(memberData[sacramentPrefix + '_date']) || '';
        const parish = memberData[sacramentPrefix + '_parish'] || '';

        const checkbox = container.find(`input[name="${checkboxName}"]`);
        const dateField = container.find(`input[name="${sacramentPrefix}_date"]`);
        const parishField = container.find(`input[name="${sacramentPrefix}_parish"]`);

        checkbox.prop('checked', isCompleted);
        dateField.val(date);
        parishField.val(parish);
    }
    
    clearForm() {
        $(this.container)[0].reset();
        this.formData = this.getEmptyMemberData();

        // Reset all sacrament details to hidden state
        const sacraments = ['baptism', 'first_communion', 'confirmation', 'marriage'];
        sacraments.forEach(sacrament => {
            const detailsElement = $(`#${sacrament}-details`);
            detailsElement.removeClass('sacrament-details-visible').addClass('sacrament-details-hidden');
        });

        this.initializeSacramentToggles();
    }
    
    setLoading(loading) {
        this.isLoading = loading;
        const submitButton = $(this.container).find('button[type="submit"]');
        const buttonText = submitButton.find('.parish-portal-button-text');
        const spinner = submitButton.find('.parish-portal-spinner');
        const loadingText = submitButton.find('.parish-portal-loading-text');
        
        if (loading) {
            buttonText.hide();
            spinner.show();
            loadingText.show();
            submitButton.prop('disabled', true);
        } else {
            buttonText.show();
            spinner.hide();
            loadingText.hide();
            submitButton.prop('disabled', false);
        }
    }
    
    showError(message) {
        if (window.ParishPortal && window.ParishPortal.showMessage) {
            window.ParishPortal.showMessage('error', message);
        } else {
            alert(message); // Fallback
        }
    }
    
    showSuccess(message) {
        if (window.ParishPortal && window.ParishPortal.showMessage) {
            window.ParishPortal.showMessage('success', message);
        } else {
            alert(message); // Fallback
        }
    }
    
    getEmptyMemberData() {
        return {
            id: null,
            first_name: '',
            last_name: '',
            date_of_birth: '',
            id_number: '',
            email: '',
            phone: '',
            mobile: '',
            occupation: '',
            skills: '',
            household_name: '',
            address: '',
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
            password_confirmation: '',
            terms_accepted: false
        };
    }
    
    // Getters and setters
    getMemberData() {
        return this.formData;
    }
    
    setMemberData(data) {
        this.formData = { ...data };
        this.currentMemberId = data.id || null;

        this.populateForm(data);

        // Fetch and display certificates if we have a member ID
        if (this.currentMemberId) {
            this.fetchCertificates(this.currentMemberId, (error, certificates) => {
                if (error) {
                    console.error('Failed to fetch certificates:', error);
                    // Don't show error to user for this, just log it
                } else {
                    this.updateCertificateDisplay(certificates);
                }
            });
        }
    }
    
    getMode() {
        return this.options.mode;
    }
    
    setMode(mode) {
        this.options.mode = mode;
    }
    
    // Helper method to format dates for HTML date inputs (YYYY-MM-DD)
    formatDateForInput(dateString) {
        if (!dateString) return '';

        try {
            const date = new Date(dateString);
            if (isNaN(date.getTime())) return '';

            // Format as YYYY-MM-DD for HTML date input
            const year = date.getFullYear();
            const month = String(date.getMonth() + 1).padStart(2, '0');
            const day = String(date.getDate()).padStart(2, '0');

            return `${year}-${month}-${day}`;
        } catch (e) {
            console.warn('Error formatting date:', dateString, e);
            return '';
        }
    }

    // Cleanup method to destroy the component
    destroy() {
        // Unbind all events with our namespace
        $(this.container).off('.memberForm');

        // Reset sacrament details visibility
        const sacraments = ['baptism', 'first_communion', 'confirmation', 'marriage'];
        sacraments.forEach(sacrament => {
            const detailsElement = $(`#${sacrament}-details`);
            detailsElement.removeClass('sacrament-details-visible sacrament-details-hidden');
        });
    }
}

// Export for use in other files
if (typeof window !== 'undefined') {
    window.MemberForm = MemberForm;
}

})(jQuery);
