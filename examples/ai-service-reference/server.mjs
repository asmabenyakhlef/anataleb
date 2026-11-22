// Ana Taleb AI service: tiny reference implementation of docs/AI_CONTRACT.md (Mode 1).
// No dependencies, Node 20.12+. Start: `node server.mjs`. Settings come from `.env` next to this file
// (see .env.example): with GEMINI_API_KEY it answers with Gemini, without it with a canned placeholder.
// Model keys stay on this server, never in the app.
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import http from 'node:http';
import { networkInterfaces } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const TOKEN_TTL_MS = 30 * 24 * 3600 * 1000;
const RATE_LIMIT_PER_MIN = 30;
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
/** The app gives up after 30 s; stop waiting for the model a bit before that. */
const MODEL_TIMEOUT_MS = 25_000;
/** A model that has not started answering after this long is skipped for the next one. */
const FIRST_RESPONSE_MS = 12_000;
/** Google's "busy, try again" answers: worth another model (or another try) before any text was sent. */
const RETRYABLE = new Set([429, 500, 503, 504]);

const LANGUAGE = {
  ar: 'Tunisian Darija written in Arabic script',
  fr: 'French',
  en: 'English',
};

/** System prompt: the Ana Taleb voice plus the rules of the contract. */
function systemPrompt(req) {
  return [
    'You are the assistant inside Ana Taleb, a student-only app for university students in Tunisia.',
    'Voice: warm, friendly, a little cheeky, like the friend in your year who always knows where to go. Short lines, never corporate.',
    `Always answer in ${LANGUAGE[req.locale] ?? 'English'}. Keep it under 80 words. Plain text, no markdown, at most one emoji.`,
    'The app already found the items in "results" on the phone. Recommend from them when they fit and mention the useful facts.',
    'Money in facts is in millimes (1 TND = 1000 millimes): show it in TND. Dates are ISO 8601 UTC: show them in a friendly way.',
    'Never invent rides, rooms, offers or people that are not in results. If results is empty, give practical advice and suggest posting in the app.',
    'Safety: suggest meeting in public places. Never ask for passwords, card codes or payment details.',
    '',
    `Current screen: ${req.context.screen ?? 'assistant'}`,
    `Student profile: ${JSON.stringify(req.context.profile)}`,
    `Results: ${JSON.stringify(req.context.results)}`,
  ].join('\n');
}

/** Action cards for the first results (the ids the app sent, so tapping opens the real item). */
function cardsFor(req) {
  return req.context.results.slice(0, 3).map((r) => ({
    title: r.title,
    subtitle: r.subtitle,
    action: { type: 'open', target: r.kind, id: r.id },
  }));
}

/**
 * The conversation in Gemini's shape. Turns of the same role are merged (a question whose answer failed is
 * followed by another question) and the conversation starts with the user, which Gemini expects.
 */
export function geminiContents(req) {
  const turns = [
    ...(Array.isArray(req.history) ? req.history.slice(-10) : []),
    { role: 'user', text: req.message },
  ];
  const contents = [];
  for (const turn of turns) {
    const text = typeof turn?.text === 'string' ? turn.text.trim() : '';
    if (!text) continue;
    const role = turn.role === 'assistant' ? 'model' : 'user';
    const last = contents.at(-1);
    if (last?.role === role) last.parts[0].text += `\n\n${text}`;
    else contents.push({ role, parts: [{ text }] });
  }
  while (contents[0]?.role === 'model') contents.shift();
  return contents;
}

/** A failed model call; `retryable` when another model (or another try) may still answer. */
class ModelError extends Error {
  constructor(message, retryable = false) {
    super(message);
    this.retryable = retryable;
  }
}

/** Google's own error text, without the JSON around it. */
function googleMessage(detail) {
  try {
    return JSON.parse(detail).error?.message ?? detail.slice(0, 200);
  } catch {
    return detail.slice(0, 200);
  }
}

