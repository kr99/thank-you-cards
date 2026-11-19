import { useEffect, useRef, useState } from 'react';
import * as T from '../timeline.js';
import * as R from '../timeline-rules.js';

export const PX_PER_SEC = 80;
const PX = PX_PER_SEC;
const px = v => `${v * PX}px`;
const NEW_DURATION = 1;
const DND_TYPE = 'text/plain';
const LANE_NAME = { m: 'Message', s: 'Sub-message' };
const NOTICE_MS = 3000;
// Effect being dragged from a palette. Cross-Lane drags need it on dragover, where dataTransfer data is unreadable.
let draggedKind = null;
const rejectText = (kind, reason) => (reason === 'one-per-kind'
  ? `${kind[0].toUpperCase()}${kind.slice(1)} already in this lane`
  : `${kind} can't go here (${reason})`);

// One Track per Effect, first-appearance order on the sorted lane timeline.
const tracksOf = timeline => [...new Set(timeline.map(x => x.kind))];

/**
 * One Lane = one timeline. `timeline` = this Lane's chips; `allChips` = every Lane's chips (MAX_CHIPS is a total).
 * Pointer math lives in timeline.js (dragChip); this component wires events and markup only.
 */
export function Timeline({ lane, timeline, allChips = timeline, onChange, playhead, playState, loop,
  onPlay, onPause, onSeek, onLoopChange, showTransport = true }) {
  const [draft, setDraft] = useState({});
  const [rebase, setRebase] = useState(null);
  const [snapId, setSnapId] = useState(null);
  const [invalidKind, setInvalidKind] = useState(null); // Track hovered by a drag it would reject
  const [notice, setNotice] = useState(null);           // inline message after a rejected drop
  const drag = useRef(null);
  const live = useRef({});
  live.current = { onChange };

  useEffect(() => {
    const move = e => {
      const d = drag.current;
      if (!d) return;
      const r = T.dragChip(d.orig, d.id, d.part, e.clientX / PX, d.sec0, e.altKey);
      setSnapId(r.snapped ? d.id : null);
      live.current.onChange(r.timeline);
    };
    const up = () => { drag.current = null; setSnapId(null); };
    const key = e => {
      if (e.key === 'Escape' && drag.current) {
        live.current.onChange(drag.current.orig);
        drag.current = null;
        setSnapId(null);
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

  // Single add path for palette clicks and palette drag-ins. Lane is this component's lane only.
  const checkDrop = (kind, start) => (Number.isNaN(start)
    ? { ok: false, reason: 'bad-start' }
    : R.canPlace(allChips, { kind, lane, start, duration: NEW_DURATION }));
  const insertKind = (kind, start) => {
    if (!checkDrop(kind, start).ok) return false;
    onChange(T.add(timeline, { kind, lane, start, duration: NEW_DURATION }));
    return true;
  };
  const endStart = () => T.endOfStream(timeline);
  const localX = e => (e.clientX - e.currentTarget.getBoundingClientRect().left) / PX;
  const dropKind = start => e => {
    e.preventDefault();
    const kind = e.dataTransfer.getData(DND_TYPE);
    draggedKind = null;
    setInvalidKind(null);
    if (!R.KINDS.includes(kind)) return;
    const at = start(e);
    if (!insertKind(kind, at)) setNotice(rejectText(kind, checkDrop(kind, at).reason));
  };
  // Refuse (no preventDefault = no-drop cursor) and mark the Track when the dragged Effect cannot land here.
  const trackDragOver = kind => e => {
    const ok = draggedKind === null || checkDrop(draggedKind, localX(e)).ok;
    if (ok) e.preventDefault();
    setInvalidKind(ok ? null : kind);
  };
  const trackDragLeave = kind => () => setInvalidKind(k => (k === kind ? null : k));
  const allowDrop = e => e.preventDefault();
  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(t);
  }, [notice]);

  const atCap = allChips.length >= R.MAX_CHIPS;
  const preview = rebase && T.previewRebase(timeline, rebase.id, rebase.start);

  return (
    <section data-testid={`timeline-${lane}`} className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-white p-4 font-sans text-sm text-slate-800 shadow-sm">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{LANE_NAME[lane]}</h3>

      {showTransport && (
        <div data-testid="controls" data-state={playState} className="flex items-center gap-2">
          <button className="rounded-md bg-slate-800 px-3 py-1 text-white hover:bg-slate-700" onClick={onPlay}>play</button>
          <button className="rounded-md bg-slate-200 px-3 py-1 hover:bg-slate-300" onClick={onPause}>pause</button>
          <button className={`rounded-md px-3 py-1 ${loop ? 'bg-amber-400' : 'bg-slate-200 hover:bg-slate-300'}`} aria-pressed={loop} onClick={() => onLoopChange(!loop)}>loop</button>
        </div>
      )}
      {atCap && <p className="text-xs text-rose-600">max 16 chips</p>}

      <div data-testid="palette" className="flex flex-wrap gap-1">
        {R.KINDS.map(kind => {
          const check = R.canPlace(allChips, { kind, lane, start: endStart(), duration: NEW_DURATION });
          return (
            <button key={kind} data-testid={`palette-btn-${kind}`} draggable={check.ok}
              onDragStart={e => { draggedKind = kind; e.dataTransfer.setData(DND_TYPE, kind); }}
              onDragEnd={() => { draggedKind = null; }}
              className="rounded-full border border-slate-300 bg-slate-50 px-2 py-0.5 text-xs hover:border-sky-400 disabled:opacity-40"
              disabled={!check.ok} title={check.ok ? undefined : check.reason} onClick={() => insertKind(kind, endStart())}>
              add {kind}
            </button>
          );
        })}
      </div>
      {notice && <p role="status" className="text-xs text-rose-600">{notice}</p>}

      <div className="relative overflow-x-auto pl-28">
        <div className="relative min-w-full">
          <div data-testid="ruler" className="h-5 cursor-pointer border-b border-slate-300"
            style={{ backgroundImage: 'linear-gradient(to right, #94a3b8 1px, transparent 1px)', backgroundSize: `${PX}px 100%` }}
            onPointerDown={e => onSeek(localX(e))} />
          <div data-testid="playhead" className="pointer-events-none absolute inset-y-0 w-px bg-red-500"
            style={{ left: px(playhead) }} />

          {timeline.length === 0 && <p className="py-4 text-slate-500">add a chip</p>}

          {tracksOf(timeline).map(kind => {
            const chips = timeline.filter(x => x.kind === kind);
            return (
              <div key={kind} data-testid={`track-${kind}`} data-invalid={invalidKind === kind ? 'true' : undefined}
                className={`relative my-1 min-h-10 ${invalidKind === kind ? 'cursor-no-drop rounded-md ring-1 ring-rose-400 bg-rose-50/60' : ''}`}
                onDragOver={trackDragOver(kind)} onDragLeave={trackDragLeave(kind)} onDrop={dropKind(e => localX(e))}>
                <div className="absolute -left-28 top-0 flex flex-col gap-0.5">
                  {chips.map(c => (
                    <input key={c.id} data-testid={`start-${c.id}`} aria-label={`start ${c.id}`}
                      className="w-20 rounded border border-slate-300 px-1 text-right text-xs"
                      value={draft[c.id] ?? String(c.start)}
                      onChange={e => setDraft(d => ({ ...d, [c.id]: e.target.value }))}
                      onBlur={() => clearDraft(c.id)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') commitStart(c.id, e.currentTarget.value);
                        else if (e.key === 'Escape') clearDraft(c.id);
                      }} />
                  ))}
                </div>
                <div data-testid={`slider-${kind}`} className="relative h-10 rounded-md bg-slate-100">
                  {chips.map(c => (
                    <div key={c.id} data-testid={`chip-${c.id}`} title={c.kind}
                      data-snapped={snapId === c.id ? 'true' : undefined}
                      className={`absolute top-1.5 flex h-7 items-center overflow-hidden rounded-md bg-sky-500 text-white shadow ${snapId === c.id ? 'ring-2 ring-amber-300' : ''}`}
                      style={{ left: px(c.start), width: px(c.duration) }}>
                      <div data-testid={`handle-start-${c.id}`} onPointerDown={grab('handle-start', c.id)}
                        className="h-full w-2 cursor-ew-resize bg-sky-700/70" />
                      <div data-testid={`bar-${c.id}`} onPointerDown={grab('bar', c.id)}
                        className="h-full flex-1 cursor-grab truncate px-2 leading-7">{c.kind}</div>
                      <div data-testid={`handle-end-${c.id}`} onPointerDown={grab('handle-end', c.id)}
                        className="h-full w-2 cursor-ew-resize bg-sky-700/70" />
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          <div data-testid="append-zone" onDragOver={allowDrop} onDrop={dropKind(endStart)}
            className="absolute inset-y-0 w-16 border-l border-dashed border-slate-400 bg-slate-50/60"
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
    </section>
  );
}
