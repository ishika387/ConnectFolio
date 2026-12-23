/* =========================================================
   ConnectFolio – main.js
   Shared core used by every page:
   1. Storage helpers (LocalStorage data, SessionStorage login)
   2. Demo data seeding
   3. Friend-request / notification logic (shared rules)
   4. UI helpers (icons, avatars, toast, modal, form errors)
   5. App shell (sidebar + topbar) and page bootstrapping
   6. Home dashboard and About page behaviour
   ========================================================= */
'use strict';

const CF = {
  KEYS: {
    users: 'cf_users',
    requests: 'cf_requests',
    notifications: 'cf_notifications',
    projects: 'cf_projects',
    seeded: 'cf_seeded_v1',
    session: 'cf_session'
  },
  pages: {} // page scripts register their init function here: CF.pages.name = fn(user)
};

/* ---------------------------------------------------------
   1. STORAGE HELPERS
   --------------------------------------------------------- */

/** Read JSON from LocalStorage (returns fallback on any error). */
CF.read = function (key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : (fallback === undefined ? [] : fallback);
  } catch (e) {
    return fallback === undefined ? [] : fallback;
  }
};

/** Write JSON to LocalStorage. Returns false if the browser quota is full. */
CF.write = function (key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    return false;
  }
};

/** Unique id generator. */
CF.uid = function (prefix) {
  return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
};

/**
 * Tiny demo-only password hash (djb2). NOT secure – a real app hashes on a server.
 * It simply avoids storing passwords as readable text.
 */
CF.hash = function (text) {
  let h = 5381;
  const s = 'connectfolio:' + text;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return 'h' + (h >>> 0).toString(16);
};

/** SessionStorage login session (ends when the tab closes). */
CF.session = {
  get: function () {
    try { return JSON.parse(sessionStorage.getItem(CF.KEYS.session)); } catch (e) { return null; }
  },
  set: function (userId) {
    sessionStorage.setItem(CF.KEYS.session, JSON.stringify({ userId: userId, loginAt: Date.now() }));
  },
  clear: function () { sessionStorage.removeItem(CF.KEYS.session); }
};

/* ---------- Users ---------- */
CF.getUser = function (id) {
  return CF.read(CF.KEYS.users).find(function (u) { return u.id === id; }) || null;
};

CF.currentUser = function () {
  const s = CF.session.get();
  return s ? CF.getUser(s.userId) : null;
};

CF.updateUser = function (id, patch) {
  const users = CF.read(CF.KEYS.users);
  const i = users.findIndex(function (u) { return u.id === id; });
  if (i < 0) return false;
  users[i] = Object.assign({}, users[i], patch);
  return CF.write(CF.KEYS.users, users);
};

/* ---------------------------------------------------------
   2. DEMO DATA
   All demo accounts use the password  Demo@123
   --------------------------------------------------------- */
