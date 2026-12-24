const SVG_NS = 'http://www.w3.org/2000/svg';

export const PLATFORM_LABELS = { windows: 'Windows', macos: 'macOS', linux: 'Linux' };

export const COPY = {
  es: {
    eyebrow: 'REPOSITORIO // RELEASES OFICIALES',
    heroTitle: 'DOWNLOADS',
    heroSubtitle: 'Compilados nativos oficiales de la suite ABDSynths para Windows, macOS y Linux en formatos Standalone, VST3 y CLAP.',
    navBack: 'VOLVER AL CATÁLOGO',
    statusPrefix: 'ESTADO:',
    statusValue: 'ONLINE',
    downloadWord: 'DESCARGAR',
    downloadFor: 'DESCARGAR',
    viewDetails: 'VER FICHA',
    prerelease: 'PRE-RELEASE',
    published: 'PUBLICADO:',
    loading: 'Cargando catálogo de releases...',
    empty: 'No hay productos publicados todavía.',
    loadError: 'No se pudo cargar la información de releases.',
    noBinaries: 'Sin binarios compilados adjuntos todavía',
    copySha: 'COPIAR SHA-256',
    copied: 'COPIADO',
    releaseNotesTitle: 'NOTAS DE VERSIÓN',
    installTitle: 'INSTALACIÓN RÁPIDA',
    downloadsTitle: 'PAQUETES DISPONIBLES Y CHECKSUMS',
    releaseNotesLink: 'VER RELEASE EN GITHUB',
    manifestLink: 'MANIFEST JSON',
    historyLabel: 'VERSIONES ANTERIORES',
    footerReqTitle: 'REQUISITOS',
    footerReqBody: 'Windows 10/11 (x64) o sistema compatible. No requiere runtime externo ni instalación de dependencias JUCE.',
    footerFmtTitle: 'FORMATOS',
    footerFmtBody: 'Binarios nativos Standalone (.exe), VST3 (.vst3) y CLAP (.clap) empaquetados con instrucciones de instalación.',
    footerSecTitle: 'VERIFICACIÓN',
    footerSecBody: 'Cada paquete incluye resumen criptográfico SHA-256 en la página y en SHA256SUMS.txt dentro de la release.',
  },
  en: {
    eyebrow: 'REPOSITORY // OFFICIAL RELEASES',
    heroTitle: 'DOWNLOADS',
    heroSubtitle: 'Official native compiled builds of the ABDSynths suite for Windows, macOS, and Linux in Standalone, VST3, and CLAP.',
    navBack: 'BACK TO CATALOG',
    statusPrefix: 'STATUS:',
    statusValue: 'ONLINE',
    downloadWord: 'DOWNLOAD',
    downloadFor: 'DOWNLOAD',
    viewDetails: 'VIEW DETAILS',
    prerelease: 'PRE-RELEASE',
    published: 'PUBLISHED:',
    loading: 'Loading release catalog...',
    empty: 'No published products yet.',
    loadError: 'Failed to load release information.',
    noBinaries: 'No compiled binaries attached yet',
    copySha: 'COPY SHA-256',
    copied: 'COPIED',
    releaseNotesTitle: 'RELEASE NOTES',
    installTitle: 'QUICK INSTALL',
    downloadsTitle: 'DOWNLOAD PACKAGES & CHECKSUMS',
    releaseNotesLink: 'VIEW GITHUB RELEASE',
    manifestLink: 'MANIFEST JSON',
    historyLabel: 'PREVIOUS VERSIONS',
    footerReqTitle: 'REQUIREMENTS',
    footerReqBody: 'Windows 10/11 (x64) or compatible host system. Zero external runtime or JUCE installation required.',
    footerFmtTitle: 'FORMATS',
    footerFmtBody: 'Native Standalone (.exe), VST3 (.vst3), and CLAP (.clap) builds packaged with installation instructions.',
    footerSecTitle: 'VERIFICATION',
    footerSecBody: 'Every release archive includes a SHA-256 digest shown on this portal and inside SHA256SUMS.txt.',
  },
};

export function getSavedLocale() {
  try {
    const saved = localStorage.getItem('abdsynths.releases.locale');
    if (saved === 'en' || saved === 'es') return saved;
  } catch { /* ignore */ }
  return 'es';
}

export function saveLocale(loc) {
  try { localStorage.setItem('abdsynths.releases.locale', loc); } catch { /* ignore */ }
}

export function detectVisitorOs() {
  if (typeof navigator === 'undefined') return '';
  const ua = `${navigator.userAgent || ''} ${navigator.platform || ''}`.toLowerCase();
  if (ua.includes('win')) return 'windows';
  if (ua.includes('mac') || ua.includes('darwin')) return 'macos';
  if (ua.includes('linux') || ua.includes('x11')) return 'linux';
  return '';
}

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

