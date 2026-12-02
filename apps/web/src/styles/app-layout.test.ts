// Checks the page layout stylesheet (App.module.css, design.md sections 1 and 7). jsdom cannot measure layout, so this
// reads the stylesheet with the CSS reader in css-test-support.ts, the way tokens.test.ts does.

import { describe, expect, it } from 'vitest';
import { declarationsFor, parseCss, readText } from './css-test-support';

const appCss = readText('../App.module.css', import.meta.url);
const indexHtml = readText('../../index.html', import.meta.url);
const tokensCss = readText('./tokens.css', import.meta.url);

const MOBILE = null;
const DESKTOP = '(min-width: 768px)';
const WIDE = '(min-width: 1024px)';
const PHONE = '(max-width: 767.98px)';

// parseCss keeps a grouped selector (`.a, .b`) as one rule: split it, so each selector is found on its own.
const rules = parseCss(appCss).flatMap((rule) =>
  rule.selector.split(',').map((selector) => ({ ...rule, selector: selector.trim() })),
);
const layout = (media: string | null) => declarationsFor(rules, '.layout', media);

/** The rows of a grid-template-areas value, each as its list of area names. */
function areaRows(value: string | undefined): string[][] {
  return [...(value ?? '').matchAll(/'([^']+)'/g)].map((m) => (m[1] as string).trim().split(/\s+/));
}

const firstRow = (rows: string[][], name: string): number => rows.findIndex((row) => row.includes(name));

describe('App layout: mobile grid (under 768 px), the usual order: before a Grant, while granting, after Rewrite', () => {
  const rows = areaRows(layout(MOBILE)['grid-template-areas']);
  const at = (name: string) => firstRow(rows, name);

  it('has one column, with every area present', () => {
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(row).toHaveLength(1);
    for (const name of ['paw', 'stamp', 'wish', 'examples', 'ring', 'medal', 'actions']) expect(at(name), name).toBeGreaterThanOrEqual(0);
  });

  it('puts the wish line and the examples before the circle list, and the circle list before the actions', () => {
    expect(at('wish')).toBeLessThan(at('ring'));
    expect(at('examples')).toBeLessThan(at('ring'));
    expect(at('ring')).toBeLessThan(at('actions'));
    expect(at('ring')).toBeLessThan(at('medal'));
  });

  it('keeps the visual order the tab order: paw, stamp, wish, examples, circles, medal, actions', () => {
    const order = ['paw', 'stamp', 'wish', 'examples', 'ring', 'medal', 'actions'];
    expect(rows.map((row) => row[0])).toEqual(order);
  });

  it('gives the stamp slot no height without a Grant, and the narration its natural height with one', () => {
    expect(declarationsFor(rules, '.stampSlot', MOBILE)['min-height']).toBe('0');
    // No reserved lines on the phone: the narration is not clipped (the plate polish).
    expect(declarationsFor(rules, '.stampSlot:has([data-narration])', MOBILE)['min-height']).toBeUndefined();
    const narration = declarationsFor(rules, '.stampSlot [data-narration]', MOBILE);
    expect(narration['-webkit-line-clamp']).toBeUndefined();
    expect(narration['overflow']).toBeUndefined();
    expect(narration['position']).toBeUndefined();
  });
});

