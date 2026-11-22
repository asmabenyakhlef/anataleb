/// <reference types="node" />
import http from 'node:http';
import { type AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LocalDb, MemoryStore } from '@/data/db';
import { demoData } from '@/data/demo-data';
import { createLocalRepositories } from '@/data/repositories/local';
import { createServer, geminiContents } from '../../../examples/ai-service-reference/server.mjs';
import { buildAIContext, detectIntent } from './context';
import { HttpAIProvider, registerDevice } from './http';
import { MockAIProvider } from './mock';
import { parseSSE } from './sse';
import { type AIEvent, type ChatRequest, zAIEvent, zChatRequest } from './types';
import { resolveServiceUrl } from './url';

const TODAY = new Date('2026-11-22T10:00:00.000Z');

async function collect(events: AsyncIterable<AIEvent>) {
  const out: AIEvent[] = [];
  for await (const e of events) out.push(zAIEvent.parse(e));
  return out;
}

async function* chunks(...parts: string[]) {
  for (const p of parts) yield p;
}

async function requestFor(message: string, screen: ChatRequest['context']['screen'] = 'assistant') {
  const db = await LocalDb.open(new MemoryStore(), demoData, TODAY);
  const repos = createLocalRepositories(db);
  const amine = (await repos.students.findByStudentId('TN24-00001'))!;
  const { intent, context } = await buildAIContext(repos, {
    studentId: amine.id,
    screen,
    message,
    now: TODAY,
  });
  const request = zChatRequest.parse({ mode: 'context', message, locale: 'en', context });
  return { intent, request };
}

describe('SSE parser', () => {
  it('handles events split across chunks, CRLF and comments', async () => {
    const out = [];
    for await (const m of parseSSE(
      chunks('event: text\nda', 'ta: {"a":1}\r\n\r\n: ping\n\n', 'data: {"b":2}\n\n'),
    ))
      out.push(m);
    expect(out).toEqual([
      { event: 'text', data: '{"a":1}' },
      { event: 'message', data: '{"b":2}' },
    ]);
  });
});

describe('AI service URL', () => {
  it('uses the mock when nothing is configured', () => {
    expect(resolveServiceUrl(undefined, '192.168.1.23:8081')).toBeNull();
    expect(resolveServiceUrl('  ', '192.168.1.23:8081')).toBeNull();
  });

  it('points localhost at the laptop the phone already reaches through Expo', () => {
    expect(resolveServiceUrl('http://localhost:8787', '192.168.1.23:8081')).toBe('http://192.168.1.23:8787');
    expect(resolveServiceUrl('http://127.0.0.1:8787/', '10.0.0.5:8081')).toBe('http://10.0.0.5:8787');
  });

  it('leaves real addresses, tunnels and builds without a dev host alone', () => {
    expect(resolveServiceUrl('https://ai.example.com/', '192.168.1.23:8081')).toBe('https://ai.example.com');
    expect(resolveServiceUrl('http://192.168.1.10:8787', '192.168.1.23:8081')).toBe(
      'http://192.168.1.10:8787',
    );
    expect(resolveServiceUrl('http://localhost:8787', 'abc-anonymous-8081.exp.direct')).toBe(
      'http://localhost:8787',
    );
    expect(resolveServiceUrl('http://localhost:8787', null)).toBe('http://localhost:8787');
  });
});

describe('intent detection', () => {
  it('reads Darija, English and French, and falls back to the screen', () => {
    expect(detectIntent('المترو فاتني، كيفاش نوصل للدار؟', 'home')).toBe('rides');
    expect(detectIntent('شكون عندو ماكلة زايدة؟', 'home')).toBe('food');
    expect(detectIntent('Looking for a room in Sousse', 'home')).toBe('housing');
    expect(detectIntent('je cherche un stage PFE', 'home')).toBe('pfe');
    expect(detectIntent('قدّاش بقالي لآخر الشهر؟', 'home')).toBe('budget');
    expect(detectIntent('show me the cards', 'home')).toBe('general');
    expect(detectIntent('anything?', 'study')).toBe('study');
  });
});

describe('Mode 1 context', () => {
  it('attaches upcoming open rides toward the student home city', async () => {
    const { intent, request } = await requestFor('I need a ride home on Friday');
    expect(intent).toBe('rides');
    expect(request.context.results.length).toBeGreaterThan(0);
    for (const r of request.context.results) {
      expect(r.kind).toBe('ride');
      expect(String(r.facts.departAt) > TODAY.toISOString()).toBe(true);
    }
    expect(request.context.profile.firstName).toBe('Amine');
    expect(JSON.stringify(request)).not.toMatch(/TN\d{2}-\d{5}|AT1\|/);
  });

  it('summarizes the wallet for budget questions', async () => {
    const { request } = await requestFor('how much money do I have left?', 'wallet');
    expect(request.context.results[0]?.kind).toBe('budget');
    expect(request.context.results[0]?.facts.balance).toBe(146_500);
    expect(request.context.results[0]?.facts.monthlyBudget).toBe(300_000);
  });
});