CF.seed = function () {
  if (localStorage.getItem(CF.KEYS.seeded)) return;
  const DAY = 864e5, HOUR = 36e5, now = Date.now();
  const pw = CF.hash('Ishika@123');
  const mk = function (id, name, email, education, skills, bio, days) {
    return { id: id, name: name, email: email, password: pw, education: education, skills: skills, bio: bio, avatar: '', joined: now - days * DAY };
  };

  CF.write(CF.KEYS.users, [
    mk('u_ishika', 'Ishika Borasi', 'ishika@connectfolio.com', 'B.Tech in Computer Science, Riverdale Institute',
      ['HTML', 'CSS', 'JavaScript', 'UI Design'],
      'Front-end learner who enjoys turning ideas into clean, responsive interfaces. Currently building my first portfolio.', 30),
    mk('u_aarav', 'Aarav Sharma', 'aarav@connectfolio.com', 'B.Sc. Information Technology, Westbrook University',
      ['Python', 'Data Analysis', 'SQL'], 'Data enthusiast exploring dashboards and storytelling with numbers.', 28),
    mk('u_priya', 'Priya Patel', 'priya@connectfolio.com', 'M.Des. Interaction Design, Lakeshore College',
      ['Figma', 'UX Research', 'Prototyping', 'CSS'], 'Designing calm, accessible products. Coffee and wireframes.', 25),
    mk('u_jiya', 'Jiya Kumawat', 'jiya@connectfolio.com', 'B.Eng. Software Engineering, Northgate University',
      ['JavaScript', 'Node.js', 'React', 'Git'], 'Full-stack tinkerer. I like clean APIs and open-source weekends.', 22),
    mk('u_sofia', 'Sofia Martinez', 'sofia@connectfolio.com', 'BBA Digital Marketing, Harbor Business School',
      ['SEO', 'Content Strategy', 'Analytics'], 'Helping small brands tell their story online.', 20),
    mk('u_khushih', 'Khushi Chouhan', 'khushi@connectfolio.com', 'B.Sc. Cybersecurity, Ashford Tech',
      ['Networking', 'Linux', 'Ethical Hacking'], 'Learning how systems break so I can help keep them safe.', 18),
    mk('u_ananya', 'Ananya Iyer', 'ananya@connectfolio.com', 'B.Tech Artificial Intelligence, Meridian Institute',
      ['Machine Learning', 'Python', 'JavaScript'], 'Curious about practical AI and building small useful tools.', 15),
    mk('u_disha', 'Disha Chouksey', 'disha@connectfolio.com', 'Diploma in Graphic Design, Oakfield Arts College',
      ['Illustration', 'Branding', 'Photoshop', 'CSS'], 'Illustrator who also loves polishing front-end details.', 10)
  ]);

  CF.write(CF.KEYS.requests, [
    { id: 'r1', from: 'u_priya', to: 'u_demo', status: 'pending', createdAt: now - 2 * HOUR },
    { id: 'r2', from: 'u_jiya', to: 'u_demo', status: 'pending', createdAt: now - 26 * HOUR },
    { id: 'r3', from: 'u_demo', to: 'u_sofia', status: 'pending', createdAt: now - 3 * HOUR },
    { id: 'r4', from: 'u_demo', to: 'u_aarav', status: 'accepted', createdAt: now - 6 * DAY },
    { id: 'r5', from: 'u_ananya', to: 'u_aarav', status: 'accepted', createdAt: now - 4 * DAY }
  ]);

  CF.write(CF.KEYS.notifications, [
    { id: 'n1', userId: 'u_demo', type: 'request', fromId: 'u_priya', read: false, createdAt: now - 2 * HOUR },
    { id: 'n2', userId: 'u_demo', type: 'request', fromId: 'u_jiya', read: false, createdAt: now - 26 * HOUR },
    { id: 'n3', userId: 'u_demo', type: 'accepted', fromId: 'u_aarav', read: true, createdAt: now - 5 * DAY }
  ]);

  const sample = 'Welcome to My Projects!\n\nThis is a sample text file stored in your browser.\nUse View to preview it, Download to save it, or Delete to remove it.\nUpload your own PDFs, images and documents with the form.';
  CF.write(CF.KEYS.projects, [{
    id: 'p1', userId: 'u_demo', title: 'Sample project notes',
    description: 'A starter file so you can try the View, Download and Delete buttons.',
    fileName: 'welcome-notes.txt', fileExt: 'txt', fileType: 'text/plain', fileSize: sample.length,
    data: 'data:text/plain;base64,' + btoa(sample), createdAt: now - 2 * DAY
  }]);

  localStorage.setItem(CF.KEYS.seeded, '1');
};

/** Wipe demo data and restart (used by the About page). */
CF.resetDemo = function () {
  Object.keys(CF.KEYS).forEach(function (k) { localStorage.removeItem(CF.KEYS[k]); });
  CF.session.clear();
  location.replace('login.html?reset=1');
};

/* ---------------------------------------------------------
   3. FRIEND REQUESTS & NOTIFICATIONS (shared rules)
   A request: { id, from, to, status: 'pending' | 'accepted', createdAt }
   Duplicates are prevented: only ONE request may exist between any two users.
   --------------------------------------------------------- */

/** Find the request between two users in either direction. */
CF.findRequest = function (a, b) {
  return CF.read(CF.KEYS.requests).find(function (r) {
    return (r.from === a && r.to === b) || (r.from === b && r.to === a);
  }) || null;
};

