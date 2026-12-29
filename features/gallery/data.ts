import { fonts } from '../../shared/fonts.ts';
import type { Level } from '../../shared/storage.ts';

export type Concept =
  | 'hierarchy'
  | 'kerning'
  | 'grid'
  | 'contrast'
  | 'pairing'
  | 'micro-typography';

export type DirectionTag = 'angled' | 'radial' | 'vertical' | 'mirror' | 'cascade' | 'stack' | 'straight';

export const DIRECTION_TAGS: readonly { id: DirectionTag; label: string }[] = [
  { id: 'straight', label: 'Straight' },
  { id: 'angled', label: 'Angled' },
  { id: 'radial', label: 'Radial' },
  { id: 'vertical', label: 'Vertical' },
  { id: 'mirror', label: 'Mirror' },
  { id: 'cascade', label: 'Cascade' },
  { id: 'stack', label: 'Stack' },
];

export const CONCEPTS: readonly { id: Concept; label: string }[] = [
  { id: 'hierarchy', label: 'Hierarchy' },
  { id: 'kerning', label: 'Kerning' },
  { id: 'grid', label: 'Grid' },
  { id: 'contrast', label: 'Contrast' },
  { id: 'pairing', label: 'Pairing' },
  { id: 'micro-typography', label: 'Micro-typography' },
];

export type Specimen = {
  id: string;
  number: string;
  title: string;
  concept: Concept;
  direction: DirectionTag;
  presetId?: string;
  level: Level;
  fontId: string;
  weight: number;
  secondaryFontId?: string;
  secondaryWeight?: number;
  creditName: string;
  creditUrl: string;
  provenance: string;
  why: string;
  surface: 'paper' | 'ink';
  span: '5' | '6' | '7';
  accentMark?: boolean;
  composition: {
    kind:
      | 'scale'
      | 'cascade'
      | 'kerning-pair'
      | 'caps-track'
      | 'columns'
      | 'baseline'
      | 'contrast-glyph'
      | 'slab-reverse'
      | 'pairing-editorial'
      | 'pairing-technical'
      | 'tabular'
      | 'hanging'
      | 'direction-angled'
      | 'direction-radial'
      | 'direction-vertical'
      | 'direction-mirror'
      | 'direction-cascade'
      | 'direction-stack';
    kicker: string;
    headline: string;
    subline?: string;
    body?: string;
    meta?: string;
  };
};

export type ReadingLink = {
  id: string;
  source: 'Typewolf' | 'Fonts In Use';
  title: string;
  url: string;
  note: string;
};

function catalogUrl(fontId: string): string {
  const entry = fonts.find((f) => f.id === fontId);
  if (!entry || !entry.url) {
    throw new Error(`Missing catalog credit URL for "${fontId}".`);
  }
  return entry.url;
}

