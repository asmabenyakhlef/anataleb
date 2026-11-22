import { AppError } from '@/lib/errors';
import { parseSSE } from './sse';
import { type AIEvent, type AIProvider, type ChatRequest, zAIEvent } from './types';

type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

export interface HttpAIProviderOptions {
  baseUrl: string;
  /** Per-device token from POST /v1/devices. Never a model key. */
  getToken: () => Promise<string>;
  /** Called when the service rejects the token, so the caller can register again. */
  onTokenRejected?: () => Promise<void> | void;
  /** expo/fetch in the app (supports streaming bodies), global fetch in tests. */
  fetchImpl: FetchLike;
  timeoutMs?: number;
}

async function* decodeBody(res: Response): AsyncIterable<string> {
  const reader = res.body?.getReader();
  if (!reader) {
    // No streaming support: still works, just not incrementally.
    yield await res.text();
    return;
  }
  const decoder = new TextDecoder();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    yield decoder.decode(value, { stream: true });
  }
  const tail = decoder.decode();
  if (tail) yield tail;
}

/** Talks to the teammate's AI service (docs/AI_CONTRACT.md, Mode 1). */
export class HttpAIProvider implements AIProvider {
  readonly name = 'http' as const;
  constructor(private readonly opts: HttpAIProviderOptions) {}

  async *chat(request: ChatRequest, signal?: AbortSignal): AsyncIterable<AIEvent> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.opts.timeoutMs ?? 30_000);
    const onAbort = () => controller.abort();
    signal?.addEventListener('abort', onAbort, { once: true });
    /** Timeout if our timer fired, network otherwise (a caller's abort is not an error worth naming). */
    const transportError = (err: unknown) =>
      err instanceof AppError
        ? err
        : controller.signal.aborted && !signal?.aborted
          ? new AppError('TIMEOUT', 'The assistant took too long to answer')
          : new AppError('NETWORK', 'Could not reach the assistant', String(err));

    try {
      let res = await this.post(request, controller.signal).catch((err: unknown) => {
        throw transportError(err);
      });
      if (res.status === 401) {
        // The service forgot this device (the reference server keeps tokens in memory, so every restart does
        // this). Drop the token, register again and resend once, so the user never sees it.
        await res.text().catch(() => '');
        await this.opts.onTokenRejected?.();
        res = await this.post(request, controller.signal).catch((err: unknown) => {
          throw transportError(err);
        });
      }
      if (res.status === 401) {
        await this.opts.onTokenRejected?.();
        throw new AppError('UNAUTHORIZED', 'Device token rejected');
      }
      if (!res.ok) throw new AppError('UNKNOWN', `Assistant error (${res.status})`);

      try {
        for await (const msg of parseSSE(decodeBody(res))) {
          let json: unknown;
          try {
            json = JSON.parse(msg.data);
          } catch {
            continue;
          }
          const parsed = zAIEvent.safeParse(json);
          // Unknown events are ignored, so the service can add new ones without breaking old apps.
          if (!parsed.success) continue;
          yield parsed.data;
          if (parsed.data.type === 'done') return;
        }
      } catch (err) {
        // The connection dropped or timed out in the middle of the answer.
        throw transportError(err);
      }
      yield { type: 'done' };
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    }
  }

  private async post(request: ChatRequest, signal: AbortSignal): Promise<Response> {
    return this.opts.fetchImpl(`${this.opts.baseUrl.replace(/\/+$/, '')}/v1/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        Authorization: `Bearer ${await this.opts.getToken()}`,
      },
      body: JSON.stringify(request),
      signal,
    });
  }
}

/** Registers this device once and returns its token (docs/AI_CONTRACT.md, "Auth"). */
export async function registerDevice(
  baseUrl: string,
  device: { deviceId: string; platform: string; appVersion: string },
  fetchImpl: FetchLike,
): Promise<string> {
  const res = await fetchImpl(`${baseUrl.replace(/\/+$/, '')}/v1/devices`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(device),
  }).catch((err: unknown) => {
    throw new AppError('NETWORK', 'Could not reach the assistant', String(err));
  });
  if (!res.ok) throw new AppError('UNKNOWN', `Device registration failed (${res.status})`);
  const body = (await res.json()) as { token?: unknown };
  if (typeof body.token !== 'string') throw new AppError('UNKNOWN', 'Device registration returned no token');
  return body.token;
}
