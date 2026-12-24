import {
  COPY, PLATFORM_LABELS, buildHistoryDetails, createArtworkNode,
  el, getSavedLocale, saveLocale, updateSharedFooterAndNav,
} from './ui-shared.js';

let locale = getSavedLocale();
let catalogItems = [];
let activeChannel = 'all';
let activeType = 'all';

function setBanner(text) {
  const banner = document.getElementById('status-banner');
  if (!banner) return;
  banner.textContent = text || '';
  banner.hidden = !text;
}

function localizedField(manifest, key) {
  if (locale === 'es' && manifest[`${key}Es`]) return manifest[`${key}Es`];
  return manifest[key] || manifest[`${key}Es`] || '';
}

function resolveChannelView(manifest) {
  const chs = manifest.channels && typeof manifest.channels === 'object' ? manifest.channels : {};
  if (activeChannel !== 'all' && chs[activeChannel]) {
    return { ...manifest, ...chs[activeChannel], channel: activeChannel };
  }
  return manifest;
}

function matchesFilters(manifest) {
  if (activeType === 'dedicated_synth' && manifest.archetype !== 'dedicated_synth') return false;
  if (activeType === 'host' && manifest.archetype !== 'workstation_host' && manifest.archetype !== 'modular_lab') return false;
  if (activeType === 'suite_tool' && manifest.archetype !== 'suite_tool') return false;
  if (activeChannel !== 'all') {
    const chs = manifest.channels || {};
    const hasCh = Boolean(chs[activeChannel]?.version);
    const rootCh = manifest.channel || (manifest.prerelease ? 'beta' : 'prod');
    return hasCh || (rootCh === activeChannel && Boolean(manifest.assets?.windows || manifest.assets?.macos || manifest.assets?.linux));
  }
  return true;
}

function renderCard(rawManifest) {
  const manifest = resolveChannelView(rawManifest);
  const t = COPY[locale];
  const card = el('article', 'glass-panel product-card');
  const layout = el('div', 'card-layout');

  const artLink = el('a');
  artLink.href = `./${manifest.product}/`;
  artLink.appendChild(createArtworkNode(manifest, './'));
  layout.appendChild(artLink);

  const body = el('div', 'card-body');
  const headingLink = el('a', 'card-heading-link');
  headingLink.href = `./${manifest.product}/`;
  headingLink.appendChild(el('h2', 'card-title', manifest.appName || manifest.product));
  body.appendChild(headingLink);

  const tagline = localizedField(manifest, 'tagline');
  if (tagline) body.appendChild(el('p', 'card-tagline', tagline));

  const desc = localizedField(manifest, 'description') || manifest.releaseNotes || '';
  if (desc) body.appendChild(el('p', 'card-desc', desc));

  const pills = el('div', 'meta-pills');
  const chBadge = String(manifest.channel || (manifest.prerelease ? 'beta' : 'prod')).toUpperCase();
  const verLabel = `v${manifest.version} · ${chBadge}`;
  pills.appendChild(el('span', `pill ${manifest.prerelease ? 'prerelease' : 'stable'}`, verLabel));
  for (const fmt of manifest.formats || []) {
    pills.appendChild(el('span', 'pill', fmt));
  }
  if (manifest.sha256 && Object.keys(manifest.sha256).length > 0) {
    pills.appendChild(el('span', 'pill', 'SHA-256'));
  }
  body.appendChild(pills);

  const historyNode = buildHistoryDetails(manifest, locale);
  if (historyNode) body.appendChild(historyNode);
  layout.appendChild(body);

  const actions = el('div', 'card-actions');
  const assets = manifest.assets || {};
  let hasBinary = false;
  for (const [osKey, label] of Object.entries(PLATFORM_LABELS)) {
    const url = String(assets[osKey] || '').trim();
    if (!url) continue;
    hasBinary = true;
    const dlLink = el('a', 'btn-primary', `${t.downloadFor} ${label}`);
    dlLink.href = url;
    dlLink.rel = 'noopener noreferrer';
    actions.appendChild(dlLink);
  }
  if (!hasBinary && manifest.releaseUrl) {
    const relLink = el('a', 'btn-primary', t.releaseNotesLink);
    relLink.href = manifest.releaseUrl;
    relLink.target = '_blank';
    relLink.rel = 'noopener noreferrer';
    actions.appendChild(relLink);
  }

  const pageLink = el('a', 'btn-outline', t.viewDetails);
  pageLink.href = `./${manifest.product}/`;
  actions.appendChild(pageLink);
  layout.appendChild(actions);

  card.appendChild(layout);
  return card;
}

function updateHeaderCopy() {
  const t = COPY[locale];
  updateSharedFooterAndNav(locale);
  document.getElementById('hero-eyebrow').textContent = t.eyebrow;
  document.getElementById('page-title').textContent = t.heroTitle;
  document.getElementById('page-subtitle').textContent = t.heroSubtitle;
}

function renderCatalog() {
  const grid = document.getElementById('products-grid');
  grid.replaceChildren();
  const filtered = catalogItems.filter(matchesFilters);
  if (!filtered.length) {
    setBanner(COPY[locale].empty);
    return;
  }
  setBanner('');
  for (const manifest of filtered) {
    grid.appendChild(renderCard(manifest));
  }
}

function bindFilterGroup(id, onPick) {
  const wrap = document.getElementById(id);
  if (!wrap) return;
  wrap.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-channel], button[data-type]');
    if (!btn) return;
    wrap.querySelectorAll('.filter-btn').forEach((b) => b.classList.remove('is-active'));
    btn.classList.add('is-active');
    onPick(btn);
    renderCatalog();
  });
}

bindFilterGroup('channel-filters', (btn) => { activeChannel = btn.dataset.channel || 'all'; });
bindFilterGroup('type-filters', (btn) => { activeType = btn.dataset.type || 'all'; });

async function loadCatalog() {
  setBanner(COPY[locale].loading);
  try {
    const res = await fetch('./manifests/catalog.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const catalog = await res.json();
    const entries = Object.values(catalog.products || {});
    catalogItems = await Promise.all(entries.map(async (entry) => {
      const mRes = await fetch(`./${entry.manifest}`, { cache: 'no-cache' });
      if (!mRes.ok) throw new Error(`HTTP ${mRes.status}`);
      return mRes.json();
    }));
    renderCatalog();
  } catch {
    setBanner(COPY[locale].loadError);
  }
}

document.getElementById('locale-toggle').addEventListener('click', () => {
  locale = locale === 'es' ? 'en' : 'es';
  saveLocale(locale);
  updateHeaderCopy();
  renderCatalog();
});

updateHeaderCopy();
loadCatalog();
