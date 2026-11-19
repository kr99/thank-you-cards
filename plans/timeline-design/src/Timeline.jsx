import { useEffect, useRef, useState } from 'react';
import * as T from '../timeline.js';
import * as R from '../timeline-rules.js';

export const PX_PER_SEC = 80;
const PX = PX_PER_SEC;
const px = v => `${v * PX}px`;
const NEW_DURATION = 1;

// Pure-fn wiring: pointer seconds -> timeline via timeline.js ops. No geometry rules here.
function applyDrag(d, sec, alt) {
  const { part, id, orig } = d;
  const chip = orig.find(x => x.id === id);
  if (!chip) return orig;
  const targets = [0].concat(orig.filter(x => x.id !== id).flatMap(x => [x.start, x.start + x.duration]));
  const sn = t => (alt ? t : T.snap(t, targets));
  const dt = sec - d.sec0;
  if (part === 'handle-start') return T.dragStartEdge(orig, id, sn(chip.start + dt));
  if (part === 'handle-end') return T.dragEndEdge(orig, id, sn(chip.start + chip.duration + dt));
  const s = chip.start + dt, e = s + chip.duration;
  const ds = sn(s) - s, de = sn(e) - e;
  const shift = ds !== 0 ? ds : de;
  return T.moveStart(orig, id, s + shift);
}

export function Timeline({ timeline, onChange, playhead, playState, loop, onPlay, onPause, onSeek, onLoopChange }) {
  const [draft, setDraft] = useState({});
  const [rebase, setRebase] = useState(null);
  const drag = useRef(null);
  const live = useRef({});
  live.current = { onChange };

  useEffect(() => {
    const move = e => {
      const d = drag.current;
      if (d) live.current.onChange(applyDrag(d, e.clientX / PX, e.altKey));
    };
    const up = () => { drag.current = null; };
    const key = e => {
      if (e.key === 'Escape' && drag.current) {
        live.current.onChange(drag.current.orig);
        drag.current = null;
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('keydown', key);
    };
  }, []);

  const grab = (part, id) => e => { drag.current = { part, id, sec0: e.clientX / PX, orig: timeline }; };
  const clearDraft = id => setDraft(({ [id]: _, ...rest }) => rest);

  const commitStart = (id, raw) => {
    const v = parseFloat(raw);
    clearDraft(id);
    if (Number.isNaN(v)) return;
    try { onChange(T.typeStart(timeline, id, v)); }
    catch (err) { if (err.message === 'needs-rebase') setRebase({ id, start: v }); else throw err; }
  };

  const atCap = timeline.length >= R.MAX_CHIPS;
  const preview = rebase && T.previewRebase(timeline, rebase.id, rebase.start);

  return (
    <div>
      <div data-testid="controls" data-state={playState}>
        <button onClick={onPlay}>play</button>
        <button onClick={onPause}>pause</button>
        <button aria-pressed={loop} onClick={() => onLoopChange(!loop)}>loop</button>
      </div>
      {atCap && <p>max 16 chips</p>}
      <div style={{ position: 'relative' }}>
        <div data-testid="ruler" style={{ height: 16 }}
          onPointerDown={e => onSeek((e.clientX - e.currentTarget.getBoundingClientRect().left) / PX)} />
        <div data-testid="playhead" style={{ position: 'absolute', top: 0, bottom: 0, width: 1, background: 'red', left: `${playhead * PX}px` }} />
        {R.LANES.map(lane => {
          const chips = timeline.filter(x => x.lane === lane);
          return (
            <div key={lane} data-testid={`row-${lane}`} style={{ position: 'relative', minHeight: 40 }}>
              {chips.length === 0 && <span>add a chip</span>}
              {chips.map(c => (
                <div key={c.id} data-testid={`chip-${c.id}`} style={{ position: 'absolute', left: px(c.start), width: px(c.duration) }}>
                  <div data-testid={`handle-start-${c.id}`} onPointerDown={grab('handle-start', c.id)} style={{ cursor: 'ew-resize' }}>|</div>
                  <div data-testid={`bar-${c.id}`} onPointerDown={grab('bar', c.id)}>{c.kind}</div>
                  <div data-testid={`handle-end-${c.id}`} onPointerDown={grab('handle-end', c.id)} style={{ cursor: 'ew-resize' }}>|</div>
                  <input aria-label={`start ${c.id}`} value={draft[c.id] ?? String(c.start)}
                    onChange={e => setDraft(d => ({ ...d, [c.id]: e.target.value }))}
                    onBlur={() => clearDraft(c.id)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') commitStart(c.id, e.currentTarget.value);
                      else if (e.key === 'Escape') clearDraft(c.id);
                    }} />
                </div>
              ))}
              <div data-testid={`pad-${lane}`} style={{ position: 'absolute', left: px(T.endOfStream(timeline, lane)) }}>
                {R.KINDS.map(kind => {
                  const chip = { kind, lane, start: T.endOfStream(timeline, lane), duration: NEW_DURATION };
                  const check = R.canPlace(timeline, chip);
                  return (
                    <button key={kind} disabled={!check.ok} title={check.ok ? undefined : check.reason}
                      onClick={() => onChange(T.add(timeline, chip))}>add {kind}</button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      {rebase && (
        <div role="dialog">
          <p>shift all chips by {preview.shift}s</p>
          <button onClick={() => { onChange(preview.timeline); setRebase(null); }}>confirm</button>
          <button onClick={() => setRebase(null)}>cancel</button>
        </div>
      )}
    </div>
  );
}