describe('App layout: mobile grid, result first (a phone with a Grant, data-result-first)', () => {
  const resultFirst = declarationsFor(rules, '.layout[data-result-first]', PHONE);
  const rows = areaRows(resultFirst['grid-template-areas']);

  it('lists the areas in the visual order: paw, stamp, ring, medal, actions, wish, examples', () => {
    expect(rows.map((row) => row[0])).toEqual(['paw', 'stamp', 'ring', 'medal', 'actions', 'wish', 'examples']);
    for (const row of rows) expect(row).toHaveLength(1);
  });

  it('has the same areas as the usual order, so no child loses its place', () => {
    const usual = areaRows(layout(MOBILE)['grid-template-areas']).map((row) => row[0]);
    expect([...rows.map((row) => row[0])].sort()).toEqual([...usual].sort());
  });

  it('comes directly under the narration: the circle list is the row after the stamp slot', () => {
    expect(firstRow(rows, 'ring')).toBe(firstRow(rows, 'stamp') + 1);
    expect(firstRow(rows, 'ring')).toBeLessThan(firstRow(rows, 'wish'));
    expect(firstRow(rows, 'actions')).toBeLessThan(firstRow(rows, 'wish'));
    expect(firstRow(rows, 'wish')).toBeLessThan(firstRow(rows, 'examples'));
  });

  it('keeps the paw and the stamp rows at the top, so the decoration layer (paw-start to stamp-end) is unchanged', () => {
    expect(rows.slice(0, 2).map((row) => row[0])).toEqual(['paw', 'stamp']);
  });

  it('leaves room at the bottom for the sound toggle: its height (48 px) plus its offset (1 rem)', () => {
    expect(resultFirst['padding-bottom']).toBe('calc(48px + 1rem)');
    const toggle = declarationsFor(rules, '.soundSlot', null);
    expect(toggle['bottom']).toBe('1rem');
    expect(declarationsFor(rules, '.soundSlot', DESKTOP)['bottom']).toBe('auto');
  });

  it('only exists inside the phone media query, and never for the desktop layout', () => {
    const resultFirstRules = rules.filter((rule) => rule.selector.includes('data-result-first'));
    expect(resultFirstRules.length).toBeGreaterThan(0);
    for (const rule of resultFirstRules) {
      expect(rule.media, rule.selector).not.toBeNull();
      expect(rule.media, rule.selector).toContain(PHONE);
      expect(rule.media, rule.selector).not.toContain('min-width');
    }
  });

  it('does not touch the desktop grid areas', () => {
    expect(areaRows(layout(DESKTOP)['grid-template-areas']).map((row) => row[0])).toEqual(['stage', 'wish', 'examples']);
  });
});

describe('App layout: the Granted stamp never lies on the paw', () => {
  it('is a row in the flow under the state text on a phone, not drawn over the paw box', () => {
    const stamp = declarationsFor(rules, '.stampSlot [data-stamp]', MOBILE);
    expect(stamp['position']).toBeUndefined();
    expect(stamp['top']).toBeUndefined();
    expect(stamp['display']).toBe('block');
  });

  // The paw is never wider than 0.2 of the box from its centre, in any pose (measured in layout.desktop.spec.ts).
  it('from 1024 px sits right of the paw: its left edge is --stamp-left of the box from the centre, 0.25 or more', () => {
    const left = Number(layout(MOBILE)['--stamp-left']);
    expect(left).toBeGreaterThanOrEqual(0.25);
    expect(left).toBeLessThan(0.5);
    const stamp = declarationsFor(rules, '.stampSlot [data-stamp]', WIDE);
    expect(stamp['left']).toMatch(/50%.*--paw-size\)[^;]*--stamp-left/);
    expect(stamp['top']).toMatch(/--paw-size\)[^;]*--stamp-mid/);
    expect(stamp['right']).toBe('auto');
  });

  it('is placed from the paw box size, never in fixed pixels', () => {
    for (const media of [DESKTOP, WIDE]) {
      const stamp = declarationsFor(rules, '.stampSlot [data-stamp]', media);
      expect(stamp['top'], String(media)).toMatch(/--paw-size|--narration-top/);
      expect(stamp['top'], String(media)).not.toMatch(/\d+px/);
      expect(stamp['bottom'], String(media)).toBeUndefined();
    }
  });

  it('from 768 px to 1023 px has a row of its own above the narration band', () => {
    const stamp = declarationsFor(rules, '.stampSlot [data-stamp]', DESKTOP);
    expect(stamp['top']).toMatch(/--narration-top.*--stamp-row/);
    expect(layout(DESKTOP)['--stamp-row']).toBeDefined();
  });

  it('sizes the letters from the paw box, at least 14 px on a phone and 18 px on desktop', () => {
    expect(declarationsFor(rules, '.stampSlot [data-stamp]', MOBILE)['font-size']).toMatch(/^max\(0\.875rem, .*--paw-size/);
    expect(declarationsFor(rules, '.stampSlot [data-stamp]', DESKTOP)['font-size']).toMatch(/^max\(1rem, .*--paw-size/);
    // 0.875 rem is 14 px at the 16 px phone base; 1 rem is 18 px at the 18 px desktop base (tokens.css).
  });

  it('is not given a larger size at 1024 px', () => {
    expect(declarationsFor(rules, '.stampSlot [data-stamp]', WIDE)['font-size']).toBeUndefined();
  });
});

