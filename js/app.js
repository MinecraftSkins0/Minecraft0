import { MinecraftSkinViewer } from './skin-renderer.js';

const PAGE_SIZE = 16; // 2x8 = 16 skins per batch before Load More
const TUTORIAL_INTERVAL = 20; // Insert How to Download video card after every 20 skins
const DRAFT_STORAGE_KEY = 'msg_admin_draft_v1';

const state = {
  data: null,
  visibleCount: PAGE_SIZE,
  activeSkinId: null,
  viewerMode: 'image',
  viewerInstance: null,
  spinEnabled: false,
  overlayEnabled: true,
};

const els = {
  siteLogoText: document.getElementById('site-logo-text'),
  mobileMenuToggle: document.getElementById('mobile-menu-toggle'),
  mobileDrawer: document.getElementById('mobile-drawer'),
  tutorialSection: document.getElementById('how-to-download'),
  tutorialEmbedFrame: document.getElementById('tutorial-embed-frame'),
  galleryCount: document.getElementById('gallery-count'),
  allSkinsGrid: document.getElementById('all-skins-grid'),
  loadMoreWrap: document.getElementById('load-more-wrap'),
  loadMoreBtn: document.getElementById('load-more-btn'),
  paginationStatus: document.getElementById('pagination-status'),
  footerContactLink: document.getElementById('footer-contact-link'),
  footerCopyright: document.getElementById('footer-copyright'),
  modal: document.getElementById('skin-detail-modal'),
  detailCloseBtn: document.getElementById('detail-close-btn'),
  detailPreviewImg: document.getElementById('detail-preview-img'),
  detail3dCanvas: document.getElementById('detail-3d-canvas'),
  modeRenderBtn: document.getElementById('mode-render-btn'),
  mode3dBtn: document.getElementById('mode-3d-btn'),
  detail3dToggles: document.getElementById('detail-3d-toggles'),
  toggleSpinBtn: document.getElementById('toggle-spin-btn'),
  toggleOverlayBtn: document.getElementById('toggle-overlay-btn'),
  detailMetaLine: document.getElementById('detail-meta-line'),
  detailSkinTitle: document.getElementById('detail-skin-title'),
  detailSkinDescription: document.getElementById('detail-skin-description'),
  detailSpecModel: document.getElementById('detail-spec-model'),
  detailDownloadBtn: document.getElementById('detail-download-btn'),
  toast: document.getElementById('toast'),
};

let toastTimer = null;
function showToast(message) {
  if (!els.toast) return;
  els.toast.textContent = message;
  els.toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.classList.remove('is-visible');
  }, 2800);
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function slugify(text) {
  return String(text || 'minecraft-skin')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

async function triggerSkinDownload(skin) {
  if (!skin || !skin.downloadUrl) {
    showToast('Download URL is unavailable.');
    return;
  }

  const filename = `${slugify(skin.title || skin.id)}.png`;

  try {
    if (skin.downloadUrl.startsWith('data:')) {
      const a = document.createElement('a');
      a.href = skin.downloadUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      showToast(`Downloading ${filename}`);
      return;
    }

    const res = await fetch(skin.downloadUrl);
    if (!res.ok) throw new Error('Fetch failed');
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
    showToast(`Downloaded ${filename}`);
  } catch {
    const a = document.createElement('a');
    a.href = skin.downloadUrl;
    a.download = filename;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast(`Downloading ${skin.title}`);
  }
}

function attachImgFallback(imgEl, title) {
  imgEl.addEventListener('error', () => {
    const parent = imgEl.parentElement;
    if (!parent || parent.querySelector('.skin-fallback-visual')) return;
    imgEl.style.display = 'none';
    const fallback = document.createElement('div');
    fallback.className = 'skin-fallback-visual';
    fallback.innerHTML = `
      <svg width="36" height="36" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path d="M16 4L26 9.5V22.5L16 28L6 22.5V9.5L16 4Z" stroke="#8b5cf6" stroke-width="1.6"/>
        <path d="M16 15L26 9.5M16 15L6 9.5M16 15V28" stroke="#22d3ee" stroke-width="1.4"/>
      </svg>
      <span style="font-size:13px;font-weight:600;">${escapeHtml(title)}</span>
    `;
    parent.appendChild(fallback);
  });
}

function createSkinCardElement(skin) {
  const card = document.createElement('article');
  card.className = 'skin-card';

  card.innerHTML = `
    <div class="skin-card-media" data-action="view" tabindex="0" role="button" aria-label="View ${escapeHtml(skin.title)}">
      <img
        src="${escapeHtml(skin.previewImage || skin.downloadUrl)}"
        alt="${escapeHtml(skin.title)} Minecraft skin preview"
        loading="lazy"
        referrerpolicy="no-referrer"
      />
    </div>
    <div class="skin-card-body">
      <h3 class="skin-card-title" data-action="view">${escapeHtml(skin.title)}</h3>
    </div>
    <div class="skin-card-actions">
      <button type="button" class="btn btn-primary btn-sm" data-action="download">Download</button>
    </div>
  `;

  attachImgFallback(card.querySelector('img'), skin.title);

  card.querySelectorAll('[data-action="view"]').forEach((el) => {
    el.addEventListener('click', () => openSkinDetails(skin.id));
    if (el.getAttribute('role') === 'button') {
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openSkinDetails(skin.id);
        }
      });
    }
  });

  card.querySelector('[data-action="download"]').addEventListener('click', () => {
    triggerSkinDownload(skin);
  });

  return card;
}

