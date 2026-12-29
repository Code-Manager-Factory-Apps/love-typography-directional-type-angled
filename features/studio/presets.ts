import { DEFAULT_DESIGN, normalizeDesign, type Design, type FullDesign } from '../../shared/storage';

export type StudioPreset = { id: string; name: string; tag: string; summary: string; design: FullDesign };

const base: Design = {
  ...DEFAULT_DESIGN,
  text: 'LOVE\nIN MOTION',
  font: 'inter',
  weight: 800,
  size: 72,
  tracking: 1,
  leading: 1.15,
  align: 'center',
  casing: 'uppercase',
  guides: false,
};

const preset = (id: string, name: string, tag: string, summary: string, patch: Partial<Design>): StudioPreset => ({
  id, name, tag, summary, design: normalizeDesign({ ...base, ...patch }),
});

export const STUDIO_PRESETS: StudioPreset[] = [
  preset('diagonal-cascade', 'Diagonal cascade', 'CASCADE', 'A stepped phrase climbs across the page with a measured diagonal rhythm.', {
    direction: 'cascade', cascadeStepX: 38, cascadeStepY: 28, cascadeAngle: -12, cascadeUnit: 'word', cascadeDir: 'up',
    background: 'paper', color: '#151513', frameGuides: 'margins', accentElement: 'rule-bar', artboardAngle: 0,
  }),
  preset('ring-specimen', 'Ring specimen', 'RADIAL', 'Letterforms orbit a quiet center and close into a fitted circular specimen.', {
    text: 'TYPE IN EVERY DIRECTION', direction: 'radial', radialRadius: 176, radialStartAngle: -90, radialSweep: 360, radialFlip: false,
    background: 'ink', color: '#f6f5ef', frameGuides: 'none', accentElement: 'circle',
  }),
  preset('vertical-spine', 'Vertical spine', 'VERTICAL', 'An upright vertical setting borrows the cadence of a printed spine.', {
    text: 'LOVE TYPOGRAPHY', direction: 'vertical', verticalMode: 'stacked', size: 34, leading: 1.25, tracking: 2,
    background: 'sand', color: '#151513', frameGuides: 'crop', accentElement: 'hairline-frame',
  }),
  preset('mirror-poem', 'Mirror poem', 'MIRROR', 'A split line reflects its second half across a central poetic axis.', {
    text: 'LOVE / EVOL', direction: 'mirror', mirrorMode: 'split', size: 62, tracking: 1,
    background: 'paper', color: '#ff5325', frameGuides: 'margins', accentElement: 'underline',
  }),
  preset('tilted-poster', 'Tilted poster line', 'ANGLED', 'A single rising baseline adds tension while keeping the phrase readable.', {
    text: 'MAKE IT MATTER', direction: 'angled', angle: -14, size: 76, align: 'center',
    background: 'warm', color: '#151513', frameGuides: 'none', accentElement: 'color-block', artboardAngle: -3,
  }),
  preset('stepped-ladder', 'Stepped ladder', 'CASCADE', 'Words descend in even increments like rungs on a typographic ladder.', {
    text: 'ONE\nSTEP\nAT A TIME', direction: 'cascade', cascadeStepX: 46, cascadeStepY: 34, cascadeAngle: 0, cascadeUnit: 'line', cascadeDir: 'down',
    background: 'sand', color: '#1d4ed8', frameGuides: 'all', accentElement: 'rule-bar',
  }),
  preset('side-stack-bill', 'Side-stack bill', 'STACK', 'Rotated word columns create the tall silhouette of a compact poster bill.', {
    text: 'TYPE / MAKES / SPACE', direction: 'stack', stackOrientation: 'sideways', stackGap: 92, size: 48,
    background: 'ink', color: '#ff5325', frameGuides: 'crop', accentElement: 'hairline-frame',
  }),
  preset('mad-grid-free', 'Designer mad grid', 'FREE', 'A controlled scatter lets individual letters break from the baseline.', {
    text: 'PLAY WITH TYPE', direction: 'free', size: 70, tracking: 5,
    letterOffsets: { 0: { dx: -8, dy: 8, angle: -10 }, 2: { dx: 4, dy: -12, angle: 8 }, 5: { dx: 3, dy: 10, angle: -7 }, 9: { dx: -5, dy: -9, angle: 11 } },
    background: 'paper', color: '#151513', frameGuides: 'margins', accentElement: 'circle',
  }),
];

export function getPresetById(id: string): StudioPreset | undefined {
  return STUDIO_PRESETS.find((item) => item.id === id);
}
