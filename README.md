# ABDSynths Releases

Repositorio público centralizado de **releases binarias, páginas de descarga y manifiestos de actualización** para toda la suite de sintetizadores y herramientas **ABDSynths**.

Este diseño permite mantener los repositorios de código fuente independientes mientras los plugins (`ABDShared::AutoUpdater` en C++, `AboutDialog` en WebUI y `ABDPluginManager`) consultan su última versión desde un único punto público sin consumir cuotas de la API de GitHub.

## Flujo de publicación (CI y local)

- **Quién publica:** el workflow reusable [`ABDShared/.github/workflows/reusable-synth-release.yml`](https://github.com/ABDSynths/ABDShared/blob/main/.github/workflows/reusable-synth-release.yml) invocado por cada producto al crear un tag `v*` o mediante `workflow_dispatch` (autenticado con el secret `ABDSYNTHS_RELEASE_TOKEN`), o bien ejecución manual en local con `gh` autenticado.
- **Publicación independiente por SO:** `build-windows`, `build-macos` y `build-linux` compilan en paralelo y cada job `publish-<os>` publica su plataforma en cuanto termina sin esperar ni quedar bloqueado si otro SO falla.
- **Script principal (`scripts/publish-release.mjs`):**
  - Crea o actualiza la GitHub Release `<productId>-v<semver>` subiendo los ZIPs pasados (`--win`, `--mac`, `--linux`, `--banks`) y `SHA256SUMS.txt` con `gh release upload ... --clobber`.
  - Si ya existe una publicación previa para la **misma versión y canal** (publicación parcial por SO), fusiona `assets` y `sha256` conservando las URLs y hashes de los demás SO y regenerando `SHA256SUMS.txt` con todos los binarios presentes.
  - Reintenta automáticamente el `git push origin main` (`fetch` + `reset --hard` + re-aplicación del manifiesto) si otro job `publish-<os>` acaba de pushear en paralelo.
- **Generación de catálogo y fichas (`scripts/build-pages.mjs`):** `publish-release.mjs` actualiza `manifests/<productId>.json` y `manifests/catalog.json`, y ejecuta `buildProductPages()` para regenerar `manifests/catalog_full.json` y `<productId>/index.html` (GitHub Pages).

## Canales (`prod`, `beta`, `alpha`)

- **Inferencia automática por SemVer** (si no se pasa `--channel`):
  - `X.Y.Z-alpha*` → `alpha` (`prerelease: true`)
  - `X.Y.Z-beta*`, `X.Y.Z-rc*` o `--prerelease` → `beta` (`prerelease: true`)
  - `X.Y.Z` → `prod` (`prerelease: false`)
- Cada canal se registra en `manifests/<productId>.json` bajo `channels.<canal>` y en `manifests/catalog.json`. El nivel raíz del manifest refleja siempre `prod` si existe (o el canal publicado si aún no hay `prod`).

## URLs de manifiesto

Cada producto tiene un JSON estático con el identificador en minúsculas:

```text
https://raw.githubusercontent.com/ABDSynths/ABDSynths-releases/main/manifests/<productId>.json
```

Catálogos globales:
- `manifests/catalog.json` — índice ligero de productos, canales y `latestVersion`.
- `manifests/catalog_full.json` — catálogo agregado con los manifiestos completos y metadata de `ABDPluginManager`.

## Convención de tags y assets

- **Tag Git / Release GitHub:** `<productId>-v<semver>` (por ejemplo `abdmodular-v0.1.0`, `abdrsys1m-v0.1.1`, `abdeep-v1.1.0-beta.1`).
- **Archivos adjuntos:** `<productId>-<semver>-<os>.zip` (p. ej. `abdrsys1m-0.1.1-windows.zip`, `abdrsys1m-0.1.1-macos.zip`, `abdrsys1m-0.1.1-linux.zip`) más `SHA256SUMS.txt`.

## Publicar una nueva release manualmente

Desde la raíz del repositorio (requiere Node.js 18+ y `gh` autenticado):

```bash
node scripts/publish-release.mjs \
  --product abdmodular \
  --app "ABDAXModular" \
  --version 0.2.0 \
  --channel prod \
  --notes "Novedades de la versión" \
  --win path/al/instalador-win.zip \
  --mac path/al/instalador-mac.zip \
  --linux path/al/instalador-linux.zip
```

Opciones útiles:
- `--channel <prod|beta|alpha>`: fuerza el canal explícitamente.
- `--prerelease`: marca la release y el manifest con `"prerelease": true` (solo visible para usuarios con `allowPrerelease = true`).
- `--notes-file <ruta>`: lee `releaseNotes` desde un archivo Markdown/texto.
- `--no-push`: actualiza manifiestos y páginas creando commit local sin hacer `git push`.
- `--dry-run`: simula la operación sin crear release en GitHub ni escribir archivos.

Documentación completa de integración en [`ABDShared/Docs/integration/AUTO_UPDATER_RELEASES.md`](https://github.com/ABDSynths/ABDShared).
