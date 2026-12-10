'use strict';

const STORAGE_KEY = 'cineref_hub_favorites_v1';
const DATA_URL = './data/references.json';

const SOURCES = [
  { id: 'shotcafe', label: 'ShotCafe', home: 'https://shot.cafe/' },
  { id: 'filmgrab', label: 'FilmGrab', home: 'https://film-grab.com/' },
  { id: 'eyecandy', label: 'Eyecandy', home: 'https://eyecannndy.com/' },
  { id: 'vimeo', label: 'Vimeo Staff Picks', shortLabel: 'Vimeo', home: 'https://vimeo.com/channels/staffpicks' },
  { id: 'nowness', label: 'NOWNESS', home: 'https://www.nowness.com/' },
  { id: 'behance', label: 'Behance', home: 'https://www.behance.net/' }
];

const CHIP_GROUPS = [
  {
    key: 'shotTypes',
    tabLabel: 'Inquadratura',
    fullTitle: 'Tipo di Inquadratura',
    isMotion: false,
    chips: [
      { id: 'wide-shot', label: 'Wide Shot', searchTerm: 'wide shot' },
      { id: 'medium-shot', label: 'Medium Shot', searchTerm: 'medium shot' },
      { id: 'close-up', label: 'Close Up', searchTerm: 'close up' },
      { id: 'extreme-close-up', label: 'Extreme Close Up', searchTerm: 'extreme close up' },
      { id: 'low-angle', label: 'Low Angle', searchTerm: 'low angle' },
      { id: 'high-angle', label: 'High Angle', searchTerm: 'high angle' },
      { id: 'over-the-shoulder', label: 'Over the Shoulder', searchTerm: 'over the shoulder' },
      { id: 'pov', label: 'POV', searchTerm: 'pov' },
      { id: 'silhouette', label: 'Silhouette', searchTerm: 'silhouette' },
      { id: 'frame-in-frame', label: 'Frame in Frame', searchTerm: 'frame in frame' }
    ]
  },
  {
    key: 'cameraMoves',
    tabLabel: 'Movimento',
    fullTitle: 'Movimento Camera (Eyecandy / Video)',
    isMotion: true,
    chips: [
      { id: 'push-in', label: 'Push In', searchTerm: 'push in' },
      { id: 'pull-out', label: 'Pull Out', searchTerm: 'pull out' },
      { id: 'tracking-shot', label: 'Tracking Shot', searchTerm: 'tracking shot' },
      { id: 'parallax', label: 'Parallax', searchTerm: 'parallax' },
      { id: 'dolly-zoom', label: 'Dolly Zoom', searchTerm: 'dolly zoom' },
      { id: 'whip-pan', label: 'Whip Pan', searchTerm: 'whip pan' },
      { id: 'tilt', label: 'Tilt Up/Down', searchTerm: 'tilt' },
      { id: 'drone-aerial', label: 'Drone / Aerial', searchTerm: 'aerial' },
      { id: 'handheld', label: 'Handheld', searchTerm: 'handheld' }
    ]
  },
  {
    key: 'lighting',
    tabLabel: 'Luce & Atmosfera',
    fullTitle: 'Luce & Atmosfera',
    isMotion: false,
    chips: [
      { id: 'backlight', label: 'Backlight / Controluce', searchTerm: 'backlight' },
      { id: 'golden-hour', label: 'Golden Hour', searchTerm: 'golden hour' },
      { id: 'blue-hour', label: 'Blue Hour', searchTerm: 'blue hour' },
      { id: 'fog', label: 'Fog / Nebbia', searchTerm: 'fog' },
      { id: 'forest', label: 'Forest / Bosco', searchTerm: 'forest' },
      { id: 'night-neon', label: 'Night / Neon', searchTerm: 'neon night' },
      { id: 'moody-dark', label: 'Moody / Dark', searchTerm: 'moody dark' },
      { id: 'natural-light', label: 'Natural Light', searchTerm: 'natural light' }
    ]
  },
  {
    key: 'focalLengths',
    tabLabel: 'Focale iPhone',
    fullTitle: 'Ottiche iPhone 16 Pro (Normal SDR) & DJI Mini 5 Pro',
    isMotion: false,
    chips: [
      { id: '0.5x-13mm', label: '0.5x · 13mm Ultra-Wide', searchTerm: 'wide angle ultra wide' },
      { id: '1x-24mm', label: '1x · 24–35mm Fusion / Drone', searchTerm: '24mm 35mm cinema lens' },
      { id: '2x-48mm', label: '2x · 48mm Portrait', searchTerm: '50mm portrait' },
      { id: '5x-120mm', label: '5x · 120mm Tele Compression', searchTerm: 'telephoto compression' }
    ]
  }
];

