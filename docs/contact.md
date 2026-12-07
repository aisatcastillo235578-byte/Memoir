# Contact form and private inbox

The existing Contact page uses `/api/contact`; Messages is inside the existing
Supabase administrator dashboard. No public admin link was added. Official cards
use the approved email, GitHub, and Melven Castillo LinkedIn profile.

## Hosted setup status

The contact migration was applied to Memoir (`vwmbdsbkeepchgcqlyud`) as hosted
version `20261205164106`. Its local filename was reconciled from the originally
generated `20261205161740` version without rerunning SQL. Existing archive data
and preexisting policy checksums remained identical. Do not apply it again.
Real hosted verification passed: public Contact submission, authorized admin login,
inbox persistence, read/unread updates, reply mailto target, confirmed deletion,
logout rejection, anonymous REST/RPC rejection, and a non-admin RLS probe. The
setup test message was deleted. Reply was verified as a link; no reply email was sent.
Resend is configured privately. A subsequent real Contact submission was saved
in Supabase and its matching notification was received in the approved Gmail
Inbox. Reply-To matched the test visitor; Gmail reported SPF, DKIM, and DMARC pass.
Read/unread and confirmed deletion passed again; the test database record was
deleted and the Gmail notification was retained. No credential was captured.

## Activation reference for another environment

1. Back up hosted Supabase as usual. Review
   `supabase/migrations/20261205164106_contact_messages.sql`, then apply **only this
   new migration** through your normal Supabase migration process. The two earlier
   hosted migrations must not be rerun. This migration adds tables/functions; it
   does not modify chapters, projects, attachments, Storage, or local data files.
2. Keep existing server-only `SUPABASE_RATE_LIMIT_KEY` and
   `SUPABASE_RATE_LIMIT_SECRET`, public Supabase identifiers, and exact
   `APP_ORIGIN`. The privileged client now calls only restricted login-budget and
   contact RPCs. All inbox reads/updates/deletes use the logged-in administrator's
   token and RLS, never this privileged credential.
3. Restart Vite after changing private environment files. On Vercel, configure
   variables in project settings and redeploy only when approved. Existing Vercel
   API routing, security headers, and 30-second function limit are retained.
4. Open `/#/contact`. Before the migration is available, the form fails closed
   with an Email fallback and a retry button. After its database capability probe
   succeeds, the form enables automatically. Submit a clearly labeled test,
   then sign in at `/admin/login` and verify it appears in Messages. Check unread,
   search by name/email/message, read/unread, filtering, reply, and confirmed delete.

## Optional Resend notification setup

