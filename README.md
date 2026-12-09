# ABDSynths Releases

Repositorio público centralizado de **releases binarias y manifiestos de actualización** para toda la suite de sintetizadores y herramientas **ABDSynths**.

Este diseño permite mantener los repositorios de código fuente como privados mientras todos los plugins (`ABDShared::AutoUpdater` en C++ y `AboutDialog` en WebUI) consultan su última versión desde un único punto público sin consumir cuotas de la API de GitHub.

## URLs de manifiesto

Cada producto tiene un JSON estático con el identificador en minúsculas:

```text
https://raw.githubusercontent.com/ajabadia/ABDSynths-releases/main/manifests/<productId>.json
```

Ejemplo activo de verificación:

- **ABDAXModular** (`abdmodular`): `https://raw.githubusercontent.com/ajabadia/ABDSynths-releases/main/manifests/abdmodular.json`

## Convención de tags y assets

- **Tag Git / Release GitHub:** `<productId>-v<semver>` (por ejemplo `abdmodular-v0.1.0`, `abdcz101-v1.2.0`, `abdeep-v1.1.0-beta.1`).
- **Archivos adjuntos:** pueden incluir la versión en el nombre (`ABDAXModular-0.1.0-win64.zip`, etc.) porque el manifest apunta a la URL exacta de descarga de cada plataforma (`windows`, `macos`, `linux`), además de `SHA256SUMS.txt` opcional.

## Publicar una nueva release

Desde la raíz del repositorio (requiere Node.js 18+ y `gh` autenticado):

```bash
node scripts/publish-release.mjs \
  --product abdmodular \
  --app "ABDAXModular" \
  --version 0.2.0 \
  --notes "Novedades de la versión" \
  --win path/al/instalador-win.zip \
  --mac path/al/instalador-mac.dmg
```

Opciones útiles:
- `--prerelease`: marca la release y el manifest con `"prerelease": true` (solo visible para usuarios con `allowPrerelease = true`).
- `--notes-file <ruta>`: lee `releaseNotes` desde un archivo Markdown/texto.
- `--no-push`: actualiza archivos y commit en local sin hacer `git push`.
- `--dry-run`: simula todo sin crear la release en GitHub ni escribir archivos.

Documentación completa de integración en [`ABDShared/Docs/integration/AUTO_UPDATER_RELEASES.md`](https://github.com/ajabadia/ABDShared).
