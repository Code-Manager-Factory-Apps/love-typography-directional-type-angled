import type { Design } from '../../shared/storage';

export const SHEET_WIDTH = 800;
export const SHEET_HEIGHT = 500;
export const INSET = 40;

export const DIRECTION_MODES = ['straight', 'angled', 'cascade', 'vertical', 'radial', 'mirror', 'stack', 'free'] as const;
export const BACKGROUND_SWATCHES = [
  { id: 'paper', color: '#f6f5ef' }, { id: 'ink', color: '#151513' },
  { id: 'warm', color: '#ff5325' }, { id: 'sand', color: '#ebe3d3' },
  { id: 'transparent', color: null },
] as const;
export const INK_SWATCHES = ['#151513', '#f6f5ef', '#ff5325', '#1d4ed8', '#1f5c3a'] as const;
export const ACCENT_ELEMENTS = ['none', 'underline', 'rule-bar', 'circle', 'hairline-frame', 'color-block'] as const;
export const FRAME_GUIDE_MODES = ['none', 'margins', 'crop', 'all'] as const;

export type PlacedGlyph = {
  char: string; index: number; x: number; y: number; angle: number;
  scaleX: number; scaleY: number; width: number; ascent: number; descent: number; fontSize: number;
};
export type DirectionalLayout = {
  direction: NonNullable<Design['direction']>; glyphs: PlacedGlyph[];
  lines: Array<{ text: string; x: number; y: number; width: number; indices: number[] }>;
  ascent: number; descent: number; xHeight: number; centerX: number; centerY: number;
  radial?: { radius: number; startAngle: number; sweep: number; flip: boolean };
  mirrorAxisX?: number; rotateHandle?: { x: number; y: number }; overflow: boolean;
};

type Line = DirectionalLayout['lines'][number];
const radians = (deg: number) => deg * Math.PI / 180;
const modeOf = (d: Design): NonNullable<Design['direction']> => d.direction ?? 'straight';
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

function trackedWidth(ctx: CanvasRenderingContext2D, chars: string[], tracking: number): number {
  return chars.reduce((n, ch) => n + (ch === '\n' ? 0 : ctx.measureText(ch).width), 0) + Math.max(0, chars.filter((c) => c !== '\n').length - 1) * tracking;
}

function casing(text: string, d: Design): string {
  return d.casing === 'uppercase' ? text.toLocaleUpperCase() : d.casing === 'lowercase' ? text.toLocaleLowerCase() : text;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, tracking: number, width: number): string[] {
  const result: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    if (!paragraph) { result.push(''); continue; }
    let line = '';
    for (const word of paragraph.split(/\s+/)) {
      const candidate = line ? `${line} ${word}` : word;
      if (!line || trackedWidth(ctx, Array.from(candidate), tracking) <= width) {
        if (trackedWidth(ctx, Array.from(candidate), tracking) <= width) { line = candidate; continue; }
      }
      if (line) result.push(line);
      line = '';
      for (const ch of Array.from(word)) {
        if (line && trackedWidth(ctx, Array.from(line + ch), tracking) > width) { result.push(line); line = ''; }
        line += ch;
      }
    }
    if (line) result.push(line);
  }
  return result.length ? result : [''];
}

