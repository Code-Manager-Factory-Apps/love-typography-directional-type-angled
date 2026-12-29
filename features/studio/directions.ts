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
    const joined = rawLines.join(' ');
    const chars = Array.from(joined);
    const widths = chars.map((c) => ctx.measureText(c).width + tracking);
    const circumference = Math.max(0, widths.reduce((a, b) => a + b, 0) - (chars.length ? tracking : 0));
    const sweepDegrees = clamp(Number(d.radialSweep ?? 180), 1, 360);
    const requestedRadius = clamp(Number(d.radialRadius ?? 170), 24, 300);
    const fullRing = sweepDegrees >= 359.999;
    let radius = requestedRadius;
    if (fullRing && circumference > 0) {
      const maxAutoRadius = Math.max(requestedRadius, Math.min(220, Math.floor(SHEET_HEIGHT / 2 - ascent - 8)));
      radius = Math.min(maxAutoRadius, Math.max(requestedRadius, circumference / (2 * Math.PI)));
    }
    const start = radians(Number(d.radialStartAngle ?? -90));
    const side = d.radialFlip ? -1 : 1;
    const sweepRad = radians(sweepDegrees);
    const availableArc = radius * sweepRad;
    const exceedsArc = circumference > availableArc + 1e-3;
    const fullCircleArc = 2 * Math.PI * radius;
    const exceedsCircle = circumference > fullCircleArc + 1e-3;
    let distance = 0;
    chars.forEach((char, i) => {
      const w = Math.max(0, widths[i] - tracking);
      const mid = distance + w / 2;
      let a: number;
      if (!exceedsArc) {
        a = start + (circumference ? mid / circumference : 0) * sweepRad * side;
      } else if (!exceedsCircle) {
        a = start + (mid / radius) * side;
      } else {
        a = start + (circumference ? mid / circumference : 0) * (2 * Math.PI) * side;
      }
      const x = centerX + Math.cos(a) * radius;
      const y = centerY + Math.sin(a) * radius;
      add(char, x, y, a + side * Math.PI / 2, 1, 1, w);
      distance += widths[i];
    });
    const radialOverflow = exceedsArc || exceedsCircle || glyphs.some((g) => {
      if (!g.char.trim()) return false;
      const pad = Math.max(g.ascent, g.descent, g.width / 2);
      return g.x - pad < 0 || g.x + pad > SHEET_WIDTH || g.y - pad < 0 || g.y + pad > SHEET_HEIGHT;
    });
    lines.push({ text: joined, x: centerX, y: centerY, width: circumference, indices: glyphs.map((g) => g.index) });
    return {
      direction, glyphs, lines, ascent, descent, xHeight, centerX, centerY,
      radial: { radius, startAngle: Number(d.radialStartAngle ?? -90), sweep: sweepDegrees, flip: Boolean(d.radialFlip) },
      overflow: radialOverflow,
    };
  }

  if (direction === 'vertical' && d.verticalMode !== 'rotated') {
    const maxCharWidth = Math.max(fontSize * 0.6, ...measured.flat().map((ch) => ctx.measureText(ch).width));
    const colStep = Math.max(fontSize * 1.35, maxCharWidth + fontSize * 0.45);
    const stepY = lineHeight + tracking;
    measured.forEach((chars, li) => {
      const colX = centerX + (li - (measured.length - 1) / 2) * colStep;
      const colHeight = chars.length ? (chars.length - 1) * stepY + ascent + descent : 0;
      const startY = Math.max(INSET + ascent, centerY - colHeight / 2 + ascent);
      let y = startY;
      const ids: number[] = [];
      chars.forEach((char) => {
        const w = ctx.measureText(char).width;
        ids.push(index);
        add(char, colX - w / 2, y, 0, 1, 1, w);
        if (y + descent > SHEET_HEIGHT - INSET || colX - w / 2 < INSET || colX + w / 2 > SHEET_WIDTH - INSET) overflow = true;
        y += stepY;
      });
      lines.push({ text: chars.join(''), x: colX, y: startY, width: maxCharWidth, indices: ids });
    });
  } else if (direction === 'vertical' && d.verticalMode === 'rotated') {
    const usableHeight = SHEET_HEIGHT - INSET * 2;
    measured.forEach((chars, li) => {
      const colX = centerX + ((measured.length - 1) / 2 - li) * lineHeight;
      const lineSpan = lineWidths[li];
      const startY = d.align === 'center'
        ? INSET + Math.max(0, (usableHeight - lineSpan) / 2)
        : d.align === 'right'
          ? SHEET_HEIGHT - INSET - lineSpan
          : INSET;
      let penY = startY;
      const ids: number[] = [];
      chars.forEach((char) => {
        const w = ctx.measureText(char).width;
        ids.push(index);
        add(char, colX, penY, Math.PI / 2, 1, 1, w);
        penY += w + tracking;
      });
      lines.push({ text: chars.join(''), x: colX, y: startY, width: lineSpan, indices: ids });
      if (lineSpan > usableHeight || startY < INSET || startY + lineSpan > SHEET_HEIGHT - INSET || colX - descent < INSET || colX + ascent > SHEET_WIDTH - INSET) {
        overflow = true;
      }
    });
  } else if (direction === 'stack') {
    const words = text.split(/\s+/).filter(Boolean);
    const gap = Number(d.stackGap ?? 16);
    const colStep = fontSize + gap;
    const isCw = (d.stackOrientation ?? 'cw') === 'cw';
    const usableHeight = SHEET_HEIGHT - INSET * 2;
    let x = centerX - Math.max(0, words.length - 1) * colStep / 2;
    words.forEach((word) => {
      const chars = Array.from(word);
      const wordLen = trackedWidth(ctx, chars, tracking);
      const ids: number[] = [];
      if (isCw) {
        const startY = d.align === 'center'
          ? centerY - wordLen / 2
          : d.align === 'right'
            ? SHEET_HEIGHT - INSET - wordLen
            : INSET;
        let y = startY;
        chars.forEach((char) => {
          const w = ctx.measureText(char).width;
          ids.push(index);
          add(char, x, y, Math.PI / 2, 1, 1, w);
          y += w + tracking;
        });
        lines.push({ text: word, x, y: startY, width: wordLen, indices: ids });
        if (startY < INSET || startY + wordLen > SHEET_HEIGHT - INSET) overflow = true;
      } else {
        const startY = d.align === 'center'
          ? centerY + wordLen / 2
          : d.align === 'right'
            ? INSET + wordLen
            : SHEET_HEIGHT - INSET;
        let y = startY;
        chars.forEach((char) => {
          const w = ctx.measureText(char).width;
          ids.push(index);
          add(char, x, y, -Math.PI / 2, 1, 1, w);
          y -= w + tracking;
        });
        lines.push({ text: word, x, y: startY, width: wordLen, indices: ids });
        if (startY - wordLen < INSET || startY > SHEET_HEIGHT - INSET) overflow = true;
      }
      if (x - ascent < INSET || x + ascent > SHEET_WIDTH - INSET || wordLen > usableHeight) overflow = true;
      x += colStep;
    });
  } else if (direction === 'mirror') {
    const mirror = d.mirrorMode ?? 'axis';
    const isAxis = mirror === 'axis' || (mirror as string) === 'split';
    const seam = Math.max(6, Math.round(fontSize * 0.12));
    measured.forEach((chars, li) => {
      const width = lineWidths[li];
      const alignOffset = d.align === 'center' ? (contentWidth - width) / 2 : d.align === 'right' ? contentWidth - width : 0;
      const lineX = INSET + alignOffset;
      const lineY = baseY + li * lineHeight;
      const ids: number[] = [];
      if (isAxis) {
        const splitIdx = Math.ceil(chars.length / 2);
        const leftChars = chars.slice(0, splitIdx);
        const rightChars = chars.slice(splitIdx);
        const leftWidth = trackedWidth(ctx, leftChars, tracking);
        const rightWidth = trackedWidth(ctx, rightChars, tracking);
        const leftStart = centerX - seam - leftWidth;
        let leftPen = leftStart;
        for (const char of leftChars) {
          const w = ctx.measureText(char).width;
          ids.push(index);
          add(char, leftPen, lineY, 0, 1, 1, w);
          leftPen += w + tracking;
        }
        let rightPen = centerX + seam;
        for (const char of rightChars) {
          const w = ctx.measureText(char).width;
          ids.push(index);
          add(char, rightPen + w, lineY, 0, -1, 1, w);
          rightPen += w + tracking;
        }
        lines.push({ text: chars.join(''), x: leftStart, y: lineY, width: leftWidth + seam * 2 + rightWidth, indices: ids });
        if (leftStart < INSET || centerX + seam + rightWidth > SHEET_WIDTH - INSET || lineY + descent > SHEET_HEIGHT - INSET) overflow = true;
      } else if (mirror === 'vertical') {
        let penX = lineX;
        const gy = SHEET_HEIGHT - lineY;
        for (const char of chars) {
          const w = ctx.measureText(char).width;
          ids.push(index);
          add(char, penX, gy, 0, 1, -1, w);
          penX += w + tracking;
        }
        lines.push({ text: chars.join(''), x: lineX, y: gy, width, indices: ids });
        if (width > contentWidth || gy + ascent > SHEET_HEIGHT - INSET || gy - descent < INSET) overflow = true;
      } else {
        let penX = lineX;
        for (const char of chars) {
          const w = ctx.measureText(char).width;
          ids.push(index);
          add(char, SHEET_WIDTH - penX, lineY, 0, -1, 1, w);
          penX += w + tracking;
        }
        lines.push({ text: chars.join(''), x: SHEET_WIDTH - lineX - width, y: lineY, width, indices: ids });
        if (width > contentWidth || lineY + descent > SHEET_HEIGHT - INSET) overflow = true;
      }
    });
  } else {
    let globalChar = 0;
    const isUpCascade = direction === 'cascade' && d.cascadeDir === 'up';
    const maxCascadeSteps = isUpCascade
      ? Math.max(0, ...measured.map((cs, li) => d.cascadeUnit === 'line' ? li : Math.max(0, cs.join('').trim().split(/\s+/).filter(Boolean).length - 1)))
      : 0;
    const cascadeLiftOffset = isUpCascade
      ? Math.min(SHEET_HEIGHT - INSET * 2 - measured.length * lineHeight, maxCascadeSteps * Math.abs(Number(d.cascadeStepY ?? fontSize * 0.65)))
      : 0;
    measured.forEach((chars, li) => {
      const width = lineWidths[li];
      const alignOffset = d.align === 'center' ? (contentWidth - width) / 2 : d.align === 'right' ? contentWidth - width : 0;
      const lineX = INSET + alignOffset;
      const lineCascade = direction === 'cascade' && d.cascadeUnit === 'line';
      const cascadeDirection = d.cascadeDir === 'up' ? -1 : 1;
      let penX = lineX + (lineCascade ? Number(d.cascadeStepX ?? fontSize * .65) * li : 0);
      let penY = baseY + Math.max(0, cascadeLiftOffset) + li * lineHeight + (lineCascade ? Number(d.cascadeStepY ?? fontSize * .65) * li * cascadeDirection : 0);
      if (direction === 'angled') {
        const blockMid = (measured.length - 1) / 2;
        const projX = width * Math.cos(angle);
        const startX = d.align === 'center'
          ? centerX - projX / 2
          : d.align === 'right'
            ? SHEET_WIDTH - INSET - projX
            : INSET;
        penX = startX;
        penY = centerY + (li - blockMid) * lineHeight + (ascent - descent) / 2 - (width / 2) * Math.sin(angle);
      }
      const startPenX = penX;
      const startPenY = penY;
      const ids: number[] = [];
      const words = chars.join('').split(/(\s+)/).filter((part) => part.length);
      let wordNo = 0;
      for (const word of words) {
        const isSpace = /^\s+$/.test(word);
        const stepX = direction === 'cascade' && !lineCascade ? Number(d.cascadeStepX ?? fontSize * .65) : 0;
        const stepY = direction === 'cascade' && !lineCascade ? Number(d.cascadeStepY ?? fontSize * .65) * cascadeDirection : 0;
        const flowAngle = angle + (direction === 'cascade' ? radians(Number(d.cascadeAngle) || 0) : 0);
        for (const char of Array.from(word)) {
          let gx = penX; let gy = penY; let ga = angle;
          if (direction === 'cascade') { gx += stepX * wordNo; gy += stepY * wordNo; ga += radians(Number(d.cascadeAngle) || 0); }
          if (direction === 'free') {
            const offset = d.letterOffsets?.[globalChar]; gx += offset?.dx ?? 0; gy += offset?.dy ?? 0; ga += radians(offset?.angle ?? 0);
          }
          const w = ctx.measureText(char).width;
          ids.push(index); add(char, gx, gy, ga, 1, 1, w); globalChar += 1;
          const adv = w + tracking;
          penX += adv * Math.cos(flowAngle); penY += adv * Math.sin(flowAngle);
        }
        if (!isSpace) wordNo += 1;
      }
      lines.push({ text: chars.join(''), x: startPenX, y: startPenY, width, indices: ids });
      if (width > contentWidth || startPenY + descent > SHEET_HEIGHT - INSET) overflow = true;
    });
  }
  if (direction === 'angled' || direction === 'cascade' || direction === 'free') {
    overflow ||= glyphs.some((g) => {
      if (!g.char.trim()) return false;
      const cos = Math.cos(g.angle); const sin = Math.sin(g.angle);
      const corners = [
        [0, -g.ascent], [g.width * g.scaleX, -g.ascent],
        [0, g.descent], [g.width * g.scaleX, g.descent],
      ];
      return corners.some(([lx, ly]) => {
        const sx = g.x + lx * cos - ly * sin;
        const sy = g.y + lx * sin + ly * cos;
        return sx < 0 || sx > SHEET_WIDTH || sy < 0 || sy > SHEET_HEIGHT;
      });
    });
  }
  const first = glyphs[0];
  const rotateHandle = first ? { x: centerX, y: INSET / 2 } : undefined;
  const mirrorAxisX = direction === 'mirror' && ((d.mirrorMode ?? 'axis') === 'axis' || (d.mirrorMode as string) === 'split') ? centerX : undefined;
  return { direction, glyphs, lines, ascent, descent, xHeight, centerX, centerY, mirrorAxisX, rotateHandle, overflow };
}

