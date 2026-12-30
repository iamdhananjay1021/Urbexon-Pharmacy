# Urbexon Pharmacy — MERN MVP v0.3

**Domain architecture:** preserve the existing `urbexon.in` website; host the product dashboard at `pharmacy.urbexon.in`. Published stores receive the root URL `https://<unique-store-name>.urbexon.in/`. Subscription checkout uses Razorpay for SaaS fees only.

A self-service, multi-tenant pharmacy website and stock-information builder. React + TypeScript (Vite), Express 5 + TypeScript, MongoDB (Mongoose). Created for a controlled pilot, not a production-certified medical or compliance platform. No AI feature or AI service is included.

## Run locally in VS Code

Requirements: Node.js 22.13 or newer, npm, MongoDB 7/8 (local or Atlas).
1. Unzip and open **urbexon-pharmacy** in VS Code.
2. Run `npm install` from the root. Internet/package registry access is required.
3. Start MongoDB locally, or run `docker compose up -d` (dev database, localhost only). An Atlas connection string also works.
4. Copy `server/.env.example` to `server/.env`. Set MONGODB_URI if needed. Keep secrets private.
5. Run `npm run dev` and open **http://localhost:5173**. API: http://localhost:4000/api/health.
6. Create an account, add a pharmacy, save store and pharmacist information, add stock, choose an appearance and publish. In public mode, visit `/p/<slug>`.

The app starts with empty user data. There are no preloaded medical stores, fake licence records or demo credentials. The minimal UI is responsive and supports three site colour themes. Stock can be edited directly or imported from a CSV template. QR is generated locally after publication.

## Build / deployment

- `npm run typecheck` checks both workspaces.
- `npm run build` builds React and compiles Express.
- For a production deployment, set server/.env NODE_ENV=production, APP_ORIGIN to the exact HTTPS admin origin, PORT and MONGODB_URI. Enable TRUST_PROXY only with one trusted reverse proxy. Run `npm start` (Express serves built React).
- Use a real MongoDB deployment with authentication, backups, least privilege and private network access; never expose the development container publicly.
- A public store URL defaults to `https://<app-host>/p/<slug>`. The initial local URL is **not** a live public URL.
- Use the domain deployment guide below. Runtime domain config is served by Express; the client no longer needs a build-time domain setting. Real DNS/TLS changes are not included.
- The original first-deployment Site hosting environment cannot run persistent Express/MongoDB as-is; use a Node host/VM/container plus MongoDB.

## Implemented workflow

- Owner signup/sign-in, salted scrypt password hashes, hashed random session tokens, HTTP-only session cookie, server-side session expiry, sign-out.
- Store creation and selection; globally unique slugs and reserved names.
- Store profile, pharmacist photo attachment (small image), explicit consent checkbox, retail/hospital type.
- Inventory disclosure: up to 2,000 stock records, quantities, date, optional manufacturer/generic, hospital price fields.
- Draft changes are separate from publicly published snapshot; explicit publish and unpublish. A stale stock timestamp is visible. Published slugs lock to preserve QR links. Publication checks require licence/holder/premises, pharmacist, consent/photo and recent stock. These are workflow checks, not official validation.
- QR code, copy/shareable public URL, printable PNG, public stock search.
- Ownership checks for every store mutation, atomic version-based optimistic concurrency, structured errors; input validation, bounded payloads, origin checks, secure headers, basic rate limits. No medicines can be ordered or purchased in this MVP.

## Production domain configuration

**One-time setup**, not a DNS record per medical store:
1. Audit the existing DNS zone, including any current wildcard and existing hosts such as software.urbexon.in. Do not modify apex, MX, TXT, or unrelated service records. Add every existing subdomain label to RESERVED_SUBDOMAINS.
2. Deploy the Express/MongoDB app on a real Node-capable host. Set APP_ORIGIN=https://pharmacy.urbexon.in and BASE_DOMAIN=urbexon.in. Add an exact DNS A/AAAA or appropriate CNAME for pharmacy and a wildcard record (*) to the new app endpoint only if it will not override another service's wildcard. Exact records usually take precedence over the wildcard; verify existing hosts after the change. If a conflicting wildcard exists, use a separate namespace, e.g. stores.urbexon.in, and update BASE_DOMAIN and APP_ORIGIN accordingly.
3. Provision a certificate for *.urbexon.in (DNS-01 verification) and exact admin hostname; set a secure reverse proxy with preserved Host, HTTPS and trusted forwarding. deploy/nginx-urbexon.conf.example is an illustrative config, not a command to deploy blindly.
4. Build and run the application. Test root domain, existing services, admin domain, an unpublished slug, published storefront root, QR destination, cookies, and cross-tenant API denial. A new store needs only a MongoDB record: the wildcard handles routing automatically; the app checks the slug and published state. The apex remains outside this app. Login is blocked on pharmacy tenant hosts. No admin session cookie domain is set.