export function createArtworkNode(manifest, assetPrefix = './') {
  const wrap = el('div', 'artwork-frame');
  const rawImg = manifest.icon || manifest.image || '';
  if (rawImg) {
    const img = el('img');
    img.src = /^https?:\/\//i.test(rawImg) ? rawImg : `${assetPrefix}${rawImg.replace(/^\.\//, '')}`;
    img.alt = manifest.appName || manifest.product || '';
    img.loading = 'lazy';
    wrap.appendChild(img);
    return wrap;
  }

  const accent = manifest.accentColor || '#00f0ff';
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 180 180');
  svg.setAttribute('class', 'artwork-svg');
  svg.setAttribute('aria-hidden', 'true');

  const addSvg = (tag, attrs) => {
    const n = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    svg.appendChild(n);
    return n;
  };

  addSvg('rect', { x: 14, y: 20, width: 152, height: 140, rx: 4, fill: 'none', stroke: accent, 'stroke-opacity': '0.35', 'stroke-width': '1.5' });
  addSvg('line', { x1: 14, y1: 52, x2: 166, y2: 52, stroke: accent, 'stroke-opacity': '0.25' });
  addSvg('polyline', {
    points: '26,95 44,72 60,114 78,64 96,120 114,76 132,108 154,90',
    fill: 'none', stroke: accent, 'stroke-width': '2.5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
  });
  for (const cx of [38, 72, 108, 142]) {
    addSvg('circle', { cx, cy: 138, r: 9, fill: 'rgba(255,255,255,0.03)', stroke: accent, 'stroke-opacity': '0.55', 'stroke-width': '1.5' });
    addSvg('line', { x1: cx, y1: 138, x2: cx + 4, y2: 132, stroke: accent, 'stroke-width': '1.5' });
  }
  const label = addSvg('text', {
    x: 26, y: 41, fill: accent, 'font-family': 'Space Mono, monospace', 'font-size': '11', 'font-weight': '700', 'letter-spacing': '2',
  });
  label.textContent = (manifest.product || 'ABD').toUpperCase();

  wrap.appendChild(svg);
  return wrap;
}

export function buildShaBox(manifest, locale) {
  const t = COPY[locale];
  const entries = Object.entries(manifest.sha256 || {}).filter(([, v]) => Boolean(String(v || '').trim()));
  if (entries.length === 0) return null;

  const shaBox = el('div', 'sha-box');
  for (const [osKey, hash] of entries) {
    const row = el('div', 'sha-row');
    row.appendChild(el('strong', 'sha-label', `SHA-256 · ${PLATFORM_LABELS[osKey] || osKey}`));
    const code = el('code', 'sha-code', hash);
    const copyBtn = el('button', 'btn-ghost', t.copySha);
    copyBtn.type = 'button';
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(hash);
        copyBtn.textContent = t.copied;
        setTimeout(() => { copyBtn.textContent = COPY[locale].copySha; }, 1500);
      } catch { /* ignore */ }
    });
    row.append(code, copyBtn);
    shaBox.appendChild(row);
  }
  return shaBox;
}

export function buildHistoryDetails(manifest, locale) {
  const history = Array.isArray(manifest.history) ? manifest.history : [];
  if (history.length === 0) return null;

  const t = COPY[locale];
  const details = el('details', 'history-details');
  details.appendChild(el('summary', 'history-summary', `${t.historyLabel} (${history.length})`));
  const list = el('ul', 'history-list');

  for (const item of history) {
    const li = el('li', 'history-item');
    const datePart = item.publishedAt ? ` · ${String(item.publishedAt).slice(0, 10)}` : '';
    li.appendChild(el('span', null, `v${item.version}${datePart}`));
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
    li.appendChild(links);
    list.appendChild(li);
  }
  details.appendChild(list);
  return details;
}

export function updateSharedFooterAndNav(locale) {
  const t = COPY[locale];
  document.documentElement.lang = locale;
  const setTxt = (id, txt) => { const n = document.getElementById(id); if (n) n.textContent = txt; };
  setTxt('locale-toggle', locale === 'es' ? 'EN' : 'ES');
  setTxt('nav-status-prefix', t.statusPrefix);
  setTxt('nav-status-value', t.statusValue);
  setTxt('nav-back-label', t.navBack);
  setTxt('nav-download-cta', t.downloadWord);
  setTxt('footer-req-title', t.footerReqTitle);
  setTxt('footer-req-body', t.footerReqBody);
  setTxt('footer-fmt-title', t.footerFmtTitle);
  setTxt('footer-fmt-body', t.footerFmtBody);
  setTxt('footer-sec-title', t.footerSecTitle);
  setTxt('footer-sec-body', t.footerSecBody);
}