function extractIframeSrc(rawInput) {
  if (!/<iframe\b/i.test(rawInput)) return null;
  try {
    const doc = new DOMParser().parseFromString(rawInput, 'text/html');
    const iframe = doc.querySelector('iframe');
    const src = iframe?.getAttribute('src')?.trim() || '';
    if (/^https?:\/\//i.test(src)) {
      return src;
    }
  } catch {
    // fallback regex if DOMParser fails
  }
  const match = rawInput.match(/<iframe[^>]+src=["'](https?:\/\/[^"']+)["']/i);
  return match ? match[1].trim() : null;
}

function parseEmbedUrl(rawInput) {
  const raw = String(rawInput || '').trim();
  if (!raw) return null;

  // Support full HTML embed codes (Jumpshare <div><iframe>...</iframe></div>, YouTube, Vimeo, etc.)
  const extractedSrc = extractIframeSrc(raw);
  const url = extractedSrc || raw;

  // Jumpshare embed / share / short links
  if (/^https?:\/\/(?:www\.)?(?:jumpshare\.com|jmp\.sh)\//i.test(url)) {
    const jsEmbedMatch = url.match(/jumpshare\.com\/embed\/([A-Za-z0-9_-]+)/i);
    if (jsEmbedMatch) {
      return { type: 'iframe', src: url };
    }
    const jsShareMatch = url.match(/(?:jumpshare\.com\/(?:s|v)|jmp\.sh\/(?:s|v)?)\/?([A-Za-z0-9_-]+)/i);
    if (jsShareMatch) {
      return { type: 'iframe', src: `https://jumpshare.com/embed/${jsShareMatch[1]}` };
    }
    return { type: 'iframe', src: url };
  }

  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/
  );
  if (ytMatch) {
    return { type: 'iframe', src: `https://www.youtube.com/embed/${ytMatch[1]}?rel=0` };
  }

  const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeoMatch) {
    return { type: 'iframe', src: `https://player.vimeo.com/video/${vimeoMatch[1]}` };
  }

  if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(url)) {
    return { type: 'video', src: url };
  }

  if (/\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(url) || url.startsWith('data:image/')) {
    return { type: 'image', src: url };
  }

  if (/^https?:\/\//i.test(url)) {
    return { type: 'iframe', src: url };
  }

  return null;
}

function buildTutorialFrameMarkup(cfg) {
  const title = cfg.tutorialEmbedTitle || 'How to Download';
  const parsed = parseEmbedUrl(cfg.tutorialEmbedUrl);

  if (parsed?.type === 'iframe') {
    return `<iframe src="${escapeHtml(parsed.src)}" title="${escapeHtml(title)}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" webkitallowfullscreen mozallowfullscreen allowfullscreen loading="lazy"></iframe>`;
  }

  if (parsed?.type === 'video') {
    return `<video src="${escapeHtml(parsed.src)}" controls playsinline preload="metadata"></video>`;
  }

  if (parsed?.type === 'image') {
    return `<img src="${escapeHtml(parsed.src)}" alt="${escapeHtml(title)}" referrerpolicy="no-referrer" />`;
  }

  return `
    <div class="tutorial-video-placeholder" aria-label="16:9 video embed">
      <div class="tutorial-play-circle" aria-hidden="true">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
          <polygon points="7 4 20 12 7 20 7 4"></polygon>
        </svg>
      </div>
    </div>
  `;
}