/** Relationship of `other` as seen by `me`: none | sent | received | friends */
CF.relation = function (me, other) {
  const r = CF.findRequest(me, other);
  if (!r) return 'none';
  if (r.status === 'accepted') return 'friends';
  return r.from === me ? 'sent' : 'received';
};

CF.friendIds = function (uid) {
  return CF.read(CF.KEYS.requests)
    .filter(function (r) { return r.status === 'accepted' && (r.from === uid || r.to === uid); })
    .map(function (r) { return r.from === uid ? r.to : r.from; });
};

CF.receivedRequests = function (uid) {
  return CF.read(CF.KEYS.requests).filter(function (r) { return r.to === uid && r.status === 'pending'; })
    .sort(function (a, b) { return b.createdAt - a.createdAt; });
};

CF.sentRequests = function (uid) {
  return CF.read(CF.KEYS.requests).filter(function (r) { return r.from === uid && r.status === 'pending'; })
    .sort(function (a, b) { return b.createdAt - a.createdAt; });
};

CF.notify = function (userId, type, fromId) {
  const list = CF.read(CF.KEYS.notifications);
  list.push({ id: CF.uid('n'), userId: userId, type: type, fromId: fromId, read: false, createdAt: Date.now() });
  CF.write(CF.KEYS.notifications, list);
};

/** Remove the "sent you a friend request" notification once it's no longer actionable. */
CF.dropRequestNotification = function (toUser, fromUser) {
  const list = CF.read(CF.KEYS.notifications).filter(function (n) {
    return !(n.type === 'request' && n.userId === toUser && n.fromId === fromUser);
  });
  CF.write(CF.KEYS.notifications, list);
};

CF.sendRequest = function (from, to) {
  const target = CF.getUser(to);
  if (!target) return { ok: false, message: 'That user no longer exists.' };
  if (from === to) return { ok: false, message: 'You cannot send a request to yourself.' };
  const existing = CF.findRequest(from, to);
  if (existing) {
    if (existing.status === 'accepted') return { ok: false, message: 'You are already friends with ' + target.name + '.' };
    if (existing.from === from) return { ok: false, message: 'You already sent a request to ' + target.name + '.' };
    return { ok: false, message: target.name + ' already sent you a request. Accept it in Friend Requests.' };
  }
  const reqs = CF.read(CF.KEYS.requests);
  reqs.push({ id: CF.uid('r'), from: from, to: to, status: 'pending', createdAt: Date.now() });
  CF.write(CF.KEYS.requests, reqs);
  CF.notify(to, 'request', from);
  return { ok: true, message: 'Friend request sent to ' + target.name + '.' };
};

CF.acceptRequest = function (me, otherId) {
  const reqs = CF.read(CF.KEYS.requests);
  const r = reqs.find(function (x) { return x.from === otherId && x.to === me && x.status === 'pending'; });
  if (!r) return { ok: false, message: 'This request is no longer available.' };
  r.status = 'accepted';
  r.respondedAt = Date.now();
  CF.write(CF.KEYS.requests, reqs);
  CF.dropRequestNotification(me, otherId);
  CF.notify(otherId, 'accepted', me);
  const other = CF.getUser(otherId);
  return { ok: true, message: 'You and ' + (other ? other.name : 'this user') + ' are now friends.' };
};

CF.rejectRequest = function (me, otherId) {
  const reqs = CF.read(CF.KEYS.requests);
  const next = reqs.filter(function (x) { return !(x.from === otherId && x.to === me && x.status === 'pending'); });
  if (next.length === reqs.length) return { ok: false, message: 'This request is no longer available.' };
  CF.write(CF.KEYS.requests, next);
  CF.dropRequestNotification(me, otherId);
  return { ok: true, message: 'Request declined.' };
};

CF.cancelRequest = function (me, otherId) {
  const reqs = CF.read(CF.KEYS.requests);
  const next = reqs.filter(function (x) { return !(x.from === me && x.to === otherId && x.status === 'pending'); });
  if (next.length === reqs.length) return { ok: false, message: 'This request is no longer available.' };
  CF.write(CF.KEYS.requests, next);
  CF.dropRequestNotification(otherId, me);
  return { ok: true, message: 'Request cancelled.' };
};

