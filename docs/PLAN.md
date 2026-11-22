# Ana Taleb (أنا طالب): build plan

Source of truth for scope: [CLAUDE.md](../CLAUDE.md). Small decisions: [DECISIONS.md](DECISIONS.md).
AI service: [AI_CONTRACT.md](AI_CONTRACT.md).

Since the `mobile-only` branch, Ana Taleb is **one Expo app with no server**: the demo data ships with the app and
lives on the phone.

## 1. Folder structure

```
app/                         Expo Router routes (screens)
  _layout.tsx                fonts + local data behind the splash, providers
  index.tsx                  welcome (Phase 1: auth gate)
  dev/components.tsx         design-system preview
src/
  components/                design system: AppText, Button, Chip, BubbleCard, Avatar, ProgressRing,
                             Skeleton, EmptyState/ErrorState, ScreenHeader, BottomSheet, Toast, Screen
  data/
    schemas/                 zod domain schemas (student, post union, wallet, pfe, study, social…)
    reference/tunisia.ts     cities, universities, faculties, spots, subjects, stacks
    records.ts               stored record shapes + DemoDataset
    demo-data.json           committed snapshot (generated, ~1 MB)
    db.ts · dates.ts         LocalDb: snapshot + AsyncStorage overlay, date shifting, reset
    repositories/            interfaces (types.ts) + local implementation (local.ts)
    DataProvider.tsx         opens the db, exposes repositories and resetDemoData
  features/
    ai/                      AIProvider, Mode 1 context builder, mock + HTTP providers, SSE parser
    profile/completion.ts    progressive profile checklist
  i18n/                      i18next, ar/en/fr, useDirection() for RTL
  lib/                       errors, money, storage adapter
  theme/                     tokens + fonts
scripts/
  demo-data/                 deterministic generator (faker), demo accounts, raw material
  generate-demo-data.ts      writes src/data/demo-data.json
examples/ai-service-reference/   tiny Node server implementing AI contract Mode 1
assets/ · brand/ · docs/
```

## 2. Data model (local collections)

All money is integer **millimes** (1 TND = 1000). Ids are 24-hex strings. Dates are ISO strings.

| Collection                            | Key fields                                                                                                                                                                                                                                                                 |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| students                              | studentId (TN24-00001), cardCode (`AT1\|id\|code`), names, university, faculty, level, year, isFinalYear, city, homeCity, livesIn, hasCar, needs[], dietary[], monthlyBudget, bio, skills[], language, onboardingCompleted, verifiedAt, blockedIds[], savedPostIds[], demo |
| parents / parentLinks                 | parent name/email (example.com), invite code, status pending/active/revoked                                                                                                                                                                                                |
| posts                                 | authorId, type ride/food/housing/study/general, title, body, city, **details** (zod discriminated union), counts                                                                                                                                                           |
| comments, conversations, messages     | chat threads per post or study group, per-participant read markers                                                                                                                                                                                                         |
| studyGroups                           | subject, university, members, next session, group conversation                                                                                                                                                                                                             |
| companies, pfeOffers, pfeApplications | fictional companies, offers with stack/deadline, application history                                                                                                                                                                                                       |
| merchants, wallets, transactions      | balance ≥ 0, budgets, signed transactions with idempotency keys, all `test: true`                                                                                                                                                                                          |
| notifications, reports                | personalized by needs; moderation demo                                                                                                                                                                                                                                     |

## 3. How data works without a server

- `npm run data:generate` runs the original seed logic (seeded faker, same ids and content as the old MongoDB seed)
  and writes `src/data/demo-data.json`. A test fails if the committed file and the generator drift apart.
- At startup `LocalDb.open()` loads the snapshot and shifts every date by whole days from the snapshot anchor
  to today, so rides, food expiry and deadlines always look current.
- Screens use **repositories** only (`students`, `posts`, `wallet`, `pfe`, `study`, `chat`, `notifications`).
  A write replaces a collection in memory and saves it (debounced) to AsyncStorage with the shift it was saved at;
  on a later day saved changes move forward with the rest of the data.
