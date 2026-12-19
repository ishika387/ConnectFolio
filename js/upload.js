/* =========================================================
   ConnectFolio – upload.js
   My Projects: upload PDFs, images and documents with a title
   and description; view, download and delete them.
   Files are stored as data URLs in LocalStorage, so each file
   is limited to 2 MB (browsers allow ~5 MB in total).
   ========================================================= */
'use strict';

CF.pages.projects = function (me) {
  const MAX_SIZE = 2 * 1024 * 1024;

  // Allowed extensions -> { mime, group (for badge colour), label }
  const TYPES = {
    pdf: { mime: 'application/pdf', group: 'pdf', label: 'PDF' },
    png: { mime: 'image/png', group: 'image', label: 'IMG' },
    jpg: { mime: 'image/jpeg', group: 'image', label: 'IMG' },
    jpeg: { mime: 'image/jpeg', group: 'image', label: 'IMG' },
    gif: { mime: 'image/gif', group: 'image', label: 'IMG' },
    webp: { mime: 'image/webp', group: 'image', label: 'IMG' },
    doc: { mime: 'application/msword', group: 'doc', label: 'DOC' },
    docx: { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', group: 'doc', label: 'DOC' },
    xls: { mime: 'application/vnd.ms-excel', group: 'sheet', label: 'XLS' },
    xlsx: { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', group: 'sheet', label: 'XLS' },
    ppt: { mime: 'application/vnd.ms-powerpoint', group: 'slide', label: 'PPT' },
    pptx: { mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', group: 'slide', label: 'PPT' },
    txt: { mime: 'text/plain', group: 'text', label: 'TXT' },
    csv: { mime: 'text/csv', group: 'text', label: 'CSV' }
  };

  const form = document.getElementById('project-form');
  const title = document.getElementById('title');
  const desc = document.getElementById('description');
  const fileInput = document.getElementById('file');
  const dropzone = document.getElementById('dropzone');
  const chosen = document.getElementById('file-chosen');
  const listEl = document.getElementById('project-list');
  const searchEl = document.getElementById('project-search');
  let selectedFile = null;
  let query = '';

  const extOf = function (name) { return (name.split('.').pop() || '').toLowerCase(); };

  /** Convert a data URL back to a Blob (used for viewing and downloading). */
  function toBlob(dataUrl, mime) {
    const bin = atob(dataUrl.split(',')[1]);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }

  function myProjects() {
    return CF.read(CF.KEYS.projects).filter(function (p) { return p.userId === me.id; })
      .sort(function (a, b) { return b.createdAt - a.createdAt; });
  }

  /* ---------- File selection ---------- */
  function fileError(file) {
    if (!file) return 'Choose a file to upload.';
    const ext = extOf(file.name);
    if (!TYPES[ext]) return 'This file type is not supported. Use PDF, images, Word, Excel, PowerPoint, TXT or CSV.';
    if (file.size === 0) return 'This file is empty.';
    if (file.size > MAX_SIZE) return 'This file is ' + CF.formatSize(file.size) + '. The limit is 2 MB.';
    return '';
  }

  function setFile(file) {
    selectedFile = file || null;
    const err = file ? fileError(file) : '';
    document.getElementById('file-error').textContent = err;
    dropzone.classList.toggle('is-invalid', !!err);
    if (err) selectedFile = null;
    chosen.hidden = !selectedFile;
    if (selectedFile) {
      chosen.innerHTML = CF.icon('file', 18) + '<span></span><button type="button" class="btn btn-ghost btn-sm" id="clear-file">Remove</button>';
      chosen.querySelector('span').textContent = selectedFile.name + ' (' + CF.formatSize(selectedFile.size) + ')';
      document.getElementById('clear-file').addEventListener('click', function () { fileInput.value = ''; setFile(null); });
    }
  }

  fileInput.addEventListener('change', function () { setFile(fileInput.files[0]); });
  ['dragenter', 'dragover'].forEach(function (ev) {
    dropzone.addEventListener(ev, function (e) { e.preventDefault(); dropzone.classList.add('drag'); });
  });
  ['dragleave', 'drop'].forEach(function (ev) {
    dropzone.addEventListener(ev, function (e) { e.preventDefault(); dropzone.classList.remove('drag'); });
  });
  dropzone.addEventListener('drop', function (e) {
    const f = e.dataTransfer.files[0];
    if (f) { try { const dt = new DataTransfer(); dt.items.add(f); fileInput.files = dt.files; } catch (x) { /* older browsers */ } setFile(f); }
  });

  /* ---------- Upload form ---------- */
  function resetForm() {
    form.reset(); fileInput.value = ''; CF.clearErrors(form); setFile(null);
    document.getElementById('desc-count').textContent = '0 / 500';
  }
  desc.addEventListener('input', function () { document.getElementById('desc-count').textContent = desc.value.length + ' / 500'; });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    CF.clearErrors(form);
    const t = title.value.trim(), d = desc.value.trim();
    const tErr = t.length < 3 ? 'Enter a title of at least 3 characters.' : t.length > 80 ? 'Keep the title under 80 characters.' : '';
    const dErr = d.length < 10 ? 'Describe your project in at least 10 characters.' : d.length > 500 ? 'Keep the description under 500 characters.' : '';
    const fErr = selectedFile ? '' : (fileInput.files[0] ? fileError(fileInput.files[0]) : 'Choose a file to upload.');
    CF.setError(title, tErr); CF.setError(desc, dErr);
    document.getElementById('file-error').textContent = fErr;
    dropzone.classList.toggle('is-invalid', !!fErr);
    if (tErr || dErr || fErr) { (tErr ? title : dErr ? desc : fileInput).focus(); return; }

    const submitBtn = form.querySelector('[type=submit]');
    submitBtn.disabled = true;
    const reader = new FileReader();
    reader.onerror = function () { submitBtn.disabled = false; CF.toast('Could not read the file. Try again.', 'error'); };
    reader.onload = function () {
      const ext = extOf(selectedFile.name);
      const all = CF.read(CF.KEYS.projects);
      all.push({
        id: CF.uid('p'), userId: me.id, title: t, description: d, fileName: selectedFile.name, fileExt: ext,
        fileType: TYPES[ext].mime, fileSize: selectedFile.size, data: reader.result, createdAt: Date.now()
      });
      submitBtn.disabled = false;
      if (!CF.write(CF.KEYS.projects, all)) { CF.toast('Browser storage is full. Delete some files and try again.', 'error'); return; }
      CF.toast('Project uploaded.');
      resetForm(); render(); CF.refreshBadges();
    };
    reader.readAsDataURL(selectedFile);
  });

  /* ---------- Project list ---------- */
  function render() {
    const all = myProjects();
    const q = query.trim().toLowerCase();
    const items = all.filter(function (p) { return !q || (p.title + ' ' + p.description + ' ' + p.fileName).toLowerCase().indexOf(q) >= 0; });
    document.getElementById('project-count').textContent = all.length;

    if (!items.length) {
      listEl.innerHTML = '<div class="card" style="grid-column:1/-1">' + (all.length ?
        CF.emptyState('search', 'No matching projects', 'Try a different search word.') :
        CF.emptyState('folder', 'No projects yet', 'Upload your first PDF, image or document using the form.')) + '</div>';
      return;
    }
    listEl.innerHTML = items.map(function (p) {
      const info = TYPES[p.fileExt] || { group: 'text', label: 'FILE' };
      const thumb = info.group === 'image' ? '<img src="' + p.data + '" alt="Preview of ' + CF.esc(p.title) + '">' :
        '<span class="file-badge t-' + info.group + '">' + info.label + '</span>';
      return '<article class="card project"><div class="thumb">' + thumb + '</div><div class="body">' +
        '<h3>' + CF.esc(p.title) + '</h3><p class="desc">' + CF.esc(p.description) + '</p>' +
        '<p class="meta">' + CF.esc(p.fileName) + ' · ' + CF.formatSize(p.fileSize) + ' · ' + CF.formatDate(p.createdAt) + '</p>' +
        '<div class="actions">' +
        '<button type="button" class="btn btn-primary btn-sm" data-act="view" data-id="' + p.id + '">' + CF.icon('eye', 16) + 'View</button>' +
        '<button type="button" class="btn btn-outline btn-sm" data-act="download" data-id="' + p.id + '">' + CF.icon('download', 16) + 'Download</button>' +
        '<button type="button" class="btn btn-danger-outline btn-sm" data-act="delete" data-id="' + p.id + '">' + CF.icon('trash', 16) + 'Delete</button>' +
        '</div></div></article>';
    }).join('');
  }

  searchEl.addEventListener('input', function () { query = searchEl.value; render(); });

  function download(p) {
    const url = URL.createObjectURL(toBlob(p.data, p.fileType));
    const a = document.createElement('a');
    a.href = url; a.download = p.fileName;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function view(p) {
    const info = TYPES[p.fileExt] || { group: 'text' };
    const body = document.createElement('div');
    let blobUrl = null;
    const dl = document.createElement('button');
    dl.type = 'button'; dl.className = 'btn btn-outline'; dl.innerHTML = CF.icon('download', 16) + 'Download';
    dl.addEventListener('click', function () { download(p); });

    if (info.group === 'image') {
      body.innerHTML = '<img class="preview-img" alt="">';
      body.firstChild.src = p.data;
      body.firstChild.alt = p.title;
    } else if (p.fileExt === 'pdf') {
      blobUrl = URL.createObjectURL(toBlob(p.data, p.fileType));
      body.innerHTML = '<iframe class="preview-frame" title="PDF preview"></iframe>';
      body.firstChild.src = blobUrl;
    } else if (info.group === 'text') {
      const pre = document.createElement('pre');
      pre.className = 'preview-text';
      const bin = atob(p.data.split(',')[1]);
      pre.textContent = new TextDecoder().decode(Uint8Array.from(bin, function (c) { return c.charCodeAt(0); }));
      body.appendChild(pre);
    } else {
      body.innerHTML = CF.emptyState('file', 'Preview not available', 'Browsers cannot preview this file type. Download it to open it in the right app.');
    }
    CF.openModal({
      title: p.title, body: body, footer: [dl], wide: true,
      onClose: function () { if (blobUrl) URL.revokeObjectURL(blobUrl); }
    });
  }

  listEl.addEventListener('click', function (e) {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const p = myProjects().find(function (x) { return x.id === btn.dataset.id; });
    if (!p) return;
    if (btn.dataset.act === 'view') view(p);
    else if (btn.dataset.act === 'download') { download(p); CF.toast('Download started.'); }
    else if (btn.dataset.act === 'delete') {
      CF.confirm({ title: 'Delete project?', message: '"' + p.title + '" and its file will be permanently removed from this browser.', okLabel: 'Delete', danger: true })
        .then(function (yes) {
          if (!yes) return;
          CF.write(CF.KEYS.projects, CF.read(CF.KEYS.projects).filter(function (x) { return x.id !== p.id; }));
          CF.toast('Project deleted.');
          render(); CF.refreshBadges();
        });
    }
  });

  document.getElementById('clear-form').addEventListener('click', resetForm);
  render();
};