CF.removeFriend = function (me, otherId) {
  const reqs = CF.read(CF.KEYS.requests).filter(function (x) {
    return !(x.status === 'accepted' && ((x.from === me && x.to === otherId) || (x.from === otherId && x.to === me)));
  });
  CF.write(CF.KEYS.requests, reqs);
  return { ok: true, message: 'Friend removed.' };
};

/** Text shown for a notification (name is rendered separately in bold). */
CF.notifText = function (n) {
  return n.type === 'accepted' ? 'accepted your friend request.' : 'sent you a friend request.';
};

CF.counts = function (uid) {
  return {
    friends: CF.friendIds(uid).length,
    received: CF.receivedRequests(uid).length,
    sent: CF.sentRequests(uid).length,
    projects: CF.read(CF.KEYS.projects).filter(function (p) { return p.userId === uid; }).length,
    unread: CF.read(CF.KEYS.notifications).filter(function (n) { return n.userId === uid && !n.read; }).length
  };
};

/* ---------------------------------------------------------
   4. UI HELPERS
   --------------------------------------------------------- */
CF.icons = {
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  folder: '<path d="M3 6a2 2 0 012-2h4l2 2h8a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  userplus: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6"/><path d="M19 8v6M16 11h6"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M18 14.5c2.5.3 4 2 4 5"/>',
  bell: '<path d="M6 8a6 6 0 0112 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 004 0"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  logout: '<path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 20h16"/>',
  download: '<path d="M12 4v12M7 11l5 5 5-5M4 20h16"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  file: '<path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  spark: '<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>',
  refresh: '<path d="M20 11a8 8 0 00-14-4M4 4v4h4"/><path d="M4 13a8 8 0 0014 4M20 20v-4h-4"/>'
};

CF.icon = function (name, size) {
  size = size || 20;
  return '<svg class="ic" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (CF.icons[name] || '') + '</svg>';
};

/** Replace any <span data-icon="name"> in static HTML with the SVG icon. */
CF.hydrateIcons = function (root) {
  (root || document).querySelectorAll('[data-icon]').forEach(function (el) {
    el.innerHTML = CF.icon(el.dataset.icon, Number(el.dataset.size) || 20);
  });
};

/** Escape text before putting it into innerHTML. */
CF.esc = function (value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
};

CF.initials = function (name) {
  return String(name || '?').trim().split(/\s+/).slice(0, 2).map(function (p) { return p.charAt(0).toUpperCase(); }).join('');
};

CF.AVATAR_COLORS = [
  'linear-gradient(135deg,#7c3aed,#4f46e5)', 'linear-gradient(135deg,#2563eb,#06b6d4)',
  'linear-gradient(135deg,#6d28d9,#c026d3)', 'linear-gradient(135deg,#4338ca,#2563eb)',
  'linear-gradient(135deg,#8b5cf6,#3b82f6)'
];

/** Avatar HTML. size: sm | md | lg | xl. Uses the uploaded picture or coloured initials. */
CF.avatar = function (user, size) {
  size = size || 'md';
  if (user && user.avatar) {
    return '<img class="avatar av-' + size + '" src="' + user.avatar + '" alt="' + CF.esc(user.name) + '">';
  }
  const id = (user && user.id) || 'x';
  let sum = 0;
  for (let i = 0; i < id.length; i++) sum += id.charCodeAt(i);
  return '<span class="avatar av-' + size + '" style="background:' + CF.AVATAR_COLORS[sum % CF.AVATAR_COLORS.length] + '" aria-hidden="true">' + CF.esc(CF.initials(user && user.name)) + '</span>';
};

CF.skillChips = function (skills, max) {
  const list = (skills || []).slice(0, max || 99);
  if (!list.length) return '';
  return '<div class="chips">' + list.map(function (s) { return '<span class="chip">' + CF.esc(s) + '</span>'; }).join('') + '</div>';
};

CF.timeAgo = function (ts) {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return 'Just now';
  const m = Math.floor(s / 60);
  if (m < 60) return m + ' min ago';
  const h = Math.floor(m / 60);
  if (h < 24) return h + (h === 1 ? ' hour ago' : ' hours ago');
  const d = Math.floor(h / 24);
  if (d < 7) return d + (d === 1 ? ' day ago' : ' days ago');
  return CF.formatDate(ts);
};

