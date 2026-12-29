import { describe, expect, it } from 'vitest';
import { DEFAULT_DESIGN, type Design } from '../../shared/storage';
import {
  DIRECTION_MODES,
  SHEET_HEIGHT,
  SHEET_WIDTH,
  computeLayout,
} from './directions';
import { buildSvgDocument } from './render';

function makeMockCtx(charWidth = 20): CanvasRenderingContext2D {
  return {
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    measureText: (text: string) => ({
      width: text.length * charWidth,
      actualBoundingBoxAscent: 32,
      actualBoundingBoxDescent: 10,
    }),
  } as unknown as CanvasRenderingContext2D;
}

const base: Design = {
  ...DEFAULT_DESIGN,
  text: 'LOVE TYPE',
  font: 'Inter',
  weight: 700,
  size: 40,
  tracking: 0,
  leading: 1.2,
  align: 'left',
  casing: 'none',
  guides: false,
};

describe('computeLayout across all 8 direction modes', () => {
  it('covers every exported direction mode', () => {
    expect(DIRECTION_MODES).toEqual([
      'straight', 'angled', 'cascade', 'vertical', 'radial', 'mirror', 'stack', 'free',
    ]);
  });

  it('lays out straight text horizontally with zero glyph angle', () => {
    const layout = computeLayout(makeMockCtx(), { ...base, direction: 'straight' }, 'Inter', 700);
    expect(layout.direction).toBe('straight');
    expect(layout.glyphs).toHaveLength(9);
    expect(layout.glyphs.every((g) => g.angle === 0)).toBe(true);
    expect(layout.glyphs[1].x).toBeGreaterThan(layout.glyphs[0].x);
    expect(layout.glyphs[1].y).toBe(layout.glyphs[0].y);
  });

  it('rotates baseline and glyphs in angled mode', () => {
    const layout = computeLayout(makeMockCtx(), { ...base, direction: 'angled', angle: -30 }, 'Inter', 700);
    expect(layout.direction).toBe('angled');
    expect(layout.glyphs[0].angle).toBeCloseTo(-Math.PI / 6, 5);
    expect(layout.glyphs[1].x).toBeGreaterThan(layout.glyphs[0].x);
    expect(layout.glyphs[1].y).toBeLessThan(layout.glyphs[0].y);
  });

  it('steps words in X and Y in cascade mode', () => {
    const layout = computeLayout(makeMockCtx(), {
      ...base,
      direction: 'cascade',
      cascadeUnit: 'word',
      cascadeDir: 'down',
      cascadeStepX: 30,
      cascadeStepY: 40,
      cascadeAngle: 0,
    }, 'Inter', 700);
    expect(layout.direction).toBe('cascade');
    const firstWord = layout.glyphs[0];
    const secondWord = layout.glyphs[5]; // 'T' in 'LOVE TYPE'
    expect(secondWord.x).toBeGreaterThan(firstWord.x + 80);
    expect(secondWord.y).toBe(firstWord.y + 40);
  });

  it('supports both upright (cjk) and rotated vertical modes', () => {
    const ctx = makeMockCtx();
    const upright = computeLayout(ctx, { ...base, text: 'ABC', direction: 'vertical', verticalMode: 'cjk' }, 'Inter', 700);
    expect(upright.glyphs.every((g) => g.angle === 0)).toBe(true);
    expect(upright.glyphs[1].y).toBeGreaterThan(upright.glyphs[0].y);
    expect(upright.glyphs[0].x).toBe(SHEET_WIDTH / 2);

    const rotated = computeLayout(ctx, { ...base, text: 'ABC', direction: 'vertical', verticalMode: 'rotated' }, 'Inter', 700);
    expect(rotated.glyphs.every((g) => Math.abs(g.angle - Math.PI / 2) < 1e-6)).toBe(true);
    expect(rotated.glyphs[1].y).toBeGreaterThan(rotated.glyphs[0].y);
  });

  it('lays out radial text on a circle and prevents overlap on a 360deg ring', () => {
    const ctx = makeMockCtx(20);
    const ring = computeLayout(ctx, {
      ...base,
      text: 'TYPE IN EVERY DIRECTION',
      direction: 'radial',
      radialRadius: 40,
      radialStartAngle: -90,
      radialSweep: 360,
      radialFlip: false,
    }, 'Inter', 700);

    expect(ring.direction).toBe('radial');
    expect(ring.radial?.sweep).toBe(360);
    // Radius expands automatically so circumference fits all 23 glyphs without overlap
    expect(ring.radial!.radius).toBeGreaterThan(40);
    expect(2 * Math.PI * ring.radial!.radius).toBeGreaterThanOrEqual(ring.lines[0].width - 1e-3);

    for (let i = 1; i < ring.glyphs.length; i += 1) {
      const prev = ring.glyphs[i - 1];
      const curr = ring.glyphs[i];
      const dist = Math.hypot(curr.x - prev.x, curr.y - prev.y);
      expect(dist).toBeGreaterThan(10);
    }

    const flipped = computeLayout(ctx, {
      ...base,
      text: 'RING',
      direction: 'radial',
      radialRadius: 140,
      radialSweep: 180,
      radialFlip: true,
    }, 'Inter', 700);
    expect(flipped.radial?.flip).toBe(true);
  });

  it('reflects glyphs in mirror mode including split axis', () => {
    const split = computeLayout(makeMockCtx(), { ...base, text: 'LOVE', direction: 'mirror', mirrorMode: 'split' as unknown as 'axis' }, 'Inter', 700);
    expect(split.mirrorAxisX).toBe(SHEET_WIDTH / 2);
    expect(split.glyphs[0].angle).toBe(0);
    expect(split.glyphs[3].angle).toBeCloseTo(Math.PI, 5);
  });

  it('stacks words sideways in columns in stack mode', () => {
    const layout = computeLayout(makeMockCtx(), { ...base, text: 'ONE TWO', direction: 'stack', stackGap: 60 }, 'Inter', 700);
    expect(layout.direction).toBe('stack');
    expect(layout.lines).toHaveLength(2);
    expect(layout.glyphs.every((g) => Math.abs(g.angle + Math.PI / 2) < 1e-6)).toBe(true);
    expect(layout.lines[1].x - layout.lines[0].x).toBe(60);
  });

  it('applies per-letter offsets and angles in free mode', () => {
    const plain = computeLayout(makeMockCtx(), { ...base, text: 'AB', direction: 'free' }, 'Inter', 700);
    const moved = computeLayout(makeMockCtx(), {
      ...base,
      text: 'AB',
      direction: 'free',
      letterOffsets: { 1: { dx: 25, dy: -15, angle: 45 } },
    }, 'Inter', 700);

    expect(moved.glyphs[0].x).toBe(plain.glyphs[0].x);
    expect(moved.glyphs[1].x).toBe(plain.glyphs[1].x + 25);
    expect(moved.glyphs[1].y).toBe(plain.glyphs[1].y - 15);
    expect(moved.glyphs[1].angle).toBeCloseTo(Math.PI / 4, 5);
  });
});

