---
title: Frontend configuration
description: Build settings of the Aplisay web app, the two ways to sign in, and what the app hides when the server lacks a feature.
audience: operator
status: current
---

# Frontend configuration

## Signing in

There are two ways to sign in. Both are in every build.

- **API key.** Enter the address of the API server and a key. On your own
  server the first key is `BOOTSTRAP_API_KEY` in its `.env` file. The app
  checks the key before it saves it. The key is kept in this browser until
  you log out.
- **Account.** An email and password form shows when the server has user
  accounts on. "Create account" makes an account that cannot be used until
  an admin of the server activates it and puts it in an organisation. Until
  then the person sees a waiting page, which opens the app by itself once
  the account is active.

## What the app hides

The app reads `features` from the server's `GET /api/health` and adapts.

| Server | The app |
|---|---|
| No user accounts | Hides the Users tab and the email form |
| No key for the AI builder's model | Disables "Build with AI" and says which variable the server needs |
| No SIP registration node | Hides the Registrations tab |

A server too old to report `features` gets everything shown.

The AI builder runs on the server. It sends what you type to the server's
model provider, and it reads the Aplisay docs from an MCP server. The server
settings are `SET_BUILDER_MODEL` and `SET_BUILDER_MCP_URL`.

## Build settings

All are optional. They are read when the app is built, from the environment
or a `.env` file. The published image, `ghcr.io/aplisay/frontend`, is built
with none of them.

| Variable | Use |
|---|---|
| `REACT_APP_BACKEND_SERVER` | Default address of the API server, for example `http://localhost:4000`. Without it the app uses the origin that serves the page. An address entered at sign-in replaces it in that browser |
| `REACT_APP_SOCIAL_LOGIN` | Social sign-in buttons to show, for example `google,github`. The server must have the provider set up |
| `REACT_APP_REQUIRE_EMAIL_VERIFICATION` | `true` sends an account with an unverified email to the verify page. Set it only when the server sends email |
| `REACT_APP_SIGNUP_ENABLED` | `NO` hides the create-account form. `/signup` then says new accounts are closed |
| `REACT_APP_SIGNUP_CLOSED_URL` | A page that says how to get access. Linked from `/signup` when the form is hidden |
| `REACT_APP_PRIVACY_URL` | Your terms or privacy policy. Linked under the create-account form |
| `REACT_APP_SIGNIN_NOTICE` | Text shown above the sign-in form, for example while users move to a new sign-in system. While it is set, a wrong password also suggests "Forgot your password?" |

## Run-time settings

| Variable | Where | Use |
|---|---|---|
| `API_UPSTREAM` | The container | `host:port` of the API server. Default `api:4000` |
| `DEV_API_SERVER` | `yarn start` | Address of the API server. Default `http://localhost:4000` |
