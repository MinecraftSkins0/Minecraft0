import { generateSkinPreviewDataUrl } from './skin-renderer.js';

const SESSION_KEY = 'msg_admin_session_v1';
const DRAFT_KEY = 'msg_admin_draft_v1';
const GH_META_KEY = 'msg_github_repo_meta_v1';
const GH_TOKEN_SESSION_KEY = 'msg_github_pat_session';

const adminState = {
  liveData: null,
  draftData: null,
  editingSkinId: null,
  pendingSkinDataUrl: '',
  pendingPreviewDataUrl: '',
};

const els = {
  loginView: document.getElementById('admin-login-view'),
  dashboardView: document.getElementById('admin-dashboard-view'),
  loginForm: document.getElementById('admin-login-form'),
  passwordInput: document.getElementById('admin-password-input'),
  loginErrorBox: document.getElementById('login-error-box'),
  logoutBtn: document.getElementById('admin-logout-btn'),
  tabButtons: document.querySelectorAll('.admin-tab-btn'),
  panels: document.querySelectorAll('.admin-panel'),
  skinCountBadge: document.getElementById('admin-skin-count'),

  // Add / Edit Skin
  skinFormHeading: document.getElementById('skin-form-heading'),
  skinForm: document.getElementById('skin-entry-form'),
  editSkinId: document.getElementById('edit-skin-id'),
  skinTitleInput: document.getElementById('skin-title-input'),
  skinCategoryInput: document.getElementById('skin-category-input'),
  skinModelInput: document.getElementById('skin-model-input'),
  skinFeaturedInput: document.getElementById('skin-featured-input'),
  skinDescInput: document.getElementById('skin-desc-input'),
  skinPngFile: document.getElementById('skin-png-file'),
  skinPreviewFile: document.getElementById('skin-preview-file'),
  skinDownloadUrl: document.getElementById('skin-download-url'),
  skinPreviewUrl: document.getElementById('skin-preview-url'),
  skinSubmitBtn: document.getElementById('skin-submit-btn'),
  skinCancelEditBtn: document.getElementById('skin-cancel-edit-btn'),
  livePreviewImg: document.getElementById('live-preview-img'),
  livePreviewMeta: document.getElementById('live-preview-meta'),
  livePreviewTitle: document.getElementById('live-preview-title'),

  // Manage Skins
  skinsList: document.getElementById('admin-skins-list'),
  resetDraftBtn: document.getElementById('reset-draft-btn'),

  // Website Settings
  settingsForm: document.getElementById('site-settings-form'),
  settingSiteTitle: document.getElementById('setting-site-title'),
  settingLogoText: document.getElementById('setting-logo-text'),
  settingHeroHeading: document.getElementById('setting-hero-heading'),
  settingHeroSubtitle: document.getElementById('setting-hero-subtitle'),
  settingFeaturedTitle: document.getElementById('setting-featured-title'),
  settingHeroSkin: document.getElementById('setting-hero-skin'),
  settingContactEmail: document.getElementById('setting-contact-email'),
  settingNewPassword: document.getElementById('setting-new-password'),
  settingAboutText: document.getElementById('setting-about-text'),
  settingShowTutorialEmbed: document.getElementById('setting-show-tutorial-embed'),
  settingTutorialEmbedUrl: document.getElementById('setting-tutorial-embed-url'),
  settingTutorialEmbedTitle: document.getElementById('setting-tutorial-embed-title'),

  // Export / Import / GitHub
  exportJsonBtn: document.getElementById('export-json-btn'),
  importJsonInput: document.getElementById('import-json-input'),
  ghPublishForm: document.getElementById('github-publish-form'),
  ghRepoInput: document.getElementById('gh-repo-input'),
  ghBranchInput: document.getElementById('gh-branch-input'),
  ghPathInput: document.getElementById('gh-path-input'),
  ghTokenInput: document.getElementById('gh-token-input'),
  ghPublishBtn: document.getElementById('gh-publish-btn'),
  ghPublishResult: document.getElementById('gh-publish-result'),

  toast: document.getElementById('toast'),
};

