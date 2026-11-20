/* User requirements (timeline session, 2026-11-19). Behavior through the Timeline component and the exported KINDS/canPlace/revealAt.
   Naming: user "slidingRows" = Effect kind 'slidingLanes'; user "revealMsg" = kind 'revealMsg2'.
   Ordering rules (source):
     R-A  slidingLanes and tightSpacing must END at or before revealAt (earliest revealMsg2/decode start, card-wide):
          docs/adr/0005-reveal-blocks-position-changing-chips.md; plans/timeline-design/timeline-rules.js:13,17.
     R-B  one-per-kind per Lane (ADR 0002; timeline-rules.js:9-10, 38-42). CONFLICTS with the repeatable-slidingLanes request below.
   Gap: the user's example "tightSpacing always comes after reveal" contradicts R-A (ADR 0005 says tightSpacing ends before reveal). Not encoded here. */
import { describe, it, expect, vi } from 'vitest';
import { useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Timeline as Tl, PX_PER_SEC as PX } from './src/Timeline.jsx';
import * as R from './timeline-rules.js';

const c = (id, kind, lane, start, duration) => ({ id, kind, lane, start, duration });
const noop = () => {};
const POSITION_CHANGING = ['slidingLanes', 'tightSpacing']; // R-A, copied from ADR 0005 (not from timeline-rules.js)

function Harness({ initial, spy }) {
  const [tl, setTl] = useState(initial);
  return <Tl lane="m" timeline={tl} onChange={n => { spy(n); setTl(n); }} playhead={0} playState="stopped" loop={false}
    onPlay={noop} onPause={noop} onSeek={noop} onLoopChange={noop} />;
}
function setup(initial) {
  const spy = vi.fn();
  render(<Harness initial={initial} spy={spy} />);
  return { spy, last: () => spy.mock.calls.at(-1)[0] };
}
const dragBar = (id, fromSec, toSec) => {
  fireEvent.pointerDown(screen.getByTestId(`bar-${id}`), { clientX: fromSec * PX });
  fireEvent.pointerMove(window, { clientX: toSec * PX });
  fireEvent.pointerUp(window, { clientX: toSec * PX });
};
// Palette drag-in onto an existing Track at x seconds. Data is set directly so disabled palette buttons do not matter.
const dropOnTrack = (kind, trackKind, sec) => {
  const store = {};
  const d = { setData: (k, v) => { store[k] = v; }, getData: k => store[k], effectAllowed: '', dropEffect: '' };
  d.setData('text/plain', kind);
  const evt = Object.assign(new Event('drop', { bubbles: true, cancelable: true }), { dataTransfer: d, clientX: sec * PX });
  fireEvent(screen.getByTestId(`track-${trackKind}`), evt);
};
// R-A as an invariant over a timeline: every position-changing chip ends at or before the reveal point.
const expectRevealOrder = tl => {
  const reveal = R.revealAt(tl);
  if (reveal === null) return;
  tl.filter(x => POSITION_CHANGING.includes(x.kind))
    .forEach(x => expect(x.start + x.duration, `${x.kind} ${x.id} ends after reveal ${reveal}`).toBeLessThanOrEqual(reveal));
};

describe('parallax is removed', () => {
  it('is not a palette Effect and the model refuses it as a kind', () => {
    setup([]);
    expect(screen.queryByTestId('palette-btn-parallaxShift')).toBeNull();
    expect(R.KINDS).not.toContain('parallaxShift');
    expect(R.canPlace([], { kind: 'parallaxShift', lane: 'm', start: 0, duration: 1 })).toEqual({ ok: false, reason: 'bad-kind' });
  });
});

describe('revealMsg chip can be dragged left', () => {
  it('drag bar left moves the chip earlier, past the slidingLanes end', () => {
    const { last } = setup([c('aaaaa', 'slidingLanes', 'm', 1, 2), c('rrrrr', 'revealMsg2', 'm', 5, 1)]);
    dragBar('rrrrr', 5.5, 4.5);
    expect(last().find(x => x.id === 'rrrrr').start).toBeCloseTo(4, 5);
  });
});

describe('slidingLanes can be added more than once', () => {
  // Conflicts with R-B (one-per-kind per Lane, ADR 0002). Written as the user asked; expected RED until R-B is changed.
  it('palette add twice creates two slidingLanes chips in the Lane', () => {
    const { last } = setup([]);
    fireEvent.click(screen.getByRole('button', { name: 'add slidingLanes' }));
    expect(screen.getByRole('button', { name: 'add slidingLanes' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'add slidingLanes' }));
    expect(last().filter(x => x.kind === 'slidingLanes')).toHaveLength(2);
  });
  it('drop-in adds a second slidingLanes chip to its Track', () => {
    const { last } = setup([c('aaaaa', 'slidingLanes', 'm', 0, 1)]);
    dropOnTrack('slidingLanes', 'slidingLanes', 3);
    expect(last().filter(x => x.kind === 'slidingLanes')).toHaveLength(2);
  });
});

describe('ordering: position-changing Effects end at or before the reveal (R-A)', () => {
  it('palette drop-in of tightSpacing after the reveal is refused and the order holds', () => {
    const { spy } = setup([c('rrrrr', 'revealMsg2', 'm', 2, 1)]);
    dropOnTrack('tightSpacing', 'revealMsg2', 3);
    expect(spy).not.toHaveBeenCalled();
    expectRevealOrder([c('rrrrr', 'revealMsg2', 'm', 2, 1)]);
  });
  it('palette drop-in of slidingLanes before the reveal is accepted and the order holds', () => {
    const { last } = setup([c('rrrrr', 'revealMsg2', 'm', 4, 1)]);
    dropOnTrack('slidingLanes', 'revealMsg2', 0);
    expect(last().some(x => x.kind === 'slidingLanes')).toBe(true);
    expectRevealOrder(last());
  });
  it('dragging slidingLanes past the reveal clamps it so it ends at the reveal', () => {
    const { last } = setup([c('aaaaa', 'slidingLanes', 'm', 0, 1), c('rrrrr', 'revealMsg2', 'm', 3, 1)]);
    dragBar('aaaaa', 0.5, 3.5);
    expectRevealOrder(last());
  });
  it('dragging tightSpacing past the reveal clamps it so it ends at the reveal', () => {
    const { last } = setup([c('ttttt', 'tightSpacing', 'm', 0, 1), c('rrrrr', 'revealMsg2', 'm', 3, 1)]);
    dragBar('ttttt', 0.5, 2.5);
    expectRevealOrder(last());
  });
});
