/**
 * Member Table Component
 * Handles the display and management of the members table
 */

(function($) {
    'use strict';

class MemberTable {
    constructor(container, options = {}) {
        this.container = container;
        this.options = {
            onEdit: null,
            onDelete: null,
            ...options
        };
        
        this.members = [];
        
        this.init();
    }
    
    init() {
        this.bindEvents();
    }
    
    bindEvents() {
        // Edit button clicks
        $(this.container).on('click', '.parish-portal-edit-member-btn', (e) => {
            e.preventDefault();
            const memberId = $(e.target).closest('.parish-portal-edit-member-btn').data('member-id');
            const member = this.getMemberById(memberId);
            
            if (member && this.options.onEdit) {
                this.options.onEdit(member);
            }
        });
        
        // Delete button clicks (if implemented)
        $(this.container).on('click', '.parish-portal-delete-member-btn', (e) => {
            e.preventDefault();
            const memberId = $(e.target).closest('.parish-portal-delete-member-btn').data('member-id');
            const member = this.getMemberById(memberId);
            
            if (member && this.options.onDelete) {
                this.options.onDelete(member);
            }
        });
    }
    
    setMembers(members) {
        this.members = members || [];
        this.render();
    }
    
    addMember(member) {
        this.members.push(member);
        this.render();
    }
    
    updateMember(updatedMember) {
        const index = this.members.findIndex(m => m.id === updatedMember.id);
        if (index !== -1) {
            this.members[index] = updatedMember;
            this.render();
        }
    }
    
    removeMember(memberId) {
        this.members = this.members.filter(m => m.id !== memberId);
        this.render();
    }
    
    getMemberById(memberId) {
        return this.members.find(m => m.id == memberId);
    }
    
    render() {
        const container = $(this.container);
        
        if (this.members.length === 0) {
            this.renderEmptyState(container);
        } else {
            this.renderTable(container);
        }
    }
    
    renderEmptyState(container) {
        container.html(`
            <div class="parish-portal-no-members">
                <div class="parish-portal-empty-state">
                    <span class="dashicons dashicons-groups parish-portal-empty-icon"></span>
                    <h3>No members yet</h3>
                    <p>Add the first member to your household to get started.</p>
                </div>
            </div>
        `);
        
        // Hide table and show no members message
        container.find('.parish-portal-members-table').hide();
        container.find('.parish-portal-no-members').show();
    }
    
    renderTable(container) {
        const tableHtml = `
            <div class="parish-portal-members-table-container">
                <table class="parish-portal-members-table">
                    <thead>
                        <tr>
                            <th>Name</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${this.renderTableRows()}
                    </tbody>
                </table>
            </div>
        `;
        
        container.html(tableHtml);
        
        // Show table and hide no members message
        container.find('.parish-portal-members-table').show();
        container.find('.parish-portal-no-members').hide();
    }
    
    renderTableRows() {
        return this.members.map(member => {
            return `
                <tr data-member-id="${member.id}">
                    <td>
                        <strong>${this.escapeHtml(member.first_name)} ${this.escapeHtml(member.last_name)}</strong>
                    </td>
                    <td>
                        <button type="button" 
                                class="parish-portal-edit-member-btn parish-portal-submit parish-portal-secondary"
                                data-member-id="${member.id}"
                                title="Edit ${this.escapeHtml(member.first_name)} ${this.escapeHtml(member.last_name)}"
                                style="padding: 6px 12px; height: auto; min-height: 32px; line-height: 1.2;">
                            <span class="dashicons dashicons-edit" style="font-size: 14px; line-height: 1;"></span>
                            Edit
                        </button>
                    </td>
                </tr>
            `;
        }).join('');
    }
    
    
    formatDate(dateString) {
        if (!dateString) return '';
        
        try {
            const date = new Date(dateString);
            return date.toLocaleDateString();
        } catch (e) {
            return dateString;
        }
    }
    
    escapeHtml(unsafe) {
        if (typeof unsafe !== 'string') return '';
        
        return unsafe
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }
    
    showLoading() {
        $(this.container).html(`
            <div class="parish-portal-loading">
                <div class="parish-portal-spinner"></div>
                <p>Loading members...</p>
            </div>
        `);
    }
    
    showError(message) {
        $(this.container).html(`
            <div class="parish-portal-error">
                <span class="dashicons dashicons-warning parish-portal-error-icon"></span>
                <h3>Error Loading Members</h3>
                <p>${this.escapeHtml(message)}</p>
            </div>
        `);
    }
    
    // Utility methods
    getMembers() {
        return this.members;
    }
    
    getCount() {
        return this.members.length;
    }
    
    clear() {
        this.members = [];
        this.render();
    }
}

// Export for use in other files
if (typeof window !== 'undefined') {
    window.MemberTable = MemberTable;
}

})(jQuery);
