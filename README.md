# CoFree ☕

**Saving the world one cup of coffee at a time.**

CoFree is a neighborhood coffee-sharing app by Jesus Rodriguez. Home baristas can post a free cup, browse community drinks, save favorites, view recipes, and request a cup. Version 2 is a fresh, responsive full-stack implementation of the original app.

## Run locally

Requirements: Node.js 24.15 or later (includes SQLite).

```bash
npm install
npm start
```

Open http://localhost:8080. Choose **Try as guest** to explore the app immediately, or create a local account. The six example offers are fictional; there is no real pickup or contact information in the demo.

```bash
npm test
npm audit
```

## Features

- Search, filter, and sort the community board.
- Guest sessions or local email/password accounts.
- Post a drink with a cup count, neighborhood, pickup window, ingredients and instructions.
- Save offers, request/cancel a cup, and manage your own offers.
- SQLite persistence with parameterized queries and foreign keys.
- Responsive UI, keyboard-accessible controls, and clear availability indicators.

## Architecture

`v2/server.mjs`: dependency-free Node HTTP server and JSON API.
`v2/store.mjs`: SQLite schema, seed examples, credential hashing and input validation.
`v2/public/`: HTML, CSS and browser JavaScript.
`v2/test/`: integration and authorization tests.

By default the server listens only on 127.0.0.1. It creates an ignored database at `v2/data/cofree.sqlite`. Set `PORT`, `HOST`, or `DB_PATH` as needed. For a TLS deployment, set `NODE_ENV=production` and `APP_ORIGIN` to the canonical HTTPS origin; production cookies are Secure. Do not deploy the portfolio version as a real-world meetup service without moderation, privacy review, account recovery, spam prevention, backups and operational monitoring.

## Security design

Passwords use salted scrypt; session tokens are cryptographically random, stored only as hashes, and sent via HttpOnly SameSite cookies. Mutating routes check request origin, enforce JSON, apply rate limits, and require the offer owner for changes. Untrusted text is rendered via textContent. Requests are size-limited, and static routes serve only allowlisted files. No third-party npm runtime dependencies.

## Original project

The original Express/MongoDB/Cloudinary source is retained in the root folders for historical reference. The root package now runs v2, and the retired legacy code is not installed or started. Existing accounts, uploads, and historical MongoDB records are **not migrated**. The publicly documented sample login has been removed; if it was ever a real credential, rotate it and revoke active sessions.