describe('MockAIProvider', () => {
  it('streams text, one card per result, then done', async () => {
    const { request } = await requestFor('Looking for a room');
    const events = await collect(new MockAIProvider(0).chat(request));
    expect(events[0]?.type).toBe('text');
    expect(events.filter((e) => e.type === 'card')).toHaveLength(request.context.results.length);
    expect(events.at(-1)).toEqual({ type: 'done' });
  });

  it('answers in the request locale', async () => {
    const { request } = await requestFor('ماكلة');
    const events = await collect(new MockAIProvider(0).chat({ ...request, locale: 'ar' }));
    const text = events.flatMap((e) => (e.type === 'text' ? [e.delta] : [])).join('');
    expect(text).toMatch(/[؀-ۿ]/);
  });
});

describe('HttpAIProvider against the reference server (contract test)', () => {
  let server: ReturnType<typeof createServer>;
  let baseUrl: string;

  beforeAll(async () => {
    server = createServer({ wordDelayMs: 0 });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => new Promise<void>((r) => server.close(() => r())));

  it('registers a device and streams a valid Mode 1 answer', async () => {
    const token = await registerDevice(
      baseUrl,
      { deviceId: 'test-device', platform: 'ios', appVersion: '0.2.0' },
      fetch,
    );
    const provider = new HttpAIProvider({ baseUrl, getToken: async () => token, fetchImpl: fetch });
    const { request } = await requestFor('ride home please');
    const events = await collect(provider.chat(request));
    const text = events.flatMap((e) => (e.type === 'text' ? [e.delta] : [])).join('');
    expect(text).toContain('Hi Amine!');
    expect(events.filter((e) => e.type === 'card').length).toBe(Math.min(3, request.context.results.length));
    expect(events.at(-1)).toEqual({ type: 'done' });
  });

  it('registers again and resends once when the service forgot the token (server restart)', async () => {
    let token: string | null = 'dt_issued_before_the_restart';
    let rejected = 0;
    const provider = new HttpAIProvider({
      baseUrl,
      // Same shape as the app: a missing token means "register now".
      getToken: async () =>
        (token ??= await registerDevice(
          baseUrl,
          { deviceId: 'test-device-2', platform: 'android', appVersion: '0.5.0' },
          fetch,
        )),
      onTokenRejected: () => {
        rejected++;
        token = null;
      },
      fetchImpl: fetch,
    });
    const { request } = await requestFor('ride home please');
    const events = await collect(provider.chat(request));
    expect(rejected).toBe(1);
    expect(events.flatMap((e) => (e.type === 'text' ? [e.delta] : [])).join('')).toContain('Hi Amine!');
    expect(events.at(-1)).toEqual({ type: 'done' });
  });

  it('reports a rejected token as UNAUTHORIZED and lets the app re-register', async () => {
    let rejected = false;
    const provider = new HttpAIProvider({
      baseUrl,
      getToken: async () => 'dt_not_a_real_token',
      onTokenRejected: () => {
        rejected = true;
      },
      fetchImpl: fetch,
    });
    const { request } = await requestFor('hello');
    await expect(collect(provider.chat(request))).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    expect(rejected).toBe(true);
  });

  it('reports an unreachable service as NETWORK', async () => {
    const provider = new HttpAIProvider({
      baseUrl: 'http://127.0.0.1:9',
      getToken: async () => 'x',
      fetchImpl: fetch,
    });
    const { request } = await requestFor('hello');
    await expect(collect(provider.chat(request))).rejects.toMatchObject({ code: 'NETWORK' });
  });
});

describe('reference server with Gemini (fake upstream, no network)', () => {
  type Reply = { status: number; chunks: string[] };
  /** What the fake Gemini answers next (per model when it is a function): an HTTP status and body chunks. */
  let reply: Reply | ((path: string) => Reply) = { status: 200, chunks: [] };
  let seen: { key?: string; path?: string; body?: Record<string, unknown>; paths: string[] } = { paths: [] };
  let upstream: http.Server;
  let service: ReturnType<typeof createServer>;
  let baseUrl: string;
  const listen = (s: http.Server) =>
    new Promise<string>((r) =>
      s.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${(s.address() as AddressInfo).port}`)),
    );
  const sse = (data: unknown) => `data: ${JSON.stringify(data)}\r\n\r\n`;
  const textChunk = (text: string, extra: Record<string, unknown> = {}) =>
    sse({ candidates: [{ content: { role: 'model', parts: [{ text }] }, ...extra }] });

  beforeAll(async () => {
    upstream = http.createServer((req, res) => {
      let raw = '';
      req.on('data', (c) => (raw += c));
      req.on('end', () => {
        const path = req.url ?? '';
        seen = {
          key: String(req.headers['x-goog-api-key']),
          path,
          body: JSON.parse(raw),
          paths: [...seen.paths, path],
        };
        const r = typeof reply === 'function' ? reply(path) : reply;
        res.writeHead(r.status, { 'Content-Type': 'text/event-stream' });
        for (const c of r.chunks) res.write(c);
        res.end();
      });
    });
    const upstreamUrl = await listen(upstream);
    service = createServer({
      gemini: {
        apiKey: 'test-key',
        model: 'gemini-test',
        fallbackModels: ['gemini-backup'],
        thinkingLevel: 'low',
        baseUrl: upstreamUrl,
      },
    });
    baseUrl = await listen(service);
  });
  afterAll(async () => {
    await new Promise<void>((r) => service.close(() => r()));
    await new Promise<void>((r) => upstream.close(() => r()));
  });

  async function chat(request: ChatRequest) {
    seen = { paths: [] };
    const token = await registerDevice(
      baseUrl,
      { deviceId: 'gemini-device', platform: 'ios', appVersion: '0.5.0' },
      fetch,
    );
    return collect(
      new HttpAIProvider({ baseUrl, getToken: async () => token, fetchImpl: fetch }).chat(request),
    );
  }

  it('streams the model text (not its thoughts), then cards for the results, then done', async () => {
    reply = {
      status: 200,
      chunks: [
        sse({ candidates: [{ content: { role: 'model', parts: [{ text: 'planning…', thought: true }] } }] }),
        textChunk('Salut '),
        textChunk('Amine 🚗', { finishReason: 'STOP' }),
      ],
    };
    const { request } = await requestFor('ride home please');
    const events = await chat({
      ...request,
      history: [
        { role: 'user', text: 'first question' },
        { role: 'user', text: 'asked again after an error' },
        { role: 'assistant', text: 'an answer' },
      ],
    });
    expect(events.flatMap((e) => (e.type === 'text' ? [e.delta] : [])).join('')).toBe('Salut Amine 🚗');
    expect(events.filter((e) => e.type === 'card').length).toBe(Math.min(3, request.context.results.length));
    expect(events.at(-1)).toEqual({ type: 'done' });

    expect(seen.key).toBe('test-key');
    expect(seen.path).toBe('/gemini-test:streamGenerateContent?alt=sse');
    expect(seen.body?.generationConfig).toEqual({ thinkingConfig: { thinkingLevel: 'low' } });
    const contents = seen.body?.contents as { role: string; parts: { text: string }[] }[];
    expect(contents.map((c) => c.role)).toEqual(['user', 'model', 'user']);
    expect(contents.at(-1)?.parts[0]?.text).toBe('ride home please');
  });

  it('switches to the backup model when the main one is overloaded (503 high demand)', async () => {
    reply = (path) =>
      path.startsWith('/gemini-test:')
        ? { status: 503, chunks: ['{"error":{"code":503,"message":"high demand","status":"UNAVAILABLE"}}'] }
        : { status: 200, chunks: [textChunk('Backup ', {}), textChunk('here', { finishReason: 'STOP' })] };
    const { request } = await requestFor('ride home please');
    const events = await chat(request);
    expect(seen.paths).toEqual([
      '/gemini-test:streamGenerateContent?alt=sse',
      '/gemini-backup:streamGenerateContent?alt=sse',
    ]);
    expect(events.flatMap((e) => (e.type === 'text' ? [e.delta] : [])).join('')).toBe('Backup here');
    expect(events.some((e) => e.type === 'error')).toBe(false);
    expect(events.at(-1)).toEqual({ type: 'done' });
  });

  it('turns a failure of every model into an error event (the app shows retry)', async () => {
    reply = { status: 429, chunks: ['{"error":{"code":429,"message":"quota"}}'] };
    const { request } = await requestFor('hello');
    const events = await chat(request);
    expect(seen.key).toBe('test-key');
    expect(seen.paths).toHaveLength(2);
    expect(events.find((e) => e.type === 'error')).toMatchObject({ code: 'MODEL_ERROR' });
    expect(events.at(-1)).toEqual({ type: 'done' });
  });

  it('does not retry what another model cannot fix (a rejected key)', async () => {
    reply = { status: 403, chunks: ['{"error":{"code":403,"message":"Permission denied"}}'] };
    const { request } = await requestFor('hello');
    const events = await chat(request);
    expect(seen.paths).toHaveLength(1);
    expect(events.find((e) => e.type === 'error')).toMatchObject({ code: 'MODEL_ERROR' });
  });

  it('reports a blocked or empty answer as an error instead of an empty bubble', async () => {
    reply = { status: 200, chunks: [sse({ promptFeedback: { blockReason: 'SAFETY' } })] };
    const { request } = await requestFor('hello');
    const events = await chat(request);
    expect(seen.key).toBe('test-key');
    expect(events.some((e) => e.type === 'text')).toBe(false);
    expect(events.find((e) => e.type === 'error')).toMatchObject({ code: 'MODEL_ERROR' });
  });

  it('builds a conversation Gemini accepts: starts with the user, no two turns of the same role', () => {
    const contents = geminiContents({
      message: 'now',
      history: [
        { role: 'assistant', text: 'welcome' },
        { role: 'user', text: 'a' },
        { role: 'user', text: 'b' },
        { role: 'assistant', text: 'ok' },
        { role: 'user', text: '   ' },
      ],
    });
    expect(contents).toEqual([
      { role: 'user', parts: [{ text: 'a\n\nb' }] },
      { role: 'model', parts: [{ text: 'ok' }] },
      { role: 'user', parts: [{ text: 'now' }] },
    ]);
  });
});