function renderTutorialEmbed(cfg) {
  if (!els.tutorialSection || !els.tutorialEmbedFrame) return;
  const showEmbed = cfg.showTutorialEmbed !== false;
  els.tutorialSection.hidden = !showEmbed;
  if (!showEmbed) return;
  els.tutorialEmbedFrame.innerHTML = buildTutorialFrameMarkup(cfg);
}

function createInlineTutorialCard(cfg) {
  const wrap = document.createElement('div');
  wrap.className = 'grid-inline-tutorial';
  wrap.innerHTML = `
    <h3 class="grid-inline-tutorial-title">How to Download</h3>
    <div class="tutorial-embed-frame">
      ${buildTutorialFrameMarkup(cfg)}
    </div>
  `;
  return wrap;
}

function applySiteConfig() {
  const cfg = state.data.siteConfig || {};

  if (cfg.siteTitle) document.title = cfg.siteTitle;
  els.siteLogoText.textContent = cfg.logoText || cfg.siteTitle || 'Minecraft Skin Gallery';

  if (cfg.copyrightText) els.footerCopyright.textContent = cfg.copyrightText;
  if (cfg.contactEmail) {
    els.footerContactLink.href = `mailto:${cfg.contactEmail}`;
    els.footerContactLink.textContent = cfg.contactEmail;
  }

  renderTutorialEmbed(cfg);
}

function renderGalleryGrid() {
  const cfg = state.data.siteConfig || {};
  const showEmbed = cfg.showTutorialEmbed !== false;
  const skins = [...(state.data.skins || [])].sort((a, b) =>
    String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
  );
  const visible = skins.slice(0, state.visibleCount);

  els.galleryCount.textContent = `${skins.length} skins`;
  els.allSkinsGrid.innerHTML = '';

  visible.forEach((skin, idx) => {
    els.allSkinsGrid.appendChild(createSkinCardElement(skin));

    // After every 20 skins, insert a full-width 16:9 How to Download video card
    const count = idx + 1;
    if (showEmbed && count % TUTORIAL_INTERVAL === 0 && count < visible.length) {
      els.allSkinsGrid.appendChild(createInlineTutorialCard(cfg));
    }
  });

  if (skins.length > state.visibleCount) {
    els.loadMoreWrap.hidden = false;
    els.paginationStatus.textContent = `${visible.length} / ${skins.length}`;
  } else {
    els.loadMoreWrap.hidden = true;
  }
}

function setViewerMode(mode) {
  state.viewerMode = mode;
  const is3d = mode === '3d';
  els.modeRenderBtn.classList.toggle('is-active', !is3d);
  els.mode3dBtn.classList.toggle('is-active', is3d);
  els.detailPreviewImg.hidden = is3d;
  els.detail3dCanvas.hidden = !is3d;
  els.detail3dToggles.hidden = !is3d;

  const skin = (state.data.skins || []).find((s) => s.id === state.activeSkinId);
  if (is3d && skin) {
    mountOrUpdate3DViewer(skin);
  } else if (state.viewerInstance) {
    state.viewerInstance.stopAnimation();
  }
}

async function mountOrUpdate3DViewer(skin) {
  if (!state.viewerInstance) {
    state.viewerInstance = new MinecraftSkinViewer(els.detail3dCanvas, {
      yaw: 0.55,
      pitch: -0.22,
      slim: skin.model === 'Slim',
      showOverlay: state.overlayEnabled,
      animate: state.spinEnabled,
    });
  } else {
    state.viewerInstance.setPose({
      slim: skin.model === 'Slim',
      showOverlay: state.overlayEnabled,
      animate: state.spinEnabled,
    });
  }

  try {
    await state.viewerInstance.loadImage(skin.downloadUrl || skin.previewImage);
  } catch {
    showToast('3D texture unavailable; showing preview image.');
    setViewerMode('image');
  }
}