const EYECANDY_TECHNIQUE_SLUGS = {
  'dolly zoom': 'dolly-zoom',
  'aerial': 'aerial',
  'drone': 'aerial',
  'drone / aerial': 'aerial',
  'push in': 'dolly-shot',
  'pull out': 'dolly-shot',
  'tracking': 'tracking',
  'tracking shot': 'tracking',
  'parallax': 'parallax',
  'whip pan': 'whip-pan',
  'tilt': 'tilt',
  'handheld': 'shaky-cam',
  'low angle': 'low-angle',
  'high angle': 'high-angle',
  'pov': 'first-person-pov',
  'close up': 'close-up',
  'wide shot': 'wide-shot',
  'silhouette': 'silhouette',
  'over the shoulder': 'over-the-shoulder',
  'frame in frame': 'screen-in-screen',
  'bolt cam': 'bolt-cam',
  'match cut': 'match-cut',
  'crash zoom': 'zoom-in',
  'arc': 'arc-movement'
};

const CHIP_LOOKUP = new Map();
for (const group of CHIP_GROUPS) {
  for (const chip of group.chips) {
    CHIP_LOOKUP.set(`${group.key}:${chip.id}`, { ...chip, groupKey: group.key });
  }
}

const state = {
  view: 'explore',
  items: [],
  updatedAt: '',
  query: '',
  selectedSource: 'all',
  activeChipTab: 'shotTypes',
  showAllFilters: typeof window !== 'undefined' && window.innerWidth >= 1024,
  selectedChips: {
    shotTypes: new Set(),
    cameraMoves: new Set(),
    lighting: new Set(),
    focalLengths: new Set()
  },
  favorites: loadFavorites(),
  lightboxItemId: null,
  loadError: ''
};

const dom = {};

document.addEventListener('DOMContentLoaded', () => {
  cacheDom();
  bindEvents();
  renderChipTabs();
  renderChipRails();
  renderSourcePills();
  updateQuickLaunch();
  updateBadges();
  loadReferences();
});

function cacheDom() {
  dom.brandResetBtn = document.getElementById('brandResetBtn');
  dom.tabExplore = document.getElementById('tabExplore');
  dom.tabFavorites = document.getElementById('tabFavorites');
  dom.exploreTotalBadge = document.getElementById('exploreTotalBadge');
  dom.favoritesCountBadge = document.getElementById('favoritesCountBadge');
  dom.searchInput = document.getElementById('searchInput');
  dom.searchClearBtn = document.getElementById('searchClearBtn');
  dom.quickLaunchQueryPill = document.getElementById('quickLaunchQueryPill');
  dom.quickLaunchLinks = document.getElementById('quickLaunchLinks');
  dom.exploreControls = document.getElementById('exploreControls');
  dom.chipCategoryTabs = document.getElementById('chipCategoryTabs');
  dom.toggleAllFiltersBtn = document.getElementById('toggleAllFiltersBtn');
  dom.chipRails = document.getElementById('chipRails');
  dom.sourcePills = document.getElementById('sourcePills');
  dom.resultCount = document.getElementById('resultCount');
  dom.updatedAtLabel = document.getElementById('updatedAtLabel');
  dom.resetFiltersBtn = document.getElementById('resetFiltersBtn');
  dom.favoritesToolbar = document.getElementById('favoritesToolbar');
  dom.exportFavBtn = document.getElementById('exportFavBtn');
  dom.importFavBtn = document.getElementById('importFavBtn');
  dom.importFavInput = document.getElementById('importFavInput');
  dom.clearFavBtn = document.getElementById('clearFavBtn');
  dom.cardsGrid = document.getElementById('cardsGrid');
  dom.emptyState = document.getElementById('emptyState');
  dom.lightboxModal = document.getElementById('lightboxModal');
  dom.lightboxCloseBtn = document.getElementById('lightboxCloseBtn');
  dom.lightboxBadges = document.getElementById('lightboxBadges');
  dom.lightboxMediaSlot = document.getElementById('lightboxMediaSlot');
  dom.lightboxTitle = document.getElementById('lightboxTitle');
  dom.lightboxMeta = document.getElementById('lightboxMeta');
  dom.lightboxTags = document.getElementById('lightboxTags');
  dom.lightboxNoteInput = document.getElementById('lightboxNoteInput');
  dom.lightboxFavBtn = document.getElementById('lightboxFavBtn');
  dom.lightboxExternalLink = document.getElementById('lightboxExternalLink');
  dom.toast = document.getElementById('toast');
}

