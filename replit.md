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
- Daily rotating inspirational background photo (3 images, changes by day hash)
- Prompt screen: "I'm grateful for yesterday because..." with 4 category buttons
  - Adventure, Romance, Grit, Grace
- Slide-in text entry screen per category with appropriate labels/placeholders
- Post-entry completion screen with daily quote + mood tracker (happy/neutral/sad)
- Log screen: sentiment line graph + scrollable journal entries
- Admin panel: add/delete motivational quotes (accessible only to admin users)
- Profile screen: update username/password, view consent settings, logout

**Admin access:** Set `email: "admin@argg.app"` during signup to gain admin privileges

**Storage:** AsyncStorage (local, no backend) — all data stored on device

**Files:**
- `app/(auth)/login.tsx` — Login screen
- `app/(auth)/signup.tsx` — Signup with GDPR/CCPA consent
- `app/(main)/home.tsx` — Main daily prompt screen with photo background
- `app/(main)/entry.tsx` — Text entry with category mapping
- `app/(main)/complete.tsx` — Post-entry: quote + mood tracking
- `app/(main)/log.tsx` — Journal log with sentiment graph (react-native-svg)
- `app/(main)/admin.tsx` — Admin panel for quote management
- `app/(main)/profile.tsx` — Profile + settings
- `context/AuthContext.tsx` — Auth state + AsyncStorage
- `context/AppContext.tsx` — Entries, quotes, mood state + AsyncStorage
- `constants/colors.ts` — Warm earth tone palette (cream, golden brown)
- `assets/images/daily_bg_1-3.png` — AI-generated daily background photos
- `assets/images/icon.png` — AI-generated botanical leaf icon

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
