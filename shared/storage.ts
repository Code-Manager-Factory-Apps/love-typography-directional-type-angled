import { useSyncExternalStore } from 'react';

export type Level = 'Beginner' | 'Intermediate' | 'Expert';
export const LEVELS: readonly Level[] = ['Beginner', 'Intermediate', 'Expert'];

export type DirectionMode =
  | 'straight'
  | 'angled'
  | 'cascade'
  | 'vertical'
  | 'radial'
  | 'mirror'
  | 'stack'
  | 'free';

export type BackgroundSwatch = 'paper' | 'ink' | 'warm' | 'sand' | 'transparent';
export type FrameGuideMode = 'none' | 'margins' | 'crop' | 'all';
export type AccentElement =
  | 'none'
  | 'underline'
  | 'rule-bar'
  | 'circle'
  | 'hairline-frame'
  | 'color-block';

export type LetterOffset = {
  dx: number;
  dy: number;
  angle: number;
};

export type Design = {
  text: string;
  font: string;
  weight: number;
  size: number;
  tracking: number;
  leading: number;
  align: 'left' | 'center' | 'right';
  casing: 'none' | 'uppercase' | 'lowercase';
  guides: boolean;
  fontStyle?: 'normal' | 'italic';
  color?: string;
  direction?: DirectionMode;
  angle?: number;
  cascadeStepX?: number;
  cascadeStepY?: number;
  cascadeAngle?: number;
  cascadeUnit?: 'word' | 'line';
  cascadeDir?: 'down' | 'up';
  verticalMode?: 'cjk' | 'rotated';
  radialRadius?: number;
  radialStartAngle?: number;
  radialSweep?: number;
  radialFlip?: boolean;
  mirrorMode?: 'horizontal' | 'vertical' | 'axis';
  stackOrientation?: 'cw' | 'ccw';
  stackGap?: number;
  letterOffsets?: Record<number, LetterOffset>;
  background?: BackgroundSwatch;
  frameGuides?: FrameGuideMode;
  accentElement?: AccentElement;
  artboardAngle?: number;
};

export type FullDesign = Required<Design>;

export const DEFAULT_DESIGN: FullDesign = {
  text: 'Typography is the craft\nof giving language a body.',
  font: 'Inter',
  weight: 700,
  size: 80,
  tracking: 0,
  leading: 1.15,
  align: 'left',
  casing: 'none',
  guides: false,
  fontStyle: 'normal',
  color: '#151513',
  direction: 'straight',
  angle: 0,
  cascadeStepX: 28,
  cascadeStepY: 36,
  cascadeAngle: 0,
  cascadeUnit: 'word',
  cascadeDir: 'down',
  verticalMode: 'cjk',
  radialRadius: 150,
  radialStartAngle: -90,
  radialSweep: 180,
  radialFlip: false,
  mirrorMode: 'axis',
  stackOrientation: 'cw',
  stackGap: 16,
  letterOffsets: {},
  background: 'paper',
  frameGuides: 'none',
  accentElement: 'none',
  artboardAngle: 0,
};

function cloneLetterOffsets(offsets?: Record<number, LetterOffset>): Record<number, LetterOffset> {
  if (!offsets) return {};
  const copy: Record<number, LetterOffset> = {};
  for (const [key, offset] of Object.entries(offsets)) {
    copy[Number(key)] = { dx: offset.dx, dy: offset.dy, angle: offset.angle };
  }
  return copy;
}

