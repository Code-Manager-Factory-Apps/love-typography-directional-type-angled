import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_DESIGN, defaultState, exportJSON, finish, importJSON, normalizeDesign,
  removeBoard, reset, saveBoard, setLevel, storage, streak, validateDesign,
  type Design,
} from './storage';
import { checkEntitlement, FEATURES } from './entitlements';

const design: Design = {
  text: 'Love Typography', font: 'Inter', weight: 500, size: 48, tracking: 1,
  leading: 1.2, align: 'left', casing: 'none', guides: true,
};
const jsonFile = (text: string) => ({ size: new TextEncoder().encode(text).byteLength, text: async () => text }) as File;

describe('local progress', () => {
  let mockStorage: { getItem: ReturnType<typeof vi.fn>; setItem: ReturnType<typeof vi.fn>; removeItem: ReturnType<typeof vi.fn> };
  beforeEach(() => {
    const values = new Map<string, string>();
    mockStorage = {
      getItem: vi.fn((key: string) => values.get(key) ?? null),
      setItem: vi.fn((key: string, value: string) => { values.set(key, value); }),
      removeItem: vi.fn((key: string) => { values.delete(key); }),
    };
    vi.stubGlobal('localStorage', mockStorage);
    vi.useRealTimers();
    reset();
  });
  afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

  it('starts fresh and stores the default versioned state', () => {
    expect(storage.read()).toEqual(defaultState());
    expect(JSON.parse(mockStorage.getItem('typolab.v1')!)).toEqual(defaultState());
  });

  it('keeps best scores, records a day once, and counts today and yesterday', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 10, 12));
    finish('anatomy', 80, 90);
    finish('anatomy', 70, 95);
    expect(storage.read().results.anatomy).toEqual({ drill: 80, quiz: 95 });
    expect(storage.read().days).toEqual(['2026-06-10']);
    vi.setSystemTime(new Date(2026, 5, 11, 12));
    finish('families', 60, 70);
    expect(streak(storage.read())).toBe(2);
  });

  it('saves and removes boards with validated design fields', () => {
    const id = saveBoard(design);
    expect(storage.read().boards).toEqual([{ id, design }]);
    removeBoard(id);
    expect(storage.read().boards).toEqual([]);
  });

  it('normalizes legacy 9-field designs and clones letter offsets', () => {
    const normalized = normalizeDesign(design);
    expect(normalized.direction).toBe(DEFAULT_DESIGN.direction);
    expect(normalized.background).toBe('paper');
    expect(normalized.frameGuides).toBe('none');
    expect(normalized.accentElement).toBe('none');
    expect(normalized.artboardAngle).toBe(0);
    expect(normalized.letterOffsets).toEqual({});

    const sourceOffsets = { 0: { dx: 12, dy: -6, angle: 15 } };
    const withOffsets = normalizeDesign({ ...design, direction: 'free', letterOffsets: sourceOffsets });
    sourceOffsets[0].dx = 999;
    expect(withOffsets.letterOffsets[0]).toEqual({ dx: 12, dy: -6, angle: 15 });
  });

  it('validates and persists extended directional and aesthetic fields', async () => {
    const directional: Design = {
      ...design,
      fontStyle: 'italic',
      color: '#ff5325',
      direction: 'radial',
      angle: -15,
      cascadeStepX: 30,
      cascadeStepY: 20,
      cascadeAngle: -10,
      cascadeUnit: 'word',
      cascadeDir: 'up',
      verticalMode: 'cjk',
      radialRadius: 170,
      radialStartAngle: -90,
      radialSweep: 360,
      radialFlip: true,
      mirrorMode: 'axis',
      stackOrientation: 'cw',
      stackGap: 24,
      letterOffsets: { 1: { dx: 4, dy: -8, angle: 22 } },
      background: 'transparent',
      frameGuides: 'all',
      accentElement: 'circle',
      artboardAngle: -4,
    };
    const id = saveBoard(directional);
    const saved = storage.read();
    expect(saved.boards).toEqual([{ id, design: directional }]);
    const json = JSON.stringify(saved);
    reset();
    await importJSON(jsonFile(json));
    expect(storage.read()).toEqual(saved);
  });

  it('rejects invalid directional or aesthetic fields', () => {
    expect(() => validateDesign({ ...design, direction: 'diagonal' })).toThrow();
    expect(() => validateDesign({ ...design, radialRadius: 5 })).toThrow();
    expect(() => validateDesign({ ...design, background: 'neon' })).toThrow();
    expect(() => validateDesign({ ...design, letterOffsets: { 0: { dx: 1, dy: 2, angle: 999 } } })).toThrow();
  });

  it('reloads persisted state and restores an exact valid import after reset', async () => {
    setLevel('Intermediate');
    finish('micro', 88, 91);
    const saved = storage.read();
    const json = JSON.stringify(saved);
    reset();
    expect(storage.read()).toEqual(defaultState());
    await importJSON(jsonFile(json));
    expect(storage.read()).toEqual(saved);
  });

  it('rejects malformed or oversized imports atomically', async () => {
    const before = storage.read();
    await expect(importJSON(jsonFile('{"version":2}'))).rejects.toThrow();
    await expect(importJSON(jsonFile('x'.repeat(1_048_577)))).rejects.toThrow(/too large/);
    await expect(importJSON(jsonFile(JSON.stringify({ ...before, results: { nope: { drill: 1, quiz: 2 } } })))).rejects.toThrow();
    expect(storage.read()).toEqual(before);
  });

  it('exports progress under the Love Typography filename', () => {
    vi.useFakeTimers();
    const anchor = document.createElement('a');
    const clickSpy = vi.spyOn(anchor, 'click').mockImplementation(() => {});
    const createElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => (tag === 'a' ? anchor : createElement(tag)));
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:love', revokeObjectURL: vi.fn() });

    exportJSON();
    expect(anchor.download).toBe('love-typography-progress.json');
    expect(clickSpy).toHaveBeenCalled();
    vi.runAllTimers();
  });

  it('reports write failures without changing the visible snapshot', () => {
    const before = storage.read();
    mockStorage.setItem.mockImplementation(() => { throw new Error('quota exceeded'); });
    expect(() => setLevel('Expert')).toThrow(/Could not save progress.*quota exceeded/);
    expect(storage.read()).toEqual(before);
  });

  it('keeps all launch features free and the account adapter isolated', async () => {
    expect(Object.keys(FEATURES)).toEqual(['studio.export', 'studio.uploadFont', 'learn.expert', 'gallery.all']);
    expect(Object.keys(FEATURES).every((key) => checkEntitlement(key as keyof typeof FEATURES))).toBe(true);
    await expect(storage.account()).resolves.toBeNull();
  });
});
