// Admin settings (templates/_admin_settings.html): the New user / Edit dialog,
// avatars, and opening the deactivate/delete dialog.

'use strict';

// Store current editing user ID globally
let currentEditUserId = null;

// The one dialog (#user-dialog) shows either the create form or the edit
// form: New user in the table's heading row opens the first, a row's Edit
// the second (Phil, 2026-12-19: neither sits on the page any more).
function userDialog(mode, title) {
    const dialog = document.getElementById('user-dialog');
    document.getElementById('form-title').textContent = title;
    document.getElementById('create-user-form').classList.toggle('hidden', mode !== 'create');
    document.getElementById('edit-user-form').classList.toggle('hidden', mode !== 'edit');
    if (!dialog.open) dialog.showModal();
}

function openCreateUser() {
    currentEditUserId = null;
    document.getElementById('create-user-form').reset();
    userDialog('create', 'New user');
    document.getElementById('new-user-username').focus();
}

// Fill the edit form with the user in a table row's Edit button, and open it
function showEditForm(userId, username, email, isActive, isAdmin, avatarUrl, household) {
    currentEditUserId = userId;

    // Populate user info
    const avatarImg = document.getElementById('edit-avatar-img');
    const avatarPlaceholder = document.getElementById('edit-avatar-placeholder');
    const removeAvatarBtn = document.getElementById('remove-avatar-btn');

    if (avatarUrl && avatarUrl !== '') {
        // Show image, hide placeholder
        avatarImg.src = '/static/' + avatarUrl;
        avatarImg.classList.remove('hidden');
        avatarPlaceholder.classList.add('hidden');
        removeAvatarBtn.classList.remove('hidden');
    } else {
        // Show placeholder, hide image
        avatarImg.classList.add('hidden');
        avatarPlaceholder.classList.remove('hidden');
        avatarPlaceholder.textContent = username[0].toUpperCase();
        removeAvatarBtn.classList.add('hidden');
    }

    document.getElementById('edit-username').textContent = username;
    document.getElementById('edit-email-display').textContent = email;

    // Set all hidden user IDs
    for (const id of ['email', 'password', 'admin', 'active', 'household-in', 'household-out']) {
        document.getElementById('edit-user-id-' + id).value = userId;
    }
    document.getElementById('remove-user-btn').dataset.userId = userId;

    // Household: in one (name it, offer Remove) or not (offer Add to)
    const inForm = document.getElementById('edit-household-in');
    const outForm = document.getElementById('edit-household-out');
    inForm.classList.toggle('hidden', !household);
    outForm.classList.toggle('hidden', !!household);
    if (household) {
        document.getElementById('edit-household-name').textContent = 'In ' + household + '.';
        inForm.dataset.confirm = 'Remove ' + username + ' from ' + household + "? Nobody's books are touched.";
    } else {
        // They can't start a household with themselves
        const select = document.getElementById('edit-household-choice');
        select.querySelectorAll('option[data-user-id]').forEach(option => {
            option.hidden = option.disabled = option.dataset.userId === String(userId);
        });
        if (select.selectedOptions[0] && select.selectedOptions[0].disabled) {
            const first = [...select.options].find(o => !o.disabled);
            if (first) select.value = first.value;
        }
        // Nothing to choose (no households, nobody else free): say so
        outForm.querySelector('button[type=submit]').disabled = ![...select.options].some(o => !o.disabled);
    }

    // Update toggle button styles
    const adminBtn = document.getElementById('admin-toggle-btn');
    const activeBtn = document.getElementById('active-toggle-btn');

    if (isAdmin) {
        adminBtn.textContent = 'Revoke Admin';
        adminBtn.className = 'w-full px-4 py-2 bg-red-900/50 hover:bg-red-900/70 text-red-400 rounded-lg transition-colors';
    } else {
        adminBtn.textContent = 'Make Admin';
        adminBtn.className = 'w-full px-4 py-2 bg-accent hover:bg-accent-hover text-on-accent rounded-lg btn';
    }

    if (isActive) {
        activeBtn.textContent = 'Deactivate';
        activeBtn.className = 'w-full px-4 py-2 bg-red-900/50 hover:bg-red-900/70 text-red-400 rounded-lg transition-colors';
    } else {
        activeBtn.textContent = 'Activate';
        activeBtn.className = 'w-full px-4 py-2 bg-accent hover:bg-accent-hover text-on-accent rounded-lg btn';
    }

    userDialog('edit', 'Edit ' + username);
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', function() {
    document.querySelectorAll('.edit-user-btn').forEach(function(btn) {
        btn.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            const d = this.dataset;
            showEditForm(parseInt(d.userId), d.username, d.email, d.isActive === '1',
                         d.isAdmin === '1', d.avatarUrl, d.household);
        });
    });
});

