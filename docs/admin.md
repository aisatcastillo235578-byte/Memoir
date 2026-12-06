# Private administrator guide

Requires Node.js **24.13+** (built-in SQLite). The administrator service belongs to the existing application; static-only hosting cannot provide it.

## First account and local development

```sh
npm ci
npm run admin:create
npm run dev
```

Open **http://127.0.0.1:5173/admin/login** directly. The city intro label THE JOURNEY BEGINS links to this login page. The link is discoverable on the public website; dashboard access and all modification APIs still require server authentication. There is no public registration endpoint. The provisioning command asks for your email and a hidden password (16–256 characters) twice. No account or default password is created automatically. Never send passwords through chat, command arguments, or frontend environment variables. Only one administrator is supported.

Manage projects, Memories, and About Me from the sidebar. The Yearly reflections tab has been removed; existing records remain in storage without being deleted. Projects support titles, descriptions, dates, subjects, technologies, images, and individual reflections. Project reflections use a single optional text box with writing guidance. Memories have pictures and a short description in a simple text box. Existing reflection text and images are retained; text is presented as one paragraph. The project date is optional and omitted from public details when empty. Other page content keeps the block editor for paragraphs, headings, lists, and uploaded images. Preview before publishing. Saving a draft does not replace the existing published version. Publish, unpublish, delete, and reorder records using their controls. Account Settings requires your current password and signs out all sessions after an account change.

**Memories** appear below Projects on each chapter page, separate from project images. Every uploaded memory picture is shown with its title and description, and clicking a picture opens the gallery. Empty published image and reflection collections stay empty. Visitors receive only published snapshots and their referenced media. Public content refreshes on opening, window focus, and every 60 seconds. The existing project pictures/details/reflection dialog preserves gallery position when closed.

## Storage and deployment

The default private directory is `.memoir-data/`, containing `memoir.sqlite` and `uploads/`. It is Git-ignored and never served as static assets. Data persists across restarts and devices accessing the same server. Set `MEMOIR_DATA_DIR` to a durable private volume when hosting. Storage inside this repository is allowed only under `.memoir-data/`, never `src/`, `public/`, or `dist/`.

SQLite is intended for one server instance with local persistent disk. Do not deploy this as a stateless static site or share the SQLite file between distributed instances.

```powershell
npm run build
$env:NODE_ENV = 'production'
$env:APP_ORIGIN = 'https://your-real-domain.example'
$env:HOST = '127.0.0.1'
$env:PORT = '3000'
# Optional: set MEMOIR_DATA_DIR to your private persistent volume.
npm start
```

Terminate HTTPS at your reverse proxy and forward the same public origin to Node. Production requires an HTTPS `APP_ORIGIN` and uses Secure, HttpOnly, SameSite=Strict cookies. Keep the internal listener private. `npm run preview` serves only the static frontend; use `npm start` for the complete built application.

`.env.example` contains configuration examples, never credentials. Node scripts do not automatically load `.env`; export variables or explicitly use `node --env-file=.env server/index.mjs` and `node --env-file=.env server/create-admin.mjs`. Provision the account against the same storage directory used by the server.

Uploads accept JPEG, PNG, or WebP up to 10 MiB / 40 megapixels. Signatures and decoded images are checked. Sharp re-encodes WebP, strips metadata, and limits dimensions to 2560 pixels. The private library has a 1 GiB quota. Unused images can be deleted; images referenced by drafts or published entries are protected. Published images are public.

Stop the server before backing up the **entire** private data directory, including uploads and any SQLite WAL files. Keep encrypted backups with restricted filesystem access and test restoration. Use Windows ACLs to restrict local storage to your account. To recover access, stop the server and run `npm run admin:create -- --reset-password` against the same directory. This revokes every session.

## Security controls

- Salted scrypt passwords: N=131072, r=8, p=1. Opaque session tokens are stored as SHA-256 digests.
- Sessions expire after 30 minutes idle or 12 hours absolute; account changes revoke all sessions.
- All writes require server authorization, exact Origin, and a session CSRF token. No cross-origin API access is enabled.
- Persistent login limits: 10 attempts/account and 20/IP per 15 minutes. Forwarded IP headers are deliberately not trusted; a reverse proxy can enforce additional perimeter limits.
- Published and draft snapshots are separate. Revision checks reject stale saves.
- Rich text is structured data rendered by React, never executable stored HTML.
- Private uploads are served only to the administrator until referenced by a published record. Private storage and server source are never static assets.

References: [OWASP password storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html), [OWASP file uploads](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html).

## Verification

```sh
npm run test:server
npm run build
npm run test:admin
```

Tests use temporary databases and random temporary credentials, never your administrator account. The browser suite starts its own built-app server. `npm run test:e2e` includes the admin browser suite and still needs the normal Vite server for existing 3D checks. Keep all existing security and unit checks enabled.
# Backend scope

This guide describes the retained **local SQLite backend**. For the new Supabase Auth/PostgreSQL/Storage backend and Vercel deployment, follow [Supabase setup and migration](supabase.md). Local administrator passwords and sessions are not imported; manually authorize your Supabase Auth account. Keep the local database until cloud migration is verified.