describe('App layout: the lower captions never reach the brazier column (1024 px and up)', () => {
  const circleRules = parseCss(readText('../components/CurseCircle.module.css', import.meta.url)).flatMap((rule) =>
    rule.selector.split(',').map((selector) => ({ ...rule, selector: selector.trim() })),
  );

  it('derives the brazier column from the brazier width', () => {
    const wide = layout(WIDE);
    expect(wide['--brazier-inner']).toMatch(/--brazier-w/);
    expect(wide['--brazier-w']).toMatch(/min\(7vw, 6\.5rem\)/);
  });

  it('caps the width of captions 3 and 4 with it, beside their discs', () => {
    for (const index of ['3', '4']) {
      const caption = declarationsFor(circleRules, `.slot[data-index='${index}'] .caption`, WIDE);
      expect(caption['width'], index).toMatch(/^min\(\s*var\(--caption-w\),\s*calc\(var\(--brazier-inner, 100vw\)/);
      expect(caption['top'], index).toBe('0');
    }
  });
});

describe('App layout: desktop grid (768 px and up)', () => {
  const rows = areaRows(layout(DESKTOP)['grid-template-areas']);

  it('has no stamp, medal or actions row of its own', () => {
    const names = rows.flat();
    expect(names).not.toContain('stamp');
    expect(names).not.toContain('medal');
    expect(names).not.toContain('actions');
    expect(rows.map((row) => row[0])).toEqual(['stage', 'wish', 'examples']);
  });

  it('places the stamp slot, the paw box, the ring, the medal and the actions in the stage area', () => {
    for (const selector of ['.stampSlot', '.pawBox', '.ringSlot', '.medalSlot', '.actions', '.decorLayer']) {
      expect(declarationsFor(rules, selector, DESKTOP)['grid-area'], selector).toBe('stage');
    }
  });

  it('draws the narration out of the flow, so it costs no height', () => {
    expect(declarationsFor(rules, '.stampSlot [data-narration]', DESKTOP)['position']).toBe('absolute');
  });

  it('sets the stage height from tokens, not from the content', () => {
    const vars = layout(DESKTOP);
    expect(vars['--stage-top']).toBeDefined();
    expect(vars['--stage-bottom']).toBeDefined();
    expect(declarationsFor(rules, '.pawBox', DESKTOP)['margin-bottom']).toBe('var(--stage-bottom)');
  });

  it('is shorter from 1024 px, where the narration column replaces the narration band', () => {
    const wide = layout(WIDE);
    expect(wide['--stage-bottom']).toBeDefined();
    expect(wide['--stage-bottom']).not.toMatch(/8\.5rem/);
    expect(layout(DESKTOP)['--stage-bottom']).toMatch(/8\.5rem/);
  });
});

describe('App layout: the end-screen actions stay clear of the narration (1024 px and up)', () => {
  it('starts the group right of the narration column, with a gap, from the width of that column', () => {
    const actions = declarationsFor(rules, '.actions', WIDE);
    const max = actions['max-width'] ?? '';
    expect(max).toMatch(/50%/);
    expect(max).toMatch(/--narration-w\)\s*\/\s*2/);
    expect(max).toMatch(/- 1rem\)$/);
    expect(declarationsFor(rules, '.actions', DESKTOP)['justify-self']).toBe('end');
  });

  it('wraps to a second row that grows upward from the bottom edge', () => {
    expect(declarationsFor(rules, '.actions', null)['flex-wrap']).toBe('wrap');
    expect(declarationsFor(rules, '.actions', WIDE)['align-content']).toBe('flex-end');
  });

  it('aligns the tops of the three buttons from 768 px, so the status line does not push Rewrite down', () => {
    expect(declarationsFor(rules, '.actions', DESKTOP)['align-items']).toBe('flex-start');
  });
});