export const SPECIMENS: readonly Specimen[] = [
  {
    id: 'scale-by-ratio',
    number: '01',
    title: 'Scale by Ratio',
    concept: 'hierarchy',
    direction: 'straight',
    level: 'Beginner',
    fontId: 'Inter',
    weight: 700,
    creditName: 'Typeface: Inter · Google Fonts',
    creditUrl: catalogUrl('Inter'),
    provenance: 'Original Love Typography study · typographic scale ratio',
    why: 'A 3:1 jump between display heading and body copy establishes reading order before a single word is read.',
    surface: 'paper',
    span: '7',
    accentMark: true,
    composition: {
      kind: 'scale',
      kicker: '48 PX / 16 PX · 3:1 RATIO',
      headline: 'Form follows clarity.',
      subline: 'Lead the eye with deliberate size steps rather than decorative dividers.',
      meta: 'Display 700 · Body 400',
    },
  },
  {
    id: 'editorial-cascade',
    number: '02',
    title: 'Editorial Cascade',
    concept: 'hierarchy',
    direction: 'cascade',
    level: 'Intermediate',
    fontId: 'DM Serif Display',
    weight: 400,
    creditName: 'Typeface: DM Serif Display · Google Fonts',
    creditUrl: catalogUrl('DM Serif Display'),
    provenance: 'Original Love Typography study · editorial display hierarchy',
    why: 'Tight 0.96 line-height holds multi-line display type as one unified block above the airy metadata line.',
    surface: 'ink',
    span: '5',
    composition: {
      kind: 'cascade',
      kicker: 'ISSUE 04 · LEAD',
      headline: 'Quiet authority in large serif.',
      body: 'When headlines stack, tighten leading so ascenders and descenders lock together.',
      meta: 'Leading 0.96 · Reversed ground',
    },
  },
  {
    id: 'diagonal-pairings',
    number: '03',
    title: 'Diagonal Pairings',
    concept: 'kerning',
    direction: 'straight',
    level: 'Beginner',
    fontId: 'Playfair Display',
    weight: 700,
    creditName: 'Typeface: Playfair Display · Google Fonts',
    creditUrl: catalogUrl('Playfair Display'),
    provenance: 'Original Love Typography study · optical kerning pairs',
    why: 'Opposing diagonals like A and V leave visual gaps unless optically tucked closer at display sizes.',
    surface: 'ink',
    span: '5',
    accentMark: true,
    composition: {
      kind: 'kerning-pair',
      kicker: 'OPTICAL KERNING · DISPLAY',
      headline: 'AVATAR',
      subline: 'A–V–A negative space balanced',
      meta: 'Optical pair check · 700',
    },
  },
  {
    id: 'all-caps-tracking',
    number: '04',
    title: 'All-Caps Tracking',
    concept: 'kerning',
    direction: 'straight',
    level: 'Intermediate',
    fontId: 'Space Grotesk',
    weight: 700,
    creditName: 'Typeface: Space Grotesk · Google Fonts',
    creditUrl: catalogUrl('Space Grotesk'),
    provenance: 'Original Love Typography study · uppercase tracking',
    why: 'Uppercase letters share uniform height and need positive tracking (+0.14em) so counters breathe.',
    surface: 'paper',
    span: '7',
    composition: {
      kind: 'caps-track',
      kicker: 'TRACKING +0.14 EM',
      headline: 'SWISS EXHIBITION',
      subline: 'Never track lowercase body text wide; reserve open letter-spacing for capitals.',
      meta: 'Uppercase · Open counters',
    },
  },
  {
    id: 'modular-column',
    number: '05',
    title: 'Modular Column',
    concept: 'grid',
    direction: 'straight',
    level: 'Intermediate',
    fontId: 'Work Sans',
    weight: 500,
    creditName: 'Typeface: Work Sans · Google Fonts',
    creditUrl: catalogUrl('Work Sans'),
    provenance: 'Original Love Typography study · modular column grid',
    why: 'Aligning folios, captions, and text blocks to shared vertical axes makes asymmetrical layouts feel calm.',
    surface: 'paper',
    span: '6',
    composition: {
      kind: 'columns',
      kicker: '3-COLUMN MEASURE',
      headline: 'Grid as quiet scaffolding',
      body: 'Shared vertical rails let varied text lengths coexist without visual clutter.',
      meta: 'Col 01 · Col 02 · Col 03',
    },
  },
  {
    id: 'swiss-baseline',
    number: '06',
    title: 'Swiss Baseline',
    concept: 'grid',
    direction: 'straight',
    level: 'Expert',
    fontId: 'Source Sans 3',
    weight: 600,
    creditName: 'Typeface: Source Sans 3 · Google Fonts',
    creditUrl: catalogUrl('Source Sans 3'),
    provenance: 'Original Love Typography study · Swiss baseline grid',
    why: 'Locking headlines and marginalia to multiples of the body line-height creates rhythm across columns.',
    surface: 'ink',
    span: '6',
    accentMark: true,
    composition: {
      kind: 'baseline',
      kicker: '8 PX BASELINE INCREMENTS',
      headline: 'Measure & Rhythm',
      body: '45–75 characters per line keeps the return sweep effortless across long-form reading.',
      meta: 'Baseline grid · 600',
    },
  },
  {
    id: 'thick-and-hairline',
    number: '07',
    title: 'Thick & Hairline',
    concept: 'contrast',
    direction: 'straight',
    level: 'Beginner',
    fontId: 'Playfair Display',
    weight: 400,
    creditName: 'Typeface: Playfair Display · Google Fonts',
    creditUrl: catalogUrl('Playfair Display'),
    provenance: 'Original Love Typography study · high-contrast serif stems',
    why: 'High stroke contrast between vertical stems and razor-thin serifs shines at large sizes on clean paper.',
    surface: 'paper',
    span: '5',
    composition: {
      kind: 'contrast-glyph',
      kicker: 'STROKE MODULATION',
      headline: 'Rg&',
      subline: 'High-contrast serifs command attention in titles; avoid them below 14 px.',
      meta: 'Transitional serif · 400',
    },
  },
  {
    id: 'slab-vs-ink',
    number: '08',
    title: 'Slab vs. Ink',
    concept: 'contrast',
    direction: 'straight',
    level: 'Intermediate',
    fontId: 'Arvo',
    weight: 700,
    creditName: 'Typeface: Arvo · Google Fonts',
    creditUrl: catalogUrl('Arvo'),
    provenance: 'Original Love Typography study · reverse slab contrast',
    why: 'Sturdy, low-contrast slab serifs hold their crisp edges even when reversed in white on deep ink.',
    surface: 'ink',
    span: '7',
    composition: {
      kind: 'slab-reverse',
      kicker: 'REVERSAL LEGIBILITY',
      headline: 'HOLD THE LINE',
      subline: 'Thick, bracketed terminals resist halation on dark grounds.',
      meta: 'Geometric slab · 700',
    },
  },
  {
    id: 'serif-meets-ui',
    number: '09',
    title: 'Serif Meets UI',
    concept: 'pairing',
    direction: 'straight',
    level: 'Beginner',
    fontId: 'Libre Baskerville',
    weight: 700,
    secondaryFontId: 'Inter',
    secondaryWeight: 400,
    creditName: 'Typeface: Libre Baskerville · Google Fonts',
    creditUrl: catalogUrl('Libre Baskerville'),
    provenance: 'Original Love Typography study · editorial serif + sans pairing',
    why: 'Warm editorial serif headings paired with neutral grotesque sans labels separate voice from interface.',
    surface: 'paper',
    span: '7',
    composition: {
      kind: 'pairing-editorial',
      kicker: 'LIBRE BASKERVILLE + INTER',
      headline: 'The Literary Review',
      body: 'Neutral UI sans handles dates, tags, and controls while the serif carries the editorial voice.',
      meta: 'Serif 700 · Sans 400',
    },
  },
  {
    id: 'humanist-and-mono',
    number: '10',
    title: 'Humanist & Mono',
    concept: 'pairing',
    direction: 'straight',
    level: 'Expert',
    fontId: 'Lora',
    weight: 600,
    secondaryFontId: 'IBM Plex Mono',
    secondaryWeight: 400,
    creditName: 'Typeface: Lora · Google Fonts',
    creditUrl: catalogUrl('Lora'),
    provenance: 'Original Love Typography study · prose serif + mono index pairing',
    why: 'Calligraphic serif prose gains precision when paired with a crisp monospaced face for data and notes.',
    surface: 'paper',
    span: '5',
    accentMark: true,
    composition: {
      kind: 'pairing-technical',
      kicker: 'LORA + IBM PLEX MONO',
      headline: 'Field Specimen 09',
      body: 'FIG. 09 — 18.4 MM · INDEX 400',
      meta: 'Warm prose · Technical index',
    },
  },
  {
    id: 'tabular-figures',
    number: '11',
    title: 'Tabular Figures',
    concept: 'micro-typography',
    direction: 'straight',
    level: 'Expert',
    fontId: 'Space Mono',
    weight: 700,
    creditName: 'Typeface: Space Mono · Google Fonts',
    creditUrl: catalogUrl('Space Mono'),
    provenance: 'Original Love Typography study · tabular lining figures',
    why: 'Equal-width numerals keep financial columns, timestamps, and indices vertically aligned without jitter.',
    surface: 'ink',
    span: '6',
    composition: {
      kind: 'tabular',
      kicker: 'TABULAR LINING NUMERALS',
      headline: '01:48.92',
      subline: '02:04.15\n03:19.07',
      meta: 'Fixed-width figures · 700',
    },
  },
  {
    id: 'hanging-quotes',
    number: '12',
    title: 'Hanging Quotes & Dashes',
    concept: 'micro-typography',
    direction: 'straight',
    level: 'Expert',
    fontId: 'Roboto Slab',
    weight: 400,
    creditName: 'Typeface: Roboto Slab · Google Fonts',
    creditUrl: catalogUrl('Roboto Slab'),
    provenance: 'Original Love Typography study · optical margin punctuation',
    why: 'Pulling opening quotation marks into the left margin keeps the vertical edge of the text block optically flush.',
    surface: 'paper',
    span: '6',
    accentMark: true,
    composition: {
      kind: 'hanging',
      kicker: 'OPTICAL MARGIN ALIGNMENT',
      headline: '“Type is a quiet art—until it isn’t.”',
      body: 'Use true em-dashes (—) for breaks and en-dashes (–) for numeric ranges.',
      meta: 'Hanging punctuation · 400',
    },
  },
  {
    id: 'tilted-poster-line', number: '13', title: 'Tilted Poster Line', concept: 'contrast', direction: 'angled', presetId: 'tilted-poster',
    level: 'Intermediate', fontId: 'Space Grotesk', weight: 700, creditName: 'Typeface: Space Grotesk · Google Fonts', creditUrl: catalogUrl('Space Grotesk'),
    provenance: 'Original Love Typography study · inspired by Swiss diagonal poster typography',
    why: 'A controlled rising baseline adds urgency and forward motion while the short phrase stays instantly readable.', surface: 'ink', span: '6', accentMark: true,
    composition: { kind: 'direction-angled', kicker: 'BASELINE / +12°', headline: 'MOVE WITH INTENT', subline: 'A small tilt gives a static headline momentum.', meta: 'Tilted poster · 700' },
  },
  {
    id: 'ring-specimen', number: '14', title: 'Ring Specimen', concept: 'hierarchy', direction: 'radial', presetId: 'ring-specimen',
    level: 'Expert', fontId: 'DM Serif Display', weight: 400, creditName: 'Typeface: DM Serif Display · Google Fonts', creditUrl: catalogUrl('DM Serif Display'),
    provenance: 'Original Love Typography study · inspired by circular seal and emblem lettering',
    why: 'A circular reading path turns the center into a deliberate pause and makes the phrase feel ceremonial.', surface: 'paper', span: '6',
    composition: { kind: 'direction-radial', kicker: 'TYPE ON A CIRCULAR PATH', headline: 'FORM • SPACE • FORM • SPACE', subline: 'A full ring gives the eye a continuous route.', meta: 'Radial · 360° sweep' },
  },
  {
    id: 'vertical-spine', number: '15', title: 'Vertical Spine', concept: 'grid', direction: 'vertical', presetId: 'vertical-spine',
    level: 'Intermediate', fontId: 'Playfair Display', weight: 700, creditName: 'Typeface: Playfair Display · Google Fonts', creditUrl: catalogUrl('Playfair Display'),
    provenance: 'Original Love Typography study · inspired by upright book-spine titling',
    why: 'Upright stacked letters create a narrow vertical axis that reads like a book spine and preserves glyph shape.', surface: 'ink', span: '5', accentMark: true,
    composition: { kind: 'direction-vertical', kicker: 'TOP TO BOTTOM / UPRIGHT GLYPHS', headline: 'TYPE', subline: 'A vertical spine uses the page edge as a strong rail.', meta: 'Vertical · stacked glyphs' },
  },
  {
    id: 'mirror-poem', number: '16', title: 'Mirror Poem', concept: 'contrast', direction: 'mirror', presetId: 'mirror-poem',
    level: 'Expert', fontId: 'Libre Baskerville', weight: 700, creditName: 'Typeface: Libre Baskerville · Google Fonts', creditUrl: catalogUrl('Libre Baskerville'),
    provenance: 'Original Love Typography study · inspired by concrete poetry and symmetric reflections',
    why: 'Reflection makes the center seam visible; the repeated forms turn symmetry into the subject of the line.', surface: 'paper', span: '7',
    composition: { kind: 'direction-mirror', kicker: 'REFLECTION / VERTICAL AXIS', headline: 'ECHO', subline: 'Two halves meet across a measured central seam.', meta: 'Mirror poem · split axis' },
  },
  {
    id: 'diagonal-cascade', number: '17', title: 'Diagonal Cascade', concept: 'hierarchy', direction: 'cascade', presetId: 'diagonal-cascade',
    level: 'Intermediate', fontId: 'Inter', weight: 700, creditName: 'Typeface: Inter · Google Fonts', creditUrl: catalogUrl('Inter'),
    provenance: 'Original Love Typography study · inspired by constructivist stepped display typography',
    why: 'Repeated steps make each word a beat in a descending sequence, adding rhythm without losing the reading order.', surface: 'ink', span: '6', accentMark: true,
    composition: { kind: 'direction-cascade', kicker: 'WORD / STEP / WORD / STEP', headline: 'ONE\nTWO\nTHREE', subline: 'Each line advances along a deliberate diagonal.', meta: 'Cascade · stepped baseline' },
  },
  {
    id: 'side-stack-bill', number: '18', title: 'Side-Stack Bill', concept: 'grid', direction: 'stack', presetId: 'side-stack-bill',
    level: 'Intermediate', fontId: 'Arvo', weight: 700, creditName: 'Typeface: Arvo · Google Fonts', creditUrl: catalogUrl('Arvo'),
    provenance: 'Original Love Typography study · inspired by rotated side-column poster bills',
    why: 'A rotated word column compresses a loud message into a slim strip that can anchor a poster edge.', surface: 'paper', span: '5',
    composition: { kind: 'direction-stack', kicker: 'ROTATED WORDS / SIDE COLUMN', headline: 'LOUD\nTYPE', subline: 'The narrow column keeps the poster field open.', meta: 'Side-stack · rotated column' },
  },
];

