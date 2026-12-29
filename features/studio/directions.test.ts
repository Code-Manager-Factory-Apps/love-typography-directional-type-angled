import { describe, expect, it } from 'vitest';
import { DEFAULT_DESIGN, validateDesign, type Design } from '../../shared/storage';
import {
  DIRECTION_MODES,
  INSET,
  SHEET_HEIGHT,
  SHEET_WIDTH,
  computeLayout,
  getSelectedRotateHandle,
  sheetPointFromClient,
  viewportPointFromSheet,
} from './directions';
import { STUDIO_PRESETS } from './presets';
import { buildSvgDocument } from './render';
import { SPECIMENS } from '../gallery/data';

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

  it('validates every studio preset for saving', () => {
    for (const preset of STUDIO_PRESETS) {
      expect(() => validateDesign(preset.design)).not.toThrow();
    }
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

  it('supports upright (cjk) and glyph-width-spaced rotated vertical modes', () => {
    const variableCtx = {
      font: '',
      textAlign: 'left',
      textBaseline: 'alphabetic',
      measureText: (text: string) => ({
        width: text === 'I' ? 8 : text.length * 24,
        actualBoundingBoxAscent: 24,
        actualBoundingBoxDescent: 8,
      }),
    } as unknown as CanvasRenderingContext2D;

    const upright = computeLayout(variableCtx, { ...base, text: 'ABC', direction: 'vertical', verticalMode: 'cjk' }, 'Inter', 700);
    expect(upright.glyphs.every((g) => g.angle === 0)).toBe(true);
    expect(upright.glyphs[1].y).toBeGreaterThan(upright.glyphs[0].y);
    expect(upright.glyphs[0].x + upright.glyphs[0].width / 2).toBeCloseTo(SHEET_WIDTH / 2, 5);

    const rotated = computeLayout(variableCtx, { ...base, text: 'IW', direction: 'vertical', verticalMode: 'rotated', tracking: 4 }, 'Inter', 700);
    expect(rotated.glyphs.every((g) => Math.abs(g.angle - Math.PI / 2) < 1e-6)).toBe(true);
    expect(rotated.glyphs[1].y - rotated.glyphs[0].y).toBe(12); // width('I')=8 + tracking=4

    const spinePreset = STUDIO_PRESETS.find((p) => p.id === 'vertical-spine')!;
    const spineLayout = computeLayout(variableCtx, spinePreset.design, 'Inter', 700);
    expect(spineLayout.overflow).toBe(false);
    expect(Math.max(...spineLayout.glyphs.map((g) => g.y + g.descent))).toBeLessThanOrEqual(SHEET_HEIGHT - INSET);
  });

  it('keeps radial visible at narrow sweep, preserves newline spaces, and prevents 360deg overlap', () => {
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
    expect(ring.radial!.radius).toBeGreaterThan(40);
    expect(ring.radial!.radius).toBeLessThanOrEqual(300);
    expect(2 * Math.PI * ring.radial!.radius).toBeGreaterThanOrEqual(ring.lines[0].width - 1e-3);

    for (let i = 1; i < ring.glyphs.length; i += 1) {
      const prev = ring.glyphs[i - 1];
      const curr = ring.glyphs[i];
      expect(Math.hypot(curr.x - prev.x, curr.y - prev.y)).toBeGreaterThan(10);
    }

    const narrow = computeLayout(ctx, {
      ...base,
      text: 'FIFTEEN\nLETTERS',
      direction: 'radial',
      radialRadius: 150,
      radialSweep: 30,
    }, 'Inter', 700);
    expect(narrow.lines[0].text).toBe('FIFTEEN LETTERS');
    expect(narrow.radial!.radius).toBe(150);
    expect(narrow.overflow).toBe(true);
    expect(narrow.glyphs.every((g) => g.x >= 0 && g.x <= SHEET_WIDTH && g.y >= 0 && g.y <= SHEET_HEIGHT)).toBe(true);
  });

  it('reflects glyphs via negative scale in mirror modes and splits each line independently', () => {
    const ctx = makeMockCtx();
    const horiz = computeLayout(ctx, { ...base, text: 'LOVE', direction: 'mirror', mirrorMode: 'horizontal' }, 'Inter', 700);
    expect(horiz.glyphs.every((g) => g.scaleX === -1 && g.scaleY === 1 && g.angle === 0)).toBe(true);

    const vert = computeLayout(ctx, { ...base, text: 'LOVE', direction: 'mirror', mirrorMode: 'vertical' }, 'Inter', 700);
    expect(vert.glyphs.every((g) => g.scaleX === 1 && g.scaleY === -1 && g.angle === 0)).toBe(true);

    const split = computeLayout(ctx, { ...base, text: 'ECHO\nWAVE', direction: 'mirror', mirrorMode: 'axis' }, 'Inter', 700);
    expect(split.mirrorAxisX).toBe(SHEET_WIDTH / 2);
    // Line 1 ('ECHO'): left 'EC' (+1), right 'HO' (-1); Line 2 ('WAVE'): left 'WA' (+1), right 'VE' (-1)
    expect(split.glyphs[0].scaleX).toBe(1);
    expect(split.glyphs[2].scaleX).toBe(-1);
    expect(split.glyphs[4].scaleX).toBe(1);
    expect(split.glyphs[6].scaleX).toBe(-1);
    expect(split.glyphs[4].x).toBeLessThan(SHEET_WIDTH / 2);
    expect(split.glyphs[6].x).toBeGreaterThan(SHEET_WIDTH / 2);
  });

  it('stacks words in reading order for both ccw (-90deg upward) and cw (+90deg downward)', () => {
    const ctx = makeMockCtx(20);
    const ccw = computeLayout(ctx, { ...base, text: 'ONE TWO', direction: 'stack', stackOrientation: 'ccw', stackGap: 20 }, 'Inter', 700);
    expect(ccw.direction).toBe('stack');
    expect(ccw.lines).toHaveLength(2);
    expect(ccw.glyphs.every((g) => Math.abs(g.angle + Math.PI / 2) < 1e-6)).toBe(true);
    expect(ccw.glyphs[1].y).toBeLessThan(ccw.glyphs[0].y); // advances upward when rotated -90deg
    expect(ccw.lines[1].x - ccw.lines[0].x).toBe(base.size + 20);

    const cw = computeLayout(ctx, { ...base, text: 'ONE TWO', direction: 'stack', stackOrientation: 'cw', stackGap: 20 }, 'Inter', 700);
    expect(cw.glyphs.every((g) => Math.abs(g.angle - Math.PI / 2) < 1e-6)).toBe(true);
    expect(cw.glyphs[1].y).toBeGreaterThan(cw.glyphs[0].y); // advances downward when rotated +90deg
  });

  it('maps rotated artboard touch points back to exact sheet coordinates', () => {
    const fakeCanvas = {
      getBoundingClientRect: () => ({ left: 100, top: 50, width: 400, height: 250 }),
    } as unknown as HTMLCanvasElement;
    const handleSheet = { x: SHEET_WIDTH / 2, y: INSET / 2 };
    const handleViewport = viewportPointFromSheet(handleSheet.x, handleSheet.y, 15);
    const clientX = 100 + (handleViewport.x / SHEET_WIDTH) * 400;
    const clientY = 50 + (handleViewport.y / SHEET_HEIGHT) * 250;
    const mapped = sheetPointFromClient(fakeCanvas, clientX, clientY, 15);
    expect(mapped.x).toBeCloseTo(handleSheet.x, 5);
    expect(mapped.y).toBeCloseTo(handleSheet.y, 5);

    const rotatedGlyph = {
      char: 'A', index: 0, x: 200, y: 200, angle: Math.PI / 2,
      scaleX: 1, scaleY: 1, width: 20, ascent: 30, descent: 8, fontSize: 40,
    };
    const rotHandle = getSelectedRotateHandle(rotatedGlyph);
    expect(rotHandle.x).toBeGreaterThan(rotatedGlyph.x); // +90deg puts top handle to the right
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

describe('buildSvgDocument and gallery provenance', () => {
  it('emits per-glyph transforms, artboard rotation, honors explicit ink, and omits transparent bg', () => {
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

    const warmBlack: Design = { ...base, background: 'warm', color: '#151513' };
    const warmSvg = buildSvgDocument(warmBlack, 'Inter', '', 700, computeLayout(ctx, warmBlack, 'Inter', 700));
    expect(warmSvg).toContain('fill="#151513"');
  });

  it('includes a solid background rect for non-transparent swatches and accurate gallery metadata', () => {
    const ctx = makeMockCtx();
    const d: Design = { ...base, background: 'ink' };
    const layout = computeLayout(ctx, d, 'Inter', 700);
    const svg = buildSvgDocument(d, 'Inter', '', 700, layout);

    expect(svg).toContain(`<rect width="${SHEET_WIDTH}" height="${SHEET_HEIGHT}" fill="#151513"/>`);
    const angledSpecimens = SPECIMENS.filter((s) => s.direction === 'angled');
    expect(angledSpecimens.map((s) => s.id)).toEqual(['tilted-poster-line']);
    expect(SPECIMENS.every((s) => Boolean(s.provenance))).toBe(true);
  });
});