- **Reset demo data** (Welcome screen, later Settings) deletes the saved changes and reloads the snapshot.

## 4. Auth (Phase 1)

```
Welcome → Student ID screen
   ├─ Scan card (camera permission?) ─ granted → QR "AT1|TN24-00001|XXXXXX" → students.findByCardCode ─┐
   │                                   └ denied / unreadable → manual entry (always visible)          │
   └─ Type ID (TN24-00001, auto-uppercase, format check) → students.findByStudentId ───────────────────┤
                                                                                                        ▼
                       not found → inline error │ found → mark verified → save session (expo-secure-store)
                                                                                                        ▼
                 onboardingCompleted? ── no → Needs (multi-select) → Profile steps → Home
                                      └─ yes → Home (completion ring + checklist)
App start: session in secure store → restore → Home. Logout clears it. Unknown session id → back to Welcome.
```

## 5. AI

`AIProvider` with `MockAIProvider` (default, deterministic) and `HttpAIProvider` (`EXPO_PUBLIC_AI_SERVICE_URL`,
per-device token, SSE over `expo/fetch`). Mode 1: the app builds the context (`buildAIContext`) and the service
answers with text and action cards. Mode 2 (tool loop) is documented for later. The Assistant tab arrives in Phase 5.

## 6. Navigation (target)

```
index (redirect hub + guard anchor) · (auth)/welcome · (auth)/student-id · (auth)/scan · (auth)/verified
onboarding/needs · onboarding/profile        ← guarded with Stack.Protected (signed out / onboarding / app)
(app)/home (Phase 1) → Phase 2 turns (app) into tabs: home · go (rides | food | housing) · study · wallet (+ Parent view) · assistant
pfe/ (locked unless final year) · post/[id] · compose/[type] · chat/[id] · notifications · settings
dev/components · dev/merchant
```

Every list screen: skeleton, empty, error with retry, pull-to-refresh.

## 7. Demo logins

| Student ID     | Who                                   | Story                                                                            |
| -------------- | ------------------------------------- | -------------------------------------------------------------------------------- |
| **TN24-00001** | Amine Trabelsi, ENISo final year      | Rich account: all pillars, PFE unlocked, parent linked (code TRB7K2), 86.500 TND |
| **TN24-00002** | Eya Gharbi, FST L1                    | First sign-in: verification + needs onboarding                                   |
| **TN24-00003** | Skander Jebali, ENIM, has a car       | Offers rides Monastir ↔ Tunis; pending parent code K7M2QA                        |
| **TN24-00004** | Mariem Hammami, FSS Sfax              | Foyer, food sharing, study partners                                              |
| **TN24-00005** | Oussema Mejri, IHEC master final year | Housing search + finance PFE                                                     |
| **TN24-00006** | Nour Ayari, ISITCOM L3                | Low balance 2.300 TND, parent linked (code AYR4N8)                               |

## 8. Phases

| Phase | Scope                                                                                               | Status |
| ----- | --------------------------------------------------------------------------------------------------- | ------ |
| 0     | scaffold, tokens, schemas, design system, demo data                                                 | done   |
| —     | mobile-only cleanup: local data layer, AI contract v1                                               | done   |
| 1     | auth (ID + card scan) + onboarding + profile checklist, on local data                               | done   |
| 2     | feed, rides, food, housing (state machines in repositories)                                         | next   |
| 3     | wallet, **Parent view inside Wallet** (invite code, balance, TEST top-up), simulated NFC tap-to-pay |        |
| 4     | PFE hub + study partners + chat                                                                     |        |
| 5     | Assistant tab on `AIProvider` (action cards open real screens)                                      |        |
| 6     | polish, i18n/RTL, accessibility, README screenshots, demo script                                    |        |

Risks: Expo Go cannot do NFC (simulated); RTL switching is JS-side; AsyncStorage keeps changes per device only;
the demo snapshot is ~1 MB in the bundle.