let toastTimer = null;
function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('is-visible'), 3200);
}

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function slugify(text) {
  return String(text || 'skin')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

async function sha256Hex(str) {
  const bytes = new TextEncoder().encode(str);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

function validateSkinDimensions(dataUrl) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve({ width: 0, height: 0 });
    img.src = dataUrl;
  });
}

function saveDraft() {
  localStorage.setItem(DRAFT_KEY, JSON.stringify(adminState.draftData));
  refreshAllAdminViews();
}

function switchTab(tabName) {
  els.tabButtons.forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.tab === tabName);
  });
  els.panels.forEach((panel) => {
    panel.classList.toggle('is-active', panel.id === `panel-${tabName}`);
  });
}

function updateLiveCardPreview() {
  const title = els.skinTitleInput.value.trim() || 'New Skin Title';
  const cat = els.skinCategoryInput.value || 'Gaming';
  const model = els.skinModelInput.value || 'Classic';
  const featured = els.skinFeaturedInput.checked;

  els.livePreviewTitle.textContent = title;
  els.livePreviewMeta.innerHTML = `${escapeHtml(cat)} · ${escapeHtml(model)}${
    featured ? ' · <span style="color:var(--accent-cyan);font-weight:600;">Featured</span>' : ''
  }`;

  const previewSrc =
    adminState.pendingPreviewDataUrl ||
    els.skinPreviewUrl.value.trim() ||
    'assets/previews/amethyst-warden.jpg';
  els.livePreviewImg.src = previewSrc;
}

function populateCategoryOptions() {
  const categories = adminState.draftData.categories || [
    'Girls',
    'Boys',
    'Anime',
    'Gaming',
    'Superheroes',
    'Cute Skins',
    'Other',
  ];
  els.skinCategoryInput.innerHTML = '';
  categories.forEach((cat) => {
    const opt = document.createElement('option');
    opt.value = cat;
    opt.textContent = cat;
    els.skinCategoryInput.appendChild(opt);
  });
}

function renderManageSkinsList() {
  const skins = adminState.draftData.skins || [];
  els.skinCountBadge.textContent = String(skins.length);
  els.skinsList.innerHTML = '';

  if (skins.length === 0) {
    els.skinsList.innerHTML = `
      <div class="empty-state">
        <h3>No skins in draft</h3>
        <p>Use the Add New Skin tab to create your first entry.</p>
      </div>
    `;
    return;
  }

  skins.forEach((skin) => {
    const row = document.createElement('div');
    row.className = 'admin-skin-row';

    const hasInlinePng = String(skin.downloadUrl || '').startsWith('data:');

    row.innerHTML = `
      <img
        class="admin-skin-thumb"
        src="${escapeHtml(skin.previewImage || skin.downloadUrl)}"
        alt="${escapeHtml(skin.title)}"
      />
      <div style="min-width: 0;">
        <div class="skin-card-meta">
          <span>${escapeHtml(skin.category)}</span>
          <span>·</span>
          <span>${escapeHtml(skin.model || 'Classic')}</span>
          ${
            skin.featured
              ? '<span>·</span><span style="color:var(--accent-cyan);font-weight:600;">Featured</span>'
              : ''
          }
          ${
            hasInlinePng
              ? '<span>·</span><span style="color:var(--warning);">Local Upload</span>'
              : ''
          }
        </div>
        <h3 style="margin: 2px 0 4px; font-family: var(--font-display); font-size: 16px;">
          ${escapeHtml(skin.title)}
        </h3>
        <p style="margin: 0; font-size: 13px; color: var(--text-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
          ${escapeHtml(skin.description)}
        </p>
      </div>
      <div class="admin-skin-row-actions">
        <button type="button" class="btn btn-secondary btn-sm" data-act="edit">Edit</button>
        <button type="button" class="btn btn-ghost btn-sm" data-act="toggle-featured">
          ${skin.featured ? 'Unfeature' : 'Feature'}
        </button>
        ${
          hasInlinePng
            ? '<button type="button" class="btn btn-ghost btn-sm" data-act="download-png">Save PNG</button>'
            : ''
        }
        <button type="button" class="btn btn-danger btn-sm" data-act="delete">Delete</button>
      </div>
    `;

    row.querySelector('[data-act="edit"]').addEventListener('click', () => {
      startEditSkin(skin);
    });

    row.querySelector('[data-act="toggle-featured"]').addEventListener('click', () => {
      skin.featured = !skin.featured;
      saveDraft();
      showToast(skin.featured ? `Featured "${skin.title}"` : `Unfeatured "${skin.title}"`);
    });

    const dlBtn = row.querySelector('[data-act="download-png"]');
    if (dlBtn) {
      dlBtn.addEventListener('click', () => {
        const a = document.createElement('a');
        a.href = skin.downloadUrl;
        a.download = `${slugify(skin.id || skin.title)}.png`;
        a.click();
      });
    }

    row.querySelector('[data-act="delete"]').addEventListener('click', () => {
      adminState.draftData.skins = adminState.draftData.skins.filter((s) => s.id !== skin.id);
      if (adminState.editingSkinId === skin.id) {
        resetSkinForm();
      }
      saveDraft();
      showToast(`Deleted "${skin.title}" from draft`);
    });

    els.skinsList.appendChild(row);
  });
}

