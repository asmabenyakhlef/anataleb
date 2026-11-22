# AI service contract (v1)

For the teammate building the Ana Taleb AI service. You don't need to read the app's code: this page, the
reference server in [`examples/ai-service-reference`](../examples/ai-service-reference) and the zod schemas in
[`src/features/ai/types.ts`](../src/features/ai/types.ts) are the whole contract.

**Two modes.** Build **Mode 1** first; it is what the app uses today. Mode 2 is for later.

- **Mode 1 (default): context in, answer out.** The app sends the user's message plus a small context it prepared
  (profile, current screen, a few relevant local results). You stream back text and optional action cards. No tool loop.
- **Mode 2 (advanced): tool loop.** You ask the app to run tools on its local data and continue with the results.

There is no backend: all student data lives on the phone. The app only ever sends what is listed below.

---

## Auth: per-device token

No model keys or secrets are ever inside the app. Each install registers once and gets a token from you.

```
POST /v1/devices
Content-Type: application/json

{ "deviceId": "dev_lz3k9a1q2w3e", "platform": "ios", "appVersion": "0.2.0" }
```

`201 Created`

```json
{ "token": "dt_4f1c…", "expiresAt": "2026-12-22T10:00:00.000Z" }
```

Every chat call sends `Authorization: Bearer <token>`. If you answer `401`, the app deletes the token, registers
again and resends the message once (so restarting a service that keeps tokens in memory is invisible to users).
A second `401` is shown as an error. Use the token for rate limiting (the reference server allows 30 messages
per minute per device). Keep your model keys on your server.

---

## Mode 1: `POST /v1/chat`

### Request

```
POST /v1/chat
Authorization: Bearer dt_4f1c…
Content-Type: application/json
Accept: text/event-stream
```

```json
{
  "mode": "context",
  "message": "المترو فاتني، كيفاش نوصل للدار؟",
  "locale": "ar",
  "history": [
    { "role": "user", "text": "Salut" },
    { "role": "assistant", "text": "Salut Amine ! Tu as besoin de quoi ?" }
  ],
  "context": {
    "screen": "rides",
    "profile": {
      "firstName": "Amine",
      "university": "US",
      "faculty": "ENISO",
      "level": "engineering",
      "year": 3,
      "isFinalYear": true,
      "city": "Sousse",
      "homeCity": "Tunis",
      "hasCar": false,
      "needs": ["rides", "food", "housing", "pfe", "study", "wallet"],
      "dietary": ["halal"],
      "skills": ["React", "Node.js", "Python"],
      "monthlyBudget": 320000
    },
    "results": [
      {
        "kind": "ride",
        "id": "64f1a2b3c4d5e6f708192a3b",
        "title": "Sousse → Tunis",
        "subtitle": "Sahloul",
        "facts": { "departAt": "2026-11-27T17:30:00.000Z", "seatsLeft": 2, "contribution": 0 }
      }
    ]
  }
}
```

| Field             | Meaning                                                                                                                                               |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `locale`          | `ar` (Tunisian Darija, answer in Arabic script), `en` or `fr`. Answer in this language.                                                               |
| `history`         | Up to 10 previous turns, oldest first.                                                                                                                |
| `context.screen`  | `home`, `rides`, `food`, `housing`, `pfe`, `study`, `wallet` or `assistant`.                                                                          |
| `context.profile` | The student. No student ID, no card code, no names of other students.                                                                                 |
| `context.results` | Up to 8 items the app found locally for this message. `kind`: `ride`, `food`, `housing`, `pfe_offer`, `study_group` (a study-partner post), `budget`. |
| `facts`           | Small key → string/number/boolean map. Money is in **millimes** (1 TND = 1000). Dates are ISO 8601 UTC.                                               |

How the app chooses results: it detects the topic from keywords (Darija, English, French), falling back to
the current screen, then runs the matching local search (open rides toward the home city, available food in the
student's city, open rooms sorted by budget, PFE offers ranked by matching skills, study groups with free seats,
a 30-day wallet summary). If nothing matches, `results` is empty: answer anyway.

### Response: Server-Sent Events

`200`, `Content-Type: text/event-stream`. Each event is one JSON object on a `data:` line; `event:` repeats
its `type`.

```
event: text
data: {"type":"text","delta":"لقيتلك "}

event: text
data: {"type":"text","delta":"زوز كرهبات 🚗"}

event: card
data: {"type":"card","card":{"title":"Sousse → Tunis","subtitle":"Friday 17:30 · 2 seats","action":{"type":"open","target":"ride","id":"64f1a2b3c4d5e6f708192a3b"}}}

event: done
data: {"type":"done"}
```

