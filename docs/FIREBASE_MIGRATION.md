# Firebase Migration Plan — PortfolioAI

Status: **design only**. No Firebase code has been activated. The app currently runs in
guest/localStorage mode and must keep working until this migration is completed and verified.

## Current state (verified)

- `frontend/src/services/firebase/firebaseConfig.ts` already initializes Firebase **only if**
  all `VITE_FIREBASE_*` env vars are present and non-placeholder. Otherwise it logs
  "Zero-Setup Local Mode" and auth falls back to `mockAuthService`.
- `mockAuthService` local paths accept **any** email/password and generate a random
  `user_local_*` uid — this is demo behavior, not real authentication.
- `portfolioDb.ts` already implements a dual path: Firestore at
  `users/{uid}/portfolios/{id}` when configured, with localStorage fallback and
  dual-write (Firestore + local cache) on save.
- Guest portfolios are stored under `portfolio_ai_portfolios_<uid>` in localStorage
  (e.g. `guest_local_user`).

## Security gaps to close during migration

1. **Demo auth accepts any password** — must be replaced by real Firebase Auth
   (Email/Password + Google) before claiming authentication works.
2. **No Firestore security rules exist** — `firestore.rules` (repo root) must be
   deployed so users can only access `users/{their-uid}/portfolios/*`.
3. **Guest → account migration** — portfolios created as a guest live only in that
   browser's localStorage. On first real login we should copy them into Firestore
   under the new uid (one-time, idempotent by portfolio id).
4. **Public portfolio pages** currently read localStorage only; if public sharing
   across devices is desired, published snapshots need a separate public-readable
   collection (e.g. `publicPortfolios/{slug}`) — out of scope for phase 1.

## Implementation phases

### Phase 0 — prerequisites (user action)
1. Create a Firebase project at https://console.firebase.google.com.
2. Enable **Authentication → Sign-in method**: Email/Password and Google.
3. Create a **Firestore Database** (production mode, region closest to users).
4. Install Firebase CLI (`npm i -g firebase-tools`), run `firebase login`,
   `firebase init firestore`, then `firebase deploy --only firestore:rules`
   using the `firestore.rules` file in this repo.

### Phase 1 — wire configuration (no code change expected)
Set these Netlify env vars (build-time, then clear-cache redeploy):
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`

The Firebase web API key is **not** a secret — it identifies the project and is
protected by Auth + Firestore rules. Never put service-account credentials in the
frontend.

### Phase 2 — verification checklist
- [ ] `isFirebaseConfigured` becomes true; console shows real-credentials init.
- [ ] Sign up with email/password actually rejects wrong passwords on second login.
- [ ] Google sign-in popup works.
- [ ] Save a portfolio → appears in Firestore under `users/{uid}/portfolios`.
- [ ] Sign in from a second browser/device → portfolios sync.
- [ ] Firestore rules deny access to another user's path (test with a second account).
- [ ] Guest mode still works when env vars are removed.

### Phase 3 — guest migration (small code change, do only after Phase 2 passes)
In the login success path: if `portfolio_ai_portfolios_guest_local_user` (or the
previous local uid key) exists and the Firestore collection for the new uid is
empty, `setDoc` each portfolio into `users/{uid}/portfolios/{id}` and keep the
localStorage copy as cache. Must be idempotent — skip ids already present.

### Phase 4 — optional hardening
- Firestore TTL/backup policy, App Check, rate limits on Auth.
- Server-side ownership checks are unnecessary for Firestore-direct access **as
  long as rules are deployed**; the Render backend never touches user data today.

## Rollback

Remove the `VITE_FIREBASE_*` vars and redeploy — the app returns to localStorage
mode automatically. Firestore data is untouched.
