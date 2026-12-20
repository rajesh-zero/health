# Deploying Healthy on Hostinger Web Hosting

## 1. Prerequisites
- Hostinger plan with Node.js Web App support (Node.js 20+) and a MySQL / MariaDB database.
- Domain pointed to your Hostinger app with SSL enabled.

## 2. Database Setup
1. In **hPanel -> Databases -> Management**, create a new database and user.
2. Save the database name, username, password, and host (`127.0.0.1` or the host shown in hPanel).
3. Tables are created automatically on first startup when `AUTO_INIT_SCHEMA=true`. You can also import `database/schema.sql` directly via phpMyAdmin.

## 3. Package & Upload
Create a clean deployment archive with `package.json` directly at the root (no `node_modules`, `.env*`, `env.hostinger`, or `client/dist`):

```bash
npm run build:zip
```

(Or run `npm run package` if you only need `healthy-hostinger-deploy.zip` without building locally.)

Upload `healthy-hostinger-deploy.zip` via **hPanel -> Websites -> Node.js -> Upload files**.

## 4. Build & Startup Settings
- **Node.js version:** 20.x or newer
- **Entry file:** `server/src/server.js`
- **Build command:** `npm run build` (uses `--include=dev` so TypeScript and Vite install even when `NODE_ENV=production`)
- **Start command:** `npm start`

## 5. Environment Variables
Set these in hPanel:

```env
NODE_ENV=production
COOKIE_SECURE=true
ALLOW_REGISTRATION=true
JWT_SECRET=<generate-at-least-32-random-characters>
JWT_EXPIRES_IN=30d
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=<your-db-user>
DB_PASSWORD=<your-db-password>
DB_NAME=<your-db-name>
AUTO_INIT_SCHEMA=true
```

Generate a strong `JWT_SECRET` locally:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Set `ALLOW_REGISTRATION=false` after creating your account if you want the app to be private.

## 6. Verify Deployment
- Open `https://your-domain.com/api/health` and confirm `{ "status": "ok", "database": "connected" }`.
- Sign in, open **Shortcuts & API**, create a personal API key, and test your first iPhone Shortcut against `https://your-domain.com/api/v1/log`.