| Event   | Payload                                                                                      | App behavior                                                                                        |
| ------- | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `text`  | `{ "delta": string }`                                                                        | Appended to the assistant bubble as it arrives.                                                     |
| `card`  | `{ "card": { "title", "subtitle"?, "action": { "type": "open", "target": <kind>, "id" } } }` | Shown under the bubble; tapping opens that item in the app. Only use ids you received in `results`. |
| `error` | `{ "code": string, "message": string }`                                                      | Shown as a friendly error with a retry button.                                                      |
| `done`  | `{}`                                                                                         | End of the answer. Always send it.                                                                  |

Unknown event types are ignored by the app, so you can add new ones without breaking older builds.

### Errors (non-streaming)

JSON body `{ "error": { "code": "…", "message": "…" } }`:

| Status | code               | When                                                            |
| ------ | ------------------ | --------------------------------------------------------------- |
| 400    | `BAD_REQUEST`      | Body is not JSON.                                               |
| 401    | `UNAUTHORIZED`     | Missing, unknown or expired device token. The app re-registers. |
| 422    | `VALIDATION_ERROR` | Body does not match the request schema.                         |
| 429    | `RATE_LIMITED`     | Too many messages from this device.                             |
| 5xx    | any                | The app shows "try again".                                      |

The app times out after 30 seconds.

---

## Mode 2 (advanced, later): tool loop

Use this when Mode 1's prepared results are not enough (for example "find me a ride on Sunday after 6 pm and
draft a message to the driver"). Not implemented in the app yet; the shapes below are the agreed design.

1. The app sends the same request with `"mode": "tools"` and no `results`.
2. You stream a `tool_call` event and pause:
   ```
   event: tool_call
   data: {"type":"tool_call","callId":"c1","name":"search_rides","args":{"to":"Tunis","after":"2026-11-29T17:00:00.000Z"}}
   ```
3. The app runs the tool on its local data and posts the result:
   ```
   POST /v1/chat/{conversationId}/tool-results
   { "callId": "c1", "result": { "items": [ … same shape as context.results … ] } }
   ```
4. You continue the same stream with `text`, `card`, more `tool_call`s, then `done`.

Tools (all read-only except drafts, which the user must confirm in the app):
`search_rides`, `search_food`, `search_housing`, `search_pfe_offers`, `get_budget_summary`, `get_study_groups`,
`create_draft_post`. JSON schemas will be published in this file when Mode 2 starts.

---

## curl cheat-sheet (against the reference server)

```bash
cd examples/ai-service-reference && node server.mjs        # http://localhost:8787

curl -s http://localhost:8787/health

TOKEN=$(curl -s -X POST http://localhost:8787/v1/devices \
  -H 'Content-Type: application/json' \
  -d '{"deviceId":"dev_curl_test","platform":"ios","appVersion":"0.2.0"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')

curl -N -X POST http://localhost:8787/v1/chat \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -H 'Accept: text/event-stream' \
  -d '{"mode":"context","message":"ride home?","locale":"en","context":{"screen":"rides","profile":{"firstName":"Amine","university":"US","faculty":"ENISO","level":"engineering","year":3,"isFinalYear":true,"city":"Sousse","hasCar":false,"needs":["rides"],"dietary":[],"skills":[]},"results":[{"kind":"ride","id":"64f1a2b3c4d5e6f708192a3b","title":"Sousse → Tunis","subtitle":"Sahloul","facts":{"seatsLeft":2}}]}}'
```

## Connecting the app to your service

1. Run your service where the phone can reach it (same Wi-Fi, or any public HTTPS URL).
2. In the app repo: `.env` → `EXPO_PUBLIC_AI_SERVICE_URL=http://<your-ip>:8787`, then restart with `npx expo start -c`.
   `http://localhost:8787` also works in development: on a phone or emulator the app replaces `localhost` with the
   laptop address Expo already uses (`src/features/ai/url.ts`). Tunnel mode only forwards Metro, so use a real IP
   or a public HTTPS URL there.
3. Without that variable the app uses its built-in mock (`src/features/ai/mock.ts`), which follows this same contract.

The app's contract test (`src/features/ai/ai.test.ts`) runs the HTTP client against the reference server. Point it
at your service to check compatibility.
