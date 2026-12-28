# Contributing to UrbanNest

Thank you for wanting to help. Bug reports, ideas and pull requests are all welcome.

## Set up

```bash
git clone https://github.com/UtshaBasak/UrbanNest.git
cd UrbanNest
npm run install:all
npm run demo
```

`npm run demo` needs no database and no settings. To work with a database of your own, follow
[Install](README.md#install). Use Node 24, or 22.13 and newer; `nvm use` picks the right one.

## Make a change

1. Open an issue first for anything larger than a small fix, so nobody works in vain.
2. Branch from `main` with a short name, such as `fix/booking-dates`.
3. Write [Conventional Commits](https://www.conventionalcommits.org): `feat:`, `fix:`, `docs:`,
   `test:`, `refactor:`, `chore:` or `ci:`, with a message that says why.
4. Run the checks below, then open a pull request and fill in the template.

```bash
npm run format         # Prettier
npm run lint           # ESLint
npm test               # both test suites
npm run build          # the production site
```

CI runs the same checks. If you like them before every commit, install
[pre-commit](https://pre-commit.com) and run `pre-commit install`.

## How the code is written

### Everywhere

- JavaScript with ES modules. No TypeScript.
- Prettier decides the formatting.
- Comments explain why, not what.
- A new behaviour comes with a test. A fixed bug comes with a test that failed before.
- Text that people see goes through `t()` and gets a Bangla entry in `i18n/bn.js`. A test names the ones
  that are missing.

### API (`backend/`)

- A route lists who may call it and what it accepts; the controller does the work.
- Throw an error from `utils/httpError.js` to refuse something. Express passes it to the one error
  handler in `app.js`, so controllers need no `try`.
- Take the person from `req.user`, never from the body or the address.
- Never put a value from a request into a query as it is: use `requireId`, `pickFilter`, `toNumber`
  or `toSearchRegex`.
- Send people and listings through `presentUser` and `presentProperty`. They leave out private
  fields and turn stored photos into addresses.
- Tests get a database of their own in memory. They never read `.env` or touch the network.

### Site (`frontend/`)

- Requests live in `src/api/queries.js`, and pages use the hooks from there.
- Colours come from the names in `src/index.css`, which change by themselves in dark mode.
- Use the components in `src/components/ui`. Dialogs use `Dialog` or `useConfirm`, never `alert`.
- Every control has a name that a screen reader can say, and works with a keyboard.
- Look at a changed page at phone width, in light and in dark.

## Report a problem

- **A bug:** [open an issue](https://github.com/UtshaBasak/UrbanNest/issues/new/choose).
- **An idea:** [start a discussion](https://github.com/UtshaBasak/UrbanNest/discussions/categories/ideas).
- **A security problem:** report it privately, as [SECURITY.md](SECURITY.md) describes.

By taking part you agree to follow the [code of conduct](CODE_OF_CONDUCT.md).
