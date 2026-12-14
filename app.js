const API_BASE = "https://secure-notes-backend-3r7r.onrender.com/api";

function getToken() {
  return sessionStorage.getItem('token');
}

function setToken(token) {
  sessionStorage.setItem('token', token);
}

function clearSession() {
  sessionStorage.removeItem('token');
}

function parseJwt(token) {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(base64));
  } catch {
    return null;
  }
}

function getCurrentUser() {
  const token = getToken();
  return token ? parseJwt(token) : null;
}

function logout() {
  clearSession();
  location.href = 'index.html';
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showMessage(el, text, isError = false) {
  if (!el) return;
  if (!text) {
    el.textContent = '';
    el.className = 'msg hidden';
    return;
  }
  el.textContent = text;
  el.className = `msg ${isError ? 'error' : 'success'}`;
}

async function api(path, options = {}) {
  const token = getToken();
  const res = await fetch(API_BASE + path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(options.headers || {}),
    },
  });

  if (res.status === 401 && !path.startsWith('/auth/')) {
    clearSession();
    location.href = 'index.html';
    throw new Error('Session expired. Please log in again.');
  }

  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }

  if (!res.ok) {
    const err = new Error(data.message || 'Request failed');
    err.status = res.status;
    throw err;
  }

  return data;
}

function setupNav(user) {
  const badge = document.getElementById('user-badge');
  if (badge && user) {
    badge.textContent = `Role: ${user.role} | ID: ${user.id}`;
  }

  const adminLink = document.getElementById('nav-admin-link');
  if (adminLink && user && user.role === 'admin') {
    adminLink.classList.remove('hidden');
  }

  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', logout);
  }
}

function initAuthPage() {
  if (getToken()) {
    location.href = 'notes.html';
    return;
  }

  const msgEl = document.getElementById('auth-message');
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    showMessage(msgEl, '');
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;

    try {
      const res = await api('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setToken(res.token);
      location.href = 'notes.html';
    } catch (err) {
      showMessage(msgEl, err.message, true);
    }
  });

  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    showMessage(msgEl, '');
    const name = document.getElementById('reg-name').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    const password = document.getElementById('reg-password').value;
    const rawInterests = document.getElementById('reg-interests').value;
    const interests = rawInterests
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      await api('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, password, interests }),
      });
      registerForm.reset();
      showMessage(msgEl, 'Registered successfully. You can now log in.');
    } catch (err) {
      showMessage(msgEl, err.message, true);
    }
  });
}

