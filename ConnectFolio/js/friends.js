/* =========================================================
   ConnectFolio – friends.js
   1. Friends page: Find people, My friends, Friend requests
   2. Notifications page
   Duplicate requests are blocked by CF.sendRequest (main.js).
   ========================================================= */
'use strict';

/* ---------------------------------------------------------
   1. FRIENDS PAGE  (friends.html#find | #friends | #requests)
   --------------------------------------------------------- */
CF.pages.friends = function (me) {
  const TABS = ['find', 'friends', 'requests'];
  const tabsEl = document.getElementById('friend-tabs');
  const searchInput = document.getElementById('user-search');
  let query = '';

  function currentTab() {
    const h = location.hash.replace('#', '');
    return TABS.indexOf(h) >= 0 ? h : 'find';
  }

  /** Buttons shown on a person card, depending on your relationship with them. */
  function actionsFor(user) {
    const id = user.id;
    const view = '<a class="btn btn-outline btn-sm" href="profile.html?id=' + id + '">View profile</a>';
    switch (CF.relation(me.id, id)) {
      case 'friends':
        return '<span class="pill pill-ok">' + CF.icon('check', 14) + 'Friends</span>' + view +
          '<button type="button" class="btn btn-ghost btn-sm" data-act="unfriend" data-id="' + id + '">Unfriend</button>';
      case 'sent':
        return '<span class="pill pill-wait">Request sent</span>' +
          '<button type="button" class="btn btn-outline btn-sm" data-act="cancel" data-id="' + id + '">Cancel</button>' + view;
      case 'received':
        return '<button type="button" class="btn btn-primary btn-sm" data-act="accept" data-id="' + id + '">Accept</button>' +
          '<button type="button" class="btn btn-outline btn-sm" data-act="reject" data-id="' + id + '">Reject</button>';
      default:
        return '<button type="button" class="btn btn-primary btn-sm" data-act="add" data-id="' + id + '">' + CF.icon('userplus', 16) + 'Add friend</button>' + view;
    }
  }

  function personCard(user) {
    return '<article class="card user-card"><div class="top">' + CF.avatar(user, 'lg') +
      '<div><h3><a href="profile.html?id=' + user.id + '">' + CF.esc(user.name) + '</a></h3><p class="edu">' + CF.esc(user.education || 'Education not added') + '</p></div></div>' +
      CF.skillChips(user.skills, 3) + '<div class="actions">' + actionsFor(user) + '</div></article>';
  }

  /* ----- Find people ----- */
  function renderFind() {
    const q = query.trim().toLowerCase();
    const users = CF.read(CF.KEYS.users).filter(function (u) {
      if (u.id === me.id) return false;
      if (!q) return true;
      return (u.name + ' ' + u.email + ' ' + (u.education || '') + ' ' + (u.skills || []).join(' ')).toLowerCase().indexOf(q) >= 0;
    });
    document.getElementById('find-count').textContent = users.length + (users.length === 1 ? ' person' : ' people');
    document.getElementById('find-results').innerHTML = users.length ? users.map(personCard).join('') :
      '<div class="card" style="grid-column:1/-1">' + CF.emptyState('search', 'No matches', 'Try a different name, skill or email address.') + '</div>';
  }

  /* ----- My friends ----- */
  function renderFriends() {
    const friends = CF.friendIds(me.id).map(CF.getUser).filter(Boolean);
    document.getElementById('friends-list').innerHTML = friends.length ? friends.map(personCard).join('') :
      '<div class="card" style="grid-column:1/-1">' + CF.emptyState('users', 'No friends yet', 'Send a few friend requests to start building your network.',
        '<a class="btn btn-primary" href="#find">Find friends</a>') + '</div>';
  }

  /* ----- Requests ----- */
  function renderRequests() {
    const received = CF.receivedRequests(me.id), sent = CF.sentRequests(me.id);
    document.getElementById('received-count').textContent = received.length;
    document.getElementById('sent-count').textContent = sent.length;

    const row = function (req, otherId, buttons, label) {
      const u = CF.getUser(otherId);
      if (!u) return '';
      return '<li>' + CF.avatar(u, 'md') + '<div class="row-meta"><strong><a href="profile.html?id=' + u.id + '">' + CF.esc(u.name) + '</a></strong>' +
        '<small>' + label + ' ' + CF.timeAgo(req.createdAt) + '</small></div><div class="row-actions">' + buttons(u) + '</div></li>';
    };

    document.getElementById('received-list').innerHTML = received.length ? received.map(function (r) {
      return row(r, r.from, function (u) {
        return '<button type="button" class="btn btn-primary btn-sm" data-act="accept" data-id="' + u.id + '">' + CF.icon('check', 16) + 'Accept</button>' +
          '<button type="button" class="btn btn-outline btn-sm" data-act="reject" data-id="' + u.id + '">Reject</button>';
      }, 'Received');
    }).join('') : '<li>' + CF.emptyState('userplus', 'No pending requests', 'New requests from other people will appear here.') + '</li>';

    document.getElementById('sent-list').innerHTML = sent.length ? sent.map(function (r) {
      return row(r, r.to, function (u) {
        return '<button type="button" class="btn btn-danger-outline btn-sm" data-act="cancel" data-id="' + u.id + '">Cancel request</button>';
      }, 'Sent');
    }).join('') : '<li>' + CF.emptyState('mail', 'No sent requests', 'Requests you send will wait here until they are answered.', '<a class="btn btn-primary" href="#find">Find friends</a>') + '</li>';
  }

  /* ----- Tabs ----- */
  function renderTabs(active) {
    const c = CF.counts(me.id);
    const defs = [
      { id: 'find', label: 'Find people' },
      { id: 'friends', label: 'My friends', n: c.friends },
      { id: 'requests', label: 'Requests', n: c.received + c.sent }
    ];
    tabsEl.innerHTML = defs.map(function (t) {
      return '<button type="button" class="tab' + (t.id === active ? ' active' : '') + '" role="tab" aria-selected="' + (t.id === active) + '" data-tab="' + t.id + '">' +
        t.label + (t.n ? ' <span class="count">' + t.n + '</span>' : '') + '</button>';
    }).join('');
  }

  function renderAll() {
    const tab = currentTab();
    TABS.forEach(function (t) { document.getElementById('panel-' + t).hidden = t !== tab; });
    CF.setNav(tab === 'requests' ? 'requests' : 'find');
    renderTabs(tab);
    renderFind(); renderFriends(); renderRequests();
    CF.refreshBadges();
  }

  /* ----- Events (delegated so they survive re-rendering) ----- */
  tabsEl.addEventListener('click', function (e) {
    const b = e.target.closest('[data-tab]');
    if (b) location.hash = b.dataset.tab;
  });
  window.addEventListener('hashchange', renderAll);
  searchInput.addEventListener('input', function () { query = searchInput.value; renderFind(); });

  document.querySelector('.content').addEventListener('click', function (e) {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const id = btn.dataset.id;
    const act = btn.dataset.act;
    const done = function (res) { CF.toast(res.message, res.ok ? 'success' : 'error'); renderAll(); };

    if (act === 'add') done(CF.sendRequest(me.id, id));
    else if (act === 'cancel') done(CF.cancelRequest(me.id, id));
    else if (act === 'accept') done(CF.acceptRequest(me.id, id));
    else if (act === 'reject') done(CF.rejectRequest(me.id, id));
    else if (act === 'unfriend') {
      const u = CF.getUser(id);
      CF.confirm({ title: 'Remove friend?', message: 'Remove ' + (u ? u.name : 'this person') + ' from your friends? You can send a new request later.', okLabel: 'Remove', danger: true })
        .then(function (yes) { if (yes) done(CF.removeFriend(me.id, id)); });
    }
  });

  renderAll();
};