CF.formatDate = function (ts) {
  return new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
};

CF.formatSize = function (bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / 1024 / 1024).toFixed(2) + ' MB';
};

CF.emptyState = function (icon, title, text, actionHtml) {
  return '<div class="empty"><div class="stat-ic ic-purple">' + CF.icon(icon, 24) + '</div><h4>' + CF.esc(title) + '</h4><p>' + CF.esc(text) + '</p>' + (actionHtml || '') + '</div>';
};

/** Show a small message at the bottom of the screen. type: success | error */
CF.toast = function (message, type) {
  let wrap = document.getElementById('toasts');
  if (!wrap) {
    wrap = document.createElement('div');
    wrap.id = 'toasts';
    document.body.appendChild(wrap);
  }
  const t = document.createElement('div');
  t.className = 'toast ' + (type === 'error' ? 'error' : '');
  t.setAttribute('role', 'status');
  t.innerHTML = CF.icon(type === 'error' ? 'x' : 'check', 18);
  const span = document.createElement('span');
  span.textContent = message;
  t.appendChild(span);
  wrap.appendChild(t);
  setTimeout(function () {
    t.classList.add('hide');
    setTimeout(function () { t.remove(); }, 260);
  }, 3400);
};

/**
 * Open a modal dialog.
 * options: { title, body (string HTML or Node), footer (array of Nodes), wide, onClose }
 * returns { close, el }
 */
CF.openModal = function (options) {
  const previousFocus = document.activeElement;
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML =
    '<div class="modal ' + (options.wide ? 'modal-wide' : '') + '" role="dialog" aria-modal="true" aria-labelledby="modal-title">' +
    '<div class="modal-head"><h2 id="modal-title"></h2><button type="button" class="icon-btn" aria-label="Close">' + CF.icon('x', 18) + '</button></div>' +
    '<div class="modal-body"></div><div class="modal-foot"></div></div>';
  const modal = backdrop.querySelector('.modal');
  backdrop.querySelector('h2').textContent = options.title || '';
  const body = backdrop.querySelector('.modal-body');
  if (options.body instanceof Node) body.appendChild(options.body); else body.innerHTML = options.body || '';
  const foot = backdrop.querySelector('.modal-foot');
  (options.footer || []).forEach(function (n) { foot.appendChild(n); });

  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey);
    backdrop.remove();
    if (previousFocus && previousFocus.focus) previousFocus.focus();
    if (options.onClose) options.onClose();
  }
  function onKey(e) { if (e.key === 'Escape') close(); }
  document.addEventListener('keydown', onKey);
  backdrop.addEventListener('click', function (e) { if (e.target === backdrop) close(); });
  backdrop.querySelector('.icon-btn').addEventListener('click', close);
  document.body.appendChild(backdrop);
  const firstBtn = foot.querySelector('button') || backdrop.querySelector('.icon-btn');
  if (firstBtn) firstBtn.focus();
  return { close: close, el: modal };
};

/** Confirmation dialog – returns a Promise<boolean>. */
CF.confirm = function (opts) {
  return new Promise(function (resolve) {
    const cancel = document.createElement('button');
    cancel.type = 'button'; cancel.className = 'btn btn-outline'; cancel.textContent = 'Cancel';
    const ok = document.createElement('button');
    ok.type = 'button'; ok.className = 'btn ' + (opts.danger ? 'btn-danger' : 'btn-primary'); ok.textContent = opts.okLabel || 'Confirm';
    const p = document.createElement('p');
    p.className = 'muted'; p.textContent = opts.message || '';
    const modal = CF.openModal({ title: opts.title || 'Are you sure?', body: p, footer: [cancel, ok], onClose: function () { resolve(false); } });
    cancel.addEventListener('click', function () { modal.close(); });
    ok.addEventListener('click', function () { resolve(true); modal.close(); });
  });
};

/* ---------- Form helpers ---------- */

/** Show/clear an error under an input. The message element must have id "<inputId>-error". */
CF.setError = function (input, message) {
  if (!input) return;
  input.classList.toggle('is-invalid', !!message);
  input.setAttribute('aria-invalid', message ? 'true' : 'false');
  const out = document.getElementById(input.id + '-error');
  if (out) out.textContent = message || '';
};

