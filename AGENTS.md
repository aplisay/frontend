# AGENTS.md

Guidance for AI coding assistants working in this repository. Humans can read
it too.

## What this is

The web app for an [Aplisay](https://github.com/aplisay/aplisay) server: build voice AI agents, deploy
them, and observe calls. React 18, Vite, MUI Joy with some MUI Material.
JavaScript, not TypeScript. It talks only to the Aplisay REST API and its
websockets.

## If you are helping someone run it

Follow [docs/install.md](docs/install.md). The short form:

```shell
docker build -t aplisay-frontend .
docker run -d --network aplisay_default -p 127.0.0.1:8080:8080 aplisay-frontend
```

Rules that save time:

- A current server compose bundle already runs this app as its `frontend`
  service on port 8080. Check `docker compose ps` in the server's folder
  before you build anything.
- The command above joins the network of the server's compose bundle. Free
  port 8080 first: `docker compose stop frontend` (`stop ui` on an older
  bundle, which runs a test page there).
- The app needs a running Aplisay server. Check the server first:
  `curl http://localhost:4000/api/health`.
- Sign in with an API key. On a self-hosted server the first key is
  `BOOTSTRAP_API_KEY` in the server's `.env`. Never print that file.
- A missing tab or a disabled "Build with AI" button is the server lacking a
  feature, not a fault here. The `features` block of `/api/health` says
  which. See [docs/configuration.md](docs/configuration.md).
- Use Node 22.22 or later, or 24.15 or later. Node 23 does not work.

## If you are changing the code

```shell
yarn install
yarn start        # http://localhost:3000, API passed to http://localhost:4000
```

Checks to run before you say a change is done:

| Changed | Run |
|---|---|
| Anything in `src/` | `yarn lint`, `yarn test` and `yarn build` |
| `Dockerfile` or `deploy/nginx/` | `docker build -t aplisay-frontend .` then `scripts/check-container.sh` |
| A build setting | Update `docs/configuration.md` |

Rules:

- A file that holds JSX has the extension `.jsx`. Vite does not parse JSX in
  `.js` files.
- Do not add `"type": "module"` to `package.json`. It makes Vite give a
  default import of a CommonJS package (every MUI icon) the whole module, and
  the app fails to render. The Vite config is `.mjs` for this reason.
- Read build settings from `import.meta.env`, not `process.env`.
- Get the server address from `src/lib/backend.js`. Do not read
  `REACT_APP_BACKEND_SERVER` elsewhere, and do not build websocket URLs by
  hand: use `socketUrl()`.
- Send API requests through `api` in `src/lib/client.js`. It adds the address
  and the sign-in token.
- Gate anything that needs an optional server feature on
  `src/lib/features.js`. Treat a feature the server does not report as on.
- The exact path `/api` is a page of this app. `/api/` and below belong to
  the server. Keep both working in `deploy/nginx/default.conf.template`.
- Tests are Vitest with Testing Library. Use `vi`, not `jest`.
- British spelling in docs and user-facing text.

## Layout

| Path | What |
|---|---|
| `index.html`, `src/index.jsx`, `src/App.jsx` | Entry, routes and the tab bar |
| `src/components/pages/` | One file per tab and per sign-in page |
| `src/components/sets/` | The Build tab: graph, agent editor, AI builder, test drawers |
| `src/components/functions/` | Tool, API key and MCP server editing, OpenAPI import |
| `src/components/registrations/` | SIP trace viewer |
| `src/api/` | Calls to the server, grouped by resource. `auth.jsx` holds the sign-in state (`useAuth()`), `auth-actions.js` signs in and out |
| `src/lib/` | Server address, API client, API key storage, better-auth client, features |
| `deploy/nginx/` | The container's web server config |
| `docs/` | Documentation |
