# أنا طالب · Ana Taleb

**Student life. Simplified.** صاحبك في الفاك, your buddy at uni.

A mobile prototype of a student super-app for Tunisian universities: rides home, food sharing, housing,
PFE internships, study partners and a student wallet, in one friendly app in Tunisian Darija, English and French.
Everything runs on the phone with **fake demo data**: no server, no real people, no real money.

<!-- Screenshots: add images to docs/screenshots/ and reference them here.
| Welcome | Design system | … |
|---|---|---|
| ![](docs/screenshots/welcome.png) | ![](docs/screenshots/components.png) | |
-->

## 5-minute setup (Expo Go only)

You need Node.js 20+ and the **Expo Go** app on your phone (App Store / Play Store).

```bash
git clone <repo-url> ana-taleb
cd ana-taleb
npm install
npm start
```

Scan the QR code with the iPhone camera (iOS) or with Expo Go (Android).

- Phone and laptop on the same Wi-Fi.
- If Expo Go says _"You need to be signed in"_, your Wi-Fi gives the laptop a public IP (common on campus and
  event networks). Either run `npx expo login` and sign in to Expo Go with the same account, or connect the laptop
  to your phone's hotspot.
- If the QR code doesn't connect at all, try `npx expo start --tunnel`.

## Demo accounts

Every demo account uses the password **`Taleb2026!`**. The log-in screen also has one-tap shortcuts for them.

| Email                 | Who                        | Status       | What you see after log in                     |
| --------------------- | -------------------------- | ------------ | --------------------------------------------- |
| `amine@example.com`   | Amine, final-year engineer | approved     | The app, with lots of activity                |
| `oussema@example.com` | Oussema, master            | approved     | The app (housing + PFE)                       |
| `skander@example.com` | Skander, has a car         | approved     | The app (offers rides home)                   |
| `eya@example.com`     | Eya, first year            | not verified | The proof-of-student upload                   |
| `nour@example.com`    | Nour                       | pending      | The "Pending verification" screen             |
| `mariem@example.com`  | Mariem                     | rejected     | The rejection reason and "Resubmit documents" |

**Demo Admin** (plays the verification team, there is no backend): tap the logo **5 times** (or long-press it) on
the Welcome, verification or pending screen. It lists pending requests with Approve / Reject (with a reason), and
has **Reset demo data**.

## Try it: what to tap

**New student, end to end (about 2 minutes)**

1. Welcome → **Create account**. Fill the steps: email, password (watch the strength meter), name, date of birth
   (16+), university / faculty / year, optional photo, accept the terms.
2. **Verify you're a student**: pick "Student card" (front, back optional) or "Enrollment certificate", add a
   photo (camera or gallery; any picture works in the demo), then **Send for verification**.
3. You land on **Pending verification**. Tap the logo **5 times** → Demo Admin → **Approve** your request → back.
4. The pending screen updates by itself → "You're verified!" → **Enter Ana Taleb** → the app.

**The app**

- Bottom tabs: **Home**, **Rent**, **AI** (gold button in the middle), **Study**, **PFE**.
- Header: search, bell (notifications), avatar → **Settings**.
- Settings: Edit profile, Change password, Notifications, Appearance (Light / Dark / System), Language
  (English / العربية / Français), What's new (+ Check for updates), Help & support (contact form, email, WhatsApp,
  FAQ, Report a problem), Terms / Privacy / About, Reset demo data, Log out, Delete account.

**Shortcuts**: log in as `amine@example.com` / `Taleb2026!` for a busy account, or as `mariem@example.com` to see
a rejection and resubmit.

## Scripts

