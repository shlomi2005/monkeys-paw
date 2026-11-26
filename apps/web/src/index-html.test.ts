// The page-level accessibility facts that index.html owns (paw-web task 34, Req 8.5): axe checks the body of the app in
// App.a11y.test.tsx, and cannot see these.

import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { readText } from './styles/css-test-support';

const html = readText('../index.html', import.meta.url);

/** The value of one attribute inside a tag, whatever the order of the attributes. */
function attr(tag: string, name: string): string | undefined {
  return new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
}

/** The first `<meta>` or `<link>` tag whose attribute `key` equals `value`. */
function findTag(name: 'meta' | 'link', key: string, value: string): string {
  const tags = html.match(new RegExp(`<${name}\\b[^>]*>`, 'g')) ?? [];
  return tags.find((tag) => attr(tag, key) === value) ?? '';
}

const POSTER_URL = 'https://monkeys-paw.shlomicom.workers.dev/paw/paw-poster.jpg';

describe('index.html', () => {
  it('sets the page language and a title', () => {
    expect(html).toMatch(/<html lang="en">/);
    expect(html).toMatch(/<title>[^<]+<\/title>/);
  });

  it('does not stop the user from zooming (200% zoom, Req 8.5)', () => {
    const viewport = /<meta name="viewport" content="([^"]*)"/.exec(html)?.[1] ?? '';
    expect(viewport).toContain('width=device-width');
    expect(viewport).not.toMatch(/user-scalable\s*=\s*(no|0)/);
    expect(viewport).not.toMatch(/maximum-scale/);
  });
});

describe('link previews and the tab icon (Req 15)', () => {
  const description = attr(findTag('meta', 'name', 'description'), 'content') ?? '';

  it('describes the page in at most 160 characters, and og:description matches', () => {
    expect(description.length).toBeGreaterThan(0);
    expect(description.length).toBeLessThanOrEqual(160);
    expect(attr(findTag('meta', 'property', 'og:description'), 'content')).toBe(description);
  });

  it('sets og:type, og:title and twitter:card', () => {
    expect(attr(findTag('meta', 'property', 'og:type'), 'content')).toBe('website');
    expect(attr(findTag('meta', 'property', 'og:title'), 'content') ?? '').toMatch(/^The Monkey's Paw/);
    expect(attr(findTag('meta', 'name', 'twitter:card'), 'content')).toBe('summary');
  });

  it('points og:image at the poster on the deployed site', () => {
    expect(attr(findTag('meta', 'property', 'og:image'), 'content')).toBe(POSTER_URL);
  });

  it('uses a poster the build serves', () => {
    const poster = fileURLToPath(new URL('../../../docs/art/paw/paw-poster.jpg', import.meta.url));
    expect(existsSync(poster)).toBe(true);
    const script = readText('../scripts/copy-paw-assets.mjs', import.meta.url);
    const expected = script.split('\n').find((line) => line.includes('EXPECTED_FILES')) ?? '';
    expect(expected).toContain("'paw-poster.jpg'");
  });

  it('has one tab icon, the poster that the preload link names', () => {
    const icons = (html.match(/<link\b[^>]*>/g) ?? []).filter((tag) => attr(tag, 'rel') === 'icon');
    expect(icons).toHaveLength(1);
    const icon = icons[0] ?? '';
    expect(attr(icon, 'href')).toBe('/paw/paw-poster.jpg');
    expect(attr(icon, 'type')).toBe('image/jpeg');
    expect(attr(findTag('link', 'rel', 'preload'), 'href')).toBe(attr(icon, 'href'));
  });
});