CF.clearErrors = function (form) {
  form.querySelectorAll('.is-invalid').forEach(function (el) { CF.setError(el, ''); });
};

CF.isEmail = function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); };

/** Rank users by shared skills with `me`, then by name. */
CF.sharedSkills = function (a, b) {
  const set = (a.skills || []).map(function (s) { return s.toLowerCase(); });
  return (b.skills || []).filter(function (s) { return set.indexOf(s.toLowerCase()) >= 0; });
};

/* ---------------------------------------------------------
   5. APP SHELL (sidebar + topbar) AND BOOTSTRAP
   --------------------------------------------------------- */
CF.NAV = [
  { key: 'home', label: 'Home', href: 'index.html', icon: 'home' },
  { key: 'profile', label: 'My Profile', href: 'profile.html', icon: 'user' },
  { key: 'projects', label: 'My Projects', href: 'projects.html', icon: 'folder' },
  { key: 'find', label: 'Find Friends', href: 'friends.html#find', icon: 'search' },
  { key: 'requests', label: 'Friend Requests', href: 'friends.html#requests', icon: 'userplus', badge: 'received' },
  { key: 'notifications', label: 'Notifications', href: 'notifications.html', icon: 'bell', badge: 'unread' },
  { key: 'about', label: 'About Us', href: 'about.html', icon: 'info' }
];

CF.renderShell = function (user, navKey, title) {
  const sidebar = document.getElementById('sidebar');
  const topbar = document.getElementById('topbar');
  if (!sidebar || !topbar) return;

  sidebar.innerHTML =
    '<a class="brand" href="index.html"><img src="assets/images/logo.svg" alt=""><span>ConnectFolio</span></a>' +
    '<nav class="nav" aria-label="Main navigation">' +
    CF.NAV.map(function (n) {
      return '<a class="nav-link' + (n.key === navKey ? ' active' : '') + '" href="' + n.href + '" data-nav="' + n.key + '"' +
        (n.key === navKey ? ' aria-current="page"' : '') + '>' + CF.icon(n.icon) + '<span>' + n.label + '</span>' +
        (n.badge ? '<span class="badge" data-badge="' + n.badge + '" hidden></span>' : '') + '</a>';
    }).join('') + '</nav>' +
    '<div class="side-foot">' +
    '<a class="me-chip" href="profile.html">' + CF.avatar(user, 'sm') +
    '<span class="who"><strong>' + CF.esc(user.name) + '</strong><small>' + CF.esc(user.email) + '</small></span></a>' +
    '<button type="button" class="nav-link logout" id="logout-btn">' + CF.icon('logout') + '<span>Logout</span></button>' +
    '</div>';

  topbar.innerHTML =
    '<button type="button" class="icon-btn menu-btn" id="menu-btn" aria-label="Open menu">' + CF.icon('menu') + '</button>' +
    '<h1 class="page-title">' + CF.esc(title || '') + '</h1>' +
    '<div class="top-actions">' +
    '<a class="icon-btn" href="notifications.html" aria-label="Notifications">' + CF.icon('bell') + '<span class="dot-badge" data-badge="unread" hidden></span></a>' +
    '<a href="profile.html" aria-label="My profile">' + CF.avatar(user, 'sm') + '</a></div>';

  if (!document.getElementById('overlay')) {
    const ov = document.createElement('div');
    ov.className = 'overlay'; ov.id = 'overlay';
    document.body.appendChild(ov);
    ov.addEventListener('click', CF.closeNav);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') CF.closeNav(); });
  }

  document.getElementById('menu-btn').addEventListener('click', function () { document.body.classList.toggle('nav-open'); });
  sidebar.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', CF.closeNav); });
  document.getElementById('logout-btn').addEventListener('click', function () {
    CF.closeNav();
    CF.confirm({ title: 'Log out?', message: 'This ends your demo session in this browser tab. Your saved demo data stays on this device.', okLabel: 'Log out', danger: true })
      .then(function (yes) { if (yes) Auth.logout(); });
  });
  CF.refreshBadges();
};

CF.closeNav = function () { document.body.classList.remove('nav-open'); };

