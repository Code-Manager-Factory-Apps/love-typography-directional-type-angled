import React from 'react';
import { DIRECTION_MODES } from './directions.ts';

const LABELS = {
  straight: 'Straight', angled: 'Angled', cascade: 'Cascade', vertical: 'Vertical',
  radial: 'Radial', mirror: 'Mirror', stack: 'Stack', free: 'Free letters',
};

function Range({ label, value, min, max, step = 1, onChange, suffix = '', disabled = false }) {
  return <label className="studio-field"><span>{label}<b>{value}{suffix}</b></span><input type="range" min={min} max={max} step={step} value={value} disabled={disabled} onChange={(event) => onChange(Number(event.target.value))} /></label>;
}

export default function DirectionPanel({ design, onChange, onPatch, selectedGlyphIndex, onResetLetters }) {
  const set = onChange;
  const patch = (values) => onPatch(values);
  return (
    <section className="studio-panel studio-direction-panel" aria-labelledby="direction-heading">
      <div className="studio-panel-heading"><div><p className="kicker">Set the flow</p><h2 id="direction-heading">Direction</h2></div><span className="studio-current-mode">{LABELS[design.direction] || 'Straight'}</span></div>
      <div className="studio-direction-grid" role="group" aria-label="Type direction">
        {DIRECTION_MODES.map((mode) => <button type="button" key={mode} data-direction-btn={mode} aria-pressed={design.direction === mode} onClick={() => set('direction', mode)}>{LABELS[mode]}</button>)}
      </div>
      <div className="studio-panel-fields">
        {design.direction === 'angled' && <Range label="Baseline angle" value={design.angle ?? 0} min={-90} max={90} onChange={(v) => set('angle', v)} suffix="°" />}
        {design.direction === 'cascade' && <>
          <Range label="Step X" value={design.cascadeStepX ?? 28} min={-100} max={100} onChange={(v) => set('cascadeStepX', v)} suffix="px" />
          <Range label="Step Y" value={design.cascadeStepY ?? 36} min={-100} max={100} onChange={(v) => set('cascadeStepY', v)} suffix="px" />
          <Range label="Word angle" value={design.cascadeAngle ?? 0} min={-45} max={45} onChange={(v) => set('cascadeAngle', v)} suffix="°" />
          <label className="studio-field"><span>Step by</span><select value={design.cascadeUnit ?? 'word'} onChange={(e) => set('cascadeUnit', e.target.value)}><option value="word">Word</option><option value="line">Line</option></select></label>
          <label className="studio-field"><span>Travel</span><select value={design.cascadeDir ?? 'down'} onChange={(e) => set('cascadeDir', e.target.value)}><option value="down">Down</option><option value="up">Up</option></select></label>
        </>}
        {design.direction === 'vertical' && <label className="studio-field"><span>Letter setting</span><select value={design.verticalMode ?? 'cjk'} onChange={(e) => set('verticalMode', e.target.value)}><option value="cjk">Upright stack</option><option value="rotated">Rotated line</option></select></label>}
        {design.direction === 'radial' && <>
          <Range label="Radius" value={design.radialRadius ?? 150} min={40} max={300} onChange={(v) => set('radialRadius', v)} suffix="px" />
          <Range label="Start angle" value={design.radialStartAngle ?? -90} min={-180} max={180} onChange={(v) => set('radialStartAngle', v)} suffix="°" />
          <Range label="Arc sweep" value={design.radialSweep ?? 180} min={30} max={360} onChange={(v) => set('radialSweep', v)} suffix="°" />
          <label className="studio-toggle"><input type="checkbox" checked={Boolean(design.radialFlip)} onChange={(e) => set('radialFlip', e.target.checked)} /><span>Flip to inside of arc</span></label>
        </>}
        {design.direction === 'mirror' && <label className="studio-field"><span>Reflection</span><select value={design.mirrorMode ?? 'axis'} onChange={(e) => set('mirrorMode', e.target.value)}><option value="horizontal">Horizontal flip</option><option value="vertical">Vertical flip</option><option value="axis">Split at center axis</option></select></label>}
        {design.direction === 'stack' && <>
          <Range label="Column gap" value={design.stackGap ?? 16} min={0} max={140} onChange={(v) => set('stackGap', v)} suffix="px" />
          <label className="studio-field"><span>Orientation</span><select value={design.stackOrientation ?? 'cw'} onChange={(e) => set('stackOrientation', e.target.value)}><option value="cw">Clockwise (+90°)</option><option value="ccw">Counterclockwise (−90°)</option></select></label>
        </>}
        {design.direction === 'free' && <>
          <p className="studio-hint">Drag a letter to move it. Drag its round handle to rotate. {selectedGlyphIndex != null ? `Letter ${selectedGlyphIndex + 1} selected.` : 'Select a letter on the sheet.'}</p>
          <Range label="Selected letter rotation" value={design.letterOffsets?.[selectedGlyphIndex]?.angle ?? 0} min={-180} max={180} disabled={selectedGlyphIndex == null} onChange={(v) => patch({ letterOffsets: { ...design.letterOffsets, [selectedGlyphIndex]: { ...(design.letterOffsets?.[selectedGlyphIndex] ?? { dx: 0, dy: 0 }), angle: v } } })} suffix="°" />
          <button type="button" className="studio-reset-letters" onClick={onResetLetters}>Reset letters</button>
        </>}
      </div>
      {design.direction === 'angled' && <p className="studio-hint">Drag the blue handle on the sheet to tilt the baseline.</p>}
    </section>
  );
}