For local wildcard testing after build, map pharmacy.urbexon.test and balajimedical.urbexon.test to 127.0.0.1 in the hosts file; set APP_ORIGIN=http://pharmacy.urbexon.test:4000 and BASE_DOMAIN=urbexon.test on the server in development, run npm start, and open the exact dashboard URL. Remove hosts entries afterward. In usual Vite dev mode leave BASE_DOMAIN unset and use /p/<slug>. Do not manually spoof real production hosts in the hosts file.

## Recurring subscriptions (Razorpay)

This version adds a Subscription tab with plan choice, secure Razorpay-hosted authorisation, refresh, cancellation and verified activity history. Each store has a separate recurring subscription. Starter, Pro and Premium each have a monthly (12 cycles) and yearly (3 cycles) price, edited in the admin panel under Plans. Existing subscribers keep the price they agreed to. Review pricing, taxes, invoicing and cancellation/refund terms before launch. User consent to recurring terms is requested before authorisation; card/UPI input belongs exclusively to the provider checkout. This payment system does not sell medicines.

**Test mode setup:**
1. Activate the Razorpay Subscriptions product for your business account. The server creates the matching Razorpay plan the first time a price is sold, so no plan IDs are needed.
2. Inside server/.env set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET and BILLING_ENABLED=true. Keep BILLING_REQUIRED=false while testing. Never put secret keys in client code, git, browser forms or chat. Install any webhook tunnel yourself using a trusted provider or use a dedicated HTTPS staging host; local localhost is not reachable by Razorpay.
3. Register a Razorpay webhook to https://pharmacy.urbexon.in/api/billing/webhook (or actual HTTPS staging admin host). Use the same webhook signing secret; choose the subscription events (authenticated, activated, charged, pending, halted, paused/resumed, cancelled, completed, updated, expired where available). Webhook HMAC is verified against the original raw body, and provider subscription state is fetched server-to-server. Event IDs are deduplicated; revision-based writes prevent out-of-order stale overwrites. Processing calls provider within the request and may exceed a gateway response deadline; retries are safe. Production scale should add a durable asynchronous event queue.
4. Create a separate test pharmacy, choose a plan, open hosted authorisation link. Use official Razorpay test instruments only. Finish the test checkout and refresh status. Check authorization alone does not mark the term paid, a successful actual subscription charge grants access, failures never extend access, repeat events are idempotent, cancellation stops future renewal, and old payment links do not produce duplicate subscriptions.
5. Ensure an unknown creation result is held for operator reconciliation (no automatic duplicate retry). Compare provider Dashboard subscription notes with Billing.attempt and storeId, then run npm run billing:reconcile -w server -- sub_ID ATTEMPT_UUID after finding the correct provider subscription. If no provider subscription exists, require documented manual review before clearing an uncertain record; never clear it blindly. Reconcile customer cancellation and failed payments via provider Dashboard and Refresh status.
6. Complete a full test and security review, then switch to live-mode keys and webhook secret. Production guard rejects test keys except explicit isolated-staging override. Enable BILLING_REQUIRED=true only after plans, terms and checkout are verified. Never run live charges for testing.

Billing policy in this MVP: a paid term is required for first publication or relaunch when billing enforcement is enabled. For already-published websites, legally important disclosure is kept visible and editable during payment interruptions. The owner can unpublish voluntarily. Automatic expiry suspension is deliberately not enabled; implement an approved grace period, notices and regulatory review before turning this into a hard subscription cutoff. No automatic refund, tax invoice generation or plan upgrade is implemented. Razorpay dashboard remains available to the merchant for invoice and payment reconciliation. Basic role-restricted super-admin monitoring is included; advanced payment/refund administration remains outside scope.

Official provider references:
- https://razorpay.com/docs/payments/subscriptions/
- https://razorpay.com/docs/webhooks/subscriptions/
- https://razorpay.com/docs/payments/subscriptions/test/

## Plans and custom domains

Each plan includes its own website design and every design below it. Plan limits apply only when BILLING_REQUIRED=true; until then every design and custom domains are open to all stores. A site that is already live can always update its stock and licence details.

Owners connect a domain under Custom domain: they add a TXT record that proves ownership plus an A or CNAME record, then select Check records. The website opens on the domain once both are found.

- Automatic: set VERCEL_TOKEN, VERCEL_PROJECT_ID and VERCEL_TEAM_ID (if the project is in a team) on the server. The token can manage the Vercel account, so keep it only in server environment settings.
- Manual: without them, confirmed domains appear in the admin panel under Pharmacies with the domain_requests filter. Add the domain to the Vercel project, check it opens over HTTPS, then activate it.

Custom domains need the frontend on Vercel. A domain stays connected after a downgrade until the owner or an administrator removes it.

## Super-admin panel (v0.3)

The administrator signs into the same application at http://localhost:5173/admin in development or https://pharmacy.urbexon.in/admin in production. The app uses its server-provided role to select the admin workspace. Owners cannot access /api/admin, and the administrator does not use owner endpoints.

