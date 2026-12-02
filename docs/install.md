---
title: Install the frontend
description: Run the Aplisay web app as a container or from source, against an Aplisay server.
audience: operator
status: current
---

# Install the frontend

The app needs an Aplisay server. If you do not have one, follow the server's
[local quickstart](https://github.com/aplisay/aplisay/blob/main/docs/self-hosting/quickstart-local.md)
first. It ends with a server on `http://localhost:4000` and an API key.

A current server bundle already runs this app, as its `frontend` service on
port 8080, from the prebuilt image. Read on if you want your own build, a
server that is not in that bundle, or a public host.

## As a container

```shell
docker build -t aplisay-frontend .
docker run -d --network aplisay_default -p 127.0.0.1:8080:8080 aplisay-frontend
```

Open <http://localhost:8080>.

`API_UPSTREAM` is the `host:port` of the API server as the container sees it.
The default is `api:4000`, which fits a container on the network of the
server's compose bundle. That network is `aplisay_default`.

The server's compose bundle uses port 8080. Free it first with
`docker compose stop frontend` in the server's folder, or publish your
container on another port. An older bundle runs a test page there: stop it
with `docker compose stop ui`. If the server has user accounts, the address people open the
app at must be in the server's `BETTER_AUTH_TRUSTED_ORIGINS`.
`scripts/compose-setup.sh --accounts` puts `http://localhost:8080` there.

For a server that is not in that compose bundle, set `API_UPSTREAM`:

```shell
docker run -d -p 127.0.0.1:8080:8080 \
  --add-host=host.docker.internal:host-gateway \
  -e API_UPSTREAM=host.docker.internal:4000 aplisay-frontend
```

`--add-host` is needed on Linux, where `host.docker.internal` does not exist
by default. nginx does not start if `API_UPSTREAM` does not resolve. On Linux
the container cannot reach a port that the host binds only to `127.0.0.1`.

The container serves the app on port 8080. It passes these paths to the API
server, so the browser talks to one origin:

| Path | What |
|---|---|
| `/api/` | The REST API and the sign-in routes |
| `/progress/` | Call progress websockets |
| `/chat/` | Text chat websockets |

Because of that, the API server needs no CORS setting for the app.

### Prebuilt image

Each tagged version is also published as
`ghcr.io/aplisay/frontend:<version>`, for amd64 and arm64. Use it in place
of `aplisay-frontend` in the commands above, with no `docker build`. It is
built with no build settings, so it has no social sign-in buttons and no
sign-in notice. For those, build the image yourself. See
[configuration.md](configuration.md#build-settings).

## From source

You need Node 22.22 or later, or 24.15 or later. Node 23 does not work. Use
yarn 1.

```shell
yarn install
yarn start        # http://localhost:3000
```

`yarn start` passes the same three paths to `http://localhost:4000`. Set
`DEV_API_SERVER` to use another server:

```shell
DEV_API_SERVER=https://aplisay.example.com yarn start
```

To make static files for your own web server:

```shell
yarn build        # writes build/
```

Your web server must then do what the container's nginx does. Copy
`deploy/nginx/default.conf.template`. Two things are easy to miss:

- Unknown paths must answer with `index.html`, because the app has its own
  routes.
- The exact path `/api` is a page of the app (the API reference). Only
  `/api/` and below go to the API server.

## On a public host

- Put TLS in front of the container. It speaks plain HTTP.
- If the server has user accounts, set `BETTER_AUTH_TRUSTED_ORIGINS` and
  `WAITLIST_CALLBACK_URL` on the server to the address people open the app
  at. See the server's
  [user accounts guide](https://github.com/aplisay/aplisay/blob/main/docs/self-hosting/user-accounts.md).
- An API key typed into the app is kept in that browser's local storage
  until the person logs out. Use accounts on shared computers.

## App and server on different origins

This works, but needs more care. Build the app with
`REACT_APP_BACKEND_SERVER` set to the server's address, or let people type
the address at sign-in. Add the app's origin to `CORS_ORIGINS` on the server.