function bindEvents() {
  dom.brandResetBtn.addEventListener('click', () => {
    switchView('explore');
    resetAllFilters();
  });

  dom.tabExplore.addEventListener('click', () => switchView('explore'));
  dom.tabFavorites.addEventListener('click', () => switchView('favorites'));

  dom.searchInput.addEventListener('input', (e) => {
    state.query = e.target.value;
    dom.searchClearBtn.hidden = !state.query;
    updateQuickLaunch();
    renderCards();
  });

  dom.searchClearBtn.addEventListener('click', () => {
    state.query = '';
    dom.searchInput.value = '';
    dom.searchClearBtn.hidden = true;
    dom.searchInput.focus();
    updateQuickLaunch();
    renderCards();
  });

  dom.toggleAllFiltersBtn.addEventListener('click', () => {
    state.showAllFilters = !state.showAllFilters;
    renderChipRails();
  });

  dom.resetFiltersBtn.addEventListener('click', resetAllFilters);

  dom.exportFavBtn.addEventListener('click', exportFavoritesJson);
  dom.importFavBtn.addEventListener('click', () => dom.importFavInput.click());
  dom.importFavInput.addEventListener('change', handleImportFile);
  dom.clearFavBtn.addEventListener('click', clearAllFavorites);

  dom.lightboxCloseBtn.addEventListener('click', closeLightbox);
  dom.lightboxModal.addEventListener('click', (e) => {
    if (e.target === dom.lightboxModal) closeLightbox();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !dom.lightboxModal.hidden) {
      closeLightbox();
    }
  });

  dom.lightboxFavBtn.addEventListener('click', () => {
    if (!state.lightboxItemId) return;
    const item = findItemById(state.lightboxItemId);
    if (!item) return;
    toggleFavorite(item, dom.lightboxNoteInput.value.trim());
    syncLightboxFavoriteState();
    renderCards();
  });

  dom.lightboxNoteInput.addEventListener('input', () => {
    if (!state.lightboxItemId) return;
    const fav = state.favorites[state.lightboxItemId];
    if (fav) {
      fav.note = dom.lightboxNoteInput.value.trim();
      saveFavorites();
      renderCards();
    }
  });
}

async function loadReferences() {
  try {
    const res = await fetch(DATA_URL, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const payload = await res.json();
    state.items = Array.isArray(payload.items) ? payload.items : [];
    state.updatedAt = payload.updatedAt || '';
    state.loadError = '';
  } catch (err) {
    state.items = [];
    state.loadError = err.message || 'Errore nel caricamento di data/references.json';
  }
  updateBadges();
  updateTimestampLabel();
  renderCards();
}

function loadFavorites() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function saveFavorites() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.favorites));
  } catch {
    showToast('Spazio localStorage esaurito: esporta i preferiti in JSON.');
  }
  updateBadges();
}

function updateBadges() {
  dom.exploreTotalBadge.textContent = String(state.items.length);
  dom.favoritesCountBadge.textContent = String(Object.keys(state.favorites).length);
}

