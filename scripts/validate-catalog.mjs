#!/usr/bin/env node
/**
 * Valida la integridad de manifests/catalog.json en ABDSynths-releases:
 * 1) Cada entrada de catalog.products tiene su manifests/<id>.json con version == latestVersion y >= 1 asset no vacío.
 * 2) Cada entrada de catalog.products tiene su GitHub Release <id>-v<latestVersion> publicada.
 * 3) Cada manifests/<id>.json con >= 1 asset no vacío figura en catalog.products (borradores sin assets se permiten en disco).
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_SLUG = 'ABDSynths/ABDSynths-releases';
const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MANIFESTS_DIR = path.join(ROOT_DIR, 'manifests');
const IGNORED_FILES = new Set(['catalog.json', 'catalog_full.json', 'schema.json', 'abdpluginmanager.json']);

async function fetchReleaseTags() {
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';
  if (token || process.env.CI) {
    const tags = new Set();
    let page = 1;
    while (true) {
      const headers = { 'Accept': 'application/vnd.github+json', 'User-Agent': 'abdsynths-validate-catalog' };
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`https://api.github.com/repos/${REPO_SLUG}/releases?per_page=100&page=${page}`, { headers });
      if (!res.ok) throw new Error(`GitHub API error ${res.status}: ${await res.text()}`);
      const list = await res.json();
      if (!Array.isArray(list) || list.length === 0) break;
      for (const r of list) if (r?.tag_name) tags.add(r.tag_name);
      if (list.length < 100) break;
      page += 1;
    }
    return tags;
  }
  const raw = execFileSync('gh', ['release', 'list', '--repo', REPO_SLUG, '--limit', '200', '--json', 'tagName'], { encoding: 'utf8' });
  return new Set(JSON.parse(raw).map((r) => r.tagName).filter(Boolean));
}

function hasAnyAsset(manifest) {
  const a = manifest?.assets || {};
  return Boolean(String(a.windows || '').trim() || String(a.macos || '').trim() || String(a.linux || '').trim());
}

async function main() {
  const errors = [];
  const warnings = [];
  const catalogPath = path.join(MANIFESTS_DIR, 'catalog.json');
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  const products = catalog.products || {};
  const releaseTags = await fetchReleaseTags();

  for (const [id, entry] of Object.entries(products)) {
    const manRel = entry?.manifest || `manifests/${id}.json`;
    const manPath = path.join(ROOT_DIR, manRel);
    if (!fs.existsSync(manPath)) {
      errors.push(`[catalog:${id}] Falta el manifiesto ${manRel}`);
      continue;
    }
    const man = JSON.parse(fs.readFileSync(manPath, 'utf8'));
    if (man.version !== entry.latestVersion) {
      errors.push(`[catalog:${id}] version mismatch: catalog=${entry.latestVersion} vs manifest=${man.version}`);
    }
    if (!hasAnyAsset(man)) {
      errors.push(`[catalog:${id}] Sin ningún asset publicado en ${manRel} (windows/macos/linux vacíos)`);
    } else {
      const missingOs = ['windows', 'macos', 'linux'].filter((k) => !String(man.assets?.[k] || '').trim());
      if (missingOs.length > 0) warnings.push(`[catalog:${id}] Falta asset(s): ${missingOs.join(', ')}`);
    }
    const expectedTag = entry.tag || `${id}-v${entry.latestVersion}`;
    if (!releaseTags.has(expectedTag)) {
      errors.push(`[catalog:${id}] Falta la GitHub Release '${expectedTag}' en ${REPO_SLUG}`);
    }
  }

  for (const file of fs.readdirSync(MANIFESTS_DIR)) {
    if (!file.endsWith('.json') || IGNORED_FILES.has(file)) continue;
    const id = file.replace(/\.json$/, '');
    const man = JSON.parse(fs.readFileSync(path.join(MANIFESTS_DIR, file), 'utf8'));
    if (hasAnyAsset(man) && !products[id]) {
      errors.push(`[manifest:${id}] Tiene assets publicados pero falta en catalog.products`);
    }
  }

  for (const w of warnings) console.warn(w);
  if (errors.length > 0) {
    for (const e of errors) console.error(`ERROR: ${e}`);
    console.error(`[validate-catalog] FAILED (${errors.length} error(es), ${warnings.length} aviso(s))`);
    process.exit(1);
  }
  console.log(`[validate-catalog] OK (${Object.keys(products).length} productos validados, ${warnings.length} aviso(s))`);
}

main().catch((err) => {
  console.error('[validate-catalog] FATAL:', err?.message || err);
  process.exit(1);
});