/** Fill all optional directional and aesthetic fields with deterministic defaults. */
export function normalizeDesign(d: Design): FullDesign {
  return {
    text: d.text,
    font: d.font,
    weight: d.weight,
    size: d.size,
    tracking: d.tracking,
    leading: d.leading,
    align: d.align,
    casing: d.casing,
    guides: d.guides,
    fontStyle: d.fontStyle ?? DEFAULT_DESIGN.fontStyle,
    color: d.color ?? DEFAULT_DESIGN.color,
    direction: d.direction ?? DEFAULT_DESIGN.direction,
    angle: d.angle ?? DEFAULT_DESIGN.angle,
    cascadeStepX: d.cascadeStepX ?? DEFAULT_DESIGN.cascadeStepX,
    cascadeStepY: d.cascadeStepY ?? DEFAULT_DESIGN.cascadeStepY,
    cascadeAngle: d.cascadeAngle ?? DEFAULT_DESIGN.cascadeAngle,
    cascadeUnit: d.cascadeUnit ?? DEFAULT_DESIGN.cascadeUnit,
    cascadeDir: d.cascadeDir ?? DEFAULT_DESIGN.cascadeDir,
    verticalMode: d.verticalMode ?? DEFAULT_DESIGN.verticalMode,
    radialRadius: d.radialRadius ?? DEFAULT_DESIGN.radialRadius,
    radialStartAngle: d.radialStartAngle ?? DEFAULT_DESIGN.radialStartAngle,
    radialSweep: d.radialSweep ?? DEFAULT_DESIGN.radialSweep,
    radialFlip: d.radialFlip ?? DEFAULT_DESIGN.radialFlip,
    mirrorMode: d.mirrorMode ?? DEFAULT_DESIGN.mirrorMode,
    stackOrientation: d.stackOrientation ?? DEFAULT_DESIGN.stackOrientation,
    stackGap: d.stackGap ?? DEFAULT_DESIGN.stackGap,
    letterOffsets: cloneLetterOffsets(d.letterOffsets),
    background: d.background ?? DEFAULT_DESIGN.background,
    frameGuides: d.frameGuides ?? DEFAULT_DESIGN.frameGuides,
    accentElement: d.accentElement ?? DEFAULT_DESIGN.accentElement,
    artboardAngle: d.artboardAngle ?? DEFAULT_DESIGN.artboardAngle,
  };
}

export type State = {
  version: 1;
  level: Level;
  results: Record<string, { drill: number; quiz: number }>;
  days: string[];
  boards: { id: string; design: Design }[];
};

export function isComplete(result?: State['results'][string]): boolean {
  return Boolean(result && result.drill > 0 && result.quiz > 0);
}

export type StorageAdapter = {
  read(): State;
  write(s: State): void;
  account(): Promise<null | { id: string; subscribed: boolean }>;
};

const KEY = 'typolab.v1';
const MAX_IMPORT_BYTES = 1_048_576;
const LESSON_IDS = new Set([
  'anatomy', 'families', 'emphasis', 'spacing', 'hierarchy', 'alignment',
  'grids', 'optical', 'micro',
]);