function startEditSkin(skin) {
  adminState.editingSkinId = skin.id;
  adminState.pendingSkinDataUrl = String(skin.downloadUrl || '').startsWith('data:')
    ? skin.downloadUrl
    : '';
  adminState.pendingPreviewDataUrl = String(skin.previewImage || '').startsWith('data:')
    ? skin.previewImage
    : '';

  els.editSkinId.value = skin.id;
  els.skinFormHeading.textContent = `Edit Skin: ${skin.title}`;
  els.skinSubmitBtn.textContent = 'Save Skin Changes';
  els.skinCancelEditBtn.hidden = false;

  els.skinTitleInput.value = skin.title || '';
  els.skinCategoryInput.value = skin.category || 'Gaming';
  els.skinModelInput.value = skin.model || 'Classic';
  els.skinFeaturedInput.checked = Boolean(skin.featured);
  els.skinDescInput.value = skin.description || '';
  els.skinDownloadUrl.value = String(skin.downloadUrl || '').startsWith('data:')
    ? ''
    : skin.downloadUrl || '';
  els.skinPreviewUrl.value = String(skin.previewImage || '').startsWith('data:')
    ? ''
    : skin.previewImage || '';

  updateLiveCardPreview();
  switchTab('add-skin');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function resetSkinForm() {
  adminState.editingSkinId = null;
  adminState.pendingSkinDataUrl = '';
  adminState.pendingPreviewDataUrl = '';
  els.editSkinId.value = '';
  els.skinForm.reset();
  els.skinFormHeading.textContent = 'Add New Skin';
  els.skinSubmitBtn.textContent = 'Publish to Draft';
  els.skinCancelEditBtn.hidden = true;
  updateLiveCardPreview();
}

function populateSettingsForm() {
  const cfg = adminState.draftData.siteConfig || {};
  els.settingSiteTitle.value = cfg.siteTitle || '';
  els.settingLogoText.value = cfg.logoText || '';
  els.settingHeroHeading.value = cfg.heroHeading || '';
  els.settingHeroSubtitle.value = cfg.heroSubtitle || '';
  els.settingFeaturedTitle.value = cfg.featuredTitle || '';
  els.settingContactEmail.value = cfg.contactEmail || '';
  els.settingAboutText.value = cfg.aboutText || '';
  els.settingShowTutorialEmbed.checked = cfg.showTutorialEmbed !== false;
  els.settingTutorialEmbedUrl.value = cfg.tutorialEmbedUrl || '';
  els.settingTutorialEmbedTitle.value = cfg.tutorialEmbedTitle || 'Quick Skin Setup Guide';
  els.settingNewPassword.value = '';

  els.settingHeroSkin.innerHTML = '';
  (adminState.draftData.skins || []).forEach((s) => {
    const opt = document.createElement('option');
    opt.value = s.id;
    opt.textContent = `${s.title} (${s.category})`;
    els.settingHeroSkin.appendChild(opt);
  });
  if (cfg.featuredHeroSkinId) {
    els.settingHeroSkin.value = cfg.featuredHeroSkinId;
  }
}

function refreshAllAdminViews() {
  populateCategoryOptions();
  renderManageSkinsList();
  populateSettingsForm();
  updateLiveCardPreview();
}

async function githubApiRequest(path, token, method = 'GET', body = null) {
  const res = await fetch(`https://api.github.com${path}`, {
    method,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `GitHub API error (${res.status})`);
  }
  return data;
}

function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

async function upsertGitHubFile(repo, branch, filePath, base64Content, message, token) {
  let existingSha = undefined;
  try {
    const existing = await githubApiRequest(
      `/repos/${repo}/contents/${filePath}?ref=${encodeURIComponent(branch)}`,
      token
    );
    existingSha = existing.sha;
  } catch {
    // File does not exist yet on branch
  }

  return githubApiRequest(`/repos/${repo}/contents/${filePath}`, token, 'PUT', {
    message,
    content: base64Content,
    branch,
    sha: existingSha,
  });
}

function bindDashboardEvents() {
  els.tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  els.logoutBtn.addEventListener('click', () => {
    localStorage.removeItem(SESSION_KEY);
    els.dashboardView.hidden = true;
    els.loginView.hidden = false;
    els.passwordInput.value = '';
  });

  // Live preview bindings
  [els.skinTitleInput, els.skinCategoryInput, els.skinModelInput, els.skinFeaturedInput, els.skinPreviewUrl].forEach(
    (input) => {
      input.addEventListener('input', updateLiveCardPreview);
      input.addEventListener('change', updateLiveCardPreview);
    }
  );

  // Skin PNG file upload + auto 3D preview generation
  els.skinPngFile.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const dims = await validateSkinDimensions(dataUrl);
      if (!((dims.width === 64 && dims.height === 64) || (dims.width === 64 && dims.height === 32))) {
        showToast(`Notice: Uploaded PNG is ${dims.width}×${dims.height} (standard Minecraft skin is 64×64).`);
      }
      adminState.pendingSkinDataUrl = dataUrl;

      if (!adminState.pendingPreviewDataUrl && !els.skinPreviewUrl.value.trim()) {
        const autoPreview = await generateSkinPreviewDataUrl(
          dataUrl,
          els.skinModelInput.value === 'Slim'
        );
        adminState.pendingPreviewDataUrl = autoPreview;
        updateLiveCardPreview();
      }
      showToast('Minecraft skin PNG loaded into form.');
    } catch {
      showToast('Failed to read skin PNG file.');
    }
  });

  // Preview image upload
  els.skinPreviewFile.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      adminState.pendingPreviewDataUrl = await readFileAsDataUrl(file);
      updateLiveCardPreview();
      showToast('Custom preview image loaded.');
    } catch {
      showToast('Failed to read preview image.');
    }
  });

  els.skinCancelEditBtn.addEventListener('click', resetSkinForm);

  // Save new or edited skin
  els.skinForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = els.skinTitleInput.value.trim();
    const category = els.skinCategoryInput.value;
    const model = els.skinModelInput.value;
    const featured = els.skinFeaturedInput.checked;
    const description = els.skinDescInput.value.trim();

    const downloadUrl =
      adminState.pendingSkinDataUrl || els.skinDownloadUrl.value.trim();
    const previewImage =
      adminState.pendingPreviewDataUrl ||
      els.skinPreviewUrl.value.trim() ||
      downloadUrl;

    if (!downloadUrl) {
      showToast('Please upload a Minecraft skin PNG or paste a download URL.');
      return;
    }

    if (adminState.editingSkinId) {
      const idx = adminState.draftData.skins.findIndex(
        (s) => s.id === adminState.editingSkinId
      );
      if (idx !== -1) {
        adminState.draftData.skins[idx] = {
          ...adminState.draftData.skins[idx],
          title,
          category,
          model,
          featured,
          description,
          previewImage,
          downloadUrl,
        };
      }
      showToast(`Updated "${title}" in draft.`);
    } else {
      let id = slugify(title);
      if (adminState.draftData.skins.some((s) => s.id === id)) {
        id = `${id}-${Date.now().toString().slice(-4)}`;
      }
      adminState.draftData.skins.unshift({
        id,
        title,
        category,
        model,
        description,
        previewImage,
        downloadUrl,
        featured,
        createdAt: new Date().toISOString().slice(0, 10),
      });
      showToast(`Added "${title}" to draft.`);
    }

    saveDraft();
    resetSkinForm();
    switchTab('manage-skins');
  });

  // Reset draft
  els.resetDraftBtn.addEventListener('click', () => {
    adminState.draftData = structuredClone(adminState.liveData);
    saveDraft();
    resetSkinForm();
    showToast('Draft reset to live data/skins.json.');
  });

  // Save settings
  els.settingsForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const cfg = adminState.draftData.siteConfig;
    cfg.siteTitle = els.settingSiteTitle.value.trim();
    cfg.logoText = els.settingLogoText.value.trim();
    cfg.heroHeading = els.settingHeroHeading.value.trim();
    cfg.heroSubtitle = els.settingHeroSubtitle.value.trim();
    cfg.featuredTitle = els.settingFeaturedTitle.value.trim();
    cfg.featuredHeroSkinId = els.settingHeroSkin.value;
    cfg.contactEmail = els.settingContactEmail.value.trim();
    cfg.aboutText = els.settingAboutText.value.trim();
    cfg.showTutorialEmbed = els.settingShowTutorialEmbed.checked;
    cfg.tutorialEmbedUrl = els.settingTutorialEmbedUrl.value.trim();
    cfg.tutorialEmbedTitle =
      els.settingTutorialEmbedTitle.value.trim() || 'Quick Skin Setup Guide';

    const newPwd = els.settingNewPassword.value;
    if (newPwd) {
      cfg.adminPasswordHash = await sha256Hex(newPwd);
      els.settingNewPassword.value = '';
    }

    saveDraft();
    showToast('Website settings saved to draft.');
  });

  // Export JSON
  els.exportJsonBtn.addEventListener('click', () => {
    const jsonStr = JSON.stringify(adminState.draftData, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'skins.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast('Downloaded skins.json');
  });

  // Import JSON
  els.importJsonInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || !Array.isArray(parsed.skins) || !parsed.siteConfig) {
        throw new Error('Invalid JSON structure');
      }
      adminState.draftData = parsed;
      saveDraft();
      showToast(`Imported ${parsed.skins.length} skins into draft.`);
    } catch {
      showToast('Invalid skins.json file.');
    }
    e.target.value = '';
  });

  // Restore saved repo metadata & session token
  try {
    const savedMeta = JSON.parse(localStorage.getItem(GH_META_KEY) || '{}');
    if (savedMeta.repo) els.ghRepoInput.value = savedMeta.repo;
    if (savedMeta.branch) els.ghBranchInput.value = savedMeta.branch;
    if (savedMeta.path) els.ghPathInput.value = savedMeta.path;
    const sessToken = sessionStorage.getItem(GH_TOKEN_SESSION_KEY);
    if (sessToken) els.ghTokenInput.value = sessToken;
  } catch {
    // ignore
  }

  // GitHub REST API commit
  els.ghPublishForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const repo = els.ghRepoInput.value.trim();
    const branch = els.ghBranchInput.value.trim() || 'main';
    const jsonPath = els.ghPathInput.value.trim() || 'data/skins.json';
    const token = els.ghTokenInput.value.trim();

    if (!repo.includes('/') || !token) {
      showToast('Enter a valid owner/repo and GitHub token.');
      return;
    }

    localStorage.setItem(GH_META_KEY, JSON.stringify({ repo, branch, path: jsonPath }));
    sessionStorage.setItem(GH_TOKEN_SESSION_KEY, token);

    els.ghPublishBtn.disabled = true;
    els.ghPublishBtn.textContent = 'Publishing...';
    els.ghPublishResult.innerHTML = '';

    try {
      const publishCopy = structuredClone(adminState.draftData);

      // Upload any locally encoded skin PNGs or previews cleanly into assets/ first
      for (const skin of publishCopy.skins) {
        if (String(skin.downloadUrl || '').startsWith('data:image/')) {
          const base64 = skin.downloadUrl.split(',')[1];
          const targetPath = `assets/skins/${slugify(skin.id)}.png`;
          await upsertGitHubFile(
            repo,
            branch,
            targetPath,
            base64,
            `Add skin texture ${skin.title}`,
            token
          );
          skin.downloadUrl = targetPath;
        }
        if (String(skin.previewImage || '').startsWith('data:image/')) {
          const base64 = skin.previewImage.split(',')[1];
          const ext = skin.previewImage.includes('image/jpeg') ? 'jpg' : 'png';
          const targetPath = `assets/previews/${slugify(skin.id)}.${ext}`;
          await upsertGitHubFile(
            repo,
            branch,
            targetPath,
            base64,
            `Add skin preview ${skin.title}`,
            token
          );
          skin.previewImage = targetPath;
        }
      }

      const jsonBase64 = utf8ToBase64(JSON.stringify(publishCopy, null, 2));
      const res = await upsertGitHubFile(
        repo,
        branch,
        jsonPath,
        jsonBase64,
        'Update skins catalog via Admin Panel',
        token
      );

      adminState.draftData = publishCopy;
      adminState.liveData = structuredClone(publishCopy);
      saveDraft();

      els.ghPublishResult.innerHTML = `
        <div class="admin-notice is-success">
          Committed to <strong>${escapeHtml(repo)} (${escapeHtml(branch)})</strong>.
          GitHub Pages will publish your changes shortly.
          <a href="${escapeHtml(res.commit?.html_url || '#')}" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;margin-left:6px;">
            View commit
          </a>
        </div>
      `;
      showToast('Published to GitHub repository!');
    } catch (err) {
      els.ghPublishResult.innerHTML = `
        <div class="admin-notice is-error">
          Publish failed: ${escapeHtml(err.message)}
        </div>
      `;
    } finally {
      els.ghPublishBtn.disabled = false;
      els.ghPublishBtn.textContent = 'Commit & Push to GitHub';
    }
  });
}

