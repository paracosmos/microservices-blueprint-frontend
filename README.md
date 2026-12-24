# <img src="docs/assets/logo.svg" width="32" height="32" alt="" align="top" /> microservices-blueprint-frontend

Next.js front ends for the microservices blueprint, written for learners: a
member app and an admin app that share one UI kit and one auth layer. They
talk to either backend, [Rust](https://github.com/paracosmos/microservices-blueprint-rust)
or [Kotlin](https://github.com/paracosmos/microservices-blueprint); both expose
the same API and token settings, so switching backends changes only
`API_BASE_URL`.

## Layout

| Path                    | What                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------ |
| `apps/web`              | member app: home, sign-in, sign-up, password reset, email verification, account page |
| `apps/admin`            | admin app: sidebar dashboard, admin role required                                    |
| `packages/ui`           | shadcn/ui components, theme tokens, shared blocks, Storybook                         |
| `packages/auth`         | BFF auth: sign-in, sign-out, token refresh, JWT verification, API proxy              |
| `packages/i18n`         | display language, shared texts in Korean and English, test helpers                   |
| `packages/schema`       | Zod schemas and types of the backend API                                             |
| `packages/flags`        | feature flags: OpenFeature server SDK with a flagd flag file                         |
| `packages/config`       | shared ESLint and TypeScript configuration                                           |
| `packages/mock-backend` | small stand-in for the backend edge, used by end-to-end tests                        |

Stack: Next.js (App Router), TanStack Query for server state, Zustand for
client state, Tailwind CSS with shadcn/ui, React Hook Form with Zod, Vitest,
Playwright, ESLint with Prettier, pnpm workspaces with Turborepo.

## Run

Requirements: Node.js LTS (pinned in `.nvmrc`) and pnpm (pinned in
`package.json` as `packageManager`).

```sh
nvm use
pnpm install
cp apps/web/.env.example apps/web/.env.local
cp apps/admin/.env.example apps/admin/.env.local
pnpm dev                      # web on :3000, admin on :3001
```

Without a backend, start the mock edge and point both apps at it:

```sh
node packages/mock-backend/server.js          # :4010, users below
API_BASE_URL=http://localhost:4010 pnpm dev
```

The mock knows `kim@example.com` (member) and `admin@example.com` (admin),
both with password `correct-horse-battery`.

| Command                          | What                                                   |
| -------------------------------- | ------------------------------------------------------ |
| `pnpm build`                     | production build of both apps                          |
| `pnpm lint` / `pnpm check-types` | ESLint and TypeScript                                  |
| `pnpm test`                      | unit tests (Vitest)                                    |
| `pnpm test:e2e`                  | end-to-end tests (Playwright) against the mock backend |
| `pnpm storybook`                 | Storybook for `packages/ui` on :6006                   |
| `pnpm format`                    | Prettier                                               |

To run the end-to-end tests against a real backend instead, set
`E2E_API_BASE_URL` plus `E2E_EMAIL` and `E2E_PASSWORD` of an existing account
(and `E2E_ADMIN_EMAIL` for an admin account, and `E2E_SUSPEND_EMAIL` for a
member the admin tests may suspend and release; all share the password).
When the backend asks admins for TOTP, also set `E2E_ADMIN_TOTP_SECRET` to the
admin's base32 secret; admin sign-ins then run in one worker.

## Configuration

| Variable                  | Default                                 | What                                                                     |
| ------------------------- | --------------------------------------- | ------------------------------------------------------------------------ |
| `API_BASE_URL`            | required                                | public edge of the backend, for example `http://localhost:8080`          |
| `AUTH_JWKS_URL`           | `${API_BASE_URL}/.well-known/jwks.json` | public keys for RS256 verification                                       |
| `AUTH_ISSUER`             | required                                | expected `iss` claim, `blueprint-auth` on both backends                  |
| `AUTH_AUDIENCE`           | required                                | expected `aud` claim, `blueprint` on both backends                       |
| `AUTH_SIGNIN_PATH`        | `/api/v1/auth/signin`                   | backend sign-in endpoint                                                 |
| `AUTH_REFRESH_PATH`       | `/api/v1/auth/refresh`                  | backend refresh endpoint                                                 |
| `AUTH_SIGNOUT_PATH`       | `/api/v1/auth/signout`                  | backend endpoint that revokes a refresh token                            |
| `AUTH_SIGNUP_PATH`        | `/api/v1/users`                         | user app: backend sign-up endpoint                                       |
| `AUTH_TERMS_PATH`         | `/api/v1/terms`                         | user app: backend endpoint of the terms in effect                        |
| `AUTH_BACKEND_TIMEOUT_MS` | `10000`                                 | limit for one backend call, so a stopped backend fails fast              |
| `AUTH_GOOGLE_CLIENT_ID`   | none (off)                              | user app: Google OAuth client ID, shows Google sign-in                   |
| `AUTH_GITHUB_CLIENT_ID`   | none (off)                              | user app: GitHub OAuth app client ID, shows GitHub sign-in               |
| `AUTH_PUBLIC_ORIGIN`      | the request's origin                    | user app: origin for OAuth; post link previews carry it only when set    |
| `WEB_PUSH_PUBLIC_KEY`     | none (off)                              | user app: the backend's VAPID public key, shows notifications            |
| `PASSWORD_RESET_ENABLED`  | off                                     | user app: only `true` opens the password reset by mail                   |
| `FLAGS_FILE`              | the bundled `packages/flags/flags.json` | feature flag file (flagd schema), read again when it changes             |
| `MEMBER_TOTP_SETUP_URL`   | none (text only)                        | admin app: member page that sets up TOTP, linked for an admin without it |
| `EDGE_CLIENT_SECRET`      | none (off)                              | the edge's secret, so its rate limits count per visitor                  |
| `CLIENT_IP_HEADER`        | `x-real-ip`                             | request header with the visitor's address, set by your proxy             |

All of them are read on the server only; none reaches the browser, except
`WEB_PUSH_PUBLIC_KEY`, which is public by design (RFC 8292) and handed to the
browser's push subscription.

## Auth

The browser never holds a token. Each app's Next.js server is a
backend-for-frontend (BFF):

1. `POST /api/auth/signin` forwards the credentials to the backend and stores
   the returned access and refresh tokens in `httpOnly`, `SameSite=Lax`
   cookies, `Secure` with the `__Host-` prefix in production.
2. `src/proxy.ts` (the Next.js proxy, formerly middleware) verifies the access
   token on every protected request with the backend's JWKS (RS256, `iss`,
   `aud`, `exp`). An expired token is refreshed on the server when a refresh
   token is present; concurrent requests in one server process share that
   refresh, and the backends accept the old token for a few seconds for
   requests that reach another process. Otherwise the visitor is sent to
   sign-in. If the backend cannot answer the refresh, the request gets 503 and
   the cookies stay. The admin app also requires the `role` claim to be `admin`.
   The proxy check is only the optimistic one: admin pages call
   `verifyAdmin()` (`apps/admin/src/lib/dal.ts`) and the admin
   `/api/backend/*` route checks the role again, as the Next.js
   authentication guide recommends.
3. `/api/backend/*` forwards API calls to the backend with the token as a
   bearer token. Only an allowlist of request headers (`accept`,
   `content-type`, conditional request headers) crosses to the backend;
   the browser's tracing headers do not.
   State-changing requests must carry this site's `Origin`.
4. `POST /api/auth/signout` revokes the refresh token on the backend and
   clears the cookies.

The user app also has `/signup` for a password account. The page reads the
terms in effect from the backend and asks for agreement to each, with the text
of that version; without published terms it links the policy pages instead.
`POST /api/auth/signup` creates the account and signs it in with the same
credentials. If only the second step fails, it answers 201 with
`{"signedIn": false}` and the page sends the member to sign-in.

With `PASSWORD_RESET_ENABLED=true` the sign-in page links `/password-reset`: the
member asks for a code by mail, then sets a new password with it and signs in.
`POST /api/auth/password-reset/request` and `/confirm` pass the two steps on and
set no cookie. The page says the same whether the address has an account or not.
For 20 minutes after a reset the backend refuses new ways to sign in (423), and
`/me` says so. Turn the switch on only after the backend serves both paths and
its mail arrives, and with `EDGE_CLIENT_SECRET` set: without it all visitors
share one rate limit.

The edge limits sign-in, sign-up, recovery and search per client address, but
every call from this server comes from the server's own address. With
`EDGE_CLIENT_SECRET` set to the edge's value, each call names the visitor
(`x-edge-client-ip`, an IPv6 address as its /64) next to that secret, and the
edge counts per visitor. The address comes from `CLIENT_IP_HEADER`. Vercel
[overwrites](https://vercel.com/docs/headers/request-headers) `x-real-ip`, so a
visitor cannot forge it there; without a proxy that does the same, leave the
secret unset. What a browser sends in `x-edge-*` is never forwarded.

The proxy also sets the security headers of the
[OWASP HTTP Headers Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html)
on every page: a nonce-based Content Security Policy after the
[Next.js CSP guide](https://nextjs.org/docs/app/guides/content-security-policy),
`X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`,
`X-Content-Type-Options` and, in production, HSTS. The nonce makes every page
dynamically rendered. COMPROMISE: `style-src-attr 'unsafe-inline'` lets
components set CSS variables through the `style` attribute; style and script
elements still need the nonce, except on the development server, where hot
reload injects styles without it.

This follows the BFF pattern of the IETF draft
[OAuth 2.0 for Browser-Based Applications](https://datatracker.ietf.org/doc/draft-ietf-oauth-browser-based-apps/)
and the cookie guidance of the
[OWASP Session Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).
No auth library is used, because the backend already issues the tokens.
Google and GitHub sign-in use the same cookies. The user app starts it at
`/api/auth/oauth/<provider>/start`: it sends the browser to the provider with
a `state` and a PKCE challenge (S256, RFC 7636) and keeps both in a short-lived
httpOnly cookie. The provider redirects to
`/api/auth/oauth/<provider>/callback`, which checks the `state` and posts the
code and the PKCE verifier to the backend (`POST /api/v1/auth/oauth/<provider>`);
the provider's client secret stays in the backend. A provider shows on the
sign-in page when its client ID is set (`AUTH_GOOGLE_CLIENT_ID`,
`AUTH_GITHUB_CLIENT_ID`). The backend refuses a provider account without a
verified email, and an email that another account already holds (no linking
by email); the page then says so.

Two-step sign-in (TOTP, [RFC 6238](https://www.rfc-editor.org/rfc/rfc6238))
works in both apps when the backend enables it (`APP__AUTH__MFA__ENABLED`).
When a member with TOTP on signs in, the backend answers 403 with an
`mfaToken` instead of tokens; the BFF keeps it in a short-lived httpOnly
cookie (`bp_mfa`, as long as the backend allows, 5 minutes), the sign-in page
asks for the 6-digit code (or a recovery code) and `POST /api/auth/mfa` trades both for the session
cookies. A provider sign-in returns to `/signin?mfa=1` for the same step. On
`/me` the user app sets TOTP up with a QR code drawn in the browser
(`qrcode`, so the secret never leaves this origin), shows the 10 single-use
recovery codes the backend returns once when TOTP turns on, shows how many are
left, makes new ones and turns TOTP off.
Disconnecting a provider and turning TOTP off ask a member with TOTP on for a
fresh code, sent in the `X-MFA-Code` header that the backend proxy forwards
(step-up, per the
[OWASP Multifactor Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html));
without TOTP they only confirm and see a link to set it up. Every code field
takes either the 6-digit code or a recovery code (24 Crockford Base32 symbols,
hyphens, spaces and case ignored); the backend spends a recovery code once.

Both backends issue refresh tokens and put `role: "admin"` in the access token
of admin accounts; an operator grants that role with SQL. The mock backend
implements the same contract so the flows are tested without a backend.

## Web push

The user app subscribes the browser to the backend's comment notifications
with the W3C Push API: `/me` has a switch that asks for the notification
permission only when the member clicks it, registers the service worker
`/sw.js`, subscribes with `WEB_PUSH_PUBLIC_KEY` (the backend's
`VAPID_PUBLIC_KEY`) and posts the subscription to
`/api/v1/users/me/push-subscriptions`. Turning it off deletes it at the backend
and in the browser. Opening `/me` hands a subscription the browser already
holds to the backend again, so the two stay in step. The
service worker shows `{"title","body","url"}` and opens `url`, a path on this
origin, on click. The CSP allows the worker with `worker-src 'self'`.

## Administration

The admin app manages members, terms, posts, comments and files through the
backend's `/api/v1/admin/*`, and shows the audit log those calls leave. The
backend decides what is allowed; the app only hides what cannot work. Suspending
or withdrawing a member and hiding a post ask for a reason, which goes to the
audit log for good. The text of a member search can be an email, so it is sent
in a POST body and never put in the address. Published terms cannot be changed:
a change is a new version, with an optional time to take effect.

## Board

The user app has a board at `/posts`: anyone reads posts and comments, members
write and comment, and only the author deletes a post or a comment. The proxy lists the
board pages and its backend paths in `publicReadPaths`, which open GET and HEAD
to visitors while every other method still needs a session; the backend checks
membership and authorship again.
The search text, the UTC date range, the sort and the page of a list live in
the address (`useListQuery` in `packages/app`), so a reload, the back button and
a shared link show the same list. A new list screen gives that hook its rules and
puts the controls of `list-controls` above its rows, as `post-list` does.
Both backends serve the same contract under `/api/v1/posts`.

## Feature flags

Server code asks for a flag through the [OpenFeature](https://openfeature.dev/)
server SDK with a default: `flagEnabled(key, default, memberContext(session))`
from `packages/flags`. The flags live in a [flagd](https://flagd.dev/) flag
file and are evaluated in process by flagd's engine (`@openfeature/flagd-core`),
with the member's id as the targeting key and their `role`, so a flag can be
on for admins only or for a share of members.

| Flag               | Bundled | What                      |
| ------------------ | ------- | ------------------------- |
| `board-search-box` | off     | shows the post search box |

To flip a flag, edit `packages/flags/flags.json` and redeploy: on Vercel the
file is bundled into the build. Where the server has a file system that can
change under it (a container with a mounted file), set `FLAGS_FILE`; the file
is read again at most every 5 seconds and an invalid one keeps the last good
flags. For changes without a redeploy on Vercel, set another OpenFeature
provider (a flagd daemon, OFREP or a vendor) in `packages/flags/src/flags.ts`;
the calls stay. The backend gates search with its own flag (`board-search`) in
its own flag file: turn both on, or the box shows and searches answer 503.
`board-search-box` replaces the former `BOARD_SEARCH_ENABLED` variable, which
is no longer read.

## Languages

The screens come in Korean, the default, and English through
[next-intl](https://next-intl.dev/). The `NEXT_LOCALE` cookie, set by the
language menu, decides; without it the first offered language of the browser
does. The address stays the same in both.

Texts live in `packages/i18n/messages/<language>/common.json` for the shared
packages and in `apps/<app>/messages/<language>.json` for one app. A key missing
in Korean fails the type check, and the tests of `packages/i18n` fail when the
languages differ in keys or arguments, or when a source file holds Korean text.
The privacy policy and the terms of service are pages in `apps/web/src/content`.

## Theme

`packages/ui/src/styles/theme.css` holds every color, the radius and the font
tokens for both apps. It is the shadcn/ui Nova preset with base color
neutral and theme blue. To change it, pick a theme on
[ui.shadcn.com/create](https://ui.shadcn.com/create) and paste its `:root`
and `.dark` blocks over the ones in that file. Light, dark and system modes
use next-themes, as shadcn/ui recommends.

Add components with the shadcn CLI from an app directory, for example
`pnpm dlx shadcn@latest add dialog -c apps/web`; shared components land in
`packages/ui`.

## Deploy

Each app is its own Vercel project on the same repository, with Root
Directory `apps/web` or `apps/admin` and its own subdomain. Set
`API_BASE_URL`, `AUTH_ISSUER` and `AUTH_AUDIENCE` in each project; the server
does not start without them. `vercel.json` skips a build when the app and
its packages did not change.

To count rate limits per visitor, set `EDGE_CLIENT_SECRET` in both projects as
a sensitive variable for Production only, after the edge has it: an edge that
does not know the headers passes them on to the services. `API_BASE_URL` must
be https then, since the secret travels with every call. Previews keep the
shared limits.

Social sign-in runs in the user app only. Register the production callback
`https://<web domain>/api/auth/oauth/<provider>/callback` with each provider
(GitHub takes one callback per OAuth app, so production gets its own app),
set the same address as the backend's `APP__AUTH__OAUTH__<PROVIDER>__REDIRECT_URI`,
and set `AUTH_GOOGLE_CLIENT_ID` or `AUTH_GITHUB_CLIENT_ID` in the web project
to the backend's client ID. The client secret is set in the backend only.
Preview deployments get other addresses, so social sign-in works on the
production domain and locally on `http://localhost:3000` (not `127.0.0.1`).

## Workflow

Trunk-based development: `main` is the trunk. CI (`ci.yml`) runs on every push
to `main` and on every pull request; a red `main` is fixed or reverted before
anything else lands.

- Push straight to `main`: docs, comments, CI and tooling settings, and other
  small changes that no app builds.
- Use a short-lived branch and pull request (merged within a day, rebase, after
  review and green CI): larger features, and changes under `apps/` or
  `packages/`. Vercel builds production from `main` for each app whose files
  changed (`turbo-ignore`), so a push there deploys.
- `main` is protected against force-pushes and deletion. It requires no pull
  request and no status check, so these rules are a convention, not a GitHub
  gate.

## License

[MIT](LICENSE).