export function defaultState(): State {
  return { version: 1, level: 'Beginner', results: {}, days: [], boards: [] };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

const DIRECTION_MODE_SET = new Set<string>([
  'straight', 'angled', 'cascade', 'vertical', 'radial', 'mirror', 'stack', 'free',
]);
const BACKGROUND_SWATCH_SET = new Set<string>(['paper', 'ink', 'warm', 'sand', 'transparent']);
const FRAME_GUIDE_SET = new Set<string>(['none', 'margins', 'crop', 'all']);
const ACCENT_ELEMENT_SET = new Set<string>([
  'none', 'underline', 'rule-bar', 'circle', 'hairline-frame', 'color-block',
]);
const COLOR_RE = /^(#[0-9a-fA-F]{3,8}|(rgb|hsl)a?\([^)]+\)|[a-zA-Z]{2,20})$/;

function assertFiniteRange(value: unknown, min: number, max: number, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    throw new TypeError(`Invalid ${label}.`);
  }
  return value;
}

function assertOneOf<T extends string>(value: unknown, allowed: Set<string> | readonly T[], label: string): T {
  const valid = allowed instanceof Set ? allowed.has(value as string) : allowed.includes(value as T);
  if (typeof value !== 'string' || !valid) {
    throw new TypeError(`Invalid ${label}.`);
  }
  return value as T;
}

function validateLetterOffsets(value: unknown): Record<number, LetterOffset> {
  if (!isRecord(value)) throw new TypeError('Invalid letter offsets.');
  const entries = Object.entries(value);
  if (entries.length > 10_000) throw new TypeError('Too many letter offsets.');
  const out: Record<number, LetterOffset> = {};
  for (const [key, entry] of entries) {
    if (!/^\d+$/.test(key) || !isRecord(entry)) {
      throw new TypeError('Invalid letter offset entry.');
    }
    out[Number(key)] = {
      dx: assertFiniteRange(entry.dx, -2000, 2000, 'letter offset dx'),
      dy: assertFiniteRange(entry.dy, -2000, 2000, 'letter offset dy'),
      angle: assertFiniteRange(entry.angle, -360, 360, 'letter offset angle'),
    };
  }
  return out;
}

/** Validate a legacy 9-field or extended directional/aesthetic design object. */
export function validateDesign(value: unknown): Design {
  if (!isRecord(value)) throw new TypeError('Invalid board design.');
  const { text, font, weight, size, tracking, leading, align, casing, guides } = value;
  if (typeof text !== 'string' || text.length > 10_000) throw new TypeError('Design text must be 10,000 characters or fewer.');
  if (typeof font !== 'string' || font.length < 1 || font.length > 200 || /^data:/i.test(font)) {
    throw new TypeError('Invalid font reference. Font files cannot be stored in progress JSON.');
  }
  assertFiniteRange(weight, 100, 900, 'font weight');
  assertFiniteRange(size, 12, 180, 'type size');
  assertFiniteRange(tracking, -4, 24, 'tracking');
  assertFiniteRange(leading, 0.8, 2, 'leading');
  if (align !== 'left' && align !== 'center' && align !== 'right') throw new TypeError('Invalid alignment.');
  if (casing !== 'none' && casing !== 'uppercase' && casing !== 'lowercase') throw new TypeError('Invalid casing.');
  if (typeof guides !== 'boolean') throw new TypeError('Invalid guide setting.');

  const out: Design = {
    text,
    font,
    weight: weight as number,
    size: size as number,
    tracking: tracking as number,
    leading: leading as number,
    align,
    casing,
    guides,
  };

  if (value.fontStyle !== undefined) {
    out.fontStyle = assertOneOf(value.fontStyle, ['normal', 'italic'] as const, 'font style');
  }
  if (value.color !== undefined) {
    if (typeof value.color !== 'string' || value.color.length > 64 || !COLOR_RE.test(value.color.trim())) {
      throw new TypeError('Invalid color.');
    }
    out.color = value.color.trim();
  }
  if (value.direction !== undefined) {
    out.direction = assertOneOf<DirectionMode>(value.direction, DIRECTION_MODE_SET, 'direction mode');
  }
  if (value.angle !== undefined) {
    out.angle = assertFiniteRange(value.angle, -180, 180, 'angle');
  }
  if (value.cascadeStepX !== undefined) {
    out.cascadeStepX = assertFiniteRange(value.cascadeStepX, -400, 400, 'cascade step X');
  }
  if (value.cascadeStepY !== undefined) {
    out.cascadeStepY = assertFiniteRange(value.cascadeStepY, -400, 400, 'cascade step Y');
  }
  if (value.cascadeAngle !== undefined) {
    out.cascadeAngle = assertFiniteRange(value.cascadeAngle, -180, 180, 'cascade angle');
  }
  if (value.cascadeUnit !== undefined) {
    out.cascadeUnit = assertOneOf(value.cascadeUnit, ['word', 'line'] as const, 'cascade unit');
  }
  if (value.cascadeDir !== undefined) {
    out.cascadeDir = assertOneOf(value.cascadeDir, ['down', 'up'] as const, 'cascade direction');
  }
  if (value.verticalMode !== undefined) {
    out.verticalMode = assertOneOf(value.verticalMode, ['cjk', 'rotated'] as const, 'vertical mode');
  }
  if (value.radialRadius !== undefined) {
    out.radialRadius = assertFiniteRange(value.radialRadius, 20, 500, 'radial radius');
  }
  if (value.radialStartAngle !== undefined) {
    out.radialStartAngle = assertFiniteRange(value.radialStartAngle, -360, 360, 'radial start angle');
  }
  if (value.radialSweep !== undefined) {
    out.radialSweep = assertFiniteRange(value.radialSweep, -360, 360, 'radial sweep');
  }
  if (value.radialFlip !== undefined) {
    if (typeof value.radialFlip !== 'boolean') throw new TypeError('Invalid radial flip setting.');
    out.radialFlip = value.radialFlip;
  }
  if (value.mirrorMode !== undefined) {
    out.mirrorMode = assertOneOf(value.mirrorMode, ['horizontal', 'vertical', 'axis'] as const, 'mirror mode');
  }
  if (value.stackOrientation !== undefined) {
    out.stackOrientation = assertOneOf(value.stackOrientation, ['cw', 'ccw'] as const, 'stack orientation');
  }
  if (value.stackGap !== undefined) {
    out.stackGap = assertFiniteRange(value.stackGap, -40, 200, 'stack gap');
  }
  if (value.letterOffsets !== undefined) {
    out.letterOffsets = validateLetterOffsets(value.letterOffsets);
  }
  if (value.background !== undefined) {
    out.background = assertOneOf<BackgroundSwatch>(value.background, BACKGROUND_SWATCH_SET, 'background swatch');
  }
  if (value.frameGuides !== undefined) {
    out.frameGuides = assertOneOf<FrameGuideMode>(value.frameGuides, FRAME_GUIDE_SET, 'frame guides');
  }
  if (value.accentElement !== undefined) {
    out.accentElement = assertOneOf<AccentElement>(value.accentElement, ACCENT_ELEMENT_SET, 'accent element');
  }
  if (value.artboardAngle !== undefined) {
    out.artboardAngle = assertFiniteRange(value.artboardAngle, -180, 180, 'artboard angle');
  }

  return out;
}

function validateState(value: unknown): State {
  if (!isRecord(value) || value.version !== 1 || !LEVELS.includes(value.level as Level)) {
    throw new TypeError('Unsupported or malformed Love Typography progress file.');
  }
  if (!isRecord(value.results)) throw new TypeError('Invalid lesson results.');
  const results: State['results'] = {};
  for (const [id, score] of Object.entries(value.results)) {
    if (!LESSON_IDS.has(id) || !isRecord(score) ||
      typeof score.drill !== 'number' || !Number.isFinite(score.drill) || score.drill < 0 || score.drill > 100 ||
      typeof score.quiz !== 'number' || !Number.isFinite(score.quiz) || score.quiz < 0 || score.quiz > 100) {
      throw new TypeError(`Invalid results for lesson “${id}”.`);
    }
    results[id] = { drill: score.drill, quiz: score.quiz };
  }
  if (!Array.isArray(value.days) || value.days.some((day) => !isDate(day)) || new Set(value.days).size !== value.days.length) {
    throw new TypeError('Practice dates must be unique valid local dates.');
  }
  if (!Array.isArray(value.boards)) throw new TypeError('Invalid saved boards.');
  const ids = new Set<string>();
  const boards = value.boards.map((board) => {
    if (!isRecord(board) || typeof board.id !== 'string' || !board.id || board.id.length > 100 || ids.has(board.id)) {
      throw new TypeError('Invalid or duplicate board ID.');
    }
    ids.add(board.id);
    return { id: board.id, design: validateDesign(board.design) };
  });
  return { version: 1, level: value.level as Level, results, days: [...value.days] as string[], boards };
}

function browserStorage(): Storage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage; }
  catch { return null; }
}

