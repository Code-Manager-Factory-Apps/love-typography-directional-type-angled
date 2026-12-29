import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Gallery from '../features/gallery/Gallery.jsx';
import Learn from '../features/learn/Learn.jsx';
import { lessons } from '../features/learn/lessons.ts';
import Profile from '../features/profile/Profile.jsx';
import Studio from '../features/studio/Studio.jsx';
import { paint } from '../features/studio/render.ts';
import { loadFont } from './fonts';
import * as entitlements from './entitlements';
import { chooseLevel } from './levels';
import { exportJSON, isComplete, reset, saveBoard, storage } from './storage';

vi.mock('./fonts', async (original) => ({ ...await original(), loadFont: vi.fn() }));

const design = {
  text: 'Type', font: 'Inter', size: 40, weight: 700, tracking: 0,
  leading: 1.2, casing: 'none', align: 'left', guides: false,
};
let root, ctx;
const find = (selector) => document.querySelector(selector);
const render = (view) => act(async () => { root.render(view); });

function createMockContext() {
  const mock = {
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    fillStyle: '#151513',
    strokeStyle: '#151513',
    lineWidth: 1,
    measureText: (text) => ({
      width: String(text).length * 10,
      actualBoundingBoxAscent: 28,
      actualBoundingBoxDescent: 8,
    }),
  };
  for (const name of [
    'save', 'restore', 'beginPath', 'rect', 'clip', 'setTransform',
    'fillRect', 'clearRect', 'strokeRect', 'translate', 'rotate',
    'scale', 'moveTo', 'lineTo', 'arc', 'stroke', 'fill',
    'fillText', 'setLineDash',
  ]) {
    mock[name] = vi.fn();
  }
  return mock;
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const store = new Map();
  vi.stubGlobal('localStorage', {
    setItem: vi.fn((k, v) => store.set(k, v)),
    getItem: vi.fn((k) => store.get(k) ?? null),
    removeItem: vi.fn((k) => store.delete(k)),
  });
  reset();
  document.body.innerHTML = '<div id="root"></div>';
  root = createRoot(find('#root'));
  loadFont.mockResolvedValue({ family: 'typolab-test', dataUrl: '' });
  ctx = createMockContext();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx);
  if (typeof HTMLDialogElement !== 'undefined') {
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn();
  }
});

