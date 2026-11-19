import { useEffect, useRef, useState } from 'react';
import * as T from '../timeline.js';
import * as R from '../timeline-rules.js';

export const PX_PER_SEC = 80;
const PX = PX_PER_SEC;
const px = v => `${v * PX}px`;
const NEW_DURATION = 1;
const GUTTER = 'pl-28'; // Start field gutter, left of the canvas origin (x=0)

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

// One Track per Effect, first-appearance order on the sorted timeline.
const tracksOf = timeline => [...new Set(timeline.map(x => x.kind))];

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
  // Palette adds land on lane 'm' (see report: Lane 's' unreachable from palette).
  const addChip = kind => {
    const chip = { kind, lane: 'm', start: T.endOfStream(timeline), duration: NEW_DURATION };
    onChange(T.add(timeline, chip));
  };

  return (
    <div className="flex flex-col gap-3 p-4 font-sans text-sm text-slate-800">
      <div data-testid="controls" data-state={playState} className="flex items-center gap-2">
        <button className="rounded bg-slate-800 px-3 py-1 text-white" onClick={onPlay}>play</button>
        <button className="rounded bg-slate-200 px-3 py-1" onClick={onPause}>pause</button>
        <button className={`rounded px-3 py-1 ${loop ? 'bg-amber-400' : 'bg-slate-200'}`} aria-pressed={loop} onClick={() => onLoopChange(!loop)}>loop</button>
        {atCap && <p className="ml-3 text-rose-600">max 16 chips</p>}
      </div>

      <div data-testid="palette" className="flex flex-wrap gap-1">
        {R.KINDS.map(kind => {
          const check = R.canPlace(timeline, { kind, lane: 'm', start: T.endOfStream(timeline), duration: NEW_DURATION });
          return (
            <button key={kind} className="rounded border border-slate-300 px-2 py-0.5 disabled:opacity-40"
              disabled={!check.ok} title={check.ok ? undefined : check.reason} onClick={() => addChip(kind)}>
              add {kind}
            </button>
          );
        })}
      </div>

      <div className={`relative overflow-x-auto ${GUTTER}`}>
        <div className="relative">
          <div data-testid="ruler" className="h-5 cursor-pointer border-b border-slate-300"
            style={{ backgroundImage: 'linear-gradient(to right, #94a3b8 1px, transparent 1px)', backgroundSize: `${PX}px 100%` }}
            onPointerDown={e => onSeek((e.clientX - e.currentTarget.getBoundingClientRect().left) / PX)} />
          <div data-testid="playhead" className="pointer-events-none absolute inset-y-0 w-px bg-red-500"
            style={{ left: px(playhead) }} />

          {timeline.length === 0 && <p className="py-4 text-slate-500">add a chip</p>}

          {tracksOf(timeline).map(kind => {
            const chips = timeline.filter(x => x.kind === kind);
            return (
              <div key={kind} data-testid={`track-${kind}`} className="relative my-1 h-14">
                {chips.map(c => (
                  <div key={c.id} className={`absolute -left-28 flex items-center ${c.lane === 'm' ? 'top-1' : 'top-7'}`}>
                    <input data-testid={`start-${c.id}`} aria-label={`start ${c.id}`}
                      className="w-20 rounded border border-slate-300 px-1 text-right"
                      value={draft[c.id] ?? String(c.start)}
                      onChange={e => setDraft(d => ({ ...d, [c.id]: e.target.value }))}
                      onBlur={() => clearDraft(c.id)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') commitStart(c.id, e.currentTarget.value);
                        else if (e.key === 'Escape') clearDraft(c.id);
                      }} />
                  </div>
                ))}
                <div data-testid={`slider-${kind}`} className="relative h-full rounded bg-slate-100">
                  {chips.map(c => (
                    <div key={c.id} data-testid={`chip-${c.id}`} title={`${c.kind} ${c.lane}`}
                      className={`absolute flex h-5 items-center rounded bg-sky-500 text-white ${c.lane === 'm' ? 'top-1' : 'top-7'}`}
                      style={{ left: px(c.start), width: px(c.duration) }}>
                      <div data-testid={`handle-start-${c.id}`} onPointerDown={grab('handle-start', c.id)}
                        className="h-full w-2 cursor-ew-resize bg-sky-700" />
                      <div data-testid={`bar-${c.id}`} onPointerDown={grab('bar', c.id)}
                        className="h-full flex-1 cursor-grab truncate px-1 leading-5">{c.kind}</div>
                      <div data-testid={`handle-end-${c.id}`} onPointerDown={grab('handle-end', c.id)}
                        className="h-full w-2 cursor-ew-resize bg-sky-700" />
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          <div data-testid="append-zone" className="pointer-events-none absolute inset-y-0 w-16 border-l border-dashed border-slate-400"
            style={{ left: px(T.cardTotal(timeline)) }} />
        </div>
      </div>

      {rebase && (
        <div role="dialog" className="rounded border border-amber-400 bg-amber-50 p-3">
          <p>shift all later by {preview.shift}s</p>
          <div className="mt-2 flex gap-2">
            <button className="rounded bg-slate-800 px-3 py-1 text-white" onClick={() => { onChange(preview.timeline); setRebase(null); }}>confirm</button>
            <button className="rounded bg-slate-200 px-3 py-1" onClick={() => setRebase(null)}>cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}
