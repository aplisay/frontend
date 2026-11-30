# Contributing

Thank you for looking. Bug reports, fixes and docs corrections are all
welcome, from companies and from individuals.

## Questions and support

- Open an issue with the "Question" template.
- Support is best effort. There is no promised response time.
- For a support agreement, or to have Aplisay run the platform for you,
  [contact Aplisay](https://aplisay.com/contact).

A fault in the API, a call or a phone number belongs to the server. Report
it at [aplisay/aplisay](https://github.com/aplisay/aplisay/issues).

## Security problems

Do not open a public issue. Follow [SECURITY.md](SECURITY.md).

## Reporting a bug

Use the "Bug report" template. A good report has:

- the version or commit of this app and of the server,
- how you run the app (container, `yarn start`, your own web server),
- the browser and its version,
- the steps, what you expected and what happened,
- any message in the browser console.

Remove API keys, passwords and real phone numbers first.

## Making a change

1. For anything larger than a small fix, open an issue first and say what you
   plan. It saves you work if the change does not fit.
2. Fork, and branch from `main`.
3. Set up and run the checks:

   ```shell
   yarn install
   yarn lint
   yarn test
   yarn build
   ```

4. Keep the pull request to one purpose. Small pull requests are reviewed
   sooner.
5. Open the pull request against `main` and fill in the template.

What we check in review:

- The checks above pass. They also run on every pull request, with a check
  that the container image serves the app (`scripts/check-container.sh`).
- Tests cover the change where it has logic to test.
- The app still works against a server that lacks a feature. See
  `src/lib/features.js`.
- Docs are updated when behaviour or a setting changes.
- No secrets, customer names or real phone numbers in code, tests or the
  pull request text.

## Docs

Write for someone who has not seen the code. Short sentences, British
spelling, and commands that can be pasted. If a doc gives a command, run it
before you send the change.

## Licence

By contributing you agree that your work is released under the MIT licence
in [LICENSE](LICENSE).