/**
 * One streaming call to one model: calls `onText(delta)` for every chunk of text.
 * Uses the REST streaming endpoint (server-sent events), so no SDK is needed.
 */
async function streamModel(
  req,
  { apiKey, thinkingLevel, baseUrl = GEMINI_URL },
  model,
  onText,
  signal,
  deadline,
) {
  const generationConfig = {};
  // Gemini 3+ models think before answering; "low" keeps a chat reply fast. Unset for models without levels.
  if (thinkingLevel) generationConfig.thinkingConfig = { thinkingLevel };
  const slow = new AbortController();
  const slowTimer = setTimeout(() => slow.abort(), Math.min(FIRST_RESPONSE_MS, deadline - Date.now()));
  let res;
  try {
    res = await fetch(`${baseUrl}/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt(req) }] },
        contents: geminiContents(req),
        generationConfig,
      }),
      signal: AbortSignal.any([signal, slow.signal, AbortSignal.timeout(Math.max(0, deadline - Date.now()))]),
    });
  } catch (e) {
    if (slow.signal.aborted && !signal.aborted) throw new ModelError(`${model}: no response in time`, true);
    throw e;
  } finally {
    clearTimeout(slowTimer);
  }
  if (!res.ok || !res.body) {
    const detail = await res.text().catch(() => '');
    throw new ModelError(`${model} ${res.status}: ${googleMessage(detail)}`, RETRYABLE.has(res.status));
  }
  const decoder = new TextDecoder();
  let buffer = '';
  let produced = 0;
  let finish = '';
  const handle = (line) => {
    if (!line.startsWith('data:')) return;
    const data = JSON.parse(line.slice(5));
    if (data.error) {
      const busy = produced === 0 && RETRYABLE.has(data.error.code);
      throw new ModelError(`${model} error: ${data.error.message ?? JSON.stringify(data.error)}`, busy);
    }
    const candidate = data.candidates?.[0];
    finish = candidate?.finishReason ?? data.promptFeedback?.blockReason ?? finish;
    const text = (candidate?.content?.parts ?? [])
      .filter((p) => !p.thought)
      .map((p) => p.text ?? '')
      .join('');
    if (text) {
      produced += text.length;
      onText(text);
    }
  };
  for await (const chunk of res.body) {
    buffer += decoder.decode(chunk, { stream: true });
    let nl;
    while ((nl = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      handle(line);
    }
  }
  handle((buffer + decoder.decode()).trim());
  // A blocked or empty answer would show an empty bubble in the app: report it as an error instead.
  if (produced === 0) throw new ModelError(`${model} returned no text (${finish || 'no reason given'})`);
}

/**
 * Streams the answer from the main model. When Google says it is busy (429/5xx) or it does not start
 * answering within FIRST_RESPONSE_MS, and no text was sent yet, the backup models are tried in order
 * (or the main model once more when there is no backup), all within MODEL_TIMEOUT_MS.
 * @returns {Promise<{ model: string, skipped: string[] }>} the model that answered and why others were skipped
 */
async function streamGemini(req, gemini, onText, signal) {
  const deadline = Date.now() + MODEL_TIMEOUT_MS;
  const backups = (gemini.fallbackModels ?? []).filter((m) => m && m !== gemini.model);
  const models = [gemini.model, ...(backups.length ? backups : [gemini.model])];
  const skipped = [];
  for (const [i, model] of models.entries()) {
    if (i > 0) {
      if (deadline - Date.now() < 4_000) break;
      await new Promise((r) => setTimeout(r, 500));
      if (signal.aborted) throw signal.reason;
    }
    try {
      await streamModel(req, gemini, model, onText, signal, deadline);
      return { model, skipped };
    } catch (e) {
      if (!(e instanceof ModelError && e.retryable)) {
        throw skipped.length ? new Error(`${skipped.join(' · ')} · ${e.message}`) : e;
      }
      skipped.push(e.message);
    }
  }
  throw new Error(`every model was busy: ${skipped.join(' · ')}`);
}

/** Placeholder answer used when no GEMINI_API_KEY is set (and by the app's contract test). */
function answer(req) {
  const { results, profile } = req.context;
  const name = profile.firstName;
  const greet =
    { ar: `مرحبا ${name}!`, fr: `Salut ${name} !`, en: `Hi ${name}!` }[req.locale] ?? `Hi ${name}!`;
  const text =
    results.length > 0
      ? `${greet} ${results.length} result(s) for "${req.message}".`
      : `${greet} I could not find anything for "${req.message}" yet.`;
  return { text, cards: cardsFor(req) };
}

function validate(body) {
  const ok =
    body &&
    body.mode === 'context' &&
    typeof body.message === 'string' &&
    body.message.trim().length > 0 &&
    ['ar', 'en', 'fr'].includes(body.locale) &&
    body.context &&
    Array.isArray(body.context.results) &&
    body.context.profile &&
    typeof body.context.profile.firstName === 'string';
  return ok ? null : 'Body does not match ChatRequest (docs/AI_CONTRACT.md)';
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (c) => {
      raw += c;
      if (raw.length > 64 * 1024) reject(new Error('too large'));
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(e);
      }
    });
  });
}

function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

/**
 * @param {{
 *   wordDelayMs?: number,
 *   gemini?: { apiKey: string, model: string, fallbackModels?: string[], thinkingLevel?: string, baseUrl?: string } | null,
 *   log?: (line: string) => void,
 * }} [options]
 *   Without `gemini`, answers come from the placeholder. `log` gets one line per chat and the model errors.
 */
export function createServer({ wordDelayMs = 20, gemini = null, log = () => {} } = {}) {
  /** token -> { deviceId, expiresAt, hits: number[] } */
  const tokens = new Map();

  return http.createServer(async (req, res) => {
    try {
      if (req.method === 'GET' && req.url === '/health')
        return sendJson(res, 200, { status: 'ok', mode: [1], model: gemini ? gemini.model : 'placeholder' });

      if (req.method === 'POST' && req.url === '/v1/devices') {
        const body = await readJson(req);
        if (typeof body.deviceId !== 'string' || body.deviceId.length < 4) {
          return sendJson(res, 400, { error: { code: 'BAD_REQUEST', message: 'deviceId is required' } });
        }
        const token = `dt_${randomBytes(24).toString('hex')}`;
        const expiresAt = Date.now() + TOKEN_TTL_MS;
        tokens.set(token, { deviceId: body.deviceId, expiresAt, hits: [] });
        log(`device registered · ${body.platform ?? '?'} · ${body.deviceId}`);
        return sendJson(res, 201, { token, expiresAt: new Date(expiresAt).toISOString() });
      }

      if (req.method === 'POST' && req.url === '/v1/chat') {
        const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
        const device = token && tokens.get(token);
        if (!device || device.expiresAt < Date.now()) {
          return sendJson(res, 401, {
            error: { code: 'UNAUTHORIZED', message: 'Unknown or expired device token' },
          });
        }
        const now = Date.now();
        device.hits = device.hits.filter((t) => now - t < 60_000);
        if (device.hits.length >= RATE_LIMIT_PER_MIN) {
          return sendJson(res, 429, {
            error: { code: 'RATE_LIMITED', message: 'Too many messages, wait a minute' },
          });
        }
        device.hits.push(now);

        const body = await readJson(req);
        const problem = validate(body);
        if (problem) return sendJson(res, 422, { error: { code: 'VALIDATION_ERROR', message: problem } });

        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
        });
        // The app stops listening when the user clears the chat: stop paying for the model too.
        const gone = new AbortController();
        res.on('close', () => gone.abort());
        const send = (event) => {
          if (!res.destroyed) res.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
        };
        const started = Date.now();
        const about = `${body.locale} · ${body.context.screen ?? 'assistant'} · ${body.context.results.length} result(s)`;
        if (gemini) {
          try {
            const { model, skipped } = await streamGemini(
              body,
              gemini,
              (delta) => send({ type: 'text', delta }),
              gone.signal,
            );
            for (const card of cardsFor(body)) send({ type: 'card', card });
            const backup = skipped.length ? ` (backup, after ${skipped.join(' · ')})` : '';
            log(`chat · ${about} · ${model} answered in ${Date.now() - started} ms${backup}`);
          } catch (e) {
            if (gone.signal.aborted) return void log(`chat · ${about} · the app left before the answer`);
            log(`chat · ${about} · Gemini failed: ${e instanceof Error ? e.message : String(e)}`);
            send({ type: 'error', code: 'MODEL_ERROR', message: 'The assistant is not available right now' });
          }
        } else {
          const { text, cards } = answer(body);
          for (const word of text.split(/(?<= )/)) {
            send({ type: 'text', delta: word });
            if (wordDelayMs) await new Promise((r) => setTimeout(r, wordDelayMs));
          }
          for (const card of cards) send({ type: 'card', card });
          log(`chat · ${about} · placeholder answer (no GEMINI_API_KEY)`);
        }
        send({ type: 'done' });
        return res.end();
      }

      sendJson(res, 404, { error: { code: 'NOT_FOUND', message: 'Unknown endpoint' } });
    } catch {
      if (!res.headersSent)
        sendJson(res, 400, { error: { code: 'BAD_REQUEST', message: 'Invalid JSON body' } });
      else res.end();
    }
  });
}

/** This laptop's IPv4 addresses on the local network (what a phone on the same Wi-Fi uses). */
function lanAddresses() {
  return Object.values(networkInterfaces())
    .flat()
    .filter((a) => a && a.family === 'IPv4' && !a.internal)
    .map((a) => a.address);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  // Read `.env` next to this file (built into Node 20.12+, no dotenv needed).
  const envFile = fileURLToPath(new URL('./.env', import.meta.url));
  if (existsSync(envFile)) process.loadEnvFile(envFile);

  const port = Number(process.env.PORT || 8787);
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-3.8-flash';
  // Unset means "low"; an empty value turns it off (for models without thinking levels, e.g. Gemini 2.5).
  const thinkingLevel = (process.env.GEMINI_THINKING_LEVEL ?? 'low').trim();
  // Used when the main model is overloaded (Google's 503 "high demand"). Unset means Flash-Lite; empty: none.
  const fallbackModels = (process.env.GEMINI_FALLBACK_MODELS ?? 'gemini-3.5-flash-lite')
    .split(',')
    .map((m) => m.trim())
    .filter((m) => m && m !== model);
  const stamp = () => new Date().toTimeString().slice(0, 8);
  createServer({
    gemini: apiKey ? { apiKey, model, fallbackModels, thinkingLevel } : null,
    log: (line) => process.stdout.write(`${stamp()} ${line}\n`),
  }).listen(port, '0.0.0.0', () => {
    const answers = apiKey
      ? `Gemini (${model}${thinkingLevel ? `, thinking ${thinkingLevel}` : ''}${fallbackModels.length ? `, backup ${fallbackModels.join(', ')}` : ''})`
      : 'placeholder answers: no GEMINI_API_KEY in .env, the app will get canned replies';
    process.stdout.write(
      [
        `AI reference service · ${answers}`,
        `  This laptop:  http://localhost:${port}`,
        ...lanAddresses().map((ip) => `  Your Wi-Fi:   http://${ip}:${port}`),
        '  The app can keep EXPO_PUBLIC_AI_SERVICE_URL=http://localhost:' +
          `${port}: in Expo Go it uses the Wi-Fi address itself.`,
        '',
      ].join('\n'),
    );
  });
}
