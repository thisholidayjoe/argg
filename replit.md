# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

## Artifacts

### ARGG - Daily Gratitude (expo, slug: gratitude-app)

A daily gratitude journaling mobile app. Users log one thing they're grateful for each day.

**Features:**
- Auth: Email/password signup + Google/Apple SSO
- GDPR/CCPA-compliant consent for email/SMS
- Age gate at signup: must be 13+ (COPPA); DOB stored in DB; server-side validation
- Email change with confirmation link (Resend via API server)
- Daily rotating background photos — uploaded by admin via GCS object storage; falls back to 3 built-in images
- Prompt screen: "I'm grateful for yesterday because..." with 4 category buttons
  - Adventure, Romance, Grit, Grace
- Slide-in text entry screen per category with appropriate labels/placeholders
- Post-entry completion screen with daily quote + mood tracker (happy/neutral/sad)
- Log screen: AI Log Analyst chat box + sentiment line graph + scrollable journal entries
- Admin panel (tabbed): Photos tab (upload/delete background images) + Quotes tab (add/delete motivational quotes)
- Profile screen: update username/password/email, view consent settings, logout

**AI Log Analyst (Log screen, above chart):**
- Powered by OpenAI gpt-5.2 via Replit AI Integrations (no API key required)
- Server-side only — mobile app never talks to OpenAI directly
- 10 questions/day limit per user, tracked in DB
- Crisis keyword detection: if detected, returns 988 Lifeline message instead of AI
- One-time consent modal with full disclosure before first use
- Suggested prompts: tap-to-send preset questions
- 90-day rolling window for live entries; older entries are auto-summarized into `period_summaries`
- Strict system prompt: recap/report only, no therapy, no advice, no psychoanalysis
- `POST /api/ai/summaries/generate` — auto-generates a 90-day summary when window closes

**Admin access:** Set `email: "jfreeman@digitopia.agency"` during signup to gain admin privileges

**Storage:**
- PostgreSQL (Replit built-in, via API server) — users, gratitude entries, quotes, user settings, AI counts, period summaries
- AsyncStorage (local device only) — session cache (`argg_current_user`) + theme preference (`argg_skin`)
- Google Cloud Storage (via API server) — admin-uploaded background photos
- Photo list persisted at `artifacts/api-server/data/photos.json`

**Database tables:** `users`, `gratitude_entries`, `quotes`, `user_settings`, `ai_daily_counts`, `period_summaries`
- `users` has new columns: `date_of_birth DATE`, `ai_consent_given BOOLEAN`
- Admin email: `jfreeman@digitopia.agency` — auto-elevated to admin on signup
- All data is server-side; app data survives reinstall and works across devices

**API Server routes:**
- `GET /api/ai/status/:userId` — returns consent, queriesUsedToday, queryLimit
- `POST /api/ai/consent` — sets ai_consent_given = true for user
- `POST /api/ai/query` — runs AI query against user's log (userId + message in body)
- `POST /api/ai/summaries/generate` — generates 90-day period summary if window complete
- `POST /api/photos/upload-url` — get presigned GCS upload URL
- `POST /api/photos` — register uploaded photo
- `GET /api/photos` — list all photos
- `DELETE /api/photos/:id` — remove a photo
- `GET /api/photos/today` — today's background (deterministic day-based rotation)
- `GET /api/photos/:id/serve` — stream photo bytes from GCS
- `POST /api/email-change/request` — send confirmation email via Resend
- `GET /api/email-change/confirm` — validate token, return success page + deep link

**Navigation:**
- Facebook-style bottom tab bar with 3 tabs (praying hands, notebook-edit, user silhouette)
- Admin users get a 4th gear icon tab for the admin panel
- Tab routes live in `app/(main)/(tabs)/`; stack-only screens remain in `app/(main)/`

**Files:**
- `app/(auth)/login.tsx` — Login screen
- `app/(auth)/signup.tsx` — Signup with GDPR/CCPA consent
- `app/(main)/(tabs)/_layout.tsx` — Custom bottom tab bar layout
- `app/(main)/(tabs)/home.tsx` — Main daily prompt screen; fetches today's background from API
- `app/(main)/(tabs)/log.tsx` — Journal log with sentiment graph (react-native-svg)
- `app/(main)/(tabs)/profile.tsx` — Profile + settings + email change
- `app/(main)/entry.tsx` — Text entry with category mapping (stack screen)
- `app/(main)/complete.tsx` — Post-entry: quote + mood tracking (stack screen)
- `app/(main)/admin.tsx` — Admin panel: Photos tab + Quotes tab (stack screen)
- `app/confirm-email.tsx` — Deep link handler for email confirmation
- `context/AuthContext.tsx` — Auth state, email change helpers
- `context/AppContext.tsx` — Entries, quotes, mood state — all API-backed via PostgreSQL
- `artifacts/api-server/src/routes/photos.ts` — Photo management API
- `artifacts/api-server/src/routes/email-change.ts` — Email change API (Resend)
- `artifacts/api-server/src/lib/objectStorage.ts` — GCS client wrapper
- `constants/colors.ts` — Warm earth tone palette (cream, golden brown)
- `assets/images/daily_bg_1-3.png` — AI-generated daily background photos (fallback)
- `assets/images/icon.png` — AI-generated botanical leaf icon

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