describe('App layout: DOM order stays the tab order', () => {
  it('never uses the `order` property', () => {
    for (const rule of rules) expect(Object.keys(rule.declarations), rule.selector).not.toContain('order');
  });
});

describe('paw size depends on the viewport height as well as the width', () => {
  const tokens = parseCss(tokensCss);
  const desktop = declarationsFor(tokens, ':root', DESKTOP)['--paw-size'] ?? '';

  it('has a vh term on desktop', () => {
    expect(desktop).toMatch(/[\d.]vh\b/);
  });

  it('is repeated unchanged in the inline critical CSS of index.html', () => {
    const style = /<style>([\s\S]*?)<\/style>/.exec(indexHtml)?.[1] ?? '';
    expect(declarationsFor(parseCss(style), ':root', DESKTOP)['--paw-size']).toBe(desktop);
  });

  it('is taller than the circle ring scale: the paw takes 45vh, the ring keeps 38vh', () => {
    expect(desktop).toMatch(/min\([\d.]+vw, 45vh\)/);
    expect(declarationsFor(tokens, ':root', DESKTOP)['--ring-size']).toBe('clamp(300px, min(30vw, 38vh), 400px)');
    expect(declarationsFor(tokens, ':root', MOBILE)['--ring-size']).toBe('var(--paw-size)');
    expect(declarationsFor(tokens, ':root', MOBILE)['--ring-ry']).toMatch(/--ring-size/);
  });
});

describe('the poster medallion size', () => {
  const tokens = parseCss(tokensCss);
  const style = /<style>([\s\S]*?)<\/style>/.exec(indexHtml)?.[1] ?? '';
  const critical = parseCss(style);

  it('is the whole paw box on a phone and capped under the top label on desktop', () => {
    expect(declarationsFor(tokens, ':root', MOBILE)['--poster-size']).toBe('var(--paw-size)');
    expect(declarationsFor(tokens, ':root', DESKTOP)['--poster-size']).toBe(
      'min(var(--paw-size), calc(2 * (var(--ring-ry) - 40px - 1.75rem - 0.5rem)))',
    );
  });

  it('is repeated unchanged, with the ring tokens it needs, in the inline critical CSS of index.html', () => {
    for (const media of [MOBILE, DESKTOP]) {
      for (const name of ['--poster-size', '--ring-size']) {
        expect(declarationsFor(critical, ':root', media)[name], `${name} ${String(media)}`).toBe(
          declarationsFor(tokens, ':root', media)[name],
        );
      }
    }
    expect(declarationsFor(critical, ':root', MOBILE)['--ring-ry']).toBe(declarationsFor(tokens, ':root', MOBILE)['--ring-ry']);
  });
});

describe('App layout: the reduced-motion cue line', () => {
  const all = parseCss(appCss);
  const cueH = (selector: string, hasMedia: (media: string) => boolean) =>
    all.filter((rule) => rule.selector === selector && rule.media !== null && hasMedia(rule.media) && '--cue-h' in rule.declarations);

  it('reserves 1.5rem under reduced motion with no width limit, so from 768 px a Grant moves nothing', () => {
    const found = cueH('.layout', (media) => media.includes('prefers-reduced-motion: reduce') && !/width/.test(media));
    expect(found).toHaveLength(1);
    expect(found[0]?.declarations['--cue-h']).toBe('1.5rem');
  });

  it('drops the room to 0rem on a phone before a Grant, and never under a min-width query', () => {
    const found = cueH(
      '.layout:not([data-result-first])',
      (media) => media.includes('prefers-reduced-motion: reduce') && media.includes('max-width: 767.98px'),
    );
    expect(found).toHaveLength(1);
    expect(found[0]?.declarations['--cue-h']).toBe('0rem');
    const wide = all.filter((rule) => rule.media?.includes('min-width') && rule.declarations['--cue-h'] === '0rem');
    expect(wide).toEqual([]);
  });
});
