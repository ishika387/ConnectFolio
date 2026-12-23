/* =========================================================
   ConnectFolio – auth.js
   Login, account creation, validation and logout.
   Accounts live in LocalStorage; the active login lives in
   SessionStorage so it ends when the tab is closed.
   (Demo only – real apps must authenticate on a server.)
   ========================================================= */
'use strict';

const Auth = {
  /** Password rule: 8+ characters with at least one letter and one number. */
  validatePassword: function (pw) {
    if (!pw) return 'Enter a password.';
    if (pw.length < 8) return 'Use at least 8 characters.';
    if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'Include at least one letter and one number.';
    return '';
  },

  validateName: function (name) {
    const n = name.trim();
    if (!n) return 'Enter your full name.';
    if (n.length < 2) return 'Name must be at least 2 characters.';
    if (n.length > 60) return 'Name must be 60 characters or fewer.';
    if (!/^[A-Za-z\u00C0-\u024F][A-Za-z\u00C0-\u024F .'-]*$/.test(n)) return 'Use letters, spaces, apostrophes or hyphens only.';
    return '';
  },

  validateEmail: function (email) {
    const e = email.trim();
    if (!e) return 'Enter your email address.';
    if (!CF.isEmail(e)) return 'Enter a valid email, like name@example.com.';
    return '';
  },

  /** Check credentials and start a session. */
  login: function (email, password) {
    const user = CF.read(CF.KEYS.users).find(function (u) { return u.email.toLowerCase() === email.trim().toLowerCase(); });
    if (!user || user.password !== CF.hash(password)) {
      return { ok: false, message: 'Incorrect email or password. Please try again.' };
    }
    CF.session.set(user.id);
    return { ok: true, user: user };
  },

  /** Create a new account (email must be unique) and start a session. */
  register: function (name, email, password) {
    const users = CF.read(CF.KEYS.users);
    if (users.some(function (u) { return u.email.toLowerCase() === email.trim().toLowerCase(); })) {
      return { ok: false, field: 'email', message: 'An account with this email already exists. Try logging in.' };
    }
    const user = {
      id: CF.uid('u'), name: name.trim().replace(/\s+/g, ' '), email: email.trim().toLowerCase(),
      password: CF.hash(password), education: '', skills: [], bio: '', avatar: '', joined: Date.now()
    };
    users.push(user);
    if (!CF.write(CF.KEYS.users, users)) return { ok: false, message: 'Browser storage is full. Free some space and try again.' };
    CF.session.set(user.id);
    return { ok: true, user: user };
  },

  /** End the session and return to the login page. */
  logout: function () {
    CF.session.clear();
    location.replace('login.html?loggedout=1');
  }
};

/** Show/hide password buttons on auth forms. */
function bindPasswordToggles() {
  document.querySelectorAll('.pw-toggle').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const input = document.getElementById(btn.dataset.target);
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.textContent = show ? 'Hide' : 'Show';
      btn.setAttribute('aria-label', (show ? 'Hide' : 'Show') + ' password');
    });
  });
}

/* ---------------------------------------------------------
   LOGIN PAGE
   --------------------------------------------------------- */
CF.pages.login = function () {
  if (CF.currentUser()) { location.replace('index.html'); return; }
  bindPasswordToggles();

  const form = document.getElementById('login-form');
  const email = document.getElementById('email');
  const password = document.getElementById('password');
  const alertBox = document.getElementById('form-alert');

  // Friendly status message after logout / reset
  const q = new URLSearchParams(location.search);
  if (q.get('loggedout') || q.get('reset')) {
    alertBox.className = 'alert alert-success';
    alertBox.textContent = q.get('reset') ? 'Demo data was reset. You can log in again.' : 'You have been logged out securely.';
    alertBox.hidden = false;
  }

  email.addEventListener('blur', function () { CF.setError(email, Auth.validateEmail(email.value)); });
  password.addEventListener('blur', function () { CF.setError(password, password.value ? '' : 'Enter your password.'); });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    CF.clearErrors(form);
    alertBox.hidden = true;

    const emailErr = Auth.validateEmail(email.value);
    const pwErr = password.value ? '' : 'Enter your password.';
    CF.setError(email, emailErr);
    CF.setError(password, pwErr);
    if (emailErr || pwErr) { (emailErr ? email : password).focus(); return; }

    const res = Auth.login(email.value, password.value);
    if (!res.ok) {
      alertBox.className = 'alert alert-error';
      alertBox.textContent = res.message;
      alertBox.hidden = false;
      password.value = '';
      password.focus();
      return;
    }
    location.replace('index.html');
  });

  // Fill in the demo account
  document.getElementById('fill-demo').addEventListener('click', function () {
    email.value = 'ishika@connectfolio.com';
    password.value = 'Ishika@123';
    CF.clearErrors(form);
    password.focus();
  });
};

/* ---------------------------------------------------------
   SIGN-UP PAGE
   --------------------------------------------------------- */
CF.pages.signup = function () {
  if (CF.currentUser()) { location.replace('index.html'); return; }
  bindPasswordToggles();

  const form = document.getElementById('signup-form');
  const name = document.getElementById('name');
  const email = document.getElementById('email');
  const password = document.getElementById('password');
  const confirm = document.getElementById('confirm');
  const alertBox = document.getElementById('form-alert');
  const bar = document.querySelector('.strength span');
  const label = document.getElementById('strength-label');

  function confirmError() {
    if (!confirm.value) return 'Re-enter your password.';
    return confirm.value === password.value ? '' : 'Passwords do not match.';
  }

  // Password strength meter (visual hint only; the rule is checked on submit)
  password.addEventListener('input', function () {
    const v = password.value;
    let score = 0;
    if (v.length >= 8) score++;
    if (/[a-z]/.test(v) && /[A-Z]/.test(v)) score++;
    if (/\d/.test(v)) score++;
    if (/[^A-Za-z0-9]/.test(v)) score++;
    const steps = [
      { w: '0%', c: 'transparent', t: '' }, { w: '25%', c: '#dc2626', t: 'Weak' }, { w: '50%', c: '#f59e0b', t: 'Fair' },
      { w: '75%', c: '#2563eb', t: 'Good' }, { w: '100%', c: '#059669', t: 'Strong' }
    ];
    const s = v ? steps[Math.max(score, 1)] : steps[0];
    bar.style.width = s.w; bar.style.background = s.c; label.textContent = s.t ? 'Password strength: ' + s.t : '';
  });

  name.addEventListener('blur', function () { CF.setError(name, Auth.validateName(name.value)); });
  email.addEventListener('blur', function () { CF.setError(email, Auth.validateEmail(email.value)); });
  password.addEventListener('blur', function () { CF.setError(password, Auth.validatePassword(password.value)); });
  confirm.addEventListener('blur', function () { CF.setError(confirm, confirmError()); });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    CF.clearErrors(form);
    alertBox.hidden = true;

    const checks = [
      [name, Auth.validateName(name.value)],
      [email, Auth.validateEmail(email.value)],
      [password, Auth.validatePassword(password.value)],
      [confirm, confirmError()]
    ];
    let firstBad = null;
    checks.forEach(function (c) { CF.setError(c[0], c[1]); if (c[1] && !firstBad) firstBad = c[0]; });
    if (firstBad) { firstBad.focus(); return; }

    const res = Auth.register(name.value, email.value, password.value);
    if (!res.ok) {
      if (res.field === 'email') { CF.setError(email, res.message); email.focus(); }
      else { alertBox.className = 'alert alert-error'; alertBox.textContent = res.message; alertBox.hidden = false; }
      return;
    }
    location.replace('profile.html?edit=1');
  });
};
