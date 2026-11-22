/**
 * Where the AI service lives for this run of the app.
 *
 * `.env` usually says `http://localhost:8787`, meaning "the laptop that runs the service". On a phone or an
 * emulator, `localhost` is the phone itself, so in development we swap that host for the laptop's LAN address,
 * which Expo already knows: it is the host the phone used to download the bundle (`expoConfig.hostUri`,
 * e.g. `192.168.1.23:8081`). Only IPv4 addresses are used: a tunnel host (`*.exp.direct`) only forwards Metro.
 *
 * Plain string parsing on purpose: React Native's `URL` has no setters.
 */
const LOOPBACK = new Set(['localhost', '127.0.0.1', '0.0.0.0', '[::1]']);
const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

/** @returns the base URL without a trailing slash, or null when no service is configured (mock). */
export function resolveServiceUrl(raw: string | undefined, devHostUri?: string | null): string | null {
  const value = raw?.trim().replace(/\/+$/, '');
  if (!value) return null;
  const m = /^(https?:\/\/)(\[[^\]]+\]|[^/:?#]+)(:\d+)?(.*)$/i.exec(value);
  if (!m) return value;
  const [, scheme, host = '', port = '', rest = ''] = m;
  if (!LOOPBACK.has(host.toLowerCase())) return value;
  const devHost = devHostUri?.trim().split(/[:/]/)[0] ?? '';
  if (!IPV4.test(devHost) || LOOPBACK.has(devHost)) return value;
  return `${scheme}${devHost}${port}${rest}`;
}
