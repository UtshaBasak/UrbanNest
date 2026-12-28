# UrbanNest

<!-- Build and security -->
[![CI](https://github.com/UtshaBasak/UrbanNest/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/UtshaBasak/UrbanNest/actions/workflows/ci.yml)
[![CodeQL](https://github.com/UtshaBasak/UrbanNest/actions/workflows/github-code-scanning/codeql/badge.svg?branch=main)](https://github.com/UtshaBasak/UrbanNest/actions/workflows/github-code-scanning/codeql)
[![Lint](https://github.com/UtshaBasak/UrbanNest/actions/workflows/lint.yml/badge.svg?branch=main)](https://github.com/UtshaBasak/UrbanNest/actions/workflows/lint.yml)
[![Quality gate](https://sonarcloud.io/api/project_badges/measure?project=UtshaBasak_UrbanNest&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=UtshaBasak_UrbanNest)
[![Dependabot](https://img.shields.io/badge/Dependabot-enabled-025E8C?logo=dependabot&logoColor=white)](.github/dependabot.yml)

<!-- Package -->
[![Node](https://img.shields.io/badge/node-22.13%2B%20%7C%2024%20LTS-339933?logo=nodedotjs&logoColor=white)](.nvmrc)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)](https://expressjs.com)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%209-47A248?logo=mongodb&logoColor=white)](https://mongoosejs.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

<!-- Tooling and conventions -->
[![Cloudinary](https://img.shields.io/badge/photos-Cloudinary-3448C5?logo=cloudinary&logoColor=white)](https://cloudinary.com)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![TanStack Query](https://img.shields.io/badge/TanStack%20Query-5-FF4154?logo=reactquery&logoColor=white)](https://tanstack.com/query)
[![Tested with Vitest](https://img.shields.io/badge/tested%20with-Vitest-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev)
[![Code style: Prettier](https://img.shields.io/badge/code%20style-Prettier-F7B93E?logo=prettier&logoColor=black)](.prettierrc.json)
[![Conventional Commits](https://img.shields.io/badge/Conventional%20Commits-1.0.0-FE5196?logo=conventionalcommits&logoColor=white)](https://www.conventionalcommits.org)
[![Contributor Covenant](https://img.shields.io/badge/Contributor%20Covenant-2.1-4baaaa.svg)](CODE_OF_CONDUCT.md)

<!-- Repository -->
[![Last commit](https://img.shields.io/github/last-commit/UtshaBasak/UrbanNest)](https://github.com/UtshaBasak/UrbanNest/commits/main)
[![Issues](https://img.shields.io/github/issues/UtshaBasak/UrbanNest)](https://github.com/UtshaBasak/UrbanNest/issues)
[![Pull requests](https://img.shields.io/github/issues-pr/UtshaBasak/UrbanNest)](https://github.com/UtshaBasak/UrbanNest/pulls)
[![Wiki](https://img.shields.io/badge/docs-wiki-0b7285?logo=github)](https://github.com/UtshaBasak/UrbanNest/wiki)

**Rent homes, shops, offices and land in Bangladesh straight from the people who own them.**

UrbanNest is a website for tenants and owners. Owners list a place and choose who stays, tenants
search, compare and ask to book, and both sides rate each other afterwards. It is built with React,
Express and MongoDB in plain JavaScript, and you may use, change and share it under the MIT licence.

> **Status: rebuilt, not yet deployed.** Everything described here works and is tested. A live site
> on Render is the next step. See the [changelog](CHANGELOG.md) and the
> [roadmap](https://github.com/UtshaBasak/UrbanNest/issues?q=is%3Aissue+label%3Aroadmap).

![The UrbanNest home page, with a search for area, type and rent](docs/images/home.jpg)

## Quick start

Try the whole site with demo data. You need [Node.js](https://nodejs.org) 22.13 or newer, and no
database or settings.

```bash
git clone https://github.com/UtshaBasak/UrbanNest.git
cd UrbanNest
npm run install:all
npm run demo
```

Open <http://localhost:5173>. The terminal prints three accounts and a phrase to sign in with:

```text
Sign in as admin@example.com, owner@example.com, tenant@example.com
with: nest-<a new phrase each time>
```

The demo keeps its data in memory and forgets it when it stops. The first run downloads MongoDB,
which takes a few minutes.

## Contents

- [What it does](#what-it-does)
- [Screenshots](#screenshots)
- [Install](#install)
- [Configuration](#configuration)
- [Commands](#commands)
- [How it works](#how-it-works)
- [Privacy and safety](#privacy-and-safety)
- [Documentation](#documentation)
- [Limitations](#limitations)
- [Roadmap](#roadmap)
- [Development](#development)
- [Security](#security)
- [License](#license)

## What it does

### For tenants

- Search by area, title or ID, with filters for type, rent, bedrooms and status. A search lives in
  the address, so it can be shared.
- See the total for your dates before you ask, and which dates are already taken
- Compare two homes side by side, save homes and owners, and find what you saw recently
- Follow each request, cancel it, or ask to leave early
- Review a home once your stay has started, and rate its owner

### For owners

- List a place with up to ten photos, amenities and a map link. Photos are made smaller in the
  browser before they are sent.
- Approve or decline requests, with a reason. Two approved stays can never overlap.
- Decide when an early leave takes effect: at once, at the end of this month or the next, or on the
  agreed date
- See how other owners rated a tenant, and rate them yourself

### For administrators

- Activity over six months, bookings by status, and what is waiting
- Search members, listings and reviews; turn accounts off and on; remove what breaks the rules

### For everyone

- Notifications about bookings, reviews and leave requests
- Light and dark, following the device or chosen by hand
- Pages that work on a phone, with a keyboard and with a screen reader

## Screenshots

| Listing, dark | On a phone |
| :---: | :---: |
| ![A listing with its photos, in dark colours](docs/images/listing-dark.jpg) | ![The same listing on a phone](docs/images/phone.jpg) |

![An owner's dashboard with a booking request waiting for an answer](docs/images/dashboard.jpg)

The pictures are illustrations from the demo data, and the people in it are made up.

## Install

### With Node.js

You also need a MongoDB database. A free [Atlas](https://www.mongodb.com/atlas) cluster works well,
and supports the transactions that keep deletions complete.

```bash
npm run install:all
cp backend/.env.example backend/.env   # then set MONGO_URI and JWT_SECRET
npm run dev
```

The site is at <http://localhost:5173> and the API at <http://localhost:5000/api>.

To create the administrator, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `backend/.env` and run
`npm run create-admin`. If the address already has an account, the script stops; add
`-- --force-promote` to turn that account into the administrator and reset its password.

### With Docker

```bash
JWT_SECRET=$(openssl rand -hex 48) docker compose up --build
```

This starts the site and a MongoDB of its own at <http://localhost:5000>.

## Configuration

Settings go in `backend/.env`. [`backend/.env.example`](backend/.env.example) explains each one.

| Variable | Needed | Default | What it is |
| --- | --- | --- | --- |
| `MONGO_URI` | yes | | MongoDB connection string, with the database name |
| `JWT_SECRET` | yes | | Long random text that signs the sign-in cookies |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | for a live site | | Where photos are stored. Without them they stay in the database. |
| `PORT` | | `5000` | Port of the API |
| `NODE_ENV` | | `development` | `production` turns on HTTPS-only cookies and origin checks |
| `LOG_LEVEL` | | `info` | `fatal`, `error`, `warn`, `info` or `debug` |
| `SITE_URL` | | Render's address | Public address, for the sitemap |
| `CLIENT_URL` | | | Other sites that may call the API, separated by commas |
| `COOKIE_SAME_SITE` | | `strict` | `none` when the site and the API are on different domains |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_PHONE` | | | Used only by `npm run create-admin` |

The site itself needs no settings. [`frontend/.env.example`](frontend/.env.example) lists the
optional ones.

## Commands

Run these in the project folder.

| Command | What it does |
| --- | --- |
| `npm run install:all` | Installs the packages of the project, the API and the site |
| `npm run demo` | Runs everything with a temporary database and demo data |
| `npm run dev` | Runs the API and the site, and reloads on changes |
| `npm run build` | Builds the site into `frontend/dist` |
| `npm start` | Runs the API, which also serves the built site |
| `npm run seed` | Fills an empty database with demo data; refuses one in use, and production |
| `npm run create-admin` | Creates the administrator |
| `npm run migrate:images` | Moves photos from the database to Cloudinary; add `-- --dry-run` to only count them |
| `npm test` | Runs all tests |
| `npm run lint` | Runs ESLint |
| `npm run format` | Formats the code; `format:check` only checks |

## How it works

```text
 Browser                    Node.js                               MongoDB
┌────────────────┐  /api   ┌─────────────────────────────────┐   ┌──────────┐
│ React site     │ ──────► │ Express API                     │ ─►│ Atlas or │
│ TanStack Query │ ◄────── │ rules, sessions, photos, limits │ ◄─│ your own │
└────────────────┘         │ also serves the built site      │   └──────────┘
                           └─────────────────────────────────┘
```

One server answers for both the site and the API, so the sign-in cookie stays first-party. Photos
are stored on [Cloudinary](https://cloudinary.com), which sends each visitor a fitting size. Every
few minutes the server completes the stays that have ended and frees their homes.

| Folder | What is in it |
| --- | --- |
| [`backend/`](backend) | The API: `routes`, `controllers`, `models`, `middleware`, `utils`, `scripts`, `tests` |
| [`frontend/`](frontend) | The site: `src/pages`, `src/components`, `src/api`, `src/hooks`, `src/utils` |
| [`docs/`](docs) | Architecture, API reference and deployment |

## Privacy and safety

- A tenant's email and phone are visible to the tenant, to administrators, and to an owner they have
  finished a stay with. An owner's are part of their listings.
- Passwords are stored as bcrypt hashes. Changing one signs out every other device.
- Sign-in uses an HTTP-only cookie, every change needs a CSRF token, and sign-in attempts are limited.
- Photos are kept by Cloudinary and deleted there with the listing or account they belong to.
- There are no trackers, no analytics and no advertising.
- Deleting an account removes its listings, bookings, reviews and ratings with it.

## Documentation

- [Wiki](https://github.com/UtshaBasak/UrbanNest/wiki): guides for tenants, owners and administrators
- [Architecture](docs/ARCHITECTURE.md): how the parts fit, and the rules behind bookings
- [API reference](docs/API.md): every endpoint
- [Deployment](docs/DEPLOYMENT.md): Render and MongoDB Atlas, step by step

## Limitations

- UrbanNest takes no payments. Rent and deposits are arranged between the two people.
- It sends no email: there is no address check at sign-up, and no reset for a forgotten password.
- Without Cloudinary, photos are stored in the database, which fills up a free Atlas cluster
  (512 MB) after a few hundred listings.
- The check against overlapping stays works within one server process. Running several copies side by
  side would need a lock in the database.
- The site is in English only.

## Roadmap

Planned upgrades are [issues with the roadmap label](https://github.com/UtshaBasak/UrbanNest/issues?q=is%3Aissue+label%3Aroadmap).
Suggest one of your own in [Ideas](https://github.com/UtshaBasak/UrbanNest/discussions/categories/ideas).

## Development

[CONTRIBUTING.md](CONTRIBUTING.md) explains the set-up, the code style and how to open a pull
request. Everyone taking part follows the [code of conduct](CODE_OF_CONDUCT.md).

```bash
npm run format:check && npm run lint && npm test && npm run build
```

## Security

Please report problems privately, as [SECURITY.md](SECURITY.md) describes.

## License

[MIT](LICENSE) © Utsha Basak