export const READING_RAIL: readonly ReadingLink[] = [
  {
    id: 'typewolf-google-fonts',
    source: 'Typewolf',
    title: 'The 40 Best Google Fonts',
    url: 'https://www.typewolf.com/google-fonts',
    note: 'Curated open-source faces evaluated for real editorial and web pairing.',
  },
  {
    id: 'typewolf-inter',
    source: 'Typewolf',
    title: 'Inter Combinations & Specimens',
    url: 'https://www.typewolf.com/inter',
    note: 'Live sites pairing Inter with serifs and monospaced accents.',
  },
  {
    id: 'typewolf-playfair',
    source: 'Typewolf',
    title: 'Playfair Display in Practice',
    url: 'https://www.typewolf.com/playfair-display',
    note: 'Examples of high-contrast display serifs in contemporary layouts.',
  },
  {
    id: 'fontsinuse-editorial',
    source: 'Fonts In Use',
    title: 'Editorial Typography Archive',
    url: 'https://fontsinuse.com/search?terms=editorial',
    note: 'Documented print and digital editorial compositions with full typeface credits.',
  },
  {
    id: 'fontsinuse-specimen',
    source: 'Fonts In Use',
    title: 'Type Specimen Index',
    url: 'https://fontsinuse.com/search?terms=specimen',
    note: 'Historical and modern foundry specimen sheets cataloged by designer and date.',
  },
];
