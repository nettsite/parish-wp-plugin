<?php

class Parish_Portal_Member_Form {
    
    /**
     * Render member form (reusable for registration, add member, edit member)
     *
     * @param string $unique_id Unique container ID
     * @param string $form_type Type of form: 'register', 'add', or 'edit'
     * @param string $form_id The HTML form ID
     * @param bool $include_household Whether to include household fields
     * @param bool $include_auth Whether to include authentication fields
     */
    public static function render($unique_id, $form_type = 'register', $form_id = 'member-form', $include_household = true, $include_auth = true) {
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
                           name="id_number">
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
                           name="phone">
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
        <?php self::render_sacraments_section($unique_id, $form_type, $is_registration); ?>
        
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
     * Render sacraments section
     */
    private static function render_sacraments_section($unique_id, $form_type, $is_registration) {
        ?>
        <div class="parish-portal-form-section">
            <h5 class="parish-portal-section-title"><?php _e('Sacramental Information', 'parish-portal'); ?></h5>
            
            <?php 
            $sacraments = [
                'baptism' => ['name' => 'baptised', 'label' => __('Baptism', 'parish-portal')],
                'first_communion' => ['name' => 'first_communion', 'label' => __('First Communion', 'parish-portal')],
                'confirmation' => ['name' => 'confirmed', 'label' => __('Confirmation', 'parish-portal')],
                'marriage' => ['name' => 'married', 'label' => __('Marriage', 'parish-portal')]
            ];
            
            foreach ($sacraments as $sacrament_type => $sacrament_info): 
            ?>
            <div class="parish-portal-sacrament-group">
                <div class="parish-portal-field">
                    <label class="parish-portal-checkbox-label">
                        <input type="checkbox" 
                               name="<?php echo esc_attr($sacrament_info['name']); ?>"
                               data-sacrament="<?php echo esc_attr($sacrament_type); ?>">
                        <?php echo esc_html($sacrament_info['label']); ?>
                    </label>
                </div>
                
                <div class="parish-portal-sacrament-details" 
                     id="<?php echo esc_attr($sacrament_type); ?>-details">
                    <div class="parish-portal-field-row">
                        <div class="parish-portal-field parish-portal-field-half">
                            <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-<?php echo $sacrament_type; ?>-date"><?php _e('Date', 'parish-portal'); ?></label>
                            <input type="date" 
                                   id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-<?php echo $sacrament_type; ?>-date" 
                                   name="<?php echo esc_attr($sacrament_type); ?>_date">
                        </div>
                        
                        <div class="parish-portal-field parish-portal-field-half">
                            <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-<?php echo $sacrament_type; ?>-parish"><?php _e('Parish', 'parish-portal'); ?></label>
                            <input type="text" 
                                   id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-<?php echo $sacrament_type; ?>-parish" 
                                   name="<?php echo esc_attr($sacrament_type); ?>_parish" 
                                   placeholder="Parish Name">
                        </div>
                    </div>
                    
                    <?php if (!$is_registration): ?>
                    <!-- Certificate upload section for existing members -->
                    <div class="parish-portal-field certificate-upload-section">
                        <label for="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-<?php echo $sacrament_type; ?>-certificate">
                            <?php _e('Certificate', 'parish-portal'); ?>
                        </label>
                        <input type="file" 
                               id="<?php echo esc_attr($unique_id); ?>-<?php echo $form_type; ?>-<?php echo $sacrament_type; ?>-certificate" 
                               name="<?php echo esc_attr($sacrament_type); ?>_certificate" 
                               accept=".pdf,.jpg,.jpeg,.png"
                               class="parish-portal-file-input">
                        <div class="parish-portal-help-text">
                            <small><?php _e('Upload certificate (PDF, JPG, PNG)', 'parish-portal'); ?></small>
                        </div>
                    </div>
                    <?php endif; ?>
                </div>
            </div>
            <?php endforeach; ?>
        </div>
        <?php
    }
}