/** Computes canvas-space baselines and per-glyph transforms for every direction. */
export function computeLayout(ctx: CanvasRenderingContext2D, d: Design, family: string, resolvedWeight: number): DirectionalLayout {
  const fontSize = Math.max(1, Number(d.size) || 48);
  ctx.font = `${resolvedWeight} ${fontSize}px "${family}"`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  const ascent = ctx.measureText('Hg').actualBoundingBoxAscent || fontSize * .72;
  const descent = ctx.measureText('Hg').actualBoundingBoxDescent || fontSize * .22;
  const xHeight = ctx.measureText('x').actualBoundingBoxAscent || fontSize * .52;
  const centerX = SHEET_WIDTH / 2; const centerY = SHEET_HEIGHT / 2;
  const direction = modeOf(d); const tracking = Number(d.tracking) || 0;
  const lineHeight = fontSize * (Number(d.leading) || 1.2);
  const text = casing(d.text, d);
  const contentWidth = SHEET_WIDTH - INSET * 2;
  const rawLines = direction === 'vertical' || direction === 'radial' || direction === 'stack' ? text.split(/\r?\n/) : wrap(ctx, text, tracking, contentWidth);
  const lines: Line[] = [];
  const glyphs: PlacedGlyph[] = [];
  let index = 0;
  let overflow = false;
  const add = (char: string, x: number, y: number, angle = 0, scaleX = 1, scaleY = 1, width = ctx.measureText(char).width) => {
    glyphs.push({ char, index, x, y, angle, scaleX, scaleY, width, ascent, descent, fontSize }); index += 1;
  };
  const measured = rawLines.map((s) => Array.from(s));
  const lineWidths = measured.map((cs) => trackedWidth(ctx, cs, tracking));
  const maxWidth = Math.max(0, ...lineWidths);
  const baseX = d.align === 'center' ? centerX - maxWidth / 2 : d.align === 'right' ? SHEET_WIDTH - INSET - maxWidth : INSET;
  const baseY = INSET + ascent;
  const angle = direction === 'angled' ? radians(clamp(Number(d.angle) || 0, -90, 90)) : 0;

  if (direction === 'radial') {
    const chars = measured.flat();
    const widths = chars.map((c) => ctx.measureText(c).width + tracking);
    const circumference = widths.reduce((a, b) => a + b, 0) - (chars.length ? tracking : 0);
    const sweepDegrees = clamp(Number(d.radialSweep ?? 180), 1, 360);
    let radius = clamp(Number(d.radialRadius ?? 170), 24, 320);
    const fullRing = sweepDegrees >= 359.999;
    if (fullRing && circumference > 0) radius = Math.max(radius, circumference / (2 * Math.PI));
    const availableArc = radius * radians(sweepDegrees);
    if (!fullRing && circumference > availableArc) radius = circumference / radians(sweepDegrees);
    const start = radians(Number(d.radialStartAngle ?? -90));
    const sweep = radians(sweepDegrees) * (d.radialFlip ? -1 : 1);
    let distance = 0;
    chars.forEach((char, i) => {
      const w = Math.max(0, widths[i] - tracking);
      const mid = distance + w / 2;
      const a = start + (circumference ? mid / circumference : 0) * sweep;
      const side = d.radialFlip ? -1 : 1;
      const x = centerX + Math.cos(a) * radius;
      const y = centerY + Math.sin(a) * radius;
      add(char, x, y, a + side * Math.PI / 2, 1, 1, w);
      distance += widths[i];
    });
    lines.push({ text: chars.join(''), x: centerX, y: centerY, width: circumference, indices: glyphs.map((g) => g.index) });
    return { direction, glyphs, lines, ascent, descent, xHeight, centerX, centerY, radial: { radius, startAngle: Number(d.radialStartAngle ?? -90), sweep: sweepDegrees, flip: Boolean(d.radialFlip) }, overflow: radius > 320 };
  }

  if (direction === 'vertical' && d.verticalMode !== 'rotated') {
    let y = INSET + ascent;
    measured.forEach((chars) => {
      const ids: number[] = [];
      chars.forEach((char) => { ids.push(index); add(char, centerX, y, 0, 1, 1, ctx.measureText(char).width); y += lineHeight; });
      lines.push({ text: chars.join(''), x: centerX, y: y - chars.length * lineHeight, width: fontSize, indices: ids });
      y += fontSize * .35;
    });
    overflow = y > SHEET_HEIGHT - INSET;
  } else if (direction === 'stack') {
    const words = text.split(/\s+/).filter(Boolean); const gap = Number(d.stackGap ?? fontSize * .6);
    let x = centerX - Math.max(0, words.length - 1) * gap / 2;
    words.forEach((word) => {
      const chars = Array.from(word); const ids: number[] = []; let y = INSET + ascent;
      chars.forEach((char) => { ids.push(index); add(char, x, y, -Math.PI / 2); y += ctx.measureText(char).width + tracking; });
      lines.push({ text: word, x, y: INSET + ascent, width: y - INSET - ascent, indices: ids }); x += gap;
    });
  } else {
    let globalChar = 0;
    measured.forEach((chars, li) => {
      const width = lineWidths[li];
      const alignOffset = d.align === 'center' ? (contentWidth - width) / 2 : d.align === 'right' ? contentWidth - width : 0;
      const lineX = INSET + alignOffset;
      const lineCascade = direction === 'cascade' && d.cascadeUnit === 'line';
      const cascadeDirection = d.cascadeDir === 'up' ? -1 : 1;
      let penX = lineX + (lineCascade ? Number(d.cascadeStepX ?? fontSize * .65) * li : 0);
      let penY = baseY + li * lineHeight + (lineCascade ? Number(d.cascadeStepY ?? fontSize * .65) * li * cascadeDirection : 0);
      const ids: number[] = [];
      const words = chars.join('').split(/(\s+)/).filter((part) => part.length);
      let wordNo = 0;
      for (const word of words) {
        const isSpace = /^\s+$/.test(word);
        const stepX = direction === 'cascade' && !lineCascade ? Number(d.cascadeStepX ?? fontSize * .65) : 0;
        const stepY = direction === 'cascade' && !lineCascade ? Number(d.cascadeStepY ?? fontSize * .65) * cascadeDirection : 0;
        const flowAngle = angle + (direction === 'cascade' ? radians(Number(d.cascadeAngle) || 0) : 0);
        const isRotatedVertical = direction === 'vertical' && d.verticalMode === 'rotated';
        for (const char of Array.from(word)) {
          let gx = penX; let gy = penY; let ga = angle;
          if (direction === 'cascade') { gx += stepX * wordNo; gy += stepY * wordNo; ga += radians(Number(d.cascadeAngle) || 0); }
          if (isRotatedVertical) { gx = centerX; gy = INSET + ascent + globalChar * lineHeight; ga = Math.PI / 2; }
          if (direction === 'mirror') {
            const mirror = d.mirrorMode ?? 'horizontal';
            const split = mirror === 'split';
            const after = globalChar >= Math.ceil(Array.from(text).length / 2);
            if (split) { gx = centerX + (after ? 1 : -1) * (Math.abs(penX - lineX) + ctx.measureText(char).width / 2); ga = after ? Math.PI : 0; }
            else if (mirror === 'vertical') { gy = SHEET_HEIGHT - penY; ga = Math.PI; }
            else { gx = SHEET_WIDTH - penX - ctx.measureText(char).width; ga = Math.PI; }
          }
          if (direction === 'free') {
            const offset = d.letterOffsets?.[globalChar]; gx += offset?.dx ?? 0; gy += offset?.dy ?? 0; ga += radians(offset?.angle ?? 0);
          }
          ids.push(index); add(char, gx, gy, ga); globalChar += 1;
          const adv = ctx.measureText(char).width + tracking;
          if (isRotatedVertical) { /* vertical pen position comes from global character index */ }
          else { penX += adv * Math.cos(flowAngle); penY += adv * Math.sin(flowAngle); }
        }
        if (!isSpace) wordNo += 1;
      }
      lines.push({ text: chars.join(''), x: lineX, y: penY, width, indices: ids });
      if (width > contentWidth) overflow = true;
    });
  }
  if (direction === 'angled') {
    const ext = maxWidth * Math.abs(Math.sin(angle)) + lineHeight * measured.length;
    overflow ||= ext > SHEET_HEIGHT - 2 * INSET;
  }
  if (direction === 'cascade') overflow ||= glyphs.some((g) => g.x > SHEET_WIDTH - INSET || g.y > SHEET_HEIGHT - INSET || g.x < INSET || g.y < INSET);
  const first = glyphs[0];
  const rotateHandle = first ? { x: centerX, y: INSET / 2 } : undefined;
  const mirrorAxisX = direction === 'mirror' && d.mirrorMode === 'split' ? centerX : undefined;
  return { direction, glyphs, lines, ascent, descent, xHeight, centerX, centerY, mirrorAxisX, rotateHandle, overflow };
}