function updateTimestampLabel() {
  if (!state.updatedAt) {
    dom.updatedAtLabel.textContent = '';
    return;
  }
  const parsed = new Date(state.updatedAt);
  if (Number.isNaN(parsed.getTime())) {
    dom.updatedAtLabel.textContent = '';
    return;
  }
  const formatted = parsed.toLocaleDateString('it-IT', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
  dom.updatedAtLabel.textContent = `Aggiornato: ${formatted}`;
}

function switchView(view) {
  state.view = view;
  const isExplore = view === 'explore';
  dom.tabExplore.classList.toggle('is-active', isExplore);
  dom.tabExplore.setAttribute('aria-pressed', String(isExplore));
  dom.tabFavorites.classList.toggle('is-active', !isExplore);
  dom.tabFavorites.setAttribute('aria-pressed', String(!isExplore));
  dom.exploreControls.hidden = !isExplore;
  dom.favoritesToolbar.hidden = isExplore;
  renderCards();
}

function getActiveQuickLaunchQuery() {
  const typed = state.query.trim();
  if (typed) return typed;

  const chipTerms = [];
  for (const group of CHIP_GROUPS) {
    for (const chipId of state.selectedChips[group.key]) {
      const chip = CHIP_LOOKUP.get(`${group.key}:${chipId}`);
      if (chip) chipTerms.push(chip.searchTerm);
    }
  }
  return chipTerms.slice(0, 2).join(' ');
}

function buildSourceSearchUrl(sourceId, rawQuery) {
  const q = rawQuery.trim();
  const src = SOURCES.find((s) => s.id === sourceId);
  if (!q) return src ? src.home : 'https://shot.cafe/';

  const normalized = q.toLowerCase().replace(/\s+/g, ' ');
  switch (sourceId) {
    case 'shotcafe':
      return `https://shot.cafe/tag/${encodeURIComponent(q).replace(/%20/g, '+')}`;
    case 'filmgrab':
      return `https://film-grab.com/?s=${encodeURIComponent(q)}`;
    case 'eyecandy': {
      const slug = EYECANDY_TECHNIQUE_SLUGS[normalized];
      if (slug) return `https://eyecannndy.com/technique/${slug}`;
      return `https://eyecannndy.com/search/?q=${encodeURIComponent(q)}`;
    }
    case 'vimeo':
      return `https://vimeo.com/search?q=${encodeURIComponent(q)}`;
    case 'nowness':
      return `https://www.nowness.com/search?q=${encodeURIComponent(q)}`;
    case 'behance':
      return `https://www.behance.net/search/projects/${encodeURIComponent(q)}`;
    default:
      return src ? src.home : 'https://shot.cafe/';
  }
}

function updateQuickLaunch() {
  const activeQuery = getActiveQuickLaunchQuery();
  dom.quickLaunchQueryPill.textContent = activeQuery || 'Home fonti';

  const frag = document.createDocumentFragment();
  for (const src of SOURCES) {
    const a = document.createElement('a');
    a.className = 'ql-link';
    a.dataset.source = src.id;
    a.href = buildSourceSearchUrl(src.id, activeQuery);
    a.target = '_blank';
    a.rel = 'noopener noreferrer';

    const dot = document.createElement('span');
    dot.className = 'ql-dot';
    dot.setAttribute('aria-hidden', 'true');

    const label = document.createElement('span');
    label.textContent = src.shortLabel || src.label;

    a.append(dot, label);
    frag.appendChild(a);
  }
  dom.quickLaunchLinks.replaceChildren(frag);
}

function renderChipTabs() {
  const frag = document.createDocumentFragment();
  for (const group of CHIP_GROUPS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cat-tab';
    btn.setAttribute('role', 'tab');
    const isActive = state.activeChipTab === group.key;
    btn.classList.toggle('is-active', isActive);
    btn.setAttribute('aria-selected', String(isActive));

    const label = document.createElement('span');
    label.textContent = group.tabLabel;
    btn.appendChild(label);

    const activeCount = state.selectedChips[group.key].size;
    if (activeCount > 0) {
      const badge = document.createElement('span');
      badge.className = 'cat-badge';
      badge.textContent = String(activeCount);
      btn.appendChild(badge);
    }

    btn.addEventListener('click', () => {
      state.activeChipTab = group.key;
      renderChipTabs();
      renderChipRails();
    });

    frag.appendChild(btn);
  }
  dom.chipCategoryTabs.replaceChildren(frag);
}

function renderChipRails() {
  dom.toggleAllFiltersBtn.setAttribute('aria-expanded', String(state.showAllFilters));
  dom.toggleAllFiltersBtn.textContent = state.showAllFilters ? 'Vista compatta' : 'Mostra tutti i filtri';

  const frag = document.createDocumentFragment();
  for (const group of CHIP_GROUPS) {
    const wrapper = document.createElement('div');
    wrapper.className = 'chip-group';
    const isVisible = state.showAllFilters || state.activeChipTab === group.key;
    wrapper.hidden = !isVisible;

    if (state.showAllFilters) {
      const title = document.createElement('div');
      title.className = 'chip-group-title';
      title.textContent = group.fullTitle;
      wrapper.appendChild(title);
    }

    const rail = document.createElement('div');
    rail.className = 'chip-rail';
    if (state.showAllFilters) rail.classList.add('is-wrapped');

    for (const chip of group.chips) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'filter-chip';
      if (group.isMotion) btn.classList.add('is-motion');
      const selected = state.selectedChips[group.key].has(chip.id);
      btn.classList.toggle('is-selected', selected);
      btn.setAttribute('aria-pressed', String(selected));
      btn.textContent = chip.label;

      btn.addEventListener('click', () => {
        const set = state.selectedChips[group.key];
        if (set.has(chip.id)) {
          set.delete(chip.id);
        } else {
          set.add(chip.id);
        }
        renderChipTabs();
        renderChipRails();
        updateQuickLaunch();
        renderCards();
      });

      rail.appendChild(btn);
    }

    wrapper.appendChild(rail);
    frag.appendChild(wrapper);
  }

  dom.chipRails.replaceChildren(frag);
}