export const storage: StorageAdapter = {
  read(): State {
    const target = browserStorage();
    if (!target) return defaultState();
    try {
      const raw = target.getItem(KEY);
      if (!raw) return defaultState();
      return validateState(JSON.parse(raw));
    }
    catch { return defaultState(); }
  },
  write(state): void {
    const target = browserStorage();
    if (!target) throw new Error('Local storage is unavailable; progress was not saved.');
    try { target.setItem(KEY, JSON.stringify(validateState(state))); }
    catch (error) {
      throw new Error(`Could not save progress: ${error instanceof Error ? error.message : String(error)}`);
    }
  },
  async account() { return null; },
};

function freezeState(value: State): State {
  for (const result of Object.values(value.results)) Object.freeze(result);
  for (const board of value.boards) {
    if (board.design.letterOffsets) {
      for (const offset of Object.values(board.design.letterOffsets)) Object.freeze(offset);
      Object.freeze(board.design.letterOffsets);
    }
    Object.freeze(board.design);
    Object.freeze(board);
  }
  Object.freeze(value.results);
  Object.freeze(value.days);
  Object.freeze(value.boards);
  return Object.freeze(value);
}

let snapshot = freezeState(storage.read());
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => listeners.delete(listener); };
const getSnapshot = () => snapshot;
const notify = () => { for (const listener of listeners) listener(); };

