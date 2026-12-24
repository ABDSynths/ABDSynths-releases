import {
  COPY, PLATFORM_LABELS, buildHistoryDetails, buildShaBox, createArtworkNode,
  detectVisitorOs, el, getSavedLocale, saveLocale, updateSharedFooterAndNav,
} from './ui-shared.js';

let locale = getSavedLocale();
let manifestData = null;

function localizedField(manifest, key) {
  if (locale === 'es' && manifest[`${key}Es`]) return manifest[`${key}Es`];
  return manifest[key] || manifest[`${key}Es`] || '';
}

function renderDetailPage() {
  updateSharedFooterAndNav(locale);
  const root = document.getElementById('synth-root');
  if (!root || !manifestData) return;

  const t = COPY[locale];
  const m = manifestData;
  root.replaceChildren();

  // 1. Hero section
  const hero = el('section', 'synth-hero');
  const heroLeft = el('div');

  const pills = el('div', 'meta-pills');
  const category = localizedField(m, 'category');
  if (category) pills.appendChild(el('span', 'eyebrow-badge', category));
  const buildLabel = m.prerelease ? `v${m.version} · ${t.prerelease}` : `BUILD: v${m.version}`;
  pills.appendChild(el('span', `pill ${m.prerelease ? 'prerelease' : 'stable'}`, buildLabel));
  heroLeft.appendChild(pills);

  heroLeft.appendChild(el('h1', 'hero-title', m.appName || m.product));

  const tagline = localizedField(m, 'tagline');
  if (tagline) heroLeft.appendChild(el('p', 'card-tagline', tagline));

  const desc = localizedField(m, 'description') || m.releaseNotes || '';
  if (desc) heroLeft.appendChild(el('p', 'hero-subtitle', desc));

  const ctaRow = el('div', 'synth-hero-cta');
  const osKey = detectVisitorOs();
  const assets = m.assets || {};
  const preferredKey = (osKey && String(assets[osKey] || '').trim())
    ? osKey
    : Object.entries(assets).find(([, u]) => Boolean(String(u || '').trim()))?.[0];
  const preferredUrl = (preferredKey && assets[preferredKey]) || m.releaseUrl;

  if (preferredUrl) {
    const label = preferredKey && PLATFORM_LABELS[preferredKey]
      ? `${t.downloadFor} ${PLATFORM_LABELS[preferredKey]}`
      : t.downloadWord;
    const primaryBtn = el('a', 'btn-primary', label);
    primaryBtn.href = preferredUrl;
    primaryBtn.rel = 'noopener noreferrer';
    ctaRow.appendChild(primaryBtn);
  }
  if (m.releaseUrl) {
    const relBtn = el('a', 'btn-outline', t.releaseNotesLink);
    relBtn.href = m.releaseUrl;
    relBtn.target = '_blank';
    relBtn.rel = 'noopener noreferrer';
    ctaRow.appendChild(relBtn);
  }
  heroLeft.appendChild(ctaRow);
  hero.appendChild(heroLeft);
  hero.appendChild(createArtworkNode(m, '../'));
  root.appendChild(hero);

  // 2. Downloads & SHA-256 panel
  const dlPanel = el('section', 'glass-panel detail-section');
  dlPanel.id = 'downloads';
  dlPanel.appendChild(el('h2', 'section-title', t.downloadsTitle));

  const fmtPills = el('div', 'meta-pills');
  fmtPills.style.marginBottom = '1.25rem';
  if (m.publishedAt) fmtPills.appendChild(el('span', 'pill', `${t.published} ${String(m.publishedAt).slice(0, 10)}`));
  for (const fmt of m.formats || []) fmtPills.appendChild(el('span', 'pill', fmt));
  dlPanel.appendChild(fmtPills);

  const dlGrid = el('div', 'downloads-grid');
  let hasAsset = false;
  for (const [key, label] of Object.entries(PLATFORM_LABELS)) {
    const url = String(assets[key] || '').trim();
    if (!url) continue;
    hasAsset = true;
    const btn = el('a', 'btn-primary', `${t.downloadFor} ${label}`);
    btn.href = url;
    btn.rel = 'noopener noreferrer';
    dlGrid.appendChild(btn);
  }
  const manBtn = el('a', 'btn-outline', t.manifestLink);
  manBtn.href = `../manifests/${m.product}.json`;
  manBtn.target = '_blank';
  manBtn.rel = 'noopener noreferrer';
  dlGrid.appendChild(manBtn);
  dlPanel.appendChild(dlGrid);

  if (!hasAsset) {
    dlPanel.appendChild(el('p', 'notes-copy', t.noBinaries));
  }
  const shaBox = buildShaBox(m, locale);
  if (shaBox) dlPanel.appendChild(shaBox);
  root.appendChild(dlPanel);

  // 3. Release Notes & Quick Install Grid
  const infoGrid = el('section', 'info-grid');

  const notesCard = el('article', 'glass-panel detail-section');
  notesCard.appendChild(el('h2', 'section-title', t.releaseNotesTitle));
  notesCard.appendChild(el('p', 'notes-copy', m.releaseNotes || `${m.appName} v${m.version}`));
  const historyNode = buildHistoryDetails(m, locale);
  if (historyNode) notesCard.appendChild(historyNode);
  infoGrid.appendChild(notesCard);

  const installCard = el('article', 'glass-panel detail-section');
  installCard.appendChild(el('h2', 'section-title', t.installTitle));
  const list = el('ol', 'install-list');
  const steps = locale === 'es'
    ? [
        ['Standalone: ', 'descomprime el ZIP y ejecuta directamente el binario ', `${m.appName || m.product}.exe`, '.'],
        ['VST3: ', 'copia el archivo o carpeta .vst3 en ', 'C:\\Program Files\\Common Files\\VST3\\', '.'],
        ['CLAP: ', 'copia el archivo .clap en ', 'C:\\Program Files\\Common Files\\CLAP\\', ' y reescanea plugins en tu DAW.'],
      ]
    : [
        ['Standalone: ', 'extract the ZIP archive and launch ', `${m.appName || m.product}.exe`, ' directly.'],
        ['VST3: ', 'copy the .vst3 bundle into ', 'C:\\Program Files\\Common Files\\VST3\\', '.'],
        ['CLAP: ', 'copy the .clap file into ', 'C:\\Program Files\\Common Files\\CLAP\\', ' and rescan plugins in your DAW.'],
      ];
  for (const [lead, mid, codeTxt, tail] of steps) {
    const li = el('li');
    li.append(el('strong', null, lead), document.createTextNode(mid), el('code', null, codeTxt), document.createTextNode(tail));
    list.appendChild(li);
  }
  installCard.appendChild(list);
  infoGrid.appendChild(installCard);
  root.appendChild(infoGrid);
}

async function init() {
  updateSharedFooterAndNav(locale);
  const root = document.getElementById('synth-root');
  const productId = root?.getAttribute('data-product') || '';
  if (!productId) return;

  try {
    const res = await fetch(`../manifests/${productId}.json`, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    manifestData = await res.json();
    renderDetailPage();
  } catch {
    root.replaceChildren(el('section', 'glass-panel status-banner', COPY[locale].loadError));
  }
}

document.getElementById('locale-toggle')?.addEventListener('click', () => {
  locale = locale === 'es' ? 'en' : 'es';
  saveLocale(locale);
  renderDetailPage();
});

init();