| Command                           | What it does                                                                   |
| --------------------------------- | ------------------------------------------------------------------------------ |
| `npm start`                       | Expo dev server (QR code for Expo Go)                                          |
| `npm run android` / `npm run ios` | Start and open on an emulator / simulator                                      |
| `npm run typecheck`               | TypeScript, strict                                                             |
| `npm run lint`                    | ESLint                                                                         |
| `npm test`                        | Vitest: data layer, schemas, demo data integrity, AI contract                  |
| `npm run data:generate`           | Regenerate `src/data/demo-data.json` (only after changing `scripts/demo-data`) |

## Folder structure

```
app/                 screens (Expo Router)
src/components/      design system (bubbles, chips, buttons, gold-orbit avatar and ring, sheet, toast…)
src/data/            schemas, demo snapshot, local database, repositories
src/features/        feature logic (ai, profile…)
src/i18n/            Darija (ar), English, French + RTL helpers
src/lib/ · src/theme/
scripts/demo-data/   deterministic demo-data generator
examples/ai-service-reference/   starting point for the AI service
assets/ · brand/ · docs/
```

Docs: [project context](CLAUDE.md) · [plan](docs/PLAN.md) · [decisions](docs/DECISIONS.md) · [AI contract](docs/AI_CONTRACT.md)

## AI assistant

The AI tab talks to the AI service (`examples/ai-service-reference/server.mjs`, Gemini) when the app's `.env` has
`EXPO_PUBLIC_AI_SERVICE_URL`, and to a built-in offline mock when it is empty. To run the real assistant:

1. In `examples/ai-service-reference/`, put the Gemini key in `.env` (see its `.env.example`) and run `node server.mjs`.
2. In the app's `.env` keep `EXPO_PUBLIC_AI_SERVICE_URL=http://localhost:8787` (in Expo Go the app swaps
   `localhost` for your laptop's Wi-Fi address), then `npx expo start -c`.

The header of the AI tab says "Demo assistant" when the mock is answering. The app never contains model keys; see
[docs/AI_CONTRACT.md](docs/AI_CONTRACT.md) and [the service README](examples/ai-service-reference/README.md).

## Known limitations

- **NFC/RFID payments are simulated.** Expo Go can't use NFC; a dev build can swap in real NFC later.
- **Payments are fake.** Every top-up and payment is labelled TEST.
- **AI needs the service running.** With an empty `EXPO_PUBLIC_AI_SERVICE_URL` the AI tab uses the offline mock.
- **Data stays on one phone.** No sync between devices; reset any time.
- Student verification checks fake demo IDs; a real launch needs a university partnership.

## What's inside

- **Accounts**: create account (stepper), log in, forgot password (demo code), proof of student status, waiting
  screen, approval celebration or rejection with reason, hidden Demo Admin.
- **Home**: feed of free food, rides home and general posts; like, comment, save, share, "I'm in / I'll take it",
  message the author, report / block / hide; "New posts" pill; composer for every post type.
- **Rent**: rentals with filters (city, price, type, roommates, availability, near my university), sort, saved,
  detail screen, contact, safety tip.
- **AI** (center tab): chat with streaming text and action cards that open the real screens.
- **Study**: live-style study-partner cards (online now, place, time, spots), join with link and reminder.
- **PFE**: 70 fictional offers; License / Engineering / Master, filters, deadline countdown, copy email, save,
  apply, track the application, "Ask the AI".
- **Also**: messages with unread badges, notifications center, search, public student profiles.
- **Settings**: edit profile, change password, notification toggles, appearance, language, what's new with
  changelog, help & support, legal, reset demo data, log out, delete account (wipes your data from the phone).
- Light / dark / system theme; English, Darija (full RTL) and French.

## Roadmap

1. Wallet with Parent view and simulated tap-to-pay
2. Real backend behind the same repositories; real AI service (docs/AI_CONTRACT.md)

## License

No license: all rights reserved for now. Please ask before reusing any code, text or brand assets.

The brand (name, logo, posters) belongs to the Ana Taleb team. Fonts are SIL Open Font License (Google Fonts).
`anataleb.tn` and every student, company and merchant in the demo data are fictional.