afterEach(() => {
  act(() => root.unmount());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('keeps drill feedback out of the quiz and links to the correct level', async () => {
  await render(<Learn id="hierarchy" />);
  expect(document.querySelectorAll('.drill-pair > span')).toHaveLength(6);
  expect(find('.lesson-back').hash).toBe('#learn/intermediate');
  const drill = lessons.find((item) => item.id === 'hierarchy').drill;
  act(() => document.querySelectorAll('.drill-option')[drill.answer].click());
  act(() => find('.lesson-card .btn').click());
  expect(find('#quiz-title')).toBeTruthy();
  expect(find('.lesson-feedback')).toBeNull();
  await render(<Learn id="intermediate" />);
  expect(find('a[href="#learn/hierarchy"]')).toBeTruthy();
});

it('gates expert selection and direct routes', async () => {
  vi.spyOn(entitlements, 'checkEntitlement').mockReturnValue(false);
  expect(chooseLevel('Expert', vi.fn())).toBe(false);
  await render(<Learn id="grids" />);
  expect(find('#drill-title')).toBeNull();
});

it('requires both scores for completion', () => {
  expect([{ drill: 0, quiz: 100 }, { drill: 50, quiz: 0 }, { drill: 50, quiz: 50 }].filter(isComplete)).toHaveLength(1);
});

it('uses the loaded family in saved previews and glyphs and caps insertion', async () => {
  const id = saveBoard({ ...design, text: 'x'.repeat(10000) });
  await render(<Profile />);
  expect(find('.profile-board-sample').style.fontFamily).toBe('typolab-test');
  await render(<Studio boardId={id} />);
  act(() => find('.studio-control-tabs button:last-child').click());
  expect(find('.studio-glyph-grid').style.fontFamily).toBe('typolab-test');
  act(() => find('.studio-glyph-grid button').click());
  expect(find('#studio-text').value.length).toBe(10000);
  expect(find('.studio-feedback').textContent).toContain('10,000');
});

it('keeps the file picker available on the glyph tab', async () => {
  const id = saveBoard({ ...design, font: 'local-missing' });
  await render(<Studio boardId={id} />);
  act(() => find('.studio-control-tabs button:last-child').click());
  const click = vi.spyOn(find('.studio-upload input'), 'click');
  act(() => find('.studio-missing-font button').click());
  expect(click).toHaveBeenCalled();
});

it('supports directional Studio controls, background swatches, and presets', async () => {
  await render(<Studio presetId="diagonal-cascade" />);
  expect(find('.studio-direction-panel')).toBeTruthy();
  expect(find('.studio-aesthetic-panel')).toBeTruthy();
  expect(find('.studio-sheet')?.getAttribute('data-direction')).toBe('cascade');

  await act(async () => { find('[data-direction-btn="angled"]').click(); });
  expect(find('.studio-sheet')?.getAttribute('data-direction')).toBe('angled');

  await act(async () => { find('[data-bg-swatch="transparent"]').click(); });
  expect(find('.studio-sheet')?.getAttribute('data-background')).toBe('transparent');

  await act(async () => { find('[data-preset-id="ring-specimen"]').click(); });
  expect(find('.studio-sheet')?.getAttribute('data-direction')).toBe('radial');
  expect(find('.studio-sheet')?.getAttribute('data-background')).toBe('ink');
  expect(find('#studio-text')?.value).toBe('TYPE IN EVERY DIRECTION');
});

it('resets per-letter offsets in Free mode', async () => {
  await render(<Studio presetId="mad-grid-free" />);
  expect(find('.studio-sheet')?.getAttribute('data-direction')).toBe('free');
  await act(async () => { find('.studio-reset-letters').click(); });
  await act(async () => { find('.studio-save').click(); });
  const boards = storage.read().boards;
  expect(boards).toHaveLength(1);
  expect(boards[0].design.letterOffsets).toEqual({});
});

it('filters Gallery specimens by Direction tag', async () => {
  await render(<Gallery />);
  expect(find('.gallery-direction-chips')).toBeTruthy();
  const allCards = document.querySelectorAll('.gallery-print');
  expect(allCards.length).toBeGreaterThan(0);

  await act(async () => { find('[data-direction-filter="radial"]').click(); });
  const radialCards = Array.from(document.querySelectorAll('.gallery-print'));
  expect(radialCards.length).toBeGreaterThan(0);
  expect(radialCards.length).toBeLessThan(allCards.length);
  expect(radialCards.every((el) => el.getAttribute('data-direction') === 'radial')).toBe(true);
});

it('draws text even if the font request fails', async () => {
  loadFont.mockRejectedValueOnce(new Error('offline'));
  await paint(document.createElement('canvas'), design);
  expect(ctx.fillText).toHaveBeenCalled();
  expect(ctx.font).toContain('Arial');
});

it('keeps the backup URL live during the attached download click', () => {
  vi.useFakeTimers();
  vi.stubGlobal('URL', { createObjectURL: () => 'blob:test', revokeObjectURL: vi.fn() });
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
    expect(this.isConnected).toBe(true);
  });
  exportJSON();
  expect(URL.revokeObjectURL).not.toHaveBeenCalled();
  vi.runAllTimers();
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:test');
});

it('renders Love Typography shell with 3-tab nav and no user-visible TypoLab', async () => {
  act(() => root.unmount());
  vi.resetModules();
  window.location.hash = '#home';
  await act(async () => {
    await import('../main.js');
  });
  const navLinks = Array.from(document.querySelectorAll('#nav a'));
  expect(navLinks).toHaveLength(3);
  expect(navLinks.map((a) => [a.textContent.trim(), a.getAttribute('href')])).toEqual([
    ['Learn', '#learn'],
    ['Practise', '#practise'],
    ['Research', '#research'],
  ]);
  expect(find('.brand-mark')?.getAttribute('href')).toBe('#home');
  expect(find('.brand-mark')?.textContent).toContain('Love Typography');
  expect(document.body.textContent).not.toMatch(/typolab/i);
});
