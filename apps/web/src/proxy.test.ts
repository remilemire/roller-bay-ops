// @vitest-environment node
import {
  FRONTEND_PROXY_CLIENT_IP_HEADER,
  FRONTEND_PROXY_SECRET_HEADER,
} from '@roller-bay/shared/frontend-proxy';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { config, proxy } from './proxy';

const secret = 'proxy-secret-that-is-at-least-32-characters';
// Next reports the upstream request's headers on the proxy response: the
// override list names every header sent upstream, with one value header each.
const upstream = (response: Response, name: string) =>
  response.headers.get(`x-middleware-request-${name}`);
const upstreamNames = (response: Response) =>
  response.headers.get('x-middleware-override-headers')?.split(',') ?? [];

function incoming(headers: Record<string, string> = {}) {
  return new NextRequest(
    'https://ops.example.com/api/stock-items?color=a%20b&page=2',
    { headers },
  );
}

beforeEach(() => {
  vi.stubEnv('API_ORIGIN', undefined);
  vi.stubEnv('API_PROXY_SECRET', undefined);
  vi.stubEnv('NEXT_PUBLIC_API_URL', undefined);
  vi.stubEnv('VERCEL', undefined);
});
afterEach(() => vi.unstubAllEnvs());

it('matches the landing page and the API', () => {
  expect(config.matcher).toEqual(['/', '/api/:path*']);
});

const landing = (cookie = '') =>
  new NextRequest('https://ops.example.com/', { headers: { cookie } });

it('sends a visitor without a session cookie straight to sign-in on the proxied landing page', () => {
  vi.stubEnv('API_ORIGIN', 'https://api.example.com');
  const response = proxy(landing('preference=dark'));
  expect(response.status).toBe(307);
  expect(response.headers.get('location')).toBe(
    'https://ops.example.com/login',
  );
  expect(response.headers.get('cache-control')).toBe('private, no-store');
});

it.each(['__Host-roller_bay.sid', 'roller_bay.sid'])(
  'leaves the session check to the API when %s is present',
  (name) => {
    vi.stubEnv('API_ORIGIN', 'https://api.example.com');
    expect(
      proxy(landing(`${name}=unverified`)).headers.get('x-middleware-next'),
    ).toBe('1');
  },
);

it('leaves the landing page to the session check when the browser contacts another origin', () => {
  vi.stubEnv('API_ORIGIN', 'https://api.example.com');
  vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.example.com/api');
  expect(proxy(landing()).headers.get('x-middleware-next')).toBe('1');
});

it('leaves direct local development unchanged', () => {
  const response = proxy(incoming());
  expect(response.headers.get('x-middleware-next')).toBe('1');
  expect(response.headers.get('x-middleware-rewrite')).toBeNull();
});

it('forwards the path and query with its own secret and the verified client address', () => {
  vi.stubEnv('VERCEL', '1');
  vi.stubEnv('API_ORIGIN', ' https://roller-bay-api.onrender.com/ ');
  vi.stubEnv('API_PROXY_SECRET', secret);
  const response = proxy(
    incoming({
      cookie: '__Host-roller_bay.sid=value',
      origin: 'https://ops.example.com',
      'idempotency-key': 'key-1',
      'x-real-ip': '198.51.100.7',
      [FRONTEND_PROXY_SECRET_HEADER]: 'forged',
      [FRONTEND_PROXY_CLIENT_IP_HEADER]: '203.0.113.9',
    }),
  );
  expect(response.headers.get('x-middleware-rewrite')).toBe(
    'https://roller-bay-api.onrender.com/api/stock-items?color=a%20b&page=2',
  );
  expect(upstream(response, FRONTEND_PROXY_SECRET_HEADER)).toBe(secret);
  expect(upstream(response, FRONTEND_PROXY_CLIENT_IP_HEADER)).toBe(
    '198.51.100.7',
  );
  expect(upstreamNames(response)).toEqual(
    expect.arrayContaining(['cookie', 'origin', 'idempotency-key']),
  );
  // Only the upstream request may carry the secret.
  expect(response.headers.get(FRONTEND_PROXY_SECRET_HEADER)).toBeNull();
});

it('drops forged proxy headers it cannot replace', () => {
  vi.stubEnv('API_ORIGIN', 'http://127.0.0.1:3001');
  const response = proxy(
    incoming({
      // Off Vercel the client controls this header.
      'x-real-ip': '203.0.113.9',
      [FRONTEND_PROXY_SECRET_HEADER]: 'forged',
      [FRONTEND_PROXY_CLIENT_IP_HEADER]: '203.0.113.9',
    }),
  );
  expect(response.headers.get('x-middleware-rewrite')).toBe(
    'http://127.0.0.1:3001/api/stock-items?color=a%20b&page=2',
  );
  expect(upstreamNames(response)).not.toContain(FRONTEND_PROXY_SECRET_HEADER);
  expect(upstreamNames(response)).not.toContain(
    FRONTEND_PROXY_CLIENT_IP_HEADER,
  );
});
