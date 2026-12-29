import { chooseLevel } from '../../shared/levels.js';
import React from 'react';
import { LEVELS, isComplete, streak, useProgress } from '../../shared/storage.ts';
import './home.css';

const directionalShowcases = [
  {
    id: 'tilted-poster',
    number: '01',
    direction: 'ANGLED',
    title: 'Tilted poster line',
    spec: 'Baseline −14° · Warm block',
    href: '#practise/preset:tilted-poster',
  },
  {
    id: 'ring-specimen',
    number: '02',
    direction: 'RADIAL',
    title: 'Ring specimen',
    spec: '360° circular path · Ink',
    href: '#practise/preset:ring-specimen',
  },
  {
    id: 'diagonal-cascade',
    number: '03',
    direction: 'CASCADE',
    title: 'Diagonal cascade',
    spec: 'Stepped climb · Rule bar',
    href: '#practise/preset:diagonal-cascade',
  },
];

const destinations = [
  { number: '01', name: 'Learn', href: '#learn', eyebrow: 'A short course in seeing', detail: 'Anatomy, rhythm, hierarchy' },
  { number: '02', name: 'Practise', href: '#practise', eyebrow: 'Set type in any direction', detail: 'Angled, radial, vertical, cascade' },
  { number: '03', name: 'Research', href: '#research', eyebrow: 'A wall of good decisions', detail: 'Directional specimens, closely read' },
];

export default function Home() {
  const progress = useProgress();
  const [error, setError] = React.useState('');
  const completed = Object.values(progress.results).filter(isComplete).length;
  const currentStreak = streak(progress);

  return (
    <section id="home" aria-labelledby="home-title">
      <div className="home-hero">
        <div className="home-headline">
          <p className="kicker">Directional type studio · No. 001</p>
          <h1 id="home-title">Love<br />Typography<span className="home-period">.</span></h1>
          <p className="home-deck">Typography: learn, practise, research.</p>
        </div>
        <div className="home-specimen" aria-label="Aa letterform specimen with baseline and x-height marks">
          <div className="home-specimen-label"><span>Type study</span><span>01 / 09</span></div>
          <div className="home-aa" aria-hidden="true">Aa</div>
          <div className="home-measure" aria-hidden="true"><i /><i /></div>
          <div className="home-specimen-foot"><span>Lowercase / capitals</span><span>Baseline · x-height</span></div>
        </div>
      </div>

      <section className="home-directions" aria-labelledby="home-directions-title">
        <div className="home-directions-head">
          <div>
            <p className="kicker">Directional compositions</p>
            <h2 id="home-directions-title">Type that moves off the horizontal.</h2>
          </div>
          <a className="home-directions-all" href="#practise">Open Studio <span aria-hidden="true">↗</span></a>
        </div>
        <div className="home-direction-grid">
          {directionalShowcases.map((item) => (
            <a className={`home-direction-card home-direction-${item.id}`} href={item.href} key={item.id}>
              <div className="home-direction-top">
                <span>{item.number} / {item.direction}</span>
                <span aria-hidden="true">↗</span>
              </div>
              <div className={`home-dir-stage home-dir-stage-${item.id}`} aria-hidden="true">
                {item.id === 'tilted-poster' && (
                  <>
                    <span className="home-angled-block" />
                    <span className="home-angled-line">
                      MAKE IT MATTER
                      <i className="home-angled-rule" />
                    </span>
                  </>
                )}
                {item.id === 'ring-specimen' && (
                  <svg className="home-ring-svg" viewBox="0 0 220 220">
                    <defs>
                      <path
                        id="home-radial-ring-path"
                        d="M 110,110 m -74,0 a 74,74 0 1,1 148,0 a 74,74 0 1,1 -148,0"
                      />
                    </defs>
                    <circle className="home-ring-outer" cx="110" cy="110" r="92" />
                    <circle className="home-ring-inner" cx="110" cy="110" r="48" />
                    <text className="home-ring-text">
                      <textPath href="#home-radial-ring-path" startOffset="2%">
                        TYPE IN EVERY DIRECTION •
                      </textPath>
                    </text>
                    <text className="home-ring-center" x="110" y="114" textAnchor="middle">360°</text>
                  </svg>
                )}
                {item.id === 'diagonal-cascade' && (
                  <div className="home-cascade-stack">
                    <span className="home-cascade-step home-cascade-step-3">MOTION</span>
                    <span className="home-cascade-step home-cascade-step-2">IN</span>
                    <span className="home-cascade-step home-cascade-step-1">LOVE</span>
                    <span className="home-cascade-rule" />
                  </div>
                )}
              </div>
              <div className="home-direction-foot">
                <span className="home-direction-title">{item.title}</span>
                <span className="home-direction-spec">{item.spec}</span>
              </div>
            </a>
          ))}
        </div>
      </section>

      <div className="home-prints" aria-label="Explore Love Typography">
        {destinations.map((item) => (
          <a className={`home-print home-print-${item.name.toLowerCase()}`} href={item.href} key={item.name}>
            <div className="home-print-top"><span>{item.number} / 03</span><span aria-hidden="true">↗</span></div>
            <div className="home-print-art" aria-hidden="true">
              {item.name === 'Learn' && <><span className="home-hg">Hg</span><span className="home-art-note">x-height<br />&nbsp;↗</span><span className="home-art-rule" /></>}
              {item.name === 'Practise' && <><span className="home-av">AV</span><span className="home-caret home-caret-left">⌃</span><span className="home-caret home-caret-right">⌃</span><span className="home-track-rule" /></>}
              {item.name === 'Research' && <><span className="home-number-stack">012<br />345<br />678</span><span className="home-contrast">oldstyle<br />/ lining</span></>}
            </div>
            <div className="home-print-caption"><span className="home-print-title">{item.name}</span><span>{item.eyebrow}</span></div>
            <p>{item.detail}</p>
          </a>
        ))}
      </div>

      <div className="home-practice-row">
        <div className="home-level">
          <div><p className="kicker">Choose your pace</p><p className="home-level-copy">Your level shapes the lessons you see.</p>{error && <p role="alert">{error}</p>}</div>
          <div className="home-level-switch" role="group" aria-label="Learning level">
            {LEVELS.map((level) => <button key={level} type="button" aria-pressed={progress.level === level} onClick={() => chooseLevel(level, setError)}>{level}</button>)}
          </div>
        </div>
        <a className="home-progress" href="#profile" aria-label={`Your archive: ${completed} lessons completed, ${currentStreak} day streak`}>
          <span className="kicker">Your practice / <span aria-hidden="true">↗</span></span>
          <span className="home-progress-numbers"><b>{String(completed).padStart(2, '0')}</b><em>lessons<br />completed</em><b>{String(currentStreak).padStart(2, '0')}</b><em>day<br />streak</em></span>
          <span className="home-progress-foot">Open your archive <span aria-hidden="true">→</span></span>
        </a>
      </div>
    </section>
  );
}
