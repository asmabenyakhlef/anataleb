# Ana Taleb (أنا طالب): project context

## What we are building

A **prototype** of "Ana Taleb", a student-only super-app for **all university students in Tunisia**.
Tagline: "Student life. Simplified." (Darija: صاحبك في الفاك, "your buddy at uni").
It replaces scattered Facebook groups and word of mouth with one verified, friendly app.

Everything runs on **fake demo data stored on the phone**. No server, no real payments, no real personal data.
The goal is a convincing, polished, demo-ready prototype that works end to end on a real phone through Expo Go.

## Stack (fixed, do not change without asking)

- **One Expo app at the repo root** (no workspaces, no backend). React Native + **Expo (latest stable SDK, now 58)**,
  TypeScript strict, **Expo Router** (`app/`). Must run in **Expo Go** (no custom native modules).
- **Data:** a typed data layer in `src/data`. Repository interfaces (`src/data/repositories/types.ts`) backed by a
  local adapter over the committed demo snapshot (`src/data/demo-data.json`). Changes are kept in memory and saved
  per collection with AsyncStorage. "Reset demo data" restores the snapshot. Dates in the snapshot are shifted to
  today when loaded. A remote backend can implement the same interfaces later.
- **Validation:** zod schemas in `src/data/schemas`. **Session:** `expo-secure-store`.
- **AI:** `AIProvider` interface (`src/features/ai`): `MockAIProvider` by default, `HttpAIProvider` for the teammate's
  service when `EXPO_PUBLIC_AI_SERVICE_URL` is set. Contract: `docs/AI_CONTRACT.md`. **No model keys or secrets in the app.**
- **Libraries allowed (Expo Go compatible):** expo-router, zustand, react-native-reanimated, react-native-gesture-handler,
  react-native-svg, expo-camera, expo-image-picker, expo-secure-store, expo-haptics, expo-localization, expo-font,
  @expo-google-fonts/*, @expo/vector-icons, @react-native-async-storage/async-storage, expo-crypto,
  expo-clipboard, @react-native-community/datetimepicker, react-native-worklets.
- **Tests:** Vitest for plain TypeScript (data layer, schemas, AI contract). ESLint + Prettier. `npm run typecheck` must pass.

## Brand (source of truth is /brand, tokens in src/theme/tokens.ts)

- Name: **Ana Taleb** / **أنا طالب** ("I'm a student").
- Personality: friendly, reliable, local. Voice: warm Tunisian Darija, a little cheeky, like the friend in your
  year who always knows where to go. Short lines, real student situations, never corporate.
- Colors: Ink navy `#1E3349` (text, CTA band) | Slate blue `#526984` (secondary, icon tiles) |
  Sunny gold `#EFB057` (highlights, accent) | Paper cream `#FCF6EC` (main background, chat bubbles) |
  Mist `#B8C3CD` (soft details).
- Fonts (free, OFL): **Baloo Bhaijaan 2 ExtraBold** (headlines, big text), **Tajawal** Medium/Bold (body, Arabic, chat),
  **Montserrat** SemiBold with wide tracking (Latin small caps, tagline).
- Logo: a student seen from behind with a graduation cap inside a gold orbit (crescent). Use the files from `/brand`.
  Never redraw or recolor the logo. Use the mono versions on busy backgrounds.
- UI language: **chat bubbles are the core visual idea** (cards look like rounded bubbles, slight tilt on hero
  elements only), generous rounded corners (20-28px), flat colors, gold orbit motif for progress rings and avatars,
  no gradients, no drop-shadow clutter.
- Copy: UI strings live in i18n files (`src/i18n/locales/<lang>/<area>.json`). Languages: **English, Arabic (Darija,
  RTL) and French**, all complete. Never hardcode user-facing strings.
- Themes: Light, Dark and Follow system (`src/theme`, `useTheme()` / `makeStyles()`); saved on the device.

## Product scope (6 pillars + AI)

1. **Rides home:** students with a car offer free seats; others request them.
2. **Food sharing:** post extra food, claim food, get cheap meal ideas.
3. **Housing:** rooms, colocations, "looking for a place" posts.
4. **PFE hub (final-year only, AI-managed):** company PFE books, matching, application help and tracking.
5. **Study partners:** channels per subject, partner matching, study sessions, chat.
6. **Wallet:** budgets and spending insights; student pays by **NFC/RFID tap** (simulated). A **Parent view** inside
   Wallet shows the parent link (invite code), the balance and a fake top-up clearly labelled TEST. (There is no
   separate parent portal any more: in the demo the parent uses the student's phone.)
7. **AI assistant (agentic):** built by a teammate as a separate service. The app talks to it only through
   `docs/AI_CONTRACT.md` (Mode 1: message + context prepared by the app; Mode 2: tool loop, documented for later).

## Auth and verification (important)

- Students create an account (email + password, name, date of birth, 16+, university, faculty, year, optional photo,
  accept Terms/Privacy), then must **prove student status** (student card photo front/back, or enrollment certificate)
  before using the app. Statuses: unverified → pending → approved | rejected (with reason, resubmit).
- Passwords are stored as salted SHA-256 (expo-crypto); the session lives in expo-secure-store; auto-login.
- No backend: a hidden **Demo Admin** screen (5 taps on the logo) approves/rejects through the
  `VerificationRepository` interface, so a real admin panel can replace it.
- Route guards in `app/_layout.tsx`: signed out → (auth); signed in but not approved-and-acknowledged → verify;
  approved → app. Only verified students' posts are visible.

## Engineering rules

- Plan first, then implement in small phases. After each phase: run typecheck, lint, tests; commit with a clear message.
- No secrets in git or in the app bundle (`EXPO_PUBLIC_*` values are public). Provide `.env.example`.
- Screens never touch `db` directly for business rules: go through repositories. Identity comes from the session.
- Every list screen has: loading skeleton, empty state, error state with retry, pull-to-refresh.
- Touch targets >= 44px, readable contrast, RTL-safe layouts (use `useDirection()`, start/end, not left/right).
- Demo data must look real but be obviously synthetic (no real people, no real phone numbers). It is generated
  deterministically by `npm run data:generate` (scripts/demo-data) and committed; a test fails if they drift.
- No `console.*` in app code. Decide small things yourself and record them in `docs/DECISIONS.md`.
- Expo Go limits: NFC/RFID cannot run in Expo Go. Build a convincing **simulated tap-to-pay** flow behind a
  `PaymentTerminal` interface so real NFC (dev build + react-native-nfc-manager) can replace it later.

## Commands that must always work

`npm start` (Expo), `npm run android`, `npm run ios`, `npm run typecheck`, `npm run lint`, `npm test`,
`npm run data:generate` (only when the demo data generator changes).

## Expo SDK notes (verified against SDK 58 docs)

- Install native-ish deps with `npx expo install <pkg>` so versions match the SDK.
- Routes live in `app/`. `initialRouteName` is removed in SDK 58: use `unstable_settings = { anchor }`.
- `EXPO_PUBLIC_*` vars are inlined at bundle time; read them with static `process.env.EXPO_PUBLIC_X`.
- TypeScript 6 does not load `@types/node` by default: Node-only files add `/// <reference types="node" />`.
- `react-dom` is pinned to the React version with `overrides` (expo-router's web deps would pull a newer one).
- Streaming HTTP responses need `fetch` from `expo/fetch` (the default React Native fetch cannot stream).