export function viewportPointFromSheet(x: number, y: number, artboardAngle = 0): { x: number; y: number } {
  const a = radians(artboardAngle);
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const dx = x - SHEET_WIDTH / 2;
  const dy = y - SHEET_HEIGHT / 2;
  return {
    x: SHEET_WIDTH / 2 + dx * cos - dy * sin,
    y: SHEET_HEIGHT / 2 + dx * sin + dy * cos,
  };
}

export function sheetPointFromClient(canvas: HTMLCanvasElement, clientX: number, clientY: number, artboardAngle = 0): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  const vx = (clientX - rect.left) * SHEET_WIDTH / (rect.width || SHEET_WIDTH);
  const vy = (clientY - rect.top) * SHEET_HEIGHT / (rect.height || SHEET_HEIGHT);
  const a = radians(artboardAngle);
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const dx = vx - SHEET_WIDTH / 2;
  const dy = vy - SHEET_HEIGHT / 2;
  return {
    x: SHEET_WIDTH / 2 + dx * cos + dy * sin,
    y: SHEET_HEIGHT / 2 - dx * sin + dy * cos,
  };
}

export function getSelectedRotateHandle(glyph: PlacedGlyph): { x: number; y: number } {
  const distance = Math.max(glyph.ascent, glyph.fontSize * 0.7) + 22;
  const midX = glyph.width / 2;
  return {
    x: glyph.x + midX * Math.cos(glyph.angle) + distance * Math.sin(glyph.angle),
    y: glyph.y + midX * Math.sin(glyph.angle) - distance * Math.cos(glyph.angle),
  };
}

export function isPointNear(ax: number, ay: number, bx: number, by: number, radius = 12): boolean {
  return Math.hypot(ax - bx, ay - by) <= radius;
}

export function hitTestGlyph(layout: DirectionalLayout, x: number, y: number): PlacedGlyph | null {
  for (let i = layout.glyphs.length - 1; i >= 0; i -= 1) {
    const glyph = layout.glyphs[i]; if (glyph.char.trim() === '') continue;
    const dx = x - glyph.x; const dy = y - glyph.y;
    const ca = Math.cos(-glyph.angle); const sa = Math.sin(-glyph.angle);
    const lx = (dx * ca - dy * sa) / (glyph.scaleX || 1);
    const ly = (dx * sa + dy * ca) / (glyph.scaleY || 1);
    if (lx >= -2 && lx <= glyph.width + 2 && ly >= -glyph.ascent && ly <= glyph.descent) return glyph;
  }
  return null;
}