function renderSourcePills() {
  const frag = document.createDocumentFragment();
  const options = [{ id: 'all', label: 'Tutte' }, ...SOURCES];
  for (const opt of options) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'source-pill';
    const isSelected = state.selectedSource === opt.id;
    btn.classList.toggle('is-selected', isSelected);
    btn.setAttribute('aria-pressed', String(isSelected));
    btn.textContent = opt.label;
    btn.addEventListener('click', () => {
      state.selectedSource = opt.id;
      renderSourcePills();
      renderCards();
    });
    frag.appendChild(btn);
  }
  dom.sourcePills.replaceChildren(frag);
}

function hasActiveExploreFilters() {
  if (state.query.trim()) return true;
  if (state.selectedSource !== 'all') return true;
  return CHIP_GROUPS.some((g) => state.selectedChips[g.key].size > 0);
}

function resetAllFilters() {
  state.query = '';
  dom.searchInput.value = '';
  dom.searchClearBtn.hidden = true;
  state.selectedSource = 'all';
  for (const group of CHIP_GROUPS) {
    state.selectedChips[group.key].clear();
  }
  renderChipTabs();
  renderChipRails();
  renderSourcePills();
  updateQuickLaunch();
  renderCards();
}

function matchesSearch(item, tokens) {
  if (!tokens.length) return true;
  const favNote = state.favorites[item.id]?.note || '';
  const haystack = [
    item.title,
    item.source,
    item.category,
    item.meta,
    favNote,
    ...(item.tags || []),
    ...(item.shotTypes || []),
    ...(item.cameraMoves || []),
    ...(item.lighting || []),
    ...(item.focalLengths || [])
  ]
    .join(' ')
    .toLowerCase();

  return tokens.every((tok) => haystack.includes(tok));
}

function getFilteredItems() {
  const qTokens = state.query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  if (state.view === 'favorites') {
    const favItems = Object.values(state.favorites).sort((a, b) =>
      String(b.savedAt || '').localeCompare(String(a.savedAt || ''))
    );
    return favItems.filter((item) => matchesSearch(item, qTokens));
  }

  return state.items.filter((item) => {
    if (state.selectedSource !== 'all' && item.sourceId !== state.selectedSource) {
      return false;
    }

    for (const group of CHIP_GROUPS) {
      const selected = state.selectedChips[group.key];
      if (selected.size > 0) {
        const itemVals = Array.isArray(item[group.key]) ? item[group.key] : [];
        const hasMatch = [...selected].some((chipId) => itemVals.includes(chipId));
        if (!hasMatch) return false;
      }
    }

    return matchesSearch(item, qTokens);
  });
}