/* ---------------------------------------------------------
   2. NOTIFICATIONS PAGE
   --------------------------------------------------------- */
CF.pages.notifications = function (me) {
  const listEl = document.getElementById('notif-list');
  const markAll = document.getElementById('mark-all');
  const clearAll = document.getElementById('clear-all');

  function mine() {
    return CF.read(CF.KEYS.notifications)
      .filter(function (n) { return n.userId === me.id; })
      .sort(function (a, b) { return b.createdAt - a.createdAt; });
  }

  function render() {
    const items = mine();
    const unread = items.filter(function (n) { return !n.read; }).length;
    document.getElementById('unread-summary').textContent = unread ? unread + ' unread' : 'You are all caught up';
    markAll.disabled = unread === 0;
    clearAll.disabled = items.length === 0;

    if (!items.length) {
      listEl.innerHTML = '<li style="display:block">' + CF.emptyState('bell', 'No notifications yet', 'Friend requests and acceptances will show up here.') + '</li>';
      CF.refreshBadges();
      return;
    }
    listEl.innerHTML = items.map(function (n) {
      const from = CF.getUser(n.fromId);
      const accepted = n.type === 'accepted';
      return '<li class="' + (n.read ? '' : 'unread') + '">' +
        '<button type="button" class="notif-main" data-open="' + n.id + '">' +
        '<span class="notif-ic ' + (accepted ? 'ic-blue' : 'ic-purple') + '">' + CF.icon(accepted ? 'check' : 'userplus', 20) + '</span>' +
        '<span class="notif-text"><strong>' + CF.esc(from ? from.name : 'Someone') + '</strong> ' + CF.notifText(n) + '<small>' + CF.timeAgo(n.createdAt) + '</small></span>' +
        (n.read ? '' : '<span class="unread-dot" aria-label="Unread"></span>') + '</button>' +
        '<button type="button" class="notif-del" data-del="' + n.id + '" aria-label="Delete notification">' + CF.icon('x', 18) + '</button></li>';
    }).join('');
    CF.refreshBadges();
  }

  function save(list) {
    const others = CF.read(CF.KEYS.notifications).filter(function (n) { return n.userId !== me.id; });
    CF.write(CF.KEYS.notifications, others.concat(list));
  }

  listEl.addEventListener('click', function (e) {
    const del = e.target.closest('[data-del]');
    const open = e.target.closest('[data-open]');
    if (del) {
      save(mine().filter(function (n) { return n.id !== del.dataset.del; }));
      render();
    } else if (open) {
      const items = mine();
      const n = items.find(function (x) { return x.id === open.dataset.open; });
      if (!n) return;
      n.read = true;
      save(items);
      // Take the person to the place where they can act on it
      location.href = n.type === 'accepted' ? 'friends.html#friends' : 'friends.html#requests';
    }
  });

  markAll.addEventListener('click', function () {
    save(mine().map(function (n) { n.read = true; return n; }));
    CF.toast('All notifications marked as read.');
    render();
  });

  clearAll.addEventListener('click', function () {
    CF.confirm({ title: 'Clear all notifications?', message: 'This removes every notification from your list.', okLabel: 'Clear all', danger: true })
      .then(function (yes) { if (yes) { save([]); CF.toast('Notifications cleared.'); render(); } });
  });

  render();
};
