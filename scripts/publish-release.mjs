#!/usr/bin/env node
/**
 * Publica una release en ABDSynths/ABDSynths-releases y actualiza manifests/<product>.json + catalog.json.
 * Soporta publicación parcial por SO (merge conservando assets/sha256 previos de la misma versión y canal)
 * y reintento automático de git push cuando varios jobs publish-<os> terminan en paralelo.
 */
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildProductPages } from './build-pages.mjs';

const REPO_SLUG = 'ABDSynths/ABDSynths-releases';
const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DISPLAY_KEYS = ['category', 'categoryEs', 'tagline', 'taglineEs', 'description', 'descriptionEs', 'formats', 'image', 'accentColor'];

function parseArgs(argv) {
  const opts = { prerelease: false, push: true, dryRun: false, notes: '', maxHistory: 10 };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) throw new Error(`Falta valor para ${arg}`);
      return argv[++i];
    };
    if (arg === '--product') opts.product = next().trim().toLowerCase();
    else if (arg === '--app') opts.appName = next().trim();
    else if (arg === '--category') opts.category = next().trim();
    else if (arg === '--tagline') opts.tagline = next().trim();
    else if (arg === '--description') opts.description = next().trim();
    else if (arg === '--formats') opts.formats = next().split(',').map((s) => s.trim()).filter(Boolean);
    else if (arg === '--image') opts.image = next().trim();
    else if (arg === '--accent') opts.accentColor = next().trim();
    else if (arg === '--version') opts.version = next().trim().replace(/^v/i, '');
    else if (arg === '--notes') opts.notes = next();
    else if (arg === '--notes-file') opts.notesFile = next();
    else if (arg === '--win') opts.win = next();
    else if (arg === '--mac') opts.mac = next();
    else if (arg === '--linux') opts.linux = next();
    else if (arg === '--banks') opts.banks = next();
    else if (arg === '--channel') opts.channel = next().trim().toLowerCase();
    else if (arg === '--max-history') opts.maxHistory = Math.max(0, Number.parseInt(next(), 10) || 0);
    else if (arg === '--prerelease') opts.prerelease = true;
    else if (arg === '--no-push') opts.push = false;
    else if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--help' || arg === '-h') opts.help = true;
    else throw new Error(`Opción desconocida: ${arg}`);
  }
  return opts;
}