function openSkinDetails(skinId, updateHash = true) {
  const skins = state.data.skins || [];
  const skin = skins.find((s) => s.id === skinId);
  if (!skin) return;

  state.activeSkinId = skin.id;
  if (updateHash) {
    history.replaceState(null, '', `#skin=${encodeURIComponent(skin.id)}`);
  }

  els.detailPreviewImg.src = skin.previewImage || skin.downloadUrl;
  els.detailPreviewImg.alt = `${skin.title} Minecraft skin preview`;
  els.detailPreviewImg.style.display = 'block';
  const existingFallback = els.detailPreviewImg.parentElement?.querySelector('.skin-fallback-visual');
  if (existingFallback) existingFallback.remove();
  attachImgFallback(els.detailPreviewImg, skin.title);

  els.detailMetaLine.textContent = '64×64 PNG';
  els.detailSkinTitle.textContent = skin.title;
  els.detailSkinDescription.textContent = skin.description || '';
  els.detailSpecModel.textContent = skin.model === 'Slim' ? 'Slim (3px)' : 'Classic (4px)';
  els.detailDownloadBtn.onclick = () => triggerSkinDownload(skin);

  setViewerMode('image');
  els.modal.classList.add('is-open');
  document.body.style.overflow = 'hidden';
  els.detailCloseBtn.focus();
}

function closeSkinDetails() {
  els.modal.classList.remove('is-open');
  document.body.style.overflow = '';
  state.activeSkinId = null;
  if (state.viewerInstance) {
    state.viewerInstance.stopAnimation();
  }
  if (window.location.hash.startsWith('#skin=')) {
    history.replaceState(null, '', '#all-skins');
  }
}

function bindEvents() {
  els.loadMoreBtn.addEventListener('click', () => {
    state.visibleCount += PAGE_SIZE;
    renderGalleryGrid();
  });

  els.mobileMenuToggle.addEventListener('click', () => {
    const isOpen = els.mobileDrawer.classList.toggle('is-open');
    els.mobileMenuToggle.setAttribute('aria-expanded', String(isOpen));
  });

  els.mobileDrawer.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      els.mobileDrawer.classList.remove('is-open');
      els.mobileMenuToggle.setAttribute('aria-expanded', 'false');
    });
  });

  els.detailCloseBtn.addEventListener('click', closeSkinDetails);
  els.modal.addEventListener('click', (e) => {
    if (e.target === els.modal) closeSkinDetails();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && els.modal.classList.contains('is-open')) {
      closeSkinDetails();
    }
  });

  els.modeRenderBtn.addEventListener('click', () => setViewerMode('image'));
  els.mode3dBtn.addEventListener('click', () => setViewerMode('3d'));

  els.toggleSpinBtn.addEventListener('click', () => {
    state.spinEnabled = !state.spinEnabled;
    els.toggleSpinBtn.textContent = state.spinEnabled ? 'Pause Pose' : 'Walk & Spin';
    if (state.viewerInstance) {
      state.viewerInstance.setPose({ animate: state.spinEnabled });
    }
  });

  els.toggleOverlayBtn.addEventListener('click', () => {
    state.overlayEnabled = !state.overlayEnabled;
    els.toggleOverlayBtn.textContent = state.overlayEnabled
      ? 'Outer Layer: On'
      : 'Outer Layer: Off';
    if (state.viewerInstance) {
      state.viewerInstance.setPose({ showOverlay: state.overlayEnabled });
    }
  });

  window.addEventListener('hashchange', () => {
    if (window.location.hash.startsWith('#skin=')) {
      const id = decodeURIComponent(window.location.hash.slice('#skin='.length));
      openSkinDetails(id, false);
    }
  });
}

async function init() {
  bindEvents();

  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('preview') === 'draft') {
      const savedDraft = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (savedDraft) {
        state.data = JSON.parse(savedDraft);
      }
    }

    if (!state.data) {
      const response = await fetch('data/skins.json', { cache: 'no-store' });
      if (!response.ok) throw new Error('Unable to load data/skins.json');
      state.data = await response.json();
    }

    applySiteConfig();
    renderGalleryGrid();

    if (window.location.hash.startsWith('#skin=')) {
      const id = decodeURIComponent(window.location.hash.slice('#skin='.length));
      openSkinDetails(id, false);
    }
  } catch (err) {
    console.error(err);
    els.allSkinsGrid.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        <h3>Could not load skins</h3>
      </div>
    `;
  }
}

init();