function renderCards() {
  const items = getFilteredItems();

  if (state.view === 'explore') {
    const n = items.length;
    dom.resultCount.textContent = n === 1 ? '1 riferimento' : `${n} riferimenti`;
    dom.resetFiltersBtn.hidden = !hasActiveExploreFilters();
  }

  if (items.length === 0) {
    dom.cardsGrid.replaceChildren();
    renderEmptyState();
    dom.emptyState.hidden = false;
    return;
  }

  dom.emptyState.hidden = true;
  const frag = document.createDocumentFragment();
  for (const item of items) {
    frag.appendChild(createCardElement(item));
  }
  dom.cardsGrid.replaceChildren(frag);
}

function createSlateFallback(item) {
  const slate = document.createElement('div');
  slate.className = 'card-slate-fallback';

  const sourceEl = document.createElement('div');
  sourceEl.className = 'slate-source';
  sourceEl.textContent = item.source;

  const titleEl = document.createElement('div');
  titleEl.className = 'slate-title';
  titleEl.textContent = item.title;

  const specEl = document.createElement('div');
  specEl.className = 'slate-spec';
  specEl.textContent = item.meta || item.category || 'Riferimento visivo';

  slate.append(sourceEl, titleEl, specEl);
  return slate;
}

function createCardElement(item) {
  const card = document.createElement('article');
  card.className = 'ref-card';

  const media = document.createElement('div');
  media.className = 'card-media';
  media.setAttribute('tabindex', '0');
  media.setAttribute('role', 'button');
  media.setAttribute('aria-label', `Apri anteprima di ${item.title}`);

  if (item.thumbnail) {
    const img = document.createElement('img');
    img.className = 'card-thumb';
    img.src = item.thumbnail;
    img.alt = item.title;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    img.addEventListener('error', () => {
      img.replaceWith(createSlateFallback(item));
    });
    media.appendChild(img);
  } else {
    media.appendChild(createSlateFallback(item));
  }

  const badgesTl = document.createElement('div');
  badgesTl.className = 'card-badges-tl';

  const srcBadge = document.createElement('span');
  srcBadge.className = 'badge-pill';
  srcBadge.textContent = item.source;
  badgesTl.appendChild(srcBadge);

  if (item.mediaType === 'gif' || item.mediaType === 'video') {
    const motionBadge = document.createElement('span');
    motionBadge.className = 'badge-pill badge-motion';
    motionBadge.textContent = item.mediaType === 'gif' ? 'GIF' : 'Video';
    badgesTl.appendChild(motionBadge);
  }

  const isSaved = Boolean(state.favorites[item.id]);
  const favBtn = document.createElement('button');
  favBtn.type = 'button';
  favBtn.className = 'card-fav-btn';
  if (isSaved) favBtn.classList.add('is-saved');
  favBtn.setAttribute('aria-pressed', String(isSaved));
  favBtn.textContent = isSaved ? 'Salvato' : 'Salva';
  favBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleFavorite(item);
    renderCards();
  });

  media.addEventListener('click', () => openLightbox(item));
  media.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openLightbox(item);
    }
  });

  media.append(badgesTl, favBtn);

  const body = document.createElement('div');
  body.className = 'card-body';

  const titleBtn = document.createElement('button');
  titleBtn.type = 'button';
  titleBtn.className = 'card-title-btn';
  titleBtn.textContent = item.title;
  titleBtn.addEventListener('click', () => openLightbox(item));
  body.appendChild(titleBtn);

  if (item.meta) {
    const metaEl = document.createElement('div');
    metaEl.className = 'card-meta-line';
    metaEl.textContent = item.meta;
    body.appendChild(metaEl);
  }

  const savedNote = state.favorites[item.id]?.note;
  if (savedNote) {
    const noteEl = document.createElement('div');
    noteEl.className = 'card-note-preview';
    noteEl.textContent = savedNote;
    body.appendChild(noteEl);
  }

  const footer = document.createElement('div');
  footer.className = 'card-footer';

  const tagsWrap = document.createElement('div');
  tagsWrap.className = 'card-tags';
  for (const tag of (item.tags || []).slice(0, 3)) {
    const tagBtn = document.createElement('button');
    tagBtn.type = 'button';
    tagBtn.className = 'mini-tag';
    tagBtn.textContent = tag;
    tagBtn.addEventListener('click', () => {
      state.query = tag;
      dom.searchInput.value = tag;
      dom.searchClearBtn.hidden = false;
      updateQuickLaunch();
      renderCards();
    });
    tagsWrap.appendChild(tagBtn);
  }

  const openLink = document.createElement('a');
  openLink.className = 'card-open-link';
  openLink.href = item.url;
  openLink.target = '_blank';
  openLink.rel = 'noopener noreferrer';
  openLink.textContent = 'Apri fonte';

  footer.append(tagsWrap, openLink);
  body.appendChild(footer);

  card.append(media, body);
  return card;
}

