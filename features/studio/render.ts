import { fonts, loadFont } from '../../shared/fonts';
import type { Design } from '../../shared/storage';
import {
  BACKGROUND_SWATCHES, SHEET_HEIGHT, SHEET_WIDTH, INSET,
  computeLayout, getSelectedRotateHandle,
  type DirectionalLayout, type PlacedGlyph,
} from './directions';

const PAPER = '#f6f5ef';
const INK = '#151513';
const ACCENT = '#ff5325';
const GUIDE_FRAME = 'rgba(29,78,120,.45)';
const GUIDE_LINE = 'rgba(255,83,37,.55)';
const GUIDE_XHEIGHT = 'rgba(29,78,120,.38)';
const GUIDE_RADIAL = 'rgba(21,21,19,.35)';
const GUIDE_AXIS = 'rgba(255,83,37,.7)';
const COLOR_BLOCK_DEG = -9;
const paintTokens = new WeakMap<HTMLCanvasElement, number>();

export type InteractiveState = { selectedGlyphIndex?: number | null; dragging?: boolean };

function validateDesignBounds(d: Design): void {
  if (typeof d.text !== 'string' || d.text.length > 10_000) throw new RangeError('Design text must be 10,000 characters or fewer.');
  if (!Number.isFinite(d.size) || d.size < 12 || d.size > 180) throw new RangeError('Type size must be between 12 and 180 px.');
  if (!Number.isFinite(d.tracking) || d.tracking < -4 || d.tracking > 24) throw new RangeError('Tracking must be between -4 and 24 px.');
  if (!Number.isFinite(d.leading) || d.leading < 0.8 || d.leading > 2) throw new RangeError('Leading must be between 0.8 and 2.');
  if (!Number.isFinite(d.weight) || d.weight < 100 || d.weight > 900) throw new RangeError('Font weight must be between 100 and 900.');
}

function getResolvedWeight(fontId: string, requestedWeight: number): number {
  const entry = fonts.find((f) => f.id === fontId);
  if (!entry || !entry.weights.length || entry.weights.includes(requestedWeight)) return requestedWeight;
  return entry.weights.reduce((best, weight) => Math.abs(weight - requestedWeight) < Math.abs(best - requestedWeight) ? weight : best, entry.weights[0]);
}

function backgroundColor(d: Design): string | null {
  return BACKGROUND_SWATCHES.find((swatch) => swatch.id === (d.background ?? 'paper'))?.color ?? null;
}

function colorForInk(d: Design, background: string | null): string {
  if (d.color) return d.color;
  return background === INK ? PAPER : INK;
}

function withCanvas(ctx: CanvasRenderingContext2D, d: Design, fn: () => void): void {
  ctx.save();
  const angle = Number(d.artboardAngle) || 0;
  if (angle) {
    ctx.translate(SHEET_WIDTH / 2, SHEET_HEIGHT / 2);
    ctx.rotate(angle * Math.PI / 180);
    ctx.translate(-SHEET_WIDTH / 2, -SHEET_HEIGHT / 2);
  }
  fn();
  ctx.restore();
}

function drawBackground(ctx: CanvasRenderingContext2D, d: Design, checker: boolean): void {
  const color = backgroundColor(d);
  if (color) { ctx.fillStyle = color; ctx.fillRect(0, 0, SHEET_WIDTH, SHEET_HEIGHT); return; }
  if (!checker) return;
  const cell = 16;
  for (let y = 0; y < SHEET_HEIGHT; y += cell) for (let x = 0; x < SHEET_WIDTH; x += cell) {
    ctx.fillStyle = ((x / cell + y / cell) % 2 === 0) ? '#e5e5e5' : '#fafafa';
    ctx.fillRect(x, y, cell, cell);
  }
}

type Bounds = { minX: number; maxX: number; minY: number; maxY: number };

