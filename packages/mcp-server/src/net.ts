/**
 * Opt-in, SSRF-hardened reachability check for evidence URLs.
 *
 * - https only, default port only, no credentials in the URL
 * - every DNS answer is checked at connect time (blocks private, loopback, link-local,
 *   CGNAT, multicast, documentation and metadata ranges — also defeats DNS rebinding,
 *   because validation happens inside the socket's own lookup)
 * - redirects are followed manually (max 3) and every hop is re-validated
 * - HEAD first, falls back to a 1-byte ranged GET; bodies are never read
 * - hard timeout per request
 */
import { lookup as dnsLookup, type LookupAddress, type LookupOptions } from 'node:dns';
import https from 'node:https';
import { isIP } from 'node:net';
import type { UrlCheckResult } from '@zero-budget/core';

export const URL_CHECK_TIMEOUT_MS = 8000;
export const MAX_REDIRECTS = 3;
const USER_AGENT = 'ZeroBudget-evidence-check/1.0 (+https://github.com/bloxy-studios/zero-budget)';

function ipv4ToInt(ip: string): number {
  return ip.split('.').reduce((acc, octet) => (acc << 8) + Number(octet), 0) >>> 0;
}

const BLOCKED_V4: [string, number][] = [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
];

function inV4Range(ip: string, base: string, bits: number): boolean {
  const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
  return (ipv4ToInt(ip) & mask) === (ipv4ToInt(base) & mask);
}

/** Expand an IPv6 address into 8 16-bit groups. */
function expandV6(ip: string): number[] | null {
  let addr = ip.toLowerCase().split('%')[0] ?? '';
  // Embedded IPv4 tail (e.g. ::ffff:1.2.3.4)
  const v4 = addr.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (v4?.[1]) {
    const n = ipv4ToInt(v4[1]);
    addr = addr.replace(v4[1], `${(n >>> 16).toString(16)}:${(n & 0xffff).toString(16)}`);
  }
  const [head, tail] = addr.split('::');
  const h = head ? head.split(':') : [];
  const t = tail !== undefined ? (tail ? tail.split(':') : []) : [];
  const fill = addr.includes('::') ? 8 - h.length - t.length : 0;
  const groups = [...h, ...Array(Math.max(fill, 0)).fill('0'), ...t].map((g) => parseInt(g, 16));
  return groups.length === 8 && groups.every((g) => Number.isInteger(g) && g >= 0 && g <= 0xffff) ? groups : null;
}

/** True if the address must never be contacted (non-public or special-purpose). */
export function isBlockedAddress(ip: string): boolean {
  const family = isIP(ip);
  if (family === 4) return BLOCKED_V4.some(([base, bits]) => inV4Range(ip, base, bits));
  if (family !== 6) return true;
  const g = expandV6(ip);
  if (!g) return true;
  const [a = 0, b = 0] = g;
  if (g.every((x) => x === 0)) return true; // ::
  if (g.slice(0, 7).every((x) => x === 0) && g[7] === 1) return true; // ::1
  const embeddedV4 = (): string => [g[6]! >> 8, g[6]! & 0xff, g[7]! >> 8, g[7]! & 0xff].join('.');
  if (g.slice(0, 5).every((x) => x === 0) && g[5] === 0xffff) return isBlockedAddress(embeddedV4()); // ::ffff:v4
  if (g.slice(0, 6).every((x) => x === 0)) return true; // deprecated ::v4
  if (a === 0x64 && b === 0xff9b) return isBlockedAddress(embeddedV4()); // NAT64
  if ((a & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
  if ((a & 0xffc0) === 0xfe80) return true; // fe80::/10 link local
  if ((a & 0xff00) === 0xff00) return true; // multicast
  if (a === 0x2001 && b === 0x0db8) return true; // documentation
  if (a === 0x2001 && b < 0x200) return true; // 2001::/23 IETF protocol assignments (incl. Teredo)
  if (a === 0x2002) return true; // 6to4
  if (a === 0x0100 && g[1] === 0 && g[2] === 0 && g[3] === 0) return true; // discard
  return false;
}

export class UrlPolicyError extends Error {}

/** Static URL checks (no network). Throws UrlPolicyError. */
export function assertAllowedUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new UrlPolicyError('not a valid URL');
  }
  if (url.protocol !== 'https:') throw new UrlPolicyError('only https URLs are checked');
  if (url.username || url.password) throw new UrlPolicyError('URLs with credentials are refused');
  if (url.port && url.port !== '443') throw new UrlPolicyError('non-default ports are refused');
  const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!host.includes('.') && !isIP(host)) throw new UrlPolicyError('single-label hostnames are refused');
  if (/(^|\.)(localhost|local|internal|intranet|home\.arpa|lan)$/.test(host))
    throw new UrlPolicyError('local hostnames are refused');
  if (isIP(host) && isBlockedAddress(host))
    throw new UrlPolicyError('private or special-purpose addresses are refused');
  return url;
}