export function sheetPointFromClient(canvas: HTMLCanvasElement, clientX: number, clientY: number, artboardAngle = 0): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  const a = radians(artboardAngle); const cos = Math.abs(Math.cos(a)); const sin = Math.abs(Math.sin(a));
  const cssWidth = rect.width * cos + rect.height * sin;
  const cssHeight = rect.height * cos + rect.width * sin;
  const dx = clientX - (rect.left + rect.width / 2); const dy = clientY - (rect.top + rect.height / 2);
  const localX = dx * Math.cos(a) + dy * Math.sin(a);
  const localY = -dx * Math.sin(a) + dy * Math.cos(a);
  return {
    x: (localX + cssWidth / 2) * SHEET_WIDTH / (cssWidth || SHEET_WIDTH),
    y: (localY + cssHeight / 2) * SHEET_HEIGHT / (cssHeight || SHEET_HEIGHT),
  };
}

export function getSelectedRotateHandle(glyph: PlacedGlyph): { x: number; y: number } {
  const distance = Math.max(glyph.ascent, glyph.fontSize * .7) + 22;
  return { x: glyph.x - Math.sin(glyph.angle) * distance, y: glyph.y - Math.cos(glyph.angle) * distance };
}

export function isPointNear(ax: number, ay: number, bx: number, by: number, radius = 12): boolean {
  return Math.hypot(ax - bx, ay - by) <= radius;
}

export function hitTestGlyph(layout: DirectionalLayout, x: number, y: number): PlacedGlyph | null {
  for (let i = layout.glyphs.length - 1; i >= 0; i -= 1) {
    const glyph = layout.glyphs[i]; if (glyph.char.trim() === '') continue;
    const dx = x - glyph.x; const dy = y - glyph.y;
    const ca = Math.cos(-glyph.angle); const sa = Math.sin(-glyph.angle);
    const lx = dx * ca - dy * sa; const ly = dx * sa + dy * ca;
    if (lx >= -2 && lx <= glyph.width + 2 && ly >= -glyph.ascent && ly <= glyph.descent) return glyph;
  }
  return null;
}