function initNotesPage() {
  const user = getCurrentUser();
  if (!user) {
    location.href = 'index.html';
    return;
  }
  setupNav(user);

  const msgEl = document.getElementById('notes-message');
  const noteForm = document.getElementById('note-form');
  const noteFormTitle = document.getElementById('note-form-title');
  const noteIdInput = document.getElementById('note-id');
  const noteTitleInput = document.getElementById('note-title');
  const noteBodyInput = document.getElementById('note-body');
  const noteSubmitBtn = document.getElementById('note-submit-btn');
  const noteCancelBtn = document.getElementById('note-cancel-btn');
  const notesListEl = document.getElementById('notes-list');
  const prevBtn = document.getElementById('notes-prev');
  const nextBtn = document.getElementById('notes-next');
  const pageInfoEl = document.getElementById('notes-page-info');

  const postForm = document.getElementById('post-form');
  const postTextInput = document.getElementById('post-text');
  const postsLookupForm = document.getElementById('posts-lookup-form');
  const lookupUserIdInput = document.getElementById('lookup-user-id');
  const postsResultEl = document.getElementById('posts-result');

  lookupUserIdInput.value = user.id;

  let currentPage = 1;
  const limit = 5;
  let totalPages = 1;

  function resetNoteForm() {
    noteIdInput.value = '';
    noteTitleInput.value = '';
    noteBodyInput.value = '';
    noteFormTitle.textContent = 'Create Note';
    noteSubmitBtn.textContent = 'Save Note';
    noteCancelBtn.classList.add('hidden');
  }

  function renderNotes(res) {
    totalPages = Math.max(res.totalPages || 1, 1);
    pageInfoEl.textContent = `Page ${res.page} of ${totalPages} (${res.total} total)`;
    prevBtn.disabled = res.page <= 1;
    nextBtn.disabled = res.page >= totalPages;

    if (!res.data || res.data.length === 0) {
      notesListEl.innerHTML = '<p class="muted">No notes found.</p>';
      return;
    }

    notesListEl.innerHTML = res.data
      .map(
        (note) => `
      <div class="card" data-note-id="${escapeHtml(note._id)}">
        <h3>${escapeHtml(note.title)}</h3>
        <p>${escapeHtml(note.body)}</p>
        <p class="muted">Created: ${new Date(note.createdAt).toLocaleString()}</p>
        <div class="row-actions">
          <button type="button" class="secondary edit-note-btn">Edit</button>
          <button type="button" class="danger delete-note-btn">Delete</button>
        </div>
      </div>`
      )
      .join('');

    res.data.forEach((note) => {
      const card = notesListEl.querySelector(`[data-note-id="${note._id}"]`);
      if (!card) return;
      card.querySelector('.edit-note-btn').addEventListener('click', () => {
        noteIdInput.value = note._id;
        noteTitleInput.value = note.title;
        noteBodyInput.value = note.body;
        noteFormTitle.textContent = 'Edit Note';
        noteSubmitBtn.textContent = 'Update Note';
        noteCancelBtn.classList.remove('hidden');
        noteTitleInput.focus();
      });
      card.querySelector('.delete-note-btn').addEventListener('click', async () => {
        showMessage(msgEl, '');
        try {
          await api(`/notes/${note._id}`, { method: 'DELETE' });
          showMessage(msgEl, 'Note deleted.');
          if (res.data.length === 1 && currentPage > 1) {
            currentPage -= 1;
          }
          await loadNotes();
        } catch (err) {
          showMessage(msgEl, err.message, true);
        }
      });
    });
  }

  async function loadNotes() {
    try {
      const res = await api(`/notes?page=${currentPage}&limit=${limit}`);
      renderNotes(res);
    } catch (err) {
      showMessage(msgEl, err.message, true);
    }
  }

  noteForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    showMessage(msgEl, '');
    const id = noteIdInput.value;
    const payload = {
      title: noteTitleInput.value.trim(),
      body: noteBodyInput.value.trim(),
    };

    try {
      if (id) {
        await api(`/notes/${id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        showMessage(msgEl, 'Note updated.');
      } else {
        await api('/notes', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        currentPage = 1;
        showMessage(msgEl, 'Note created.');
      }
      resetNoteForm();
      await loadNotes();
    } catch (err) {
      showMessage(msgEl, err.message, true);
    }
  });

  noteCancelBtn.addEventListener('click', resetNoteForm);
  prevBtn.addEventListener('click', () => {
    if (currentPage > 1) {
      currentPage -= 1;
      loadNotes();
    }
  });
  nextBtn.addEventListener('click', () => {
    if (currentPage < totalPages) {
      currentPage += 1;
      loadNotes();
    }
  });

  async function lookupUserPosts(targetUserId) {
    try {
      const res = await api(`/users/${encodeURIComponent(targetUserId)}/posts`);
      const u = res.data;
      const postsHtml =
        u.posts && u.posts.length > 0
          ? `<ul>${u.posts
            .map(
              (p) =>
                `<li><strong>${escapeHtml(p.text)}</strong> <span class="muted">(${new Date(
                  p.createdAt
                ).toLocaleString()})</span></li>`
            )
            .join('')}</ul>`
          : '<p class="muted">No posts yet.</p>';
      postsResultEl.innerHTML = `<p><strong>${escapeHtml(u.name)}</strong> (${escapeHtml(
        u.email
      )})</p>${postsHtml}`;
    } catch (err) {
      postsResultEl.innerHTML = `<p class="msg error">${escapeHtml(err.message)}</p>`;
    }
  }

  postForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    showMessage(msgEl, '');
    try {
      await api('/posts', {
        method: 'POST',
        body: JSON.stringify({ text: postTextInput.value.trim() }),
      });
      postForm.reset();
      showMessage(msgEl, 'Public post published.');
      if (lookupUserIdInput.value.trim() === user.id) {
        await lookupUserPosts(user.id);
      }
    } catch (err) {
      showMessage(msgEl, err.message, true);
    }
  });

  postsLookupForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const targetId = lookupUserIdInput.value.trim();
    if (targetId) {
      await lookupUserPosts(targetId);
    }
  });

  loadNotes();
  lookupUserPosts(user.id);
}

function initAdminPage() {
  const user = getCurrentUser();
  if (!user) {
    location.href = 'index.html';
    return;
  }
  setupNav(user);

  const msgEl = document.getElementById('admin-message');
  const adminContent = document.getElementById('admin-content');

  if (user.role !== 'admin') {
    adminContent.classList.add('hidden');
    showMessage(msgEl, '403 Forbidden: Admin access is required to view this page.', true);
    return;
  }

  const userForm = document.getElementById('user-form');
  const userFormTitle = document.getElementById('user-form-title');
  const userIdInput = document.getElementById('user-id');
  const userNameInput = document.getElementById('user-name');
  const userEmailInput = document.getElementById('user-email');
  const userPasswordWrap = document.getElementById('user-password-wrap');
  const userPasswordInput = document.getElementById('user-password');
  const userRoleInput = document.getElementById('user-role');
  const userInterestsInput = document.getElementById('user-interests');
  const userSubmitBtn = document.getElementById('user-submit-btn');
  const userCancelBtn = document.getElementById('user-cancel-btn');

  const usersTbody = document.getElementById('users-tbody');
  const usersPrev = document.getElementById('users-prev');
  const usersNext = document.getElementById('users-next');
  const usersPageInfo = document.getElementById('users-page-info');

  const notesTbody = document.getElementById('admin-notes-tbody');
  const notesPrev = document.getElementById('admin-notes-prev');
  const notesNext = document.getElementById('admin-notes-next');
  const notesPageInfo = document.getElementById('admin-notes-page-info');

  const loadInterestsBtn = document.getElementById('load-interests-btn');
  const interestsTbody = document.getElementById('interests-tbody');

  let usersPage = 1;
  let usersTotalPages = 1;
  let notesPage = 1;
  let notesTotalPages = 1;
  const limit = 10;

  function resetUserForm() {
    userIdInput.value = '';
    userForm.reset();
    userFormTitle.textContent = 'Create User';
    userSubmitBtn.textContent = 'Create User';
    userPasswordWrap.classList.remove('hidden');
    userPasswordInput.required = true;
    userCancelBtn.classList.add('hidden');
  }

  function renderUsers(res) {
    usersTotalPages = Math.max(res.totalPages || 1, 1);
    usersPageInfo.textContent = `Page ${res.page} of ${usersTotalPages} (${res.total} total)`;
    usersPrev.disabled = res.page <= 1;
    usersNext.disabled = res.page >= usersTotalPages;

    if (!res.data || res.data.length === 0) {
      usersTbody.innerHTML = '<tr><td colspan="6" class="muted">No users found.</td></tr>';
      return;
    }

    usersTbody.innerHTML = res.data
      .map(
        (u) => `
      <tr data-user-id="${escapeHtml(u._id)}">
        <td>${escapeHtml(u.name)}</td>
        <td>${escapeHtml(u.email)}</td>
        <td>${escapeHtml(u.role)}</td>
        <td>${escapeHtml((u.interests || []).join(', '))}</td>
        <td class="muted">${escapeHtml(u._id)}</td>
        <td class="row-actions">
          <button type="button" class="secondary edit-user-btn">Edit</button>
          <button type="button" class="danger delete-user-btn">Delete</button>
        </td>
      </tr>`
      )
      .join('');

    res.data.forEach((u) => {
      const row = usersTbody.querySelector(`[data-user-id="${u._id}"]`);
      if (!row) return;
      row.querySelector('.edit-user-btn').addEventListener('click', () => {
        userIdInput.value = u._id;
        userNameInput.value = u.name;
        userEmailInput.value = u.email;
        userRoleInput.value = u.role;
        userInterestsInput.value = (u.interests || []).join(', ');
        userFormTitle.textContent = 'Edit User';
        userSubmitBtn.textContent = 'Update User';
        userPasswordWrap.classList.add('hidden');
        userPasswordInput.required = false;
        userPasswordInput.value = '';
        userCancelBtn.classList.remove('hidden');
      });
      row.querySelector('.delete-user-btn').addEventListener('click', async () => {
        showMessage(msgEl, '');
        try {
          await api(`/admin/users/${u._id}`, { method: 'DELETE' });
          showMessage(msgEl, `Deleted user ${u.email}.`);
          if (res.data.length === 1 && usersPage > 1) {
            usersPage -= 1;
          }
          await loadUsers();
        } catch (err) {
          showMessage(msgEl, err.message, true);
        }
      });
    });
  }

  async function loadUsers() {
    try {
      const res = await api(`/admin/users?page=${usersPage}&limit=${limit}`);
      renderUsers(res);
    } catch (err) {
      showMessage(msgEl, err.message, true);
    }
  }

  function renderAdminNotes(res) {
    notesTotalPages = Math.max(res.totalPages || 1, 1);
    notesPageInfo.textContent = `Page ${res.page} of ${notesTotalPages} (${res.total} total)`;
    notesPrev.disabled = res.page <= 1;
    notesNext.disabled = res.page >= notesTotalPages;

    if (!res.data || res.data.length === 0) {
      notesTbody.innerHTML = '<tr><td colspan="5" class="muted">No notes found.</td></tr>';
      return;
    }

    notesTbody.innerHTML = res.data
      .map(
        (n) => `
      <tr data-admin-note-id="${escapeHtml(n._id)}">
        <td>${escapeHtml(n.title)}</td>
        <td>${escapeHtml(n.body)}</td>
        <td class="muted">${escapeHtml(n.owner)}</td>
        <td class="muted">${new Date(n.createdAt).toLocaleString()}</td>
        <td><button type="button" class="danger delete-admin-note-btn">Delete</button></td>
      </tr>`
      )
      .join('');

    res.data.forEach((n) => {
      const row = notesTbody.querySelector(`[data-admin-note-id="${n._id}"]`);
      if (!row) return;
      row.querySelector('.delete-admin-note-btn').addEventListener('click', async () => {
        showMessage(msgEl, '');
        try {
          await api(`/notes/${n._id}`, { method: 'DELETE' });
          showMessage(msgEl, 'Note deleted.');
          if (res.data.length === 1 && notesPage > 1) {
            notesPage -= 1;
          }
          await loadAllNotes();
        } catch (err) {
          showMessage(msgEl, err.message, true);
        }
      });
    });
  }

  async function loadAllNotes() {
    try {
      const res = await api(`/admin/notes?page=${notesPage}&limit=${limit}`);
      renderAdminNotes(res);
    } catch (err) {
      showMessage(msgEl, err.message, true);
    }
  }

  async function loadInterestsReport() {
    try {
      const res = await api('/admin/users/by-interests');
      if (!res.data || res.data.length === 0) {
        interestsTbody.innerHTML =
          '<tr><td colspan="3" class="muted">No user interests found.</td></tr>';
        return;
      }
      interestsTbody.innerHTML = res.data
        .map(
          (bucket) => `
        <tr>
          <td>${escapeHtml(bucket._id)}</td>
          <td>${escapeHtml(bucket.count)}</td>
          <td>${escapeHtml((bucket.users || []).map((u) => u.name).join(', '))}</td>
        </tr>`
        )
        .join('');
    } catch (err) {
      showMessage(msgEl, err.message, true);
    }
  }

  userForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    showMessage(msgEl, '');
    const id = userIdInput.value;
    const interests = userInterestsInput.value
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      name: userNameInput.value.trim(),
      email: userEmailInput.value.trim(),
      role: userRoleInput.value,
      interests,
    };

    try {
      if (id) {
        await api(`/admin/users/${id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        showMessage(msgEl, 'User updated.');
      } else {
        payload.password = userPasswordInput.value;
        await api('/admin/users', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        usersPage = 1;
        showMessage(msgEl, 'User created.');
      }
      resetUserForm();
      await loadUsers();
    } catch (err) {
      showMessage(msgEl, err.message, true);
    }
  });

  userCancelBtn.addEventListener('click', resetUserForm);
  usersPrev.addEventListener('click', () => {
    if (usersPage > 1) {
      usersPage -= 1;
      loadUsers();
    }
  });
  usersNext.addEventListener('click', () => {
    if (usersPage < usersTotalPages) {
      usersPage += 1;
      loadUsers();
    }
  });

  notesPrev.addEventListener('click', () => {
    if (notesPage > 1) {
      notesPage -= 1;
      loadAllNotes();
    }
  });
  notesNext.addEventListener('click', () => {
    if (notesPage < notesTotalPages) {
      notesPage += 1;
      loadAllNotes();
    }
  });

  loadInterestsBtn.addEventListener('click', loadInterestsReport);

  loadUsers();
  loadAllNotes();
  loadInterestsReport();
}

document.addEventListener('DOMContentLoaded', () => {
  const page = document.body.dataset.page;
  if (page === 'auth') initAuthPage();
  if (page === 'notes') initNotesPage();
  if (page === 'admin') initAdminPage();
});