// Upload avatar for user being edited
async function uploadUserAvatar(event) {
    const file = event.target.files[0];
    if (!file || !currentEditUserId) return;

    console.log('Uploading avatar for user', currentEditUserId, file);

    // Validate file type
    const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp', 'image/avif'];
    if (!allowedTypes.includes(file.type)) {
        showFlashMessage('error', 'Please upload a valid image file (PNG, JPG, GIF, or WebP)');
        return;
    }

    // Show loading text
    const statusText = document.getElementById('admin-avatar-status');
    if (statusText) {
        statusText.classList.remove('hidden');
    }

    // Create FormData and append file and user_id
    const formData = new FormData();
    formData.append('avatar', file);
    formData.append('user_id', currentEditUserId);

    try {
        // Get CSRF token from meta tag or form
        const csrfToken = document.querySelector('input[name="csrf_token"]').value;
        formData.append('csrf_token', csrfToken);

        const response = await fetch('/admin/upload_user_avatar', {
            method: 'POST',
            body: formData
        });

        const data = await response.json();
        console.log('Upload response:', data);

        if (response.ok && data.success) {
            // Hide status text
            if (statusText) {
                statusText.classList.add('hidden');
            }

            // Update avatar display
            const avatarImg = document.getElementById('edit-avatar-img');
            const avatarPlaceholder = document.getElementById('edit-avatar-placeholder');
            const removeAvatarBtn = document.getElementById('remove-avatar-btn');

            avatarImg.src = data.avatar_url + '?t=' + new Date().getTime();
            avatarImg.classList.remove('hidden');
            avatarPlaceholder.classList.add('hidden');
            removeAvatarBtn.classList.remove('hidden');

            // Update avatar in user table if visible
            const userRow = document.querySelector(`tr[data-user-id="${currentEditUserId}"]`);
            if (userRow) {
                const tableAvatar = userRow.querySelector('.user-table-avatar');
                if (tableAvatar) {
                    tableAvatar.src = data.avatar_url + '?t=' + new Date().getTime();
                }
            }

            showFlashMessage('success', data.message || 'Avatar uploaded successfully!');
        } else {
            showFlashMessage('error', data.message || 'Failed to upload avatar');

            // Hide status text on error
            if (statusText) {
                statusText.classList.add('hidden');
            }
        }
    } catch (error) {
        console.error('Upload error:', error);
        showFlashMessage('error', 'An error occurred while uploading avatar');

        // Hide status text on error
        if (statusText) {
            statusText.classList.add('hidden');
        }
    }

    // Reset file input
    event.target.value = '';
}

// Remove avatar for user being edited
async function removeUserAvatar() {
    if (!currentEditUserId) return;

    if (!await confirmDialog('Remove this user\'s avatar?')) return;

    try {
        // Get CSRF token
        const csrfToken = document.querySelector('input[name="csrf_token"]').value;

        const response = await fetch('/admin/remove_user_avatar', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': csrfToken
            },
            body: JSON.stringify({ user_id: currentEditUserId })
        });

        const data = await response.json();
        console.log('Remove response:', data);

        if (response.ok && data.success) {
            // Update avatar display
            const avatarImg = document.getElementById('edit-avatar-img');
            const avatarPlaceholder = document.getElementById('edit-avatar-placeholder');
            const removeAvatarBtn = document.getElementById('remove-avatar-btn');
            const username = document.getElementById('edit-username').textContent;

            avatarImg.classList.add('hidden');
            avatarPlaceholder.classList.remove('hidden');
            avatarPlaceholder.textContent = username[0].toUpperCase();
            removeAvatarBtn.classList.add('hidden');

            // Update avatar in user table if visible
            const userRow = document.querySelector(`tr[data-user-id="${currentEditUserId}"]`);
            if (userRow) {
                const tableAvatarContainer = userRow.querySelector('.user-avatar-container');
                if (tableAvatarContainer) {
                    // Replace image with placeholder
                    tableAvatarContainer.innerHTML = `
                        <div class="h-8 w-8 avatar bg-accent flex items-center justify-center text-on-accent text-sm font-bold">
                            ${escapeHtml(username[0].toUpperCase())}
                        </div>
                    `;
                }
            }

            showFlashMessage('success', data.message || 'Avatar removed successfully!');
        } else {
            showFlashMessage('error', data.message || 'Failed to remove avatar');
        }
    } catch (error) {
        console.error('Remove error:', error);
        showFlashMessage('error', 'An error occurred while removing avatar');
    }
}

registerActions({
    openCreateUser: () => openCreateUser(),
    closeUserDialog: () => document.getElementById('user-dialog').close(),
    uploadUserAvatar: (input, event) => uploadUserAvatar(event),
    removeUserAvatar: () => removeUserAvatar(),
    // The button's data-user-id is set by showEditForm. openAccountRemoval is in script.js.
    openUserRemoval: button => openAccountRemoval('/admin/users/' + encodeURIComponent(button.dataset.userId) + '/removal'),
});