function renderEmptyState() {
  const frag = document.createDocumentFragment();
  const title = document.createElement('h3');
  title.className = 'empty-title';

  const desc = document.createElement('p');
  desc.className = 'empty-desc';

  if (state.loadError && state.view === 'explore') {
    title.textContent = 'Impossibile leggere il catalogo locale';
    desc.textContent = `${state.loadError}. Se stai aprendo index.html direttamente da disco, avvia un server locale (es. python -m http.server 8080). Puoi comunque usare subito i pulsanti di ricerca qui sotto.`;
    frag.append(title, desc);
  } else if (state.view === 'favorites') {
    const hasFavs = Object.keys(state.favorites).length > 0;
    title.textContent = hasFavs ? 'Nessun preferito corrisponde alla ricerca' : 'Nessun riferimento salvato';
    desc.textContent = hasFavs
      ? 'Pulisci il campo di ricerca per vedere tutta la tua moodboard.'
      : 'Tocca "Salva" su qualsiasi card in Esplora o importa un file JSON per costruire la tua moodboard sul set.';
    frag.append(title, desc);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'action-btn action-primary';
    btn.textContent = hasFavs ? 'Mostra tutti i preferiti' : 'Vai a Esplora';
    btn.addEventListener('click', () => {
      if (hasFavs) {
        state.query = '';
        dom.searchInput.value = '';
        dom.searchClearBtn.hidden = true;
        updateQuickLaunch();
        renderCards();
      } else {
        switchView('explore');
      }
    });
    frag.appendChild(btn);
  } else {
    const activeQuery = getActiveQuickLaunchQuery();
    title.textContent = 'Nessun frame salvato corrisponde ai filtri';
    desc.textContent = activeQuery
      ? `Nessun risultato locale per "${activeQuery}". Cerca subito sulle fonti esterne con un tap o azzera i filtri.`
      : 'Prova a combinare meno filtri oppure cerca direttamente sulle fonti esterne.';
    frag.append(title, desc);

    const qlGrid = document.createElement('div');
    qlGrid.className = 'empty-ql-grid';
    for (const src of SOURCES) {
      const a = document.createElement('a');
      a.className = 'ql-link';
      a.dataset.source = src.id;
      a.href = buildSourceSearchUrl(src.id, activeQuery);
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = `Cerca su ${src.label}`;
      qlGrid.appendChild(a);
    }
    frag.appendChild(qlGrid);

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'action-btn action-primary';
    resetBtn.textContent = 'Azzera filtri';
    resetBtn.addEventListener('click', resetAllFilters);
    frag.appendChild(resetBtn);
  }

  dom.emptyState.replaceChildren(frag);
}

function findItemById(id) {
  return state.items.find((it) => it.id === id) || state.favorites[id] || null;
}

function toggleFavorite(item, customNote) {
  if (state.favorites[item.id]) {
    delete state.favorites[item.id];
    showToast('Rimosso dai preferiti');
  } else {
    state.favorites[item.id] = {
      ...item,
      note: customNote || '',
      savedAt: new Date().toISOString()
    };
    showToast('Salvato nei preferiti');
  }
  saveFavorites();
}

