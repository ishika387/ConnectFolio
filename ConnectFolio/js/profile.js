/* =========================================================
   ConnectFolio – profile.js
   View / edit your profile (picture, name, education,
   skills, bio). Also shows other users' profiles read-only:
   profile.html?id=<userId>
   ========================================================= */
'use strict';

CF.pages.profile = function (me) {
  const root = document.getElementById('profile-root');
  const params = new URLSearchParams(location.search);
  const viewId = params.get('id');
  const isOwn = !viewId || viewId === me.id;
  const target = isOwn ? CF.getUser(me.id) : CF.getUser(viewId);

  const MAX_BIO = 300;
  const MAX_SKILLS = 15;

  if (!target) {
    root.innerHTML = '<div class="card">' + CF.emptyState('user', 'Profile not found', 'This user may have been removed.', '<a class="btn btn-primary" href="friends.html#find">Find friends</a>') + '</div>';
    return;
  }
  if (!isOwn) {
    CF.setNav('find');
    document.querySelector('.page-title').textContent = 'Profile';
  }

  /* ---------- Helpers ---------- */

  /** Resize/crop an image file to a 240px square JPEG data URL (keeps LocalStorage small). */
  function processImage(file) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = function () {
        const img = new Image();
        img.onerror = function () { reject(new Error('Could not read this image.')); };
        img.onload = function () {
          const size = 240, canvas = document.createElement('canvas');
          canvas.width = canvas.height = size;
          const side = Math.min(img.width, img.height);
          canvas.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
          resolve(canvas.toDataURL('image/jpeg', 0.85));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /** "html, css , JS" -> ['html','css','JS'] without duplicates. */
  function parseSkills(text) {
    const seen = {}, out = [];
    text.split(/[,\n]/).forEach(function (s) {
      const t = s.trim();
      if (t && !seen[t.toLowerCase()]) { seen[t.toLowerCase()] = true; out.push(t); }
    });
    return out;
  }

  /* ---------- View mode ---------- */
  function renderView() {
    const u = CF.getUser(target.id);
    const c = CF.counts(u.id);
    let action = '';
    if (isOwn) {
      action = '<button type="button" class="btn btn-primary" id="edit-btn">' + CF.icon('edit', 18) + 'Edit profile</button>';
    } else {
      const rel = CF.relation(me.id, u.id);
      action = rel === 'friends' ? '<span class="pill pill-ok">' + CF.icon('check', 14) + 'Friends</span>' :
        rel === 'sent' ? '<span class="pill pill-wait">Request sent</span>' :
        rel === 'received' ? '<a class="btn btn-primary" href="friends.html#requests">Respond to request</a>' :
        '<button type="button" class="btn btn-primary" id="add-btn">' + CF.icon('userplus', 18) + 'Add friend</button>';
    }
    root.innerHTML =
      '<article class="card profile-card"><div class="cover"></div><div class="profile-body">' +
      '<div class="profile-top">' + CF.avatar(u, 'xl') +
      '<div class="info"><h2>' + CF.esc(u.name) + '</h2><p class="muted">' + CF.esc(u.education || 'Education not added yet') + '</p></div>' +
      '<div>' + action + '</div></div>' +
      '<div class="mini-stats"><div><strong>' + c.friends + '</strong><span>Friends</span></div>' +
      '<div><strong>' + c.projects + '</strong><span>Projects</span></div>' +
      '<div><strong>' + CF.formatDate(u.joined) + '</strong><span>Joined</span></div></div>' +
      '<div class="profile-sections">' +
      '<div class="full"><h4>About</h4><p>' + (u.bio ? CF.esc(u.bio) : '<span class="muted">No bio added yet.</span>') + '</p></div>' +
      '<div><h4>Skills</h4>' + (u.skills && u.skills.length ? CF.skillChips(u.skills) : '<span class="muted">No skills added yet.</span>') + '</div>' +
      '<div><h4>Email</h4><p>' + CF.esc(u.email) + '</p></div>' +
      '</div></div></article>';

    const edit = document.getElementById('edit-btn');
    if (edit) edit.addEventListener('click', renderEdit);
    const add = document.getElementById('add-btn');
    if (add) add.addEventListener('click', function () {
      const res = CF.sendRequest(me.id, u.id);
      CF.toast(res.message, res.ok ? 'success' : 'error');
      CF.refreshBadges();
      renderView();
    });
  }

  /* ---------- Edit mode ---------- */
  function renderEdit() {
    const u = CF.getUser(me.id);
    const draft = { avatar: u.avatar || '' };

    root.innerHTML =
      '<form class="card" id="profile-form" novalidate>' +
      '<div class="card-head"><h3>Edit profile</h3></div>' +
      '<div class="avatar-edit"><div id="avatar-preview"></div><div>' +
      '<div class="btns"><button type="button" class="btn btn-outline btn-sm" id="pick-photo">' + CF.icon('upload', 16) + 'Upload photo</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="remove-photo">Remove</button></div>' +
      '<p class="hint">JPG, PNG, GIF or WebP, up to 5 MB.</p><p class="error-text" id="photo-error"></p>' +
      '<input type="file" id="photo-input" accept="image/png,image/jpeg,image/gif,image/webp" hidden></div></div>' +
      '<div class="field"><label for="name">Full name</label><input type="text" id="name" maxlength="60" autocomplete="name" value="' + CF.esc(u.name) + '"><p class="error-text" id="name-error"></p></div>' +
      '<div class="field"><label for="education">Education <span class="opt">(optional)</span></label><input type="text" id="education" maxlength="100" placeholder="e.g. B.Sc. Computer Science, City University" value="' + CF.esc(u.education) + '"><p class="error-text" id="education-error"></p></div>' +
      '<div class="field"><label for="skills">Skills <span class="opt">(optional)</span></label><input type="text" id="skills" placeholder="HTML, CSS, JavaScript" value="' + CF.esc((u.skills || []).join(', ')) + '"><p class="hint">Separate skills with commas. Up to ' + MAX_SKILLS + '.</p><p class="error-text" id="skills-error"></p></div>' +
      '<div class="field"><label for="bio">Bio <span class="opt">(optional)</span></label><textarea id="bio" maxlength="' + MAX_BIO + '" placeholder="Tell people what you are working on.">' + CF.esc(u.bio) + '</textarea><div class="counter" id="bio-count"></div><p class="error-text" id="bio-error"></p></div>' +
      '<div class="form-actions"><button type="button" class="btn btn-outline" id="cancel-edit">Cancel</button><button type="submit" class="btn btn-primary">Save profile</button></div></form>';

    const form = document.getElementById('profile-form');
    const name = document.getElementById('name');
    const education = document.getElementById('education');
    const skills = document.getElementById('skills');
    const bio = document.getElementById('bio');
    const photoInput = document.getElementById('photo-input');
    const photoError = document.getElementById('photo-error');

    function drawPreview() {
      document.getElementById('avatar-preview').innerHTML = CF.avatar({ id: u.id, name: name.value || u.name, avatar: draft.avatar }, 'xl');
      document.getElementById('remove-photo').hidden = !draft.avatar;
    }
    function drawCount() { document.getElementById('bio-count').textContent = bio.value.length + ' / ' + MAX_BIO; }
    drawPreview(); drawCount();
    bio.addEventListener('input', drawCount);
    name.addEventListener('input', function () { if (!draft.avatar) drawPreview(); });

    document.getElementById('pick-photo').addEventListener('click', function () { photoInput.click(); });
    document.getElementById('remove-photo').addEventListener('click', function () { draft.avatar = ''; photoInput.value = ''; drawPreview(); });

    photoInput.addEventListener('change', function () {
      photoError.textContent = '';
      const file = photoInput.files[0];
      if (!file) return;
      if (!/^image\/(png|jpeg|gif|webp)$/.test(file.type)) { photoError.textContent = 'Choose a JPG, PNG, GIF or WebP image.'; return; }
      if (file.size > 5 * 1024 * 1024) { photoError.textContent = 'This image is larger than 5 MB. Choose a smaller one.'; return; }
      processImage(file).then(function (dataUrl) { draft.avatar = dataUrl; drawPreview(); })
        .catch(function () { photoError.textContent = 'We could not read this image. Try another file.'; });
    });

    document.getElementById('cancel-edit').addEventListener('click', function () { history.replaceState(null, '', 'profile.html'); renderView(); });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      CF.clearErrors(form);
      const list = parseSkills(skills.value);
      const errs = [
        [name, Auth.validateName(name.value)],
        [education, education.value.length > 100 ? 'Keep education under 100 characters.' : ''],
        [skills, list.length > MAX_SKILLS ? 'Add up to ' + MAX_SKILLS + ' skills.' : list.some(function (s) { return s.length > 30; }) ? 'Each skill must be 30 characters or fewer.' : ''],
        [bio, bio.value.length > MAX_BIO ? 'Keep your bio under ' + MAX_BIO + ' characters.' : '']
      ];
      let firstBad = null;
      errs.forEach(function (x) { CF.setError(x[0], x[1]); if (x[1] && !firstBad) firstBad = x[0]; });
      if (firstBad) { firstBad.focus(); return; }

      const ok = CF.updateUser(me.id, {
        name: name.value.trim().replace(/\s+/g, ' '), education: education.value.trim(),
        skills: list, bio: bio.value.trim(), avatar: draft.avatar
      });
      if (!ok) { CF.toast('Could not save – browser storage is full.', 'error'); return; }
      CF.toast('Profile saved.');
      history.replaceState(null, '', 'profile.html');
      CF.renderShell(CF.getUser(me.id), document.body.dataset.nav, document.body.dataset.title); // refresh sidebar name/photo
      renderView();
    });
    name.focus();
  }

  if (isOwn && params.get('edit')) renderEdit(); else renderView();
};