describe('buildSvgDocument', () => {
  it('emits per-glyph transforms, artboard rotation, and omits background rect when transparent', () => {
    const ctx = makeMockCtx();
    const d: Design = {
      ...base,
      direction: 'angled',
      angle: -20,
      artboardAngle: -5,
      background: 'transparent',
      accentElement: 'circle',
      frameGuides: 'all',
    };
    const layout = computeLayout(ctx, d, 'Inter', 700);
    const svg = buildSvgDocument(d, 'Inter', '', 700, layout);

    expect(svg).toContain(`viewBox="0 0 ${SHEET_WIDTH} ${SHEET_HEIGHT}"`);
    expect(svg).toContain(`<g transform="rotate(-5 ${SHEET_WIDTH / 2} ${SHEET_HEIGHT / 2})">`);
    expect(svg).toMatch(/transform="translate\([^)]+\) rotate\(-20\.0000\) scale\(1 1\)"/);
    expect(svg).not.toContain(`<rect width="${SHEET_WIDTH}" height="${SHEET_HEIGHT}"`);
    expect(svg).toContain('<circle ');
  });

  it('includes a solid background rect for non-transparent swatches', () => {
    const ctx = makeMockCtx();
    const d: Design = { ...base, background: 'ink' };
    const layout = computeLayout(ctx, d, 'Inter', 700);
    const svg = buildSvgDocument(d, 'Inter', '', 700, layout);

    expect(svg).toContain(`<rect width="${SHEET_WIDTH}" height="${SHEET_HEIGHT}" fill="#151513"/>`);
  });
});
