const DICT = {
  es: {
    subtitle: 'Instaladores, plugins compilados y manifiestos de actualización',
    loading: 'Cargando catálogo de releases...',
    empty: 'No hay productos publicados todavía.',
    loadError: 'No se pudo cargar el catálogo de releases.',
    prerelease: 'pre-release',
    published: 'Publicado:',
    downloadFor: 'Descargar',
    noBinaries: 'Sin binarios compilados adjuntos (ver release)',
    copySha: 'Copiar SHA-256',
    copied: 'Copiado',
    releaseNotesLink: 'Ver release en GitHub',
    manifestLink: 'Manifest JSON',
    historyLabel: 'Versiones anteriores',
    footerInstall: 'Instalación Windows: ejecuta el Standalone (.exe) o copia la carpeta .vst3 / .clap en C:\\Program Files\\Common Files\\VST3 (o CLAP).',
    footerVerify: 'Verifica la integridad de cada paquete comparando el resumen SHA-256 con SHA256SUMS.txt adjunto en la release.',
  },
  en: {
    subtitle: 'Compiled plugins, standalone apps and update manifests',
    loading: 'Loading release catalog...',
    empty: 'No published products yet.',
    loadError: 'Failed to load release catalog.',
    prerelease: 'pre-release',
    published: 'Published:',
    downloadFor: 'Download',
    noBinaries: 'No compiled binaries attached (see release)',
    copySha: 'Copy SHA-256',
    copied: 'Copied',
    releaseNotesLink: 'View GitHub release',
    manifestLink: 'Manifest JSON',
    historyLabel: 'Previous versions',
    footerInstall: 'Windows install: launch the Standalone (.exe) or copy the .vst3 / .clap bundle into C:\\Program Files\\Common Files\\VST3 (or CLAP).',
    footerVerify: 'Verify download integrity by comparing the SHA-256 hash against SHA256SUMS.txt attached to the release.',
  },
};

const PLATFORM_LABELS = { windows: 'Windows', macos: 'macOS', linux: 'Linux' };

let locale = 'es';
let catalogItems = [];

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

function setBanner(text) {
  const banner = document.getElementById('status-banner');
  if (!banner) return;
  banner.textContent = text || '';
  banner.hidden = !text;
}

function updateStaticCopy() {
  const t = DICT[locale];
  document.documentElement.lang = locale;
  document.getElementById('page-subtitle').textContent = t.subtitle;
  document.getElementById('locale-toggle').textContent = locale === 'es' ? 'EN' : 'ES';
  document.getElementById('footer-install').textContent = t.footerInstall;
  document.getElementById('footer-verify').textContent = t.footerVerify;
}