function openLightbox(item) {
  state.lightboxItemId = item.id;

  const badgeFrag = document.createDocumentFragment();
  const srcBadge = document.createElement('span');
  srcBadge.className = 'badge-pill';
  srcBadge.textContent = item.source;
  badgeFrag.appendChild(srcBadge);

  if (item.category) {
    const catBadge = document.createElement('span');
    catBadge.className = 'badge-pill';
    catBadge.textContent = item.category;
    badgeFrag.appendChild(catBadge);
  }

  if (item.mediaType === 'gif' || item.mediaType === 'video') {
    const mBadge = document.createElement('span');
    mBadge.className = 'badge-pill badge-motion';
    mBadge.textContent = item.mediaType === 'gif' ? 'GIF tecnica' : 'Video';
    badgeFrag.appendChild(mBadge);
  }
  dom.lightboxBadges.replaceChildren(badgeFrag);

  if (item.thumbnail) {
    const img = document.createElement('img');
    img.className = 'lightbox-img';
    img.src = item.thumbnail;
    img.alt = item.title;
    img.referrerPolicy = 'no-referrer';
    img.addEventListener('error', () => {
      img.replaceWith(createSlateFallback(item));
    });
    dom.lightboxMediaSlot.replaceChildren(img);
  } else {
    dom.lightboxMediaSlot.replaceChildren(createSlateFallback(item));
  }

  dom.lightboxTitle.textContent = item.title;
  dom.lightboxMeta.textContent = item.meta || `${item.source} · ${item.category || 'Riferimento'}`;

  const tagFrag = document.createDocumentFragment();
  for (const tag of item.tags || []) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mini-tag';
    btn.textContent = tag;
    btn.addEventListener('click', () => {
      closeLightbox();
      switchView('explore');
      state.query = tag;
      dom.searchInput.value = tag;
      dom.searchClearBtn.hidden = false;
      updateQuickLaunch();
      renderCards();
    });
    tagFrag.appendChild(btn);
  }
  dom.lightboxTags.replaceChildren(tagFrag);

  dom.lightboxNoteInput.value = state.favorites[item.id]?.note || '';
  dom.lightboxExternalLink.href = item.url;
  dom.lightboxExternalLink.textContent = `Apri su ${item.source}`;

  syncLightboxFavoriteState();
  dom.lightboxModal.hidden = false;
  document.body.style.overflow = 'hidden';
}

function syncLightboxFavoriteState() {
  if (!state.lightboxItemId) return;
  const isSaved = Boolean(state.favorites[state.lightboxItemId]);
  dom.lightboxFavBtn.classList.toggle('is-saved', isSaved);
  dom.lightboxFavBtn.textContent = isSaved ? 'Rimuovi dai preferiti' : 'Salva nei preferiti';
}

function closeLightbox() {
  dom.lightboxModal.hidden = true;
  document.body.style.overflow = '';
  state.lightboxItemId = null;
}

function exportFavoritesJson() {
  const entries = Object.values(state.favorites);
  if (entries.length === 0) {
    showToast('Nessun preferito da esportare.');
    return;
  }
  const payload = {
    app: 'CineRef Hub',
    exportedAt: new Date().toISOString(),
    favorites: entries
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const day = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `cineref-preferiti-${day}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast(`Esportati ${entries.length} preferiti.`);
}

async function handleImportFile(event) {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;

  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const list = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.favorites)
        ? parsed.favorites
        : null;

    if (!list) {
      showToast('File JSON non valido: formato preferiti non riconosciuto.');
      return;
    }

    let imported = 0;
    for (const entry of list) {
      if (entry && entry.id && entry.title && entry.url) {
        state.favorites[entry.id] = {
          ...entry,
          savedAt: entry.savedAt || new Date().toISOString()
        };
        imported += 1;
      }
    }
    saveFavorites();
    renderCards();
    showToast(`Importati ${imported} preferiti.`);
  } catch {
    showToast('Errore durante la lettura del file JSON.');
  }
}

function clearAllFavorites() {
  const count = Object.keys(state.favorites).length;
  if (count === 0) {
    showToast('La lista preferiti è già vuota.');
    return;
  }
  if (!window.confirm(`Vuoi rimuovere tutti i ${count} riferimenti salvati in questo browser?`)) {
    return;
  }
  state.favorites = {};
  saveFavorites();
  renderCards();
  showToast('Preferiti svuotati.');
}

let toastTimer = null;
function showToast(message) {
  dom.toast.textContent = message;
  dom.toast.hidden = false;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    dom.toast.hidden = true;
  }, 2400);
}