type LookupCallback = (err: NodeJS.ErrnoException | null, address: string | LookupAddress[], family?: number) => void;
type Resolver = (hostname: string, cb: (err: NodeJS.ErrnoException | null, addresses: LookupAddress[]) => void) => void;

const systemResolver: Resolver = (hostname, cb) => dnsLookup(hostname, { all: true, verbatim: true }, cb);

/** A socket `lookup` that refuses to connect if ANY resolved address is non-public. */
export function createSafeLookup(resolve: Resolver = systemResolver) {
  return (hostname: string, options: LookupOptions | number | undefined, callback: LookupCallback): void => {
    resolve(hostname, (err, addresses) => {
      if (err) return callback(err, '');
      if (!addresses.length)
        return callback(Object.assign(new Error(`no addresses for ${hostname}`), { code: 'ENOTFOUND' }), '');
      const blocked = addresses.find((a) => isBlockedAddress(a.address));
      if (blocked) {
        return callback(
          Object.assign(new Error(`refused: ${hostname} resolves to a non-public address`), { code: 'EBLOCKED' }),
          '',
        );
      }
      const wantAll = typeof options === 'object' && options?.all;
      if (wantAll) return callback(null, addresses);
      const first = addresses[0]!;
      callback(null, first.address, first.family);
    });
  };
}

export interface HeadResponse {
  status: number;
  location: string | null;
}
export type HeadFn = (url: URL, method: 'HEAD' | 'GET') => Promise<HeadResponse>;

function nodeHead(timeoutMs: number): HeadFn {
  const lookup = createSafeLookup();
  return (url, method) =>
    new Promise((resolvePromise, reject) => {
      const req = https.request(
        url,
        {
          method,
          lookup: lookup as never,
          agent: false,
          timeout: timeoutMs,
          signal: AbortSignal.timeout(timeoutMs),
          headers: {
            'user-agent': USER_AGENT,
            accept: 'text/html,*/*;q=0.5',
            ...(method === 'GET' ? { range: 'bytes=0-0' } : {}),
          },
        },
        (res) => {
          const location = typeof res.headers.location === 'string' ? res.headers.location : null;
          res.destroy(); // never read the body
          resolvePromise({ status: res.statusCode ?? 0, location });
        },
      );
      req.on('timeout', () => req.destroy(new Error('timed out')));
      req.on('error', reject);
      req.end();
    });
}

/** Check that a URL is reachable, following and re-validating up to MAX_REDIRECTS redirects. */
export async function checkUrl(raw: string, head: HeadFn = nodeHead(URL_CHECK_TIMEOUT_MS)): Promise<UrlCheckResult> {
  let current: URL;
  try {
    current = assertAllowedUrl(raw);
  } catch (e) {
    return { url: raw, reachable: false, status: null, finalUrl: null, error: (e as Error).message };
  }
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    try {
      let res = await head(current, 'HEAD');
      if (res.status === 405 || res.status === 501 || res.status === 403) res = await head(current, 'GET');
      if (res.status >= 300 && res.status < 400 && res.location) {
        if (hop === MAX_REDIRECTS)
          return {
            url: raw,
            reachable: false,
            status: res.status,
            finalUrl: current.href,
            error: 'too many redirects',
          };
        current = assertAllowedUrl(new URL(res.location, current).href);
        continue;
      }
      const reachable = res.status >= 200 && res.status < 400;
      return {
        url: raw,
        reachable,
        status: res.status,
        finalUrl: current.href,
        error: reachable ? null : `HTTP ${res.status}`,
      };
    } catch (e) {
      return { url: raw, reachable: false, status: null, finalUrl: current.href, error: (e as Error).message };
    }
  }
  return { url: raw, reachable: false, status: null, finalUrl: current.href, error: 'too many redirects' };
}