/** Highlight a sidebar item (used by the Friends page tabs). */
CF.setNav = function (key) {
  document.querySelectorAll('.nav-link[data-nav]').forEach(function (a) {
    const on = a.dataset.nav === key;
    a.classList.toggle('active', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
};

/** Update the red/blue number badges (pending requests, unread notifications). */
CF.refreshBadges = function () {
  const user = CF.currentUser();
  if (!user) return;
  const c = CF.counts(user.id);
  document.querySelectorAll('[data-badge]').forEach(function (el) {
    const n = c[el.dataset.badge] || 0;
    el.textContent = n > 9 ? '9+' : n;
    el.hidden = n === 0;
  });
};

/** Redirect to login if there is no valid session; otherwise draw the shell. */
CF.boot = function () {
  const user = CF.currentUser();
  if (!user) {
    CF.session.clear();
    location.replace('login.html');
    return null;
  }
  CF.renderShell(user, document.body.dataset.nav, document.body.dataset.title);
  return user;
};

document.addEventListener('DOMContentLoaded', function () {
  CF.seed();
  CF.hydrateIcons();
  let user = null;
  if ('protected' in document.body.dataset) {
    user = CF.boot();
    if (!user) return;
  }
  const init = CF.pages[document.body.dataset.page];
  if (init) init(user);
});

// If the browser restores a cached page after logout (Back button), re-check the session.
window.addEventListener('pageshow', function (e) {
  if (e.persisted && 'protected' in document.body.dataset && !CF.currentUser()) location.replace('login.html');
});

/* ---------------------------------------------------------
   6a. HOME DASHBOARD
   --------------------------------------------------------- */
CF.pages.home = function (user) {
  const root = document.getElementById('home-root');

  function profileCompletion(u) {
    const checks = [
      { done: !!u.name, hint: '' },
      { done: !!u.avatar, hint: 'Add a profile picture' },
      { done: !!u.education, hint: 'Add your education' },
      { done: u.skills && u.skills.length > 0, hint: 'List your skills' },
      { done: !!u.bio, hint: 'Write a short bio' }
    ];
    const done = checks.filter(function (c) { return c.done; }).length;
    const next = checks.find(function (c) { return !c.done; });
    return { pct: Math.round(done / checks.length * 100), hint: next ? next.hint : 'Your profile looks great.' };
  }

  function suggestions(me) {
    return CF.read(CF.KEYS.users)
      .filter(function (u) { return u.id !== me.id && CF.relation(me.id, u.id) === 'none'; })
      .map(function (u) { return { user: u, shared: CF.sharedSkills(me, u) }; })
      .sort(function (a, b) { return b.shared.length - a.shared.length || a.user.name.localeCompare(b.user.name); })
      .slice(0, 4);
  }

  function render() {
    const me = CF.getUser(user.id);
    const c = CF.counts(me.id);
    const hour = new Date().getHours();
    const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
    const comp = profileCompletion(me);
    const sugg = suggestions(me);
    const recent = CF.read(CF.KEYS.notifications)
      .filter(function (n) { return n.userId === me.id; })
      .sort(function (a, b) { return b.createdAt - a.createdAt; }).slice(0, 4);

    const stat = function (href, icon, tone, value, label) {
      return '<a class="card stat" href="' + href + '"><span class="stat-ic ' + tone + '">' + CF.icon(icon, 22) + '</span><span><strong>' + value + '</strong><span class="lbl">' + label + '</span></span></a>';
    };

    root.innerHTML =
      '<section class="welcome" aria-label="Welcome">' +
      '<div><h2>' + greet + ', ' + CF.esc(me.name.split(' ')[0]) + '</h2>' +
      '<p>Welcome back to ConnectFolio. Keep your portfolio fresh and grow your network.</p>' +
      '<div class="welcome-actions"><a class="btn btn-light" href="projects.html">' + CF.icon('upload', 18) + 'Upload a project</a>' +
      '<a class="btn btn-glass" href="friends.html#find">' + CF.icon('search', 18) + 'Find friends</a></div></div>' +
      '<div class="welcome-progress"><div class="pct">' + comp.pct + '%</div><small>Profile complete</small>' +
      '<div class="progress" role="progressbar" aria-valuenow="' + comp.pct + '" aria-valuemin="0" aria-valuemax="100"><span style="width:' + comp.pct + '%"></span></div>' +
      '<small>' + CF.esc(comp.hint) + '</small></div></section>' +

      '<section class="stats" aria-label="Dashboard statistics">' +
      stat('friends.html#friends', 'users', 'ic-purple', c.friends, 'Friends') +
      stat('friends.html#requests', 'userplus', 'ic-blue', c.received, 'Requests received') +
      stat('projects.html', 'folder', 'ic-indigo', c.projects, 'Projects uploaded') +
      stat('notifications.html', 'bell', 'ic-violet', c.unread, 'Unread notifications') +
      '</section>' +

      '<div class="grid-2">' +
      '<section class="card"><div class="card-head"><h3>Suggested friends</h3><a class="btn btn-ghost btn-sm" href="friends.html#find">See all</a></div>' +
      (sugg.length ? '<ul class="rows">' + sugg.map(function (s) {
        const u = s.user;
        const sub = s.shared.length ? s.shared.length + ' shared skill' + (s.shared.length > 1 ? 's' : '') + ': ' + s.shared.join(', ') : u.education;
        return '<li>' + CF.avatar(u, 'md') + '<div class="row-meta"><strong><a href="profile.html?id=' + u.id + '">' + CF.esc(u.name) + '</a></strong><small>' + CF.esc(sub) + '</small></div>' +
          '<div class="row-actions"><button type="button" class="btn btn-primary btn-sm" data-add="' + u.id + '">' + CF.icon('userplus', 16) + 'Add</button></div></li>';
      }).join('') + '</ul>' : CF.emptyState('users', 'You are connected with everyone', 'New members will show up here as they join.')) +
      '</section>' +

      '<div class="stack">' +
      '<section class="card"><div class="card-head"><h3>Quick actions</h3></div><div class="quick">' +
      '<a href="profile.html?edit=1"><span class="stat-ic ic-purple">' + CF.icon('edit', 20) + '</span>Edit profile</a>' +
      '<a href="projects.html"><span class="stat-ic ic-blue">' + CF.icon('upload', 20) + '</span>Upload project</a>' +
      '<a href="friends.html#find"><span class="stat-ic ic-indigo">' + CF.icon('search', 20) + '</span>Find friends</a>' +
      '<a href="friends.html#requests"><span class="stat-ic ic-violet">' + CF.icon('userplus', 20) + '</span>Requests' + (c.received ? ' (' + c.received + ')' : '') + '</a>' +
      '</div></section>' +

      '<section class="card"><div class="card-head"><h3>Recent activity</h3><a class="btn btn-ghost btn-sm" href="notifications.html">View all</a></div>' +
      (recent.length ? '<ul class="rows">' + recent.map(function (n) {
        const from = CF.getUser(n.fromId);
        return '<li>' + CF.avatar(from, 'sm') + '<div class="row-meta"><strong>' + CF.esc(from ? from.name : 'Someone') + '</strong><small>' + CF.notifText(n) + ' · ' + CF.timeAgo(n.createdAt) + '</small></div></li>';
      }).join('') + '</ul>' : CF.emptyState('bell', 'No activity yet', 'Friend request updates will appear here.')) +
      '</section></div></div>';
  }

  // One delegated listener handles every "Add" button, even after re-rendering.
  root.addEventListener('click', function (e) {
    const btn = e.target.closest('[data-add]');
    if (!btn) return;
    const res = CF.sendRequest(user.id, btn.dataset.add);
    CF.toast(res.message, res.ok ? 'success' : 'error');
    render();
    CF.refreshBadges();
  });

  render();
};

/* ---------------------------------------------------------
   6b. ABOUT PAGE – "Reset demo data" button
   --------------------------------------------------------- */
CF.pages.about = function () {
  const btn = document.getElementById('reset-demo');
  if (!btn) return;
  btn.addEventListener('click', function () {
    CF.confirm({
      title: 'Reset demo data?',
      message: 'All accounts, friend requests, notifications and uploaded files in this browser will be erased and the original demo data restored.',
      okLabel: 'Reset everything', danger: true
    }).then(function (yes) { if (yes) CF.resetDemo(); });
  });
};
