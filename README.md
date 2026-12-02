# Aplisay frontend

A web app for an [Aplisay](https://github.com/aplisay/aplisay) server. Use it to build voice AI agents,
put them on phone numbers or in a browser, and see what happened on each
call.

It is a React app built with Vite. It talks only to the Aplisay REST API, so
it works with any Aplisay server you can reach: one on your laptop, or one
you host.

## What it does

| Tab | Use |
|---|---|
| Build | Agent teams as a graph. Make a team and add agents from a form, or let the AI builder write a team from a description. Edit each agent's prompt, model, voice and tools |
| Deploy | Put an agent on a phone number, a SIP registration or a WebRTC room. Talk to it in the browser |
| Observe | Calls, with transcript, logs and recording |
| Numbering | Trunks and phone numbers |
| Registrations | SIP registrations to a PBX or carrier, with trace and probe |
| Users | Accounts and organisations, for an admin |

The app hides what the server cannot do. See
[docs/configuration.md](docs/configuration.md).

## Quick start

You need a running Aplisay server and an API key. The server's
[local quickstart](https://github.com/aplisay/aplisay/blob/main/docs/self-hosting/quickstart-local.md)
gives you both in a few minutes.

A current server bundle already runs this app, as its `frontend` service on
port 8080. If yours does, open <http://localhost:8080> and skip the commands
below. They are for running your own build.

```shell
docker build -t aplisay-frontend .
docker run -d --network aplisay_default -p 127.0.0.1:8080:8080 aplisay-frontend
```

This joins the server's compose network (`aplisay_default`) and reaches the
API as `api:4000`. Port 8080 is in use by the bundle, so free it first: run
`docker compose stop frontend` in the server's folder (`stop ui` on an older
bundle, which runs a test page there).

Open <http://localhost:8080>, and sign in with the API key. On your own
server the first key is `BOOTSTRAP_API_KEY` in its `.env` file.

To work on the code instead:

```shell
yarn install
yarn start        # http://localhost:3000, with the API at http://localhost:4000
```

## Docs

| Page | Read it when |
|---|---|
| [docs/install.md](docs/install.md) | You want to run it: container, from source, behind TLS |
| [docs/configuration.md](docs/configuration.md) | You want to know the settings, the two ways to sign in, and what the app hides |
| [CONTRIBUTING.md](CONTRIBUTING.md) | You want to report a bug or send a change |
| [AGENTS.md](AGENTS.md) | You are an AI coding assistant working in this repo |

## Support

Support is best effort, through GitHub issues. For a support agreement, or
to have Aplisay run the platform for you,
[contact Aplisay](https://aplisay.com/contact).

## Licence

MIT. See [LICENSE](LICENSE).
