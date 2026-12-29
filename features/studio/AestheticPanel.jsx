import React from 'react';
import { ACCENT_ELEMENTS, BACKGROUND_SWATCHES, FRAME_GUIDE_MODES, INK_SWATCHES } from './directions.ts';
import { STUDIO_PRESETS } from './presets.ts';

const frameNames = { none: 'Off', margins: 'Margins', crop: 'Crop marks', all: 'Margins + crop' };
const accentNames = { none: 'None', underline: 'Underline', 'rule-bar': 'Rule bar', circle: 'Circle', 'hairline-frame': 'Hairline frame', 'color-block': 'Color block' };
export default function AestheticPanel({ design, onChange, onPatch, onApplyPreset, activePresetId }) {
  const chooseBackground = (id) => {
    const ink = (design.color ?? '#151513').toLowerCase();
    if (id === 'ink' && ink === '#151513') { onPatch({ background: id, color: '#f6f5ef' }); return; }
    if ((id === 'paper' || id === 'sand') && ink === '#f6f5ef') { onPatch({ background: id, color: '#151513' }); return; }
    onChange('background', id);
  };
  return (
    <section className="studio-panel studio-aesthetic-panel" aria-labelledby="aesthetic-heading">
      <div className="studio-panel-heading"><div><p className="kicker">Finish the sheet</p><h2 id="aesthetic-heading">Aesthetic</h2></div></div>
      <div className="studio-presets" aria-label="Composition presets">
        {STUDIO_PRESETS.map((preset) => <button type="button" key={preset.id} data-preset-id={preset.id} aria-pressed={activePresetId === preset.id} title={preset.summary} onClick={() => onApplyPreset(preset)}><span>{preset.name}</span><small>{preset.tag}</small></button>)}
      </div>
      <div className="studio-panel-fields">
        <fieldset className="studio-swatch-set"><legend>Paper</legend><div className="studio-swatches">{BACKGROUND_SWATCHES.map((swatch) => <button type="button" key={swatch.id} data-bg-swatch={swatch.id} aria-label={`Background: ${swatch.id}`} aria-pressed={(design.background ?? 'paper') === swatch.id} title={swatch.id} style={{ '--swatch': swatch.color ?? 'linear-gradient(135deg,#fff 45%,#ccc 46%,#ccc 54%,#fff 55%)' }} onClick={() => chooseBackground(swatch.id)}><span>{swatch.id === 'transparent' ? '◩' : ''}</span></button>)}</div></fieldset>
        <fieldset className="studio-swatch-set"><legend>Ink</legend><div className="studio-swatches">{INK_SWATCHES.map((color) => <button type="button" key={color} aria-label={`Ink ${color}`} aria-pressed={(design.color ?? '#151513') === color} style={{ '--swatch': color }} onClick={() => onChange('color', color)} />)}</div></fieldset>
        <label className="studio-field"><span>Frame guides</span><select value={design.frameGuides ?? 'none'} onChange={(e) => onChange('frameGuides', e.target.value)}>{FRAME_GUIDE_MODES.map((mode) => <option key={mode} value={mode}>{frameNames[mode]}</option>)}</select></label>
        <label className="studio-field"><span>Accent mark</span><select value={design.accentElement ?? 'none'} onChange={(e) => onChange('accentElement', e.target.value)}>{ACCENT_ELEMENTS.map((accent) => <option key={accent} value={accent}>{accentNames[accent]}</option>)}</select></label>
        <label className="studio-field studio-artboard-range"><span>Artboard rotation<b>{design.artboardAngle ?? 0}°</b></span><input type="range" min="-15" max="15" value={design.artboardAngle ?? 0} onChange={(e) => onChange('artboardAngle', Number(e.target.value))} /></label>
      </div>
    </section>
  );
}
