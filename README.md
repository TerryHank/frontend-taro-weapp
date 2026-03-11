# Perler beads Frontend (Taro + React)

Path: `E:\workspace\Perler beads\frontend-taro-weapp`

## Targets

- WeChat Mini Program (`weapp`)
- H5 (web preview)

## Backend

Default backend endpoint strategy:

- WeApp: `https://beadcraft.cvalab.top`
- H5 dev: use `/api` proxy to `https://beadcraft.cvalab.top`

You can override with env var:

```bash
set TARO_APP_API_BASE=https://beadcraft.cvalab.top
```

## Install

```bash
cd E:\workspace\Perler beads\frontend-taro-weapp
npm install
```

## Run H5 (Recommended for preview)

1. Start backend service at `https://beadcraft.cvalab.top`
2. Start H5 dev server:

```bash
npm run dev:h5
```

3. Open browser:

`http://localhost:10086`

## Build H5 package

```bash
npm run build:h5
```

Generated package directory:

`E:\workspace\Perler beads\frontend-taro-weapp\dist-h5`

Entry file:

`E:\workspace\Perler beads\frontend-taro-weapp\dist-h5\index.html`

## Run built H5 package locally

```bash
cd E:\workspace\Perler beads\frontend-taro-weapp\dist-h5
python -m http.server 5173
```

Then open:

`http://localhost:5173`

Note: if you use this static mode, backend must handle CORS, or use reverse proxy so `/api` routes to backend.

## Mini Program

Build output goes to `dist-weapp`:

```bash
npm run build:weapp
```

Import this project in WeChat DevTools via `project.config.json`.
