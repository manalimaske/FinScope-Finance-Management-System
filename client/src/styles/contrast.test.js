import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// Guards WCAG AA: every text colour must reach 4.5:1 on every background it can sit on,
// in both themes. Fails if someone edits tokens.css into an unreadable combination.
const css = readFileSync(path.resolve(process.cwd(), 'src/styles/tokens.css'), 'utf8');

function parseBlock(selector) {
  const escaped = selector.replace('.', '\\.');
  const block = new RegExp(`${escaped}\\s*\\{([\\s\\S]*?)\\}`).exec(css)[1];
  return Object.fromEntries(
    [...block.matchAll(/--color-([\w-]+):\s*(\d+)\s+(\d+)\s+(\d+);/g)].map(([, name, r, g, b]) => [
      name,
      [Number(r), Number(g), Number(b)],
    ]),
  );
}

function luminance([r, g, b]) {
  const channel = (value) => {
    const s = value / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const TEXT_ON_SURFACES = ['text', 'text-muted', 'heading', 'primary', 'income', 'expense'];
const SURFACES = ['background', 'surface', 'surface-muted'];
const FILLS = [
  ['on-primary', 'primary'],
  ['on-accent', 'accent'],
  ['on-warning', 'warning'],
  ['on-accent', 'gradient-from'],
  ['on-accent', 'gradient-to'],
];

const themes = { day: parseBlock(':root'), night: parseBlock('.dark') };

describe.each(Object.entries(themes))('%s theme contrast', (_name, tokens) => {
  it('defines every token', () => {
    for (const name of [...TEXT_ON_SURFACES, ...SURFACES, ...FILLS.flat(), 'border']) {
      expect(tokens[name], name).toBeDefined();
    }
  });

  it.each(TEXT_ON_SURFACES.flatMap((text) => SURFACES.map((surface) => [text, surface])))(
    '%s on %s is at least 4.5:1',
    (text, surface) => {
      expect(contrast(tokens[text], tokens[surface])).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each(FILLS)('%s on %s is at least 4.5:1', (text, fill) => {
    expect(contrast(tokens[text], tokens[fill])).toBeGreaterThanOrEqual(4.5);
  });

  it('focus ring (primary) is visible against the background (3:1)', () => {
    expect(contrast(tokens.primary, tokens.background)).toBeGreaterThanOrEqual(3);
  });

  it.each(SURFACES)('form field outlines (text-muted, expense) are 3:1 on %s', (surface) => {
    expect(contrast(tokens['text-muted'], tokens[surface])).toBeGreaterThanOrEqual(3);
    expect(contrast(tokens.expense, tokens[surface])).toBeGreaterThanOrEqual(3);
  });
});

describe('form fields', () => {
  it('use an outline token that meets non-text contrast, not the decorative border token', () => {
    const source = readFileSync(
      path.resolve(process.cwd(), 'src/components/form/TextField.jsx'),
      'utf8',
    );
    expect(source).toContain("'border-text-muted'");
    expect(source).not.toContain("'border-border'");
  });
});
