# CoFree ☕

**Saving the world one cup of coffee at a time.**

CoFree is a community coffee-sharing app where home baristas can practice their craft, discover drinks made by their neighbors, and share a free cup of coffee. Created by [Jesus Rodriguez](https://github.com/chufurd).

## Features

- Create an account and sign in.
- Explore drinks shared by home baristas.
- Post a drink with a photo, description, ingredients, and pickup information.
- Bookmark favorite drinks and manage your own posts.

## Tech stack

- **Frontend:** EJS, HTML, CSS, Bootstrap
- **Backend:** Node.js, Express
- **Database:** MongoDB and Mongoose
- **Authentication:** Passport.js, bcrypt password hashing, MongoDB-backed sessions
- **Images:** Local file storage by default, with optional Cloudinary integration

## Run locally

Requirements: Git, npm, and a supported Node.js release (22.12+; Node 24 LTS recommended).

```bash
git clone https://github.com/chufurd/coffeeApp.git
cd coffeeApp
npm ci
npm run local
```

Check `node -v` before running these commands. Node 16 and 18 are too old for the current dependencies. If you recently installed a newer Node release on Windows, close and reopen your terminal before retrying.

Open **http://localhost:5000** in your browser and choose **Sign up**. Use Cafe Menu to post your first drink, Explore to browse the feed, and Favorite Cafes to view bookmarks.

The first run downloads a MongoDB binary and starts a real local MongoDB process. No Atlas account, Cloudinary API key, Docker, or .env file is required. The app listens on loopback. Accounts, posts and photos are stored in the ignored `.local/` directory between runs. Press Ctrl+C to stop; you may need to sign in again after restarting.

Use fictional contact details when testing. This setup is for local development, not public deployment.

### Alternative: your own MongoDB (or Docker)

If the automatic MongoDB launch fails, use an existing MongoDB server or Docker Desktop:

```bash
docker compose up -d
cp config/.env.example config/.env
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

On Windows Command Prompt, use `copy config\.env.example config\.env` instead of `cp`; in PowerShell, use `Copy-Item config/.env.example config/.env`.

Paste the generated value into SESSION_SECRET in config/.env; leave IMAGE_STORAGE=local. Then:

```bash
npm start
```

The default DB_STRING is mongodb://127.0.0.1:27017/cofree. If you already have MongoDB, skip the Docker command and set your own connection string. Docker binds MongoDB to loopback and uses a named volume. Stop it with `docker compose down`.

### Optional Cloudinary

The original Cloudinary integration remains available. Set IMAGE_STORAGE=cloudinary, CLOUD_NAME, API_KEY, and API_SECRET in your own config/.env. Use npm start rather than npm run local. Never commit credentials or .env files.

## Validation and troubleshooting

```bash
npm test
npm audit
```

- **Port 5000 occupied:** run `PORT=5001 npm run local` in Bash, `set "PORT=5001" && npm run local` in Windows Command Prompt, or `$env:PORT=5001; npm run local` in PowerShell. Open http://localhost:5001.
- **MongoDB fails to start:** check OS/CPU compatibility, local permissions, and download access. Try the manual MongoDB/Docker option above.
- **Upload fails:** select a JPEG or PNG under 5 MB.
- **Empty feed:** a fresh database starts without drinks; create an account and add a drink.

## Project structure

```text
config/       Database and Passport configuration
controllers/  Authentication and drink logic
middleware/   Auth, image uploads and storage
models/       MongoDB schemas
public/       Original styles and images
routes/       Express routes
scripts/      Local MongoDB launcher
test/         HTTP smoke tests
views/        Original EJS templates
server.js
```

## Lessons learned

Building CoFree gave me hands-on practice with full-stack JavaScript, server-rendered pages, user authentication, MongoDB references, file uploads, and CRUD operations. The original design and architecture are preserved, with updated dependencies and an easier local development setup.

CoFree is a local-first portfolio project. Public deployment would require HTTPS, a secured database, abuse prevention and a privacy review.
