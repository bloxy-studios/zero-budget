import { describe, expect, it } from 'vitest';
import {
  assertAllowedUrl,
  checkUrl,
  createSafeLookup,
  isBlockedAddress,
  MAX_REDIRECTS,
  type HeadFn,
} from '../src/net.js';

describe('isBlockedAddress', () => {
  it.each([
    '127.0.0.1',
    '10.1.2.3',
    '172.16.0.1',
    '172.31.255.255',
    '192.168.1.1',
    '169.254.169.254',
    '100.64.0.1',
    '0.0.0.0',
    '224.0.0.1',
    '255.255.255.255',
    '198.18.0.1',
    '192.0.2.1',
    '::1',
    '::',
    'fe80::1',
    'fc00::1',
    'fd12:3456::1',
    'ff02::1',
    '::ffff:127.0.0.1',
    '::ffff:10.0.0.1',
    '64:ff9b::a9fe:a9fe',
    '2001:db8::1',
    'not-an-ip',
  ])('blocks %s', (ip) => {
    expect(isBlockedAddress(ip)).toBe(true);
  });

  it.each([
    '1.1.1.1',
    '8.8.8.8',
    '172.32.0.1',
    '104.16.0.1',
    '2606:4700::1111',
    '2001:4860:4860::8888',
    '::ffff:8.8.8.8',
  ])('allows public %s', (ip) => {
    expect(isBlockedAddress(ip)).toBe(false);
  });
});

describe('assertAllowedUrl', () => {
  it.each([
    ['http://example.com', /only https/],
    ['https://user:pw@example.com', /credentials/],
    ['https://example.com:8443/x', /non-default ports/],
    ['https://localhost/x', /single-label|local/],
    ['https://metadata.internal/x', /local hostnames/],
    ['https://169.254.169.254/latest/meta-data', /private/],
    ['https://[::1]/', /private/],
    ['ftp://example.com', /only https/],
    ['::::', /not a valid URL/],
  ])('refuses %s', (url, msg) => {
    expect(() => assertAllowedUrl(url)).toThrow(msg);
  });

  it('accepts public https URLs', () => {
    expect(assertAllowedUrl('https://developers.cloudflare.com/workers/').hostname).toBe('developers.cloudflare.com');
    expect(assertAllowedUrl('https://example.com:443/x').hostname).toBe('example.com');
  });
});

describe('createSafeLookup (connect-time DNS validation)', () => {
  const resolver =
    (map: Record<string, string[]>) =>
    (host: string, cb: (e: NodeJS.ErrnoException | null, a: { address: string; family: number }[]) => void) =>
      cb(
        null,
        (map[host] ?? []).map((address) => ({ address, family: address.includes(':') ? 6 : 4 })),
      );

  it('refuses hosts that resolve to any private address (DNS rebinding)', async () => {
    const lookup = createSafeLookup(resolver({ 'evil.example': ['93.184.216.34', '127.0.0.1'] }));
    const err = await new Promise<NodeJS.ErrnoException | null>((r) => lookup('evil.example', {}, (e) => r(e)));
    expect(err?.code).toBe('EBLOCKED');
  });

  it('returns the first address or all addresses for public hosts', async () => {
    const lookup = createSafeLookup(resolver({ 'ok.example': ['93.184.216.34', '2606:4700::1'] }));
    const single = await new Promise<string>((r) => lookup('ok.example', {}, (_e, a) => r(a as string)));
    expect(single).toBe('93.184.216.34');
    const all = await new Promise<unknown>((r) => lookup('ok.example', { all: true }, (_e, a) => r(a)));
    expect(all).toHaveLength(2);
  });

  it('reports empty answers and resolver errors', async () => {
    const empty = createSafeLookup(resolver({}));
    expect((await new Promise<NodeJS.ErrnoException | null>((r) => empty('none.example', {}, (e) => r(e))))?.code).toBe(
      'ENOTFOUND',
    );
    const failing = createSafeLookup((_h, cb) => cb(Object.assign(new Error('boom'), { code: 'EAI_AGAIN' }), []));
    expect((await new Promise<NodeJS.ErrnoException | null>((r) => failing('x.example', {}, (e) => r(e))))?.code).toBe(
      'EAI_AGAIN',
    );
  });
});

describe('checkUrl', () => {
  const scripted =
    (responses: Record<string, { status: number; location?: string } | Error>): HeadFn =>
    async (url, method) => {
      const r = responses[`${method} ${url.href}`] ?? responses[url.href];
      if (!r) throw new Error(`unexpected ${method} ${url.href}`);
      if (r instanceof Error) throw r;
      return { status: r.status, location: r.location ?? null };
    };

  it('reports reachable pages', async () => {
    const r = await checkUrl(
      'https://example.com/pricing',
      scripted({ 'https://example.com/pricing': { status: 200 } }),
    );
    expect(r).toMatchObject({ reachable: true, status: 200, error: null });
  });

  it('re-validates every redirect hop and refuses redirects to private addresses', async () => {
    const r = await checkUrl(
      'https://example.com/a',
      scripted({ 'https://example.com/a': { status: 302, location: 'https://169.254.169.254/latest' } }),
    );
    expect(r.reachable).toBe(false);
    expect(r.error).toMatch(/private/);
    const downgrade = await checkUrl(
      'https://example.com/a',
      scripted({ 'https://example.com/a': { status: 301, location: 'http://example.com/a' } }),
    );
    expect(downgrade.error).toMatch(/only https/);
  });

  it('follows relative redirects and stops after the redirect limit', async () => {
    const ok = await checkUrl(
      'https://example.com/a',
      scripted({ 'https://example.com/a': { status: 301, location: '/b' }, 'https://example.com/b': { status: 200 } }),
    );
    expect(ok).toMatchObject({ reachable: true, finalUrl: 'https://example.com/b' });
    const loop: Record<string, { status: number; location: string }> = {};
    for (let i = 0; i <= MAX_REDIRECTS + 1; i += 1)
      loop[`https://example.com/${i}`] = { status: 302, location: `/${i + 1}` };
    expect((await checkUrl('https://example.com/0', scripted(loop))).error).toMatch(/too many redirects/);
  });

  it('falls back to a ranged GET when HEAD is not allowed, and reports HTTP errors', async () => {
    const r = await checkUrl(
      'https://example.com/x',
      scripted({ 'HEAD https://example.com/x': { status: 405 }, 'GET https://example.com/x': { status: 206 } }),
    );
    expect(r.reachable).toBe(true);
    const missing = await checkUrl('https://example.com/404', scripted({ 'https://example.com/404': { status: 404 } }));
    expect(missing).toMatchObject({ reachable: false, error: 'HTTP 404' });
  });

  it('reports network errors and refuses disallowed URLs before any request', async () => {
    const r = await checkUrl('https://example.com/x', scripted({ 'https://example.com/x': new Error('timed out') }));
    expect(r.error).toBe('timed out');
    const never: HeadFn = async () => {
      throw new Error('must not be called');
    };
    expect((await checkUrl('http://127.0.0.1/', never)).error).toMatch(/only https/);
  });
});