function getGlyphBounds(layout: DirectionalLayout): Bounds | null {
  const visible = layout.glyphs.filter((g) => g.char.trim() !== '');
  const list = visible.length ? visible : layout.glyphs;
  if (!list.length) return null;
  let minX = Infinity; let maxX = -Infinity; let minY = Infinity; let maxY = -Infinity;
  for (const g of list) {
    const cos = Math.cos(g.angle); const sin = Math.sin(g.angle);
    const sx = g.scaleX || 1; const sy = g.scaleY || 1;
    const corners: [number, number][] = [
      [0, -g.ascent * sy], [g.width * sx, -g.ascent * sy],
      [0, g.descent * sy], [g.width * sx, g.descent * sy],
    ];
    for (const [lx, ly] of corners) {
      const px = g.x + lx * cos - ly * sin;
      const py = g.y + lx * sin + ly * cos;
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
  }
  return Number.isFinite(minX) ? { minX, maxX, minY, maxY } : null;
}

type GuideSegment = { x1: number; y1: number; x2: number; y2: number; kind: 'baseline' | 'xheight' };

function getBaselineGuides(d: Design, layout: DirectionalLayout): GuideSegment[] {
  if (!d.guides || layout.direction === 'radial') return [];
  const segments: GuideSegment[] = [];
  for (const line of layout.lines) {
    const firstGlyph = layout.glyphs.find((glyph) => line.indices.includes(glyph.index));
    if (!firstGlyph) continue;
    const angle = firstGlyph.angle;
    const length = Math.max(line.width, d.size);
    const cos = Math.cos(angle); const sin = Math.sin(angle);
    const startX = layout.direction === 'mirror' ? line.x : firstGlyph.x;
    const startY = layout.direction === 'mirror' ? line.y : firstGlyph.y;
    const x2 = startX + cos * length;
    const y2 = startY + sin * length;
    segments.push({ x1: startX, y1: startY, x2, y2, kind: 'baseline' });
    const sy = firstGlyph.scaleY || 1;
    const xhDx = sin * layout.xHeight * sy;
    const xhDy = -cos * layout.xHeight * sy;
    segments.push({ x1: startX + xhDx, y1: startY + xhDy, x2: x2 + xhDx, y2: y2 + xhDy, kind: 'xheight' });
  }
  return segments;
}

function drawGuides(ctx: CanvasRenderingContext2D, d: Design, layout: DirectionalLayout): void {
  const mode = d.frameGuides ?? 'none';
  const showRadial = Boolean(d.guides && layout.direction === 'radial' && layout.radial);
  const showAxis = layout.mirrorAxisX !== undefined;
  if (mode === 'none' && !d.guides && !showAxis) return;
  ctx.save(); ctx.lineWidth = 1; ctx.strokeStyle = GUIDE_FRAME;
  if (mode === 'margins' || mode === 'all') ctx.strokeRect(INSET + .5, INSET + .5, SHEET_WIDTH - INSET * 2 - 1, SHEET_HEIGHT - INSET * 2 - 1);
  if (mode === 'crop' || mode === 'all') {
    const m = 18; const x0 = INSET; const x1 = SHEET_WIDTH - INSET; const y0 = INSET; const y1 = SHEET_HEIGHT - INSET;
    ctx.beginPath();
    for (const x of [x0, x1]) for (const y of [y0, y1]) {
      const sx = x === x0 ? -m : m; const sy = y === y0 ? -m : m;
      ctx.moveTo(x + sx, y); ctx.lineTo(x - sx, y); ctx.moveTo(x, y + sy); ctx.lineTo(x, y - sy);
    }
    ctx.stroke();
  }
  const segments = getBaselineGuides(d, layout);
  if (segments.length) {
    ctx.setLineDash([4, 5]);
    for (const seg of segments) {
      ctx.strokeStyle = seg.kind === 'baseline' ? GUIDE_LINE : GUIDE_XHEIGHT;
      ctx.beginPath(); ctx.moveTo(seg.x1, seg.y1); ctx.lineTo(seg.x2, seg.y2); ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  if (showRadial && layout.radial) {
    ctx.strokeStyle = GUIDE_RADIAL; ctx.setLineDash([4, 5]);
    ctx.beginPath(); ctx.arc(layout.centerX, layout.centerY, layout.radial.radius, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
  if (showAxis && layout.mirrorAxisX !== undefined) {
    ctx.strokeStyle = GUIDE_AXIS; ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.moveTo(layout.mirrorAxisX, INSET); ctx.lineTo(layout.mirrorAxisX, SHEET_HEIGHT - INSET); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

function drawAccent(ctx: CanvasRenderingContext2D, d: Design, layout: DirectionalLayout): void {
  const accent = d.accentElement ?? 'none'; if (accent === 'none') return;
  const ink = colorForInk(d, backgroundColor(d)); const x = INSET; const y = SHEET_HEIGHT - INSET;
  ctx.save(); ctx.strokeStyle = ACCENT; ctx.fillStyle = ACCENT; ctx.lineWidth = 2;
  if (accent === 'underline') {
    const bounds = getGlyphBounds(layout);
    if (bounds) {
      const uy = Math.min(SHEET_HEIGHT - INSET, bounds.maxY + 10);
      ctx.beginPath(); ctx.moveTo(bounds.minX, uy); ctx.lineTo(bounds.maxX, uy); ctx.stroke();
    }
  }
  if (accent === 'rule-bar') ctx.fillRect(x, y - 5, 76, 5);
  if (accent === 'circle') { ctx.beginPath(); ctx.arc(layout.centerX, layout.centerY, Math.max(38, Math.min(115, d.size * 1.1)), 0, Math.PI * 2); ctx.stroke(); }
  if (accent === 'hairline-frame') { ctx.strokeStyle = ink; ctx.lineWidth = .7; ctx.strokeRect(22.5, 22.5, SHEET_WIDTH - 45, SHEET_HEIGHT - 45); }
  if (accent === 'color-block') { ctx.save(); ctx.translate(SHEET_WIDTH - 96, 76); ctx.rotate(COLOR_BLOCK_DEG * Math.PI / 180); ctx.fillRect(-28, -18, 56, 36); ctx.restore(); }
  ctx.restore();
}

function drawGlyph(ctx: CanvasRenderingContext2D, glyph: PlacedGlyph, family: string, weight: number, style: string, color: string): void {
  if (!glyph.char.trim()) return;
  ctx.save(); ctx.translate(glyph.x, glyph.y); ctx.rotate(glyph.angle);
  ctx.scale(glyph.scaleX, glyph.scaleY); ctx.font = `${style} ${weight} ${glyph.fontSize}px "${family}"`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = color;
  ctx.fillText(glyph.char, 0, 0); ctx.restore();
}

function drawSelection(ctx: CanvasRenderingContext2D, glyph: PlacedGlyph): void {
  ctx.save(); ctx.translate(glyph.x, glyph.y); ctx.rotate(glyph.angle);
  ctx.strokeStyle = '#1d4ed8'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]);
  ctx.strokeRect(-4, -glyph.ascent - 4, glyph.width + 8, glyph.ascent + glyph.descent + 8); ctx.setLineDash([]);
  const handle = getSelectedRotateHandle(glyph);
  const dx = handle.x - glyph.x; const dy = handle.y - glyph.y;
  const localX = dx * Math.cos(-glyph.angle) - dy * Math.sin(-glyph.angle);
  const localY = dx * Math.sin(-glyph.angle) + dy * Math.cos(-glyph.angle);
  ctx.beginPath(); ctx.moveTo(glyph.width / 2, -glyph.ascent - 4); ctx.lineTo(localX, localY); ctx.stroke();
  ctx.fillStyle = '#1d4ed8'; ctx.beginPath(); ctx.arc(localX, localY, 5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}

function renderToCanvas(canvas: HTMLCanvasElement, d: Design, family: string, resolvedWeight: number, scale: number, includeGuides: boolean, interactive?: InteractiveState, checker = false): DirectionalLayout {
  const targetWidth = Math.round(SHEET_WIDTH * scale); const targetHeight = Math.round(SHEET_HEIGHT * scale);
  if (canvas.width !== targetWidth) canvas.width = targetWidth;
  if (canvas.height !== targetHeight) canvas.height = targetHeight;
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Could not acquire 2D canvas context.');
  ctx.setTransform(scale, 0, 0, scale, 0, 0); ctx.clearRect(0, 0, SHEET_WIDTH, SHEET_HEIGHT);
  const layout = computeLayout(ctx, d, family, resolvedWeight); const bg = backgroundColor(d); const ink = colorForInk(d, bg);
  drawBackground(ctx, d, checker);
  withCanvas(ctx, d, () => {
    drawAccent(ctx, d, layout);
    if (includeGuides) drawGuides(ctx, d, layout);
    ctx.font = `${d.fontStyle ?? 'normal'} ${resolvedWeight} ${d.size}px "${family}"`;
    for (const glyph of layout.glyphs) drawGlyph(ctx, glyph, family, resolvedWeight, d.fontStyle ?? 'normal', ink);
    if (interactive?.selectedGlyphIndex != null) {
      const selected = layout.glyphs.find((glyph) => glyph.index === interactive.selectedGlyphIndex);
      if (selected) drawSelection(ctx, selected);
    }
    if (interactive?.dragging) { /* selection remains legible while touch dragging */ }
  });
  return layout;
}

function xmlEscape(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function getFontFormat(dataUrl: string): 'woff2' | 'opentype' | 'truetype' {
  if (dataUrl.startsWith('data:font/otf')) return 'opentype';
  if (dataUrl.startsWith('data:font/ttf')) return 'truetype';
  return 'woff2';
}

export function buildSvgDocument(d: Design, family: string, dataUrl: string, resolvedWeight: number, layout: DirectionalLayout): string {
  const bg = backgroundColor(d); const ink = colorForInk(d, bg); const italic = d.fontStyle === 'italic' ? 'italic' : 'normal';
  const face = dataUrl ? `@font-face{font-family:'${xmlEscape(family)}';src:url('${dataUrl}') format('${getFontFormat(dataUrl)}');font-weight:${resolvedWeight};font-style:${italic};}` : '';
  const parts = [`<?xml version="1.0" encoding="UTF-8"?>`, `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${SHEET_WIDTH}" height="${SHEET_HEIGHT}" viewBox="0 0 ${SHEET_WIDTH} ${SHEET_HEIGHT}">`, `<defs><style>${face}</style></defs>`];
  if (bg) parts.push(`<rect width="${SHEET_WIDTH}" height="${SHEET_HEIGHT}" fill="${bg}"/>`);
  parts.push(`<g transform="rotate(${Number(d.artboardAngle) || 0} ${SHEET_WIDTH / 2} ${SHEET_HEIGHT / 2})">`);
  const accent = d.accentElement ?? 'none';
  if (accent === 'underline') {
    const bounds = getGlyphBounds(layout);
    if (bounds) {
      const uy = Math.min(SHEET_HEIGHT - INSET, bounds.maxY + 10);
      parts.push(`<path d="M${bounds.minX.toFixed(3)} ${uy.toFixed(3)}H${bounds.maxX.toFixed(3)}" stroke="${ACCENT}" stroke-width="2"/>`);
    }
  }
  if (accent === 'hairline-frame') parts.push(`<rect x="22.5" y="22.5" width="755" height="455" fill="none" stroke="${ink}" stroke-width=".7"/>`);
  if (accent === 'rule-bar') parts.push(`<rect x="40" y="455" width="76" height="5" fill="${ACCENT}"/>`);
  if (accent === 'color-block') parts.push(`<rect x="676" y="58" width="56" height="36" fill="${ACCENT}" transform="rotate(${COLOR_BLOCK_DEG} 704 76)"/>`);
  if (accent === 'circle') parts.push(`<circle cx="${layout.centerX}" cy="${layout.centerY}" r="${Math.max(38, Math.min(115, d.size * 1.1))}" fill="none" stroke="${ACCENT}" stroke-width="2"/>`);
  const guideMode = d.frameGuides ?? 'none';
  if (guideMode === 'margins' || guideMode === 'all') parts.push(`<rect x="${INSET + .5}" y="${INSET + .5}" width="${SHEET_WIDTH - INSET * 2 - 1}" height="${SHEET_HEIGHT - INSET * 2 - 1}" fill="none" stroke="${GUIDE_FRAME}"/>`);
  if (guideMode === 'crop' || guideMode === 'all') {
    for (const x of [INSET, SHEET_WIDTH - INSET]) for (const y of [INSET, SHEET_HEIGHT - INSET]) {
      const sx = x === INSET ? -18 : 18; const sy = y === INSET ? -18 : 18;
      parts.push(`<path d="M${x + sx} ${y}H${x - sx}M${x} ${y + sy}V${y - sy}" stroke="${GUIDE_FRAME}"/>`);
    }
  }
  for (const seg of getBaselineGuides(d, layout)) {
    const stroke = seg.kind === 'baseline' ? GUIDE_LINE : GUIDE_XHEIGHT;
    parts.push(`<path d="M${seg.x1.toFixed(3)} ${seg.y1.toFixed(3)}L${seg.x2.toFixed(3)} ${seg.y2.toFixed(3)}" stroke="${stroke}" stroke-dasharray="4 5"/>`);
  }
  if (d.guides && layout.direction === 'radial' && layout.radial) {
    parts.push(`<circle cx="${layout.centerX}" cy="${layout.centerY}" r="${layout.radial.radius}" fill="none" stroke="${GUIDE_RADIAL}" stroke-dasharray="4 5"/>`);
  }
  if (layout.mirrorAxisX !== undefined) {
    parts.push(`<path d="M${layout.mirrorAxisX} ${INSET}V${SHEET_HEIGHT - INSET}" stroke="${GUIDE_AXIS}" stroke-dasharray="6 4"/>`);
  }
  const glyphs = layout.glyphs.map((g) => `<text x="0" y="0" transform="translate(${g.x.toFixed(3)} ${g.y.toFixed(3)}) rotate(${(g.angle * 180 / Math.PI).toFixed(4)}) scale(${g.scaleX} ${g.scaleY})" font-family="'${xmlEscape(family)}'" font-size="${g.fontSize}" font-weight="${resolvedWeight}" font-style="${italic}" fill="${ink}">${xmlEscape(g.char)}</text>`).join('');
  parts.push(glyphs);
  parts.push('</g></svg>');
  return parts.join('');
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob); const link = document.createElement('a');
  link.href = url; link.download = filename; link.style.display = 'none'; document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function paint(canvas: HTMLCanvasElement, d: Design, interactive?: InteractiveState): Promise<DirectionalLayout> {
  validateDesignBounds(d); const token = (paintTokens.get(canvas) ?? 0) + 1; paintTokens.set(canvas, token);
  const loaded = await loadFont(d.font, d.weight).catch(() => ({ family: 'Arial', dataUrl: '' }));
  if (paintTokens.get(canvas) !== token) return computeLayout(canvas.getContext('2d')!, d, loaded.family, getResolvedWeight(d.font, d.weight));
  const dpr = typeof window !== 'undefined' ? Math.max(1, Math.min(window.devicePixelRatio || 1, 2)) : 1;
  return renderToCanvas(canvas, d, loaded.family, getResolvedWeight(d.font, d.weight), dpr, true, interactive, true);
}

export async function download(d: Design, format: 'svg' | 'png'): Promise<void> {
  validateDesignBounds(d); const loaded = await loadFont(d.font, d.weight); const resolvedWeight = getResolvedWeight(d.font, d.weight);
  const offscreen = document.createElement('canvas'); const layout = renderToCanvas(offscreen, d, loaded.family, resolvedWeight, 2, true);
  if (format === 'png') {
    const blob = await new Promise<Blob>((resolve, reject) => offscreen.toBlob((result) => result ? resolve(result) : reject(new Error('Failed to encode PNG export.')), 'image/png'));
    triggerBlobDownload(blob, 'love-typography-sheet.png'); return;
  }
  const svgText = buildSvgDocument(d, loaded.family, loaded.dataUrl, resolvedWeight, layout);
  triggerBlobDownload(new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' }), 'love-typography-sheet.svg');
}
