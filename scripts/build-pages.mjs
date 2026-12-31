#!/usr/bin/env node
/**
 * Genera una página HTML dedicada (<productId>/index.html) para cada producto en manifests/catalog.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE_BASE_URL = 'https://abdsynths.github.io/ABDSynths-releases';
const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function escHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderProductHtml(productId, manifest) {
  const appName = manifest.appName || productId;
  const version = manifest.version || '0.0.0';
  const desc = manifest.descriptionEs || manifest.description || manifest.taglineEs || manifest.tagline || manifest.releaseNotes || `${appName} downloads & releases`;
  const canonical = `${SITE_BASE_URL}/${productId}/`;
  const releaseUrl = manifest.releaseUrl || `https://github.com/ABDSynths/ABDSynths-releases`;
  const ogImage = manifest.image ? `\n  <meta property="og:image" content="${escHtml(manifest.image)}" />` : '';

  return `<!doctype html>
<html lang="es" data-mode="dark">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="color-scheme" content="dark" />
  <title>${escHtml(appName)} v${escHtml(version)} | ABDSynths Downloads</title>
  <meta name="description" content="${escHtml(desc)}" />
  <meta property="og:title" content="${escHtml(appName)} v${escHtml(version)} — ABDSynths" />
  <meta property="og:description" content="${escHtml(desc)}" />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${escHtml(canonical)}" />${ogImage}
  <meta name="twitter:card" content="summary_large_image" />
  <link rel="canonical" href="${escHtml(canonical)}" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Outfit:ital,wght@0,500;0,700;0,900;1,900&family=Space+Mono:wght@400;700&display=swap" />
  <link rel="stylesheet" href="../styles.css" />
</head>
<body>
  <div class="ambient-bg" aria-hidden="true">
    <span class="glow-orb glow-primary"></span>
    <span class="glow-orb glow-secondary"></span>
  </div>

  <nav class="site-nav">
    <div class="nav-inner">
      <a href="../" class="nav-back">
        <span aria-hidden="true">&larr;</span>
        <span id="nav-back-label">VOLVER AL CATÁLOGO</span>
      </a>
      <div class="nav-actions">
        <button id="locale-toggle" type="button" class="btn-ghost" aria-label="Switch language">EN</button>
        <span class="status-pill"><span id="nav-status-prefix">STATUS:</span> <strong id="nav-status-value" class="text-primary">ONLINE</strong></span>
        <a href="#downloads" id="nav-download-cta" class="btn-primary btn-sm">DESCARGAR</a>
      </div>
    </div>
  </nav>

  <main id="synth-root" class="container" data-product="${escHtml(productId)}">
    <noscript>
      <section class="glass-panel fallback-card">
        <h1>${escHtml(appName)} v${escHtml(version)}</h1>
        <p>${escHtml(desc)}</p>
        <p><a class="btn-primary" href="${escHtml(releaseUrl)}">Ver release en GitHub</a></p>
      </section>
    </noscript>
  </main>

  <footer class="site-footer">
    <div class="footer-inner footer-grid">
      <div>
        <h4 id="footer-req-title">REQUISITOS</h4>
        <p id="footer-req-body"></p>
      </div>
      <div>
        <h4 id="footer-fmt-title">FORMATOS</h4>
        <p id="footer-fmt-body"></p>
      </div>
      <div>
        <h4 id="footer-sec-title">VERIFICACIÓN</h4>
        <p id="footer-sec-body"></p>
      </div>
    </div>
  </footer>

  <script type="module" src="../synth-page.js"></script>
</body>
</html>
`;
}

export function buildProductPages(rootDir = ROOT_DIR) {
  const catalogPath = path.join(rootDir, 'manifests', 'catalog.json');
  if (!fs.existsSync(catalogPath)) return [];
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  const products = catalog.products || {};
  const generated = [];
  const fullProducts = [];

  for (const [productId, entry] of Object.entries(products)) {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(productId)) continue;
    const relManifest = entry?.manifest || `manifests/${productId}.json`;
    const manifestPath = path.join(rootDir, relManifest);
    if (!fs.existsSync(manifestPath)) continue;
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    fullProducts.push(manifest);
    const outDir = path.join(rootDir, productId);
    fs.mkdirSync(outDir, { recursive: true });
    const outFile = path.join(outDir, 'index.html');
    fs.writeFileSync(outFile, renderProductHtml(productId, manifest), 'utf8');
    generated.push(`${productId}/index.html`);
  }

  const mgrPath = path.join(rootDir, 'manifests', 'abdpluginmanager.json');
  const manager = fs.existsSync(mgrPath)
    ? JSON.parse(fs.readFileSync(mgrPath, 'utf8'))
    : {
        product: 'abdpluginmanager',
        appName: 'ABDPluginManager',
        version: '1.0.0',
        channel: 'prod',
        assets: { windows: '', macos: '', linux: '' },
      };

  const fullCatalog = {
    schemaVersion: '1.0.0',
    repository: catalog.repository || 'ABDSynths/ABDSynths-releases',
    siteUrl: 'https://ajabadia.es',
    releaseBaseUrl: SITE_BASE_URL,
    rawBaseUrl: 'https://raw.githubusercontent.com/ABDSynths/ABDSynths-releases/main',
    manager,
    products: fullProducts,
  };
  const fullCatalogPath = path.join(rootDir, 'manifests', 'catalog_full.json');
  fs.writeFileSync(fullCatalogPath, `${JSON.stringify(fullCatalog, null, 2)}\n`, 'utf8');
  generated.push('manifests/catalog_full.json');

  return generated;
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const pages = buildProductPages(ROOT_DIR);
  console.log(`Generated ${pages.length} page(s): ${pages.join(', ')}`);
}