function renderCard(manifest, manifestPath) {
  const t = DICT[locale];
  const card = el('article', 'card');

  const head = el('div', 'card-head');
  const titleWrap = el('div');
  titleWrap.appendChild(el('h2', 'card-title', manifest.appName || manifest.product));
  const dateText = manifest.publishedAt ? String(manifest.publishedAt).slice(0, 10) : '';
  if (dateText) titleWrap.appendChild(el('p', 'card-date', `${t.published} ${dateText}`));

  const badgeLabel = manifest.prerelease
    ? `v${manifest.version} · ${t.prerelease}`
    : `v${manifest.version}`;
  const badge = el('span', `version-badge ${manifest.prerelease ? 'prerelease' : 'stable'}`, badgeLabel);
  head.append(titleWrap, badge);
  card.appendChild(head);

  if (manifest.releaseNotes) {
    card.appendChild(el('p', 'card-notes', manifest.releaseNotes));
  }

  const dlRow = el('div', 'downloads-row');
  const assets = manifest.assets || {};
  let hasBinary = false;
  for (const [osKey, label] of Object.entries(PLATFORM_LABELS)) {
    const url = String(assets[osKey] || '').trim();
    if (!url) continue;
    hasBinary = true;
    const link = el('a', 'btn-primary', `${t.downloadFor} ${label}`);
    link.href = url;
    link.rel = 'noopener noreferrer';
    dlRow.appendChild(link);
  }
  if (!hasBinary) {
    dlRow.appendChild(el('span', 'card-date', t.noBinaries));
  }
  card.appendChild(dlRow);

  const shaMap = manifest.sha256 || {};
  const shaEntries = Object.entries(shaMap).filter(([, v]) => Boolean(String(v || '').trim()));
  if (shaEntries.length > 0) {
    const shaBox = el('div', 'sha-box');
    for (const [osKey, hash] of shaEntries) {
      const row = el('div', 'sha-row');
      row.appendChild(el('strong', null, PLATFORM_LABELS[osKey] || osKey));
      const code = el('code', 'sha-code', hash);
      code.title = hash;
      const copyBtn = el('button', 'btn-ghost', t.copySha);
      copyBtn.type = 'button';
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(hash);
          copyBtn.textContent = t.copied;
          setTimeout(() => { copyBtn.textContent = DICT[locale].copySha; }, 1500);
        } catch { /* ignore */ }
      });
      row.append(code, copyBtn);
      shaBox.appendChild(row);
    }
    card.appendChild(shaBox);
  }

  const footer = el('div', 'card-footer');
  if (manifest.releaseUrl) {
    const relLink = el('a', null, t.releaseNotesLink);
    relLink.href = manifest.releaseUrl;
    relLink.target = '_blank';
    relLink.rel = 'noopener noreferrer';
    footer.appendChild(relLink);
  }
  const manLink = el('a', null, t.manifestLink);
  manLink.href = `./${manifestPath}`;
  manLink.target = '_blank';
  manLink.rel = 'noopener noreferrer';
  footer.appendChild(manLink);
  card.appendChild(footer);

  const history = Array.isArray(manifest.history) ? manifest.history : [];
  if (history.length > 0) {
    const details = el('details', 'history-details');
    details.appendChild(el('summary', 'history-summary', `${t.historyLabel} (${history.length})`));
    const list = el('ul', 'history-list');
    for (const item of history) {
      const li = el('li', 'history-item');
      const meta = el('span', 'history-meta', `v${item.version}${item.publishedAt ? ` · ${String(item.publishedAt).slice(0, 10)}` : ''}`);
      const links = el('span', 'history-links');
      const itemAssets = item.assets || {};
      for (const [osKey, label] of Object.entries(PLATFORM_LABELS)) {
        const assetUrl = String(itemAssets[osKey] || '').trim();
        if (!assetUrl) continue;
        const a = el('a', 'history-link', label);
        a.href = assetUrl;
        a.rel = 'noopener noreferrer';
        links.appendChild(a);
      }
      if (item.releaseUrl) {
        const relA = el('a', 'history-link', 'GitHub');
        relA.href = item.releaseUrl;
        relA.target = '_blank';
        relA.rel = 'noopener noreferrer';
        links.appendChild(relA);
      }
      li.append(meta, links);
      list.appendChild(li);
    }
    details.appendChild(list);
    card.appendChild(details);
  }

  return card;
}

function renderCatalog() {
  const grid = document.getElementById('products-grid');
  grid.replaceChildren();
  if (!catalogItems.length) {
    setBanner(DICT[locale].empty);
    return;
  }
  setBanner('');
  for (const item of catalogItems) {
    grid.appendChild(renderCard(item.manifest, item.path));
  }
}

async function loadCatalog() {
  setBanner(DICT[locale].loading);
  try {
    const res = await fetch('./manifests/catalog.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const catalog = await res.json();
    const entries = Object.values(catalog.products || {});
    const loaded = await Promise.all(entries.map(async (entry) => {
      const mRes = await fetch(`./${entry.manifest}`, { cache: 'no-cache' });
      if (!mRes.ok) throw new Error(`HTTP ${mRes.status}`);
      return { path: entry.manifest, manifest: await mRes.json() };
    }));
    catalogItems = loaded;
    renderCatalog();
  } catch {
    setBanner(DICT[locale].loadError);
  }
}

document.getElementById('locale-toggle').addEventListener('click', () => {
  locale = locale === 'es' ? 'en' : 'es';
  updateStaticCopy();
  renderCatalog();
});

document.getElementById('theme-toggle').addEventListener('click', () => {
  const root = document.documentElement;
  const next = root.getAttribute('data-mode') === 'light' ? 'dark' : 'light';
  root.setAttribute('data-mode', next);
  document.getElementById('theme-toggle').textContent = next === 'light' ? '☾' : '☀';
});

updateStaticCopy();
loadCatalog();
