# AI service: reference server (Mode 1, Gemini)

A dependency-free Node server (Node 20.12+) that implements [docs/AI_CONTRACT.md](../../docs/AI_CONTRACT.md)
Mode 1. With a Gemini API key it answers with Gemini; without one it sends placeholder answers.

## Setup

1. Get a key at <https://aistudio.google.com/apikey>.
2. In this folder, copy `.env.example` to `.env` (if it isn't there yet) and paste the key:
   ```
   GEMINI_API_KEY=your-key
   GEMINI_MODEL=gemini-3.8-flash
   GEMINI_THINKING_LEVEL=low
   GEMINI_FALLBACK_MODELS=gemini-3.5-flash-lite
   PORT=8787
   ```
3. Start it:
   ```bash
   node server.mjs
   # AI reference service · Gemini (gemini-3.8-flash, thinking low, backup gemini-3.5-flash-lite)
   #   This laptop:  http://localhost:8787
   #   Your Wi-Fi:   http://192.168.1.23:8787
   ```
4. Point the app at it: the app's root `.env` already has `EXPO_PUBLIC_AI_SERVICE_URL=http://localhost:8787`.
   In Expo Go (phone or emulator) the app replaces `localhost` with your laptop's Wi-Fi address by itself. You can
   also write the "Your Wi-Fi" address shown above. Restart Expo with `npx expo start -c` after changing `.env`.
5. Open the AI tab and ask something. The terminal prints one line per message, for example
   `chat · ar · assistant · 3 result(s) · gemini-3.8-flash answered in 1840 ms`.

The key lives only in this folder's `.env`. Never put it in the app's `.env`: every `EXPO_PUBLIC_*` value is
built into the app, and anyone can read it.

## What it does

- `POST /v1/devices` issues a per-device token (kept in memory, so a restart forgets them; the app registers
  again by itself).
- `POST /v1/chat` checks the token, rate-limits (30/min/device), validates the body, and streams
  `text` → `card` → `done` events.
- With Gemini, the system prompt carries the Ana Taleb voice, the answer language (`ar` = Darija in Arabic
  script), the student profile and the results the app found. Text streams from Gemini's `streamGenerateContent`
  endpoint, and the cards are the first three results, so tapping a card opens the real item in the app.
- `GEMINI_THINKING_LEVEL` (`low` by default, `medium` or `high`) trades speed for reasoning. Leave it empty for
  models without thinking levels, such as Gemini 2.5.
- When the main model is busy (Google's `429`/`503` "high demand") or has not started answering after 12 s, the
  server tries `GEMINI_FALLBACK_MODELS` (default `gemini-3.5-flash-lite`; empty = retry the main model once), all
  before any text reaches the app and within 25 s. The log line says which model answered.
- If Gemini still fails (bad key, quota, blocked or empty answer, timeout after 25 s), the app gets an `error` event
  and shows "try again". The details are printed in this terminal.

The curl examples are in the contract.

## Troubleshooting

| What you see                                             | Why, and the fix                                                                                                                                                                                                                                                                                        |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AI tab header says "Demo assistant", canned answers      | The app's `.env` has no `EXPO_PUBLIC_AI_SERVICE_URL`, or Expo was not restarted with `npx expo start -c` after editing it.                                                                                                                                                                              |
| "Can't reach the assistant" in the chat                  | The phone cannot open the server. Open `http://<Your Wi-Fi address>:8787/health` in the phone's browser: it must show `{"status":"ok"…}`. If not: same Wi-Fi for both, allow Node in the Windows/macOS firewall (private networks), and avoid campus Wi-Fi that isolates devices (use a phone hotspot). |
| "The assistant didn't answer"                            | The server was reached but Gemini failed. The reason is in this terminal (`Gemini 400/403/429 …`): check the key, the model name and your quota.                                                                                                                                                        |
| `503 … high demand` or `every model was busy` in the log | Google is overloaded right now. The backup model usually answers; if both are busy, wait a minute or put another current model in `GEMINI_FALLBACK_MODELS`.                                                                                                                                             |
| Answers like `Hi Amine! 2 result(s) for "…"`             | The server has no `GEMINI_API_KEY`: it says "placeholder answers" when it starts.                                                                                                                                                                                                                       |
| Works on the laptop, not with `npx expo start --tunnel`  | The tunnel only forwards Expo. Use the Wi-Fi address, or expose port 8787 with its own HTTPS tunnel and put that URL in the app's `.env`.                                                                                                                                                               |