### One-time admin creation

1. Use a separate business admin email not registered as an owner.
2. After npm install and MongoDB setup, temporarily set ADMIN_EMAIL, ADMIN_NAME and ADMIN_PASSWORD (at least 16 characters) inside server/.env. Do not share the password in chat, source code or command history.
3. Run `npm run admin:create -w server`. The command creates an account with a scrypt hash and an explicit superadmin role. It will not silently promote an existing owner or reset an existing admin password. Remove ADMIN_PASSWORD from .env once the command finishes.
4. Run `npm run dev`, then sign in with the created admin credentials. Register ordinary owner accounts normally; signup rejects extra role fields.

### Admin functionality

- Dashboard with real database counts: owners, pharmacies, published sites, reviews, disabled accounts, suspended sites, overdue public stock and current paid terms.
- Paginated/searchable/filterable pharmacy directory with owner name, licence, pharmacist details, stock and subscription status. Store detail includes a public-site link and a paginated stock view.
- Internal review status: pending, reviewed, or needs changes. This is not an official licence certification. A relevant profile edit returns the review to pending.
- Suspend or restore a pharmacy website with an explicit reason and optimistic concurrency. Suspension preserves the published snapshot but blocks public access and new publication; the owner can continue editing their draft. Restoration reveals an existing published snapshot only if the owner has not unpublished it. Do not suspend legally required public information without reviewing the circumstances and notifying the pharmacy.
- Enable or disable an owner account with reason. Disabled accounts cannot log in or use prior sessions; even re-enabling requires fresh login. Public pharmacy information is not taken offline by account disable.
- Audit view across store and owner actions. Each moderation/access change records actor, reason, previous state, next state and timestamp atomically inside that entity's document. The latest 500 events per record are retained; archive for longer retention before large-scale operation.
- Previous owner dashboard remains separate: publication status, stock CSV, QR, profile, theme, domain and optional subscription. A consent withdrawal or pharmacist photo replacement removes the old photo from the existing published snapshot immediately, without waiting for republish.
- No automatic admin promotion, admin default password, data deletion, forced payment or official government licence verification.

Additional code-level hardening: 20-store owner limit enforced by a unique owner/slot index (legacy records included when finding slots), signed-in account revision check, literal regex escaping in admin search, pagination bounds, basic binary/header validation for avatar images (not complete image-decoding security), and atomic admin status/event updates. Admins require MFA, password reset/secure recovery, tamper-resistant audit export, operator policy, distributed rate limiting and security monitoring before an enterprise/public launch.

## Testing

`npm test` runs dependency-independent password/session, admin role/state, input/image safety, slot allocation, wildcard host routing, HMAC, safe payment URL and paid-access tests and discovers the opt-in integration test. With a **disposable local test database** and app already running, execute `RUN_API_TESTS=1 npm test` (PowerShell: `$env:RUN_API_TESTS="1"; npm test`). The integration test creates test accounts and an unpublished test store; do not run it against real production or customer data. It checks cross-tenant denial, duplicate slug handling, invalid stock, conflict protection, publish/unpublish, snapshot isolation, and public pricing privacy. Remove the disposable database afterward. The second opt-in integration test requires a test super-admin created with the command above; supply TEST_ADMIN_EMAIL and TEST_ADMIN_PASSWORD in your local process environment and run RUN_API_TESTS=1 npm test. It verifies owner/admin separation, moderation version conflicts, public suspension/restore, account disable/session invalidation, photo consent withdrawal and audit events. Use a dedicated disposable database; leave BILLING_REQUIRED=false for these tests. Neither test has been run against a live MongoDB in this environment.

## Pilot limitations and next steps

This package was prepared in a restricted execution environment: npm registry access returned HTTP 403, MongoDB was unavailable, and dependency-based typecheck/build and browser/integration testing could not be run here. The server TypeScript source was syntax-checked with Node 24 and the 13 dependency-free password/session, admin logic, payment and domain tests passed; two live integration suites were skipped. Live domain/DNS, Razorpay checkout, webhooks, MongoDB persistence and browser behavior are not tested or activated here. Install dependencies and run the checks above before pilot release. The package has no generated dependency lockfile until npm install succeeds.

Before exposing to customers: verify applicable FSDA requirements (including exact mandatory fields, accepted subdomains, stock format and publication frequency) with the drug inspector, obtain appropriate consent, implement individual licence verification and email verification/reset, robust upload validation/storage, account recovery, audit trails, data retention/deletion and backups, legal/privacy policies, monitoring, distributed rate limiting and admin support controls. The system removes a withdrawn/replaced photo from the public snapshot; review and correct any affected disclosure promptly. Publishing is not regulator approval. Do not use patient or prescription data in this MVP. Automated reminders, arbitrary custom-domain provisioning, automated licence verification, advanced merchant billing administration, tax invoicing and medicine billing/POS/ERP integrations are intentionally outside initial scope.