function commit(next: State): void {
  const checked = validateState(next);
  storage.write(checked);
  snapshot = freezeState(checked);
  notify();
}

export function useProgress(): State {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function setLevel(level: Level): void {
  if (!LEVELS.includes(level)) throw new TypeError('Unknown learning level.');
  commit({ ...snapshot, level });
}

function localDay(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function finish(id: string, drill: number, quiz: number): void {
  if (!LESSON_IDS.has(id)) throw new TypeError('Unknown lesson.');
  for (const score of [drill, quiz]) if (!Number.isFinite(score) || score < 0 || score > 100) throw new RangeError('Scores must be finite values from 0 to 100.');
  const previous = snapshot.results[id];
  const today = localDay();
  commit({
    ...snapshot,
    results: { ...snapshot.results, [id]: { drill: Math.max(previous?.drill ?? 0, drill), quiz: Math.max(previous?.quiz ?? 0, quiz) } },
    days: snapshot.days.includes(today) ? [...snapshot.days] : [...snapshot.days, today],
  });
}

function makeId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `board-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function saveBoard(design: Design): string {
  const checked = validateDesign(design);
  const id = makeId();
  commit({ ...snapshot, boards: [...snapshot.boards, { id, design: checked }] });
  return id;
}

export function removeBoard(id: string): void {
  commit({ ...snapshot, boards: snapshot.boards.filter((board) => board.id !== id) });
}

export function streak(state: State): number {
  const days = new Set(state.days.filter(isDate));
  const today = localDay();
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = `${yesterdayDate.getFullYear()}-${String(yesterdayDate.getMonth() + 1).padStart(2, '0')}-${String(yesterdayDate.getDate()).padStart(2, '0')}`;
  let cursor = days.has(today) ? today : yesterday;
  if (!days.has(cursor)) return 0;
  let count = 0;
  while (days.has(cursor)) {
    count += 1;
    const [year, month, day] = cursor.split('-').map(Number);
    const date = new Date(year, month - 1, day - 1);
    cursor = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }
  return count;
}

export function exportJSON(): void {
  const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'love-typography-progress.json';
  document.body.appendChild(anchor);
  try {
    anchor.click();
  } finally {
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export async function importJSON(file: File): Promise<void> {
  if (!file || file.size > MAX_IMPORT_BYTES) throw new RangeError('Progress file is too large (maximum 1 MB).');
  const text = await file.text();
  if (new TextEncoder().encode(text).byteLength > MAX_IMPORT_BYTES) throw new RangeError('Progress file is too large (maximum 1 MB).');
  let parsed: unknown;
  try { parsed = JSON.parse(text); }
  catch { throw new TypeError('Progress file is not valid JSON.'); }
  commit(validateState(parsed));
}

export function reset(): void {
  commit(defaultState());
}