function usage() {
  console.log(`Uso: node scripts/publish-release.mjs --product <id> --version <semver> [opciones]

Opciones:
  --product <id>      Identificador en minúsculas (ej. abdmodular, abdcz101, abdeep)
  --app <nombre>      Nombre visible de la app (por defecto igual a --product)
  --version <semver>  Versión SemVer sin o con 'v' (ej. 0.2.0 o 1.0.0-beta.1)
  --notes <texto>     Notas de versión
  --notes-file <ruta> Archivo de notas de versión
  --prerelease        Marca la release como pre-release en GitHub y en el manifest
  --win <archivo>     Binario/instalador Windows para subir a la release
  --mac <archivo>     Binario/instalador macOS para subir a la release
  --linux <archivo>   Binario/instalador Linux para subir a la release
  --banks <archivo>   Paquete ZIP opcional de bancos Factory
  --channel <canal>   Canal explícito: prod | beta | alpha (por defecto inferido de SemVer)
  --max-history <N>   Versiones anteriores a conservar en manifest.history (defecto: 10, 0 = ninguna)
  --category <texto>  Etiqueta de categoría para la web
  --tagline <texto>   Subtítulo corto para la web
  --description <txt> Descripción larga para la ficha del sinte
  --formats <lista>   Formatos separados por coma (ej. Standalone,VST3,CLAP)
  --image <url>       URL o ruta de imagen de portada para la ficha
  --accent <hex>      Color de acento hex para la ficha (ej. #00f0ff)
  --no-push           Actualiza manifiestos y crea commit local sin hacer git push
  --dry-run           Muestra el plan sin crear release ni escribir archivos`);
}

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function run(cmd, args, cwd = ROOT_DIR) {
  return execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function readPrevChannels(prevManifest) {
  const prevChannels = (prevManifest?.channels && typeof prevManifest.channels === 'object') ? { ...prevManifest.channels } : {};
  if (!Object.keys(prevChannels).length && prevManifest?.version) {
    const prevCh = prevManifest.channel || (prevManifest.prerelease ? 'beta' : 'prod');
    prevChannels[prevCh] = {
      version: prevManifest.version,
      channel: prevCh,
      prerelease: prevManifest.prerelease === true,
      publishedAt: prevManifest.publishedAt || '',
      releaseNotes: prevManifest.releaseNotes || '',
      releaseUrl: prevManifest.releaseUrl || '',
      assets: prevManifest.assets || { windows: '', macos: '', linux: '' },
      ...(prevManifest.sha256 ? { sha256: prevManifest.sha256 } : {}),
    };
  }
  return prevChannels;
}

function buildManifestState({ opts, appName, channel, isPrerelease, publishedAt, notes, releaseUrl, newAssets, newSha256, newBanksAsset, newBanksSha256 }) {
  const manifestPath = path.join(ROOT_DIR, 'manifests', `${opts.product}.json`);
  let prevManifest = null;
  if (fs.existsSync(manifestPath)) {
    try { prevManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')); } catch { prevManifest = null; }
  }

  const prevChannels = readPrevChannels(prevManifest);
  const prevChEntry = prevChannels[channel] || null;
  const isSameVersion = Boolean(prevChEntry && prevChEntry.version === opts.version);

  const mergedAssets = isSameVersion
    ? { windows: '', macos: '', linux: '', ...(prevChEntry.assets || {}), ...newAssets }
    : { windows: '', macos: '', linux: '', ...newAssets };

  const mergedSha256 = isSameVersion
    ? { ...(prevChEntry.sha256 || {}), ...newSha256 }
    : { ...newSha256 };

  const banksAsset = newBanksAsset || (isSameVersion ? (prevChEntry.banksAsset || '') : '');
  const banksSha256 = newBanksSha256 || (isSameVersion ? (prevChEntry.banksSha256 || '') : '');
  const effectiveNotes = notes || (isSameVersion ? prevChEntry.releaseNotes : '') || `${appName} v${opts.version}`;

  const channelEntry = {
    version: opts.version,
    channel,
    prerelease: isPrerelease,
    publishedAt,
    releaseNotes: effectiveNotes,
    releaseUrl,
    assets: mergedAssets,
    ...(Object.keys(mergedSha256).length > 0 ? { sha256: mergedSha256 } : {}),
    ...(banksAsset ? { banksAsset, banksSha256 } : {}),
  };

  prevChannels[channel] = channelEntry;
  const rootEntry = (channel === 'prod' || !prevChannels.prod) ? channelEntry : prevChannels.prod;

  const manifest = {
    product: opts.product,
    appName,
    version: rootEntry.version,
    channel: rootEntry.channel || (rootEntry.prerelease ? 'beta' : 'prod'),
    prerelease: rootEntry.prerelease === true,
    publishedAt: rootEntry.publishedAt,
    releaseNotes: rootEntry.releaseNotes,
    releaseUrl: rootEntry.releaseUrl,
    assets: rootEntry.assets,
    ...(rootEntry.sha256 ? { sha256: rootEntry.sha256 } : {}),
    channels: prevChannels,
  };

  for (const key of DISPLAY_KEYS) {
    if (opts[key] !== undefined) manifest[key] = opts[key];
    else if (prevManifest && prevManifest[key] !== undefined) manifest[key] = prevManifest[key];
  }

  let history = [];
  if (prevManifest && opts.maxHistory > 0) {
    const prevHist = Array.isArray(prevManifest.history) ? prevManifest.history : [];
    const archived = [];
    if (prevManifest.version && prevManifest.version !== opts.version) {
      archived.push({
        version: prevManifest.version,
        prerelease: prevManifest.prerelease === true,
        publishedAt: prevManifest.publishedAt || '',
        releaseNotes: prevManifest.releaseNotes || '',
        releaseUrl: prevManifest.releaseUrl || '',
        assets: prevManifest.assets || { windows: '', macos: '', linux: '' },
        ...(prevManifest.sha256 ? { sha256: prevManifest.sha256 } : {}),
      });
    }
    const seen = new Set([opts.version, ...archived.map((item) => item.version)]);
    for (const item of prevHist) {
      if (!item?.version || seen.has(item.version)) continue;
      seen.add(item.version);
      archived.push(item);
    }
    history = archived.slice(0, opts.maxHistory);
  }
  if (history.length > 0) manifest.history = history;

  return { manifestPath, manifest, prevChannels, mergedAssets, mergedSha256, banksAsset, banksSha256, effectiveNotes };
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) { usage(); return; }
  if (!opts.product || !/^[a-z0-9][a-z0-9-]*$/.test(opts.product)) {
    throw new Error('--product es obligatorio y solo admite [a-z0-9-]');
  }
  if (!opts.version || !/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(opts.version)) {
    throw new Error('--version debe tener formato SemVer X.Y.Z o X.Y.Z-prerelease');
  }

  const appName = opts.appName || opts.product;
  const inferredChannel = /-alpha/i.test(opts.version)
    ? 'alpha'
    : ((/-beta|-rc/i.test(opts.version) || opts.prerelease) ? 'beta' : 'prod');
  const channel = ['prod', 'beta', 'alpha'].includes(opts.channel) ? opts.channel : inferredChannel;
  const isPrerelease = opts.prerelease || channel !== 'prod';
  const tag = `${opts.product}-v${opts.version}`;
  const notes = opts.notesFile ? fs.readFileSync(path.resolve(opts.notesFile), 'utf8').trim() : opts.notes;
  const publishedAt = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  const releaseUrl = `https://github.com/${REPO_SLUG}/releases/tag/${tag}`;

  const platformFiles = { windows: opts.win || '', macos: opts.mac || '', linux: opts.linux || '' };
  const newAssets = {};
  const newSha256 = {};
  const uploadFiles = [];
  let newBanksAsset = '';
  let newBanksSha256 = '';

  for (const [osKey, rawPath] of Object.entries(platformFiles)) {
    if (!rawPath) continue;
    const abs = path.resolve(rawPath);
    if (!fs.existsSync(abs)) throw new Error(`Asset no encontrado (${osKey}): ${abs}`);
    const base = path.basename(abs);
    newAssets[osKey] = `https://github.com/${REPO_SLUG}/releases/download/${tag}/${encodeURIComponent(base)}`;
    uploadFiles.push(abs);
    newSha256[osKey] = opts.dryRun ? '<sha256-on-publish>' : sha256File(abs);
  }
  if (opts.banks) {
    const absBanks = path.resolve(opts.banks);
    if (!fs.existsSync(absBanks)) throw new Error(`Asset de bancos no encontrado: ${absBanks}`);
    const baseBanks = path.basename(absBanks);
    newBanksAsset = `https://github.com/${REPO_SLUG}/releases/download/${tag}/${encodeURIComponent(baseBanks)}`;
    uploadFiles.push(absBanks);
    newBanksSha256 = opts.dryRun ? '<sha256-on-publish>' : sha256File(absBanks);
  }

  const initial = buildManifestState({
    opts, appName, channel, isPrerelease, publishedAt, notes, releaseUrl,
    newAssets, newSha256, newBanksAsset, newBanksSha256,
  });

  if (opts.dryRun) {
    console.log('[DRY RUN] Tag:', tag);
    console.log('[DRY RUN] Assets a subir:', uploadFiles.length ? uploadFiles : '(ninguno)');
    console.log('[DRY RUN] Página a generar:', `${opts.product}/index.html`);
    console.log('[DRY RUN] Manifest generado:\n' + JSON.stringify(initial.manifest, null, 2));
    return;
  }

  // Generar SHA256SUMS.txt con todos los binarios presentes en esta versión (incluidos los ya publicados por otros SO).
  const checksumLines = [];
  for (const [osKey, url] of Object.entries(initial.mergedAssets)) {
    const digest = initial.mergedSha256[osKey];
    if (!url || !digest) continue;
    const base = decodeURIComponent(path.basename(new URL(url).pathname));
    checksumLines.push(`${digest}  ${base}`);
  }
  if (initial.banksAsset && initial.banksSha256) {
    const baseBanks = decodeURIComponent(path.basename(new URL(initial.banksAsset).pathname));
    checksumLines.push(`${initial.banksSha256}  ${baseBanks}`);
  }

  let tempChecksumDir = null;
  if (checksumLines.length > 0) {
    tempChecksumDir = fs.mkdtempSync(path.join(os.tmpdir(), 'abd-sums-'));
    const sumPath = path.join(tempChecksumDir, 'SHA256SUMS.txt');
    fs.writeFileSync(sumPath, `${checksumLines.join('\n')}\n`, 'utf8');
    uploadFiles.push(sumPath);
  }

  try {
    let releaseExists = false;
    try {
      run('gh', ['release', 'view', tag, '--repo', REPO_SLUG]);
      releaseExists = true;
    } catch { releaseExists = false; }

    const uploadAndEdit = () => {
      if (uploadFiles.length > 0) {
        run('gh', ['release', 'upload', tag, ...uploadFiles, '--repo', REPO_SLUG, '--clobber']);
      }
      const editArgs = ['release', 'edit', tag, '--repo', REPO_SLUG, '--title', `${appName} v${opts.version}`];
      if (notes) editArgs.push('--notes', notes);
      run('gh', editArgs);
    };

    if (releaseExists) {
      uploadAndEdit();
    } else {
      const createArgs = [
        'release', 'create', tag, ...uploadFiles,
        '--repo', REPO_SLUG,
        '--title', `${appName} v${opts.version}`,
        '--notes', initial.effectiveNotes,
      ];
      if (isPrerelease) createArgs.push('--prerelease');
      try {
        run('gh', createArgs);
      } catch (err) {
        // Si otro job publish-<os> creó la release en paralelo, hacemos fallback a upload --clobber.
        try {
          run('gh', ['release', 'view', tag, '--repo', REPO_SLUG]);
          uploadAndEdit();
        } catch {
          throw err;
        }
      }
    }
  } finally {
    if (tempChecksumDir) fs.rmSync(tempChecksumDir, { recursive: true, force: true });
  }

  const maxPushAttempts = opts.push ? 4 : 1;
  for (let attempt = 1; attempt <= maxPushAttempts; attempt++) {
    const state = buildManifestState({
      opts, appName, channel, isPrerelease, publishedAt, notes, releaseUrl,
      newAssets, newSha256, newBanksAsset, newBanksSha256,
    });

    fs.mkdirSync(path.dirname(state.manifestPath), { recursive: true });
    fs.writeFileSync(state.manifestPath, `${JSON.stringify(state.manifest, null, 2)}\n`, 'utf8');

    const catalogPath = path.join(ROOT_DIR, 'manifests', 'catalog.json');
    const catalog = fs.existsSync(catalogPath)
      ? JSON.parse(fs.readFileSync(catalogPath, 'utf8'))
      : { repository: REPO_SLUG, manifestBaseUrl: `https://raw.githubusercontent.com/${REPO_SLUG}/main/manifests`, products: {} };
    const prevCatEntry = opts.product === 'abdpluginmanager' ? catalog.manager : catalog.products?.[opts.product];
    const catEntry = {
      appName,
      ...(prevCatEntry?.archetype ? { archetype: prevCatEntry.archetype } : {}),
      manifest: `manifests/${opts.product}.json`,
      latestVersion: state.manifest.version,
      prerelease: state.manifest.prerelease,
      channel: state.manifest.channel,
      channels: Object.fromEntries(Object.entries(state.prevChannels).map(([k, v]) => [k, v.version])),
      tag: `${opts.product}-v${state.manifest.version}`,
    };
    if (opts.product === 'abdpluginmanager') {
      catalog.manager = catEntry;
    } else {
      catalog.products = catalog.products || {};
      catalog.products[opts.product] = catEntry;
    }
    fs.writeFileSync(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8');

    const generatedPages = buildProductPages(ROOT_DIR);
    run('git', ['add', `manifests/${opts.product}.json`, 'manifests/catalog.json', ...generatedPages]);
    const status = run('git', ['status', '--porcelain']);
    if (status) {
      run('git', ['commit', '-m', `release(${opts.product}): v${opts.version}`]);
    }
    if (!opts.push) break;

    try {
      run('git', ['push', 'origin', 'main']);
      break;
    } catch (pushErr) {
      if (attempt >= maxPushAttempts) throw pushErr;
      console.warn(`[publish-release] Conflicto al hacer push (intento ${attempt}/${maxPushAttempts}); sincronizando con origin/main y reintentando...`);
      sleepSync(1500 * attempt);
      run('git', ['fetch', 'origin', 'main']);
      run('git', ['reset', '--hard', 'origin/main']);
    }
  }

  console.log(`Release publicada: ${releaseUrl}`);
  console.log(`Manifest: https://raw.githubusercontent.com/${REPO_SLUG}/main/manifests/${opts.product}.json`);
}

main();