async function initAdmin() {
  try {
    const res = await fetch('data/skins.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('Could not load data/skins.json');
    adminState.liveData = await res.json();
  } catch (err) {
    els.loginErrorBox.hidden = false;
    els.loginErrorBox.textContent = err.message;
    return;
  }

  const savedDraft = localStorage.getItem(DRAFT_KEY);
  if (savedDraft) {
    try {
      adminState.draftData = JSON.parse(savedDraft);
    } catch {
      adminState.draftData = structuredClone(adminState.liveData);
    }
  } else {
    adminState.draftData = structuredClone(adminState.liveData);
  }

  const expectedHash = () =>
    adminState.draftData?.siteConfig?.adminPasswordHash ||
    adminState.liveData?.siteConfig?.adminPasswordHash;

  const unlockDashboard = () => {
    els.loginView.hidden = true;
    els.dashboardView.hidden = false;
    refreshAllAdminViews();
  };

  // Restore session if valid
  if (localStorage.getItem(SESSION_KEY) === expectedHash()) {
    unlockDashboard();
  }

  els.loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    els.loginErrorBox.hidden = true;
    const enteredHash = await sha256Hex(els.passwordInput.value);
    if (enteredHash === expectedHash()) {
      localStorage.setItem(SESSION_KEY, enteredHash);
      unlockDashboard();
    } else {
      els.loginErrorBox.hidden = false;
      els.loginErrorBox.textContent = 'Incorrect password. Please try again.';
    }
  });

  bindDashboardEvents();
}

initAdmin();