1. Create a Resend account and verify a domain you control using its DNS records.
   Follow [Resend domain verification](https://resend.com/docs/dashboard/domains/introduction).
   Do not impersonate a Gmail sender; a verified domain sender is required for
   production. Resend's test sender has recipient restrictions.
2. Privately add these **server-only** variables to `.env.local` for Vite and
   Vercel project environment settings for production:

   ```dotenv
   RESEND_API_KEY=your_private_resend_api_key
   RESEND_FROM_EMAIL=MEMOIR <contact@your-verified-domain.example>
   ```

   Never use a `VITE_` prefix. Do not paste real keys into chat, source, Git, or a
   screenshot. Existing Vite configuration exposes only the two allowed public
   Supabase identifiers. Node production can load its private file with
   `node --env-file=.env.local server/index.mjs`.
3. Restart the local server. Submit a clearly labeled test through Contact and
   confirm receipt at `aisat.castillo235578@gmail.com`, including Reply-To pointing
   to the test visitor. Check Resend delivery events; HTTP acceptance is not proof
   of final mailbox delivery. The inbox reports provider acceptance accordingly.

Notifications use the [Resend send API](https://resend.com/docs/api-reference/emails/send-email)
with plain text, fixed recipient/subject, validated Reply-To, an idempotency key,
and a seven-second network deadline. The database commits first. Missing email
configuration or failed delivery never discards a saved message. Notifications are
best effort after commit, not a durable email queue; failed notifications remain
visible in the inbox and are not automatically retried. Live delivery to the configured account Gmail Inbox has now been verified using
the test sender. A verified domain remains the production-sender setup option.

## Security and operation

- Both new tables have RLS and explicit grants. Anonymous users cannot select,
  insert, update, delete, or call submission/notification RPCs. Only trusted server
  RPC calls accept submissions. Administrators may read/delete messages and update
  only `is_read`; other signed-in users see no messages.
- Server accepts same-origin JSON only, maximum 24 KB. Name is 1–100 characters,
  email at most 254, message 1–5,000. Text renders through React escaping, never
  `innerHTML`; notification content is plain text. No attachments are accepted.
- Signed challenges expire after 30 minutes and reject submissions made within
  their first second. A hidden honeypot catches basic bots. These are layered spam
  controls, not a claim to eliminate human or distributed spam.
- PostgreSQL enforces five submissions per email and IP per hour, plus a global
  contact ceiling of 100/hour. Contact and login budgets are independent. Raw IP
  addresses are not stored; server HMACs are used for IP keys and fingerprints.
  Production trusts Vercel's forwarding headers; another hosting proxy must strip
  visitor-supplied forwarding headers before setting its own.
- Retrying the same UUID or identical content within 24 hours does not create a
  second message or notification. Editing after a failed request gets a new UUID.
  A deleted message can be submitted again. Loading locks prevent double clicks.
- Inbox is paginated in groups of 25 and searches bound SQL text, including email
  and message body. Reads are `no-store`. Mutations require the existing session,
  administrator authorization, same Origin, CSRF, and RLS.
- Messages remain in PostgreSQL until the administrator deletes them. Include
  `contact_messages` in private database backups and apply your retention policy.
  No uploaded images, local data files, or backups are removed by this feature.

## Verification commands

```sh
node tests/server/contact.test.mjs
node tests/server/contact-api.test.mjs
node tests/e2e/contact.test.mjs
npm run test:unit
npm run test:supabase
npm run build
```

Browser tests need the Vite development server. Contact SQL tests run the actual
migrations in isolated PostgreSQL/PGlite; HTTP and browser tests inject the SDK/API
boundary. They test real application code without writing hosted messages or
sending email. Hosted migration and real delivery still require the setup above.

## Files changed for this feature

- Database/API: `supabase/migrations/20261205164106_contact_messages.sql`,
  `server/contact.mjs`, `server/supabase-api.mjs`, and the credential-scope comment
  in `server/supabase-config.mjs`.
- Public UI: `src/data/profile.js`, `src/pages/ProfileArchivePage.jsx`,
  `src/components/archive/ContactForm.jsx`, `src/styles/memoir-design.css`,
  `public/assets/images/memoir-github.svg` (using the supplied GitHub artwork).
- Admin: `src/admin/AdminApp.jsx`, `src/admin/MessagesInbox.jsx`,
  `src/admin/admin.css`.
- Configuration/documentation: `.env.example`, `vite.config.js`, `package.json`,
  `README.md`, and this guide. No dependency was added.
- Tests: `tests/server/contact.test.mjs`, `tests/server/contact-api.test.mjs`,
  `tests/e2e/contact.test.mjs`, `tests/run.mjs`. Existing Contact expectations and
  the admin API fixture were updated in `tests/e2e/figma-design.test.mjs`,
  `tests/e2e/polish.test.mjs`, `tests/e2e/supabase-admin.test.mjs`.

Local verification passed: all six unit suites, existing local-admin and Supabase
SQL/API tests, new Contact SQL/API/browser tests, Supabase admin browser checks,
four-viewport Figma design/gallery regression, production CSP/security browser
checks, repository/history/staged audit, and the production build. Screenshots are
in ignored `artifacts/contact/`. The existing large-bundle warning remains.
The workspace secret scan flags the three existing ignored private environment
files; the repository audit reports no credential findings. The earlier local-only verification did not apply a hosted migration. The later
authorized setup applied only the contact migration and ran the real hosted tests
described above. The later Resend verification sent one explicitly authorized test notification.
No commit, push, frontend deployment, or purchase has been performed.

## Free Resend test setup reference (completed locally)

1. Create/confirm a free Resend account using `aisat.castillo235578@gmail.com`
   and finish email verification. Do not upgrade or add paid services.
2. At `https://resend.com/api-keys`, create `MEMOIR local contact` with
   **Sending access**. For the default test sender, leave the domain scope at
   **All domains** if the dashboard offers it.
3. Paste the key directly into the prepared `RESEND_API_KEY=` line in the ignored
   `.env.local`. Keep `RESEND_FROM_EMAIL="MEMOIR <onboarding@resend.dev>"` for this
   test. Never send the key in chat.
4. Reply with status only when saved. Restart Vite to load the secret, then run a
   new Contact test and check the actual Gmail notification and Reply-To header.
5. For a production sender, verify an existing domain you control and replace the
   test From address. No domain purchase is required for this initial test.

The test sender can deliver only to the Resend account email. The application
recipient remains fixed at the approved Gmail address. Future Vercel deployment
uses the same server-only variables and the existing API function; no deployment
was initiated during setup.
