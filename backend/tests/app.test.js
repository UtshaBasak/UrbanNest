import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { app, createProperty, createUser, visitor } from './helpers/app.js';

afterEach(() => vi.unstubAllEnvs());

describe('health', () => {
  it('reports the database and the deployed commit', async () => {
    vi.stubEnv('RENDER_GIT_COMMIT', 'abc123');
    const { body } = await request(app).get('/health').expect(200);
    expect(body).toMatchObject({ status: 'ok', database: 'connected', commit: 'abc123' });
  });
});

describe('request forgery protection', () => {
  it('refuses a change without the token', async () => {
    const { body } = await request(app).post('/api/auth/logout').expect(403);
    expect(body.code).toBe('CSRF_INVALID');
  });

  it('accepts a change with the token', async () => {
    const browser = await visitor();
    expect((await browser.post('/api/auth/logout')).status).toBe(200);
  });
});

describe('in production', () => {
  const production = () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('CLIENT_URL', 'https://partner.example');
    return createApp({ clientDir: 'no-build-here' });
  };

  it("accepts the site's own origin without any setting", async () => {
    expect(
      (
        await request(production())
          .get('/api/csrf-token')
          .set('Host', 'nest.example')
          .set('Origin', 'https://nest.example')
      ).status
    ).toBe(200);
  });

  it('accepts a listed origin and refuses any other', async () => {
    const live = production();
    expect(
      (await request(live).get('/api/csrf-token').set('Origin', 'https://partner.example')).status
    ).toBe(200);
    expect(
      (await request(live).get('/api/csrf-token').set('Origin', 'https://evil.example')).status
    ).toBe(403);
  });

  it('sends plain http to https, but always answers a health probe', async () => {
    const live = production();
    const { headers } = await request(live)
      .get('/properties')
      .set('Host', 'nest.example')
      .set('X-Forwarded-Proto', 'http')
      .expect(301);
    expect(headers.location).toBe('https://nest.example/properties');
    expect((await request(live).get('/health').set('X-Forwarded-Proto', 'http')).status).toBe(200);
  });
});

describe('rate limits', () => {
  const VISITOR = '198.51.100.10';
  const PROXIES = '192.0.2.178, 10.0.0.7';
  // The limiter names whom it counted in this header, as a short hash
  const countedAs = async (site, forwarded) => {
    const { headers } = await request(site)
      .get('/api/auth/options')
      .set('X-Forwarded-For', forwarded);
    return /pk=:([^:]+):/.exec(headers['ratelimit-policy'])[1];
  };

  it('count each visitor to Render, whatever address they claim', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('RENDER', 'true');
    const site = createApp({ clientDir: 'no-build-here' });
    const visitorKey = await countedAs(site, `${VISITOR}, ${PROXIES}`);
    expect(await countedAs(site, `${VISITOR}, 192.0.2.9, 10.0.0.8`)).toBe(visitorKey);
    expect(await countedAs(site, `203.0.113.61, ${VISITOR}, ${PROXIES}`)).toBe(visitorKey);
    expect(await countedAs(site, `198.51.100.11, ${PROXIES}`)).not.toBe(visitorKey);
  });
});

describe('the built site', () => {
  const withBuild = () => {
    const clientDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nest-'));
    fs.writeFileSync(path.join(clientDir, 'index.html'), '<title>UrbanNest</title>');
    fs.mkdirSync(path.join(clientDir, 'assets'));
    fs.writeFileSync(path.join(clientDir, 'assets', 'app-1a2b.js'), '');
    return createApp({ clientDir });
  };

  it('serves the app for page addresses, with a strict content policy', async () => {
    const { text, headers } = await request(withBuild()).get('/properties/abc').expect(200);
    expect(text).toContain('UrbanNest');
    expect(headers['cache-control']).toBe('no-cache');
    expect(headers['content-security-policy']).toContain("script-src 'self'");
  });

  it('keeps hashed files for good', async () => {
    const { headers } = await request(withBuild()).get('/assets/app-1a2b.js').expect(200);
    expect(headers['cache-control']).toContain('immutable');
  });

  it('answers 404 as JSON for unknown endpoints and missing files', async () => {
    const site = withBuild();
    const { body } = await request(site).get('/api/nothing').expect(404);
    expect(body.message).toBe('Not found');
    expect((await request(site).get('/missing.png')).status).toBe(404);
  });
});

describe('files for search engines and researchers', () => {
  it('lists public pages and live listings in the sitemap', async () => {
    vi.stubEnv('SITE_URL', 'https://nest.example/');
    const owner = await createUser('owner');
    const live = await createProperty(owner);
    const removed = await createProperty(owner, { isActive: false });
    const { text } = await request(app).get('/sitemap.xml').expect(200);
    expect(text).toContain('<loc>https://nest.example/how-it-works</loc>');
    expect(text).toContain(`<loc>https://nest.example/properties/${live._id}</loc>`);
    expect(text).not.toContain(String(removed._id));
  });

  it('keeps private pages out of robots.txt and dates security.txt', async () => {
    const robots = await request(app).get('/robots.txt').expect(200);
    expect(robots.text).toContain('Disallow: /dashboard');
    const security = await request(app).get('/.well-known/security.txt').expect(200);
    const expires = /Expires: (.+)/.exec(security.text)[1];
    expect(new Date(expires).getTime()).toBeGreaterThan(Date.now());
  });
});
