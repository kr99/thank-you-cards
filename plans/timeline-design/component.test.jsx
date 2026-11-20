/* Timeline component tests (vitest + RTL + happy-dom). LOCKED once committed.
   Contract (component thin; pointer math = pure fns in timeline.js / timeline-rules.js):
   import { Timeline, PX_PER_SEC } from './src/Timeline.jsx'   // fixed scale, no zoom; lane rows start at x=0
   <Timeline timeline onChange(tl) playhead playState('stopped'|'playing'|'paused'|'ended'|'hold') loop
             onPlay onPause onSeek(t) onLoopChange(bool) />   // controlled; onChange fires live during drags
   Round 6: each Lane is its own timeline. <Timeline lane="m"|"s" timeline={laneChips} .../> renders root testid timeline-<lane>;
     its ruler, playhead, palette, append-zone are scoped to that root. One Track per Effect per Lane; several Chips of one Effect sit in sequence on it.
     Palette add creates a Chip with lane = props.lane and calls onChange with that Lane's chips only.
     Drop-in: a palette button dragged onto a Track or the append-zone of a Lane adds a Chip on that Lane (testid palette-btn-<kind>, drag start via dragStart event).
   testids: track-<kind> (one row per Effect on the timeline), start-<id> (Start field, left of the row, aligned),
     slider-<kind> (slider track inside the row), chip-<id> (left/width px = start/duration*PX, inside its slider),
     bar-<id> (move grab), handle-start-<id>, handle-end-<id> (inside chip), ruler, playhead (left = playhead*PX),
     controls (data-state=playState), palette (+Effect buttons, one per KINDS entry, max 16 chips),
     append-zone (left = cardTotal*PX, right of everything; drop target "after").
   labels: input "start <id>" (same node as start-<id>); buttons "play", "pause", "loop" (aria-pressed), "add <kind>" in palette
     (title=reason when disabled), dialog (rebase) with "confirm" / "cancel"; empty prompt /add a chip/i; cap message /max 16 chips/i.
   Pointer events: pointerdown on handle/bar, pointermove + pointerup on window; clientX / PX_PER_SEC = seconds; altKey = no snap; Escape = revert. */
import { describe, it, expect, vi } from 'vitest';
import { useState } from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { Timeline as Tl, PX_PER_SEC as PX } from './src/Timeline.jsx';
import * as T from './timeline.js';
import * as R from './timeline-rules.js';

const c = (id, kind, lane, start, duration) => ({ id, kind, lane, start, duration });
const noop = () => {};

function Harness({ initial, spy, lane = 'm', ...rest }) {
  const [tl, setTl] = useState(initial);
  return <Tl lane={lane} timeline={tl} onChange={n => { spy(n); setTl(n); }} playhead={0} playState="stopped" loop={false}
    onPlay={noop} onPause={noop} onSeek={noop} onLoopChange={noop} {...rest} />;
}
function setup(initial, rest = {}) {
  const spy = vi.fn();
  render(<Harness initial={initial} spy={spy} {...rest} />);
  return { spy, last: () => spy.mock.calls.at(-1)[0], chip: id => screen.getByTestId('chip-' + id) };
}
const drag = (part, id, from, to, mods = {}) => {
  fireEvent.pointerDown(screen.getByTestId(`${part}-${id}`), { clientX: from * PX });
  fireEvent.pointerMove(window, { clientX: to * PX, ...mods });
  fireEvent.pointerUp(window, { clientX: to * PX, ...mods });
};
const byId = (tl, id) => tl.find(x => x.id === id);
// 16 chips, one Effect (lettersRotate is REPEATABLE): one Track holding 16 Chips in sequence.
const full = () => Array.from({ length: 16 }, (_, i) => c('id' + String(i).padStart(3, '0'), 'lettersRotate', 'm', i, 1));

describe('Timeline rows', () => {
  it('render 0 chips / empty-row prompt', () => {
    setup([]);
    expect(screen.getAllByText(/add a chip/i).length).toBeGreaterThan(0);
    expect(screen.queryByTestId(/^chip-/)).toBeNull();
  });
  it('render chip / start field + bar on its Track slider', () => {
    setup([c('aaaaa', 'blurBg', 'm', 2, 3)]);
    const slider = within(screen.getByTestId('track-blurBg')).getByTestId('slider-blurBg');
    const chip = within(slider).getByTestId('chip-aaaaa');
    expect(chip.style.left).toBe(2 * PX + 'px');
    expect(chip.style.width).toBe(3 * PX + 'px');
    expect(screen.getByLabelText('start aaaaa').value).toBe('2');
    expect(screen.getByTestId('start-aaaaa')).toBeInTheDocument();
    expect(screen.getByTestId('bar-aaaaa')).toBeInTheDocument();
  });
  it('Append zone / drop target after the latest end of its own Lane', () => {
    setup([c('aaaaa', 'blurBg', 'm', 1, 2), c('ccccc', 'fade', 'm', 0, 1)]);
    expect(screen.getByTestId('append-zone').style.left).toBe(3 * PX + 'px');
  });
  it('Append zone ignores the other Lane (own timeline)', () => {
    render(<><Harness lane="m" initial={[c('aaaaa', 'blurBg', 'm', 1, 2)]} spy={noop} />
      <Harness lane="s" initial={[c('bbbbb', 'fade', 's', 0, 5)]} spy={noop} /></>);
    expect(within(screen.getByTestId('timeline-m')).getByTestId('append-zone').style.left).toBe(3 * PX + 'px');
    expect(within(screen.getByTestId('timeline-s')).getByTestId('append-zone').style.left).toBe(5 * PX + 'px');
  });
  it('16 chips / palette disabled', () => {
    setup(full());
    const adds = within(screen.getByTestId('palette')).getAllByRole('button', { name: /^add / });
    adds.forEach(b => expect(b).toBeDisabled());
  });
  it('blocked kind / disabled with reason', () => {
    setup([c('aaaaa', 'decode', 'm', 2, 1)]); // new chip would start at 3 > reveal 2
    const b = within(screen.getByTestId('palette')).getByRole('button', { name: 'add slidingLanes' });
    expect(b).toBeDisabled();
    expect(b).toHaveAttribute('title', 'after-reveal');
  });
});

describe('gantt structure', () => {
  it('one Track per Effect per Lane (each Lane its own timeline)', () => {
    render(<><Harness lane="m" initial={[c('aaaaa', 'blurBg', 'm', 0, 1), c('ccccc', 'fade', 'm', 1, 1), c('ddddd', 'blurBg', 'm', 3, 1)]} spy={noop} />
      <Harness lane="s" initial={[c('bbbbb', 'blurBg', 's', 3, 1)]} spy={noop} /></>);
    const m = within(screen.getByTestId('timeline-m')).getAllByTestId(/^track-/).map(t => t.dataset.testid);
    const s = within(screen.getByTestId('timeline-s')).getAllByTestId(/^track-/).map(t => t.dataset.testid);
    expect(m).toEqual(['track-blurBg', 'track-fade']);
    expect(s).toEqual(['track-blurBg']);
    expect(within(screen.getByTestId('timeline-s')).getByTestId('chip-bbbbb')).toBeInTheDocument();
  });
  it('same Effect in both Lanes is allowed: separate timelines, separate Tracks', () => {
    render(<><Harness lane="m" initial={[c('aaaaa', 'blurBg', 'm', 0, 1)]} spy={noop} />
      <Harness lane="s" initial={[c('bbbbb', 'blurBg', 's', 0, 1)]} spy={noop} /></>);
    expect(screen.getAllByTestId('track-blurBg')).toHaveLength(2);
    expect(screen.getAllByTestId('ruler')).toHaveLength(2);
    expect(screen.getAllByTestId('playhead')).toHaveLength(2);
    expect(screen.getAllByTestId('palette')).toHaveLength(2);
  });
  it('same-Effect Chips sit in sequence on one Track', () => {
    setup([c('aaaaa', 'blurBg', 'm', 0, 1), c('bbbbb', 'blurBg', 's', 3, 1)]);
    const chips = within(screen.getByTestId('slider-blurBg')).getAllByTestId(/^chip-/);
    expect(chips.map(e => e.dataset.testid)).toEqual(['chip-aaaaa', 'chip-bbbbb']);
  });
  it('Start field sits inside its Track row, aligned at row left', () => {
    setup([c('aaaaa', 'blurBg', 'm', 2, 1), c('bbbbb', 'fade', 's', 0, 1)]);
    expect(within(screen.getByTestId('track-blurBg')).getByTestId('start-aaaaa')).toBeInTheDocument();
    expect(within(screen.getByTestId('track-fade')).getByTestId('start-bbbbb')).toBeInTheDocument();
  });
  it('Chip has start and end handles inside its slider', () => {
    setup([c('aaaaa', 'blurBg', 'm', 2, 1)]);
    const chip = within(screen.getByTestId('slider-blurBg')).getByTestId('chip-aaaaa');
    expect(within(chip).getByTestId('handle-start-aaaaa')).toBeInTheDocument();
    expect(within(chip).getByTestId('handle-end-aaaaa')).toBeInTheDocument();
  });
  it('Ruler and Playhead render', () => {
    setup([]);
    expect(screen.getByTestId('ruler')).toBeInTheDocument();
    expect(screen.getByTestId('playhead')).toBeInTheDocument();
  });
  it('Palette lists one +Effect button per Effect', () => {
    setup([]);
    const adds = within(screen.getByTestId('palette')).getAllByRole('button', { name: /^add / });
    expect(adds).toHaveLength(R.KINDS.length);
  });
});

describe('drag', () => {
  it('drag start-edge 4s→2s / end fixed', () => {
    const { last } = setup([c('aaaaa', 'blurBg', 'm', 4, 2)]);
    drag('handle-start', 'aaaaa', 4, 2);
    expect(byId(last(), 'aaaaa')).toMatchObject({ start: 2, duration: 4 });
  });
  it('drag end-edge 6s→8s / start fixed', () => {
    const { last } = setup([c('aaaaa', 'blurBg', 'm', 4, 2)]);
    drag('handle-end', 'aaaaa', 6, 8);
    expect(byId(last(), 'aaaaa')).toMatchObject({ start: 4, duration: 4 });
  });
  it('drag bar 4s→6s / duration kept', () => {
    const { last } = setup([c('aaaaa', 'blurBg', 'm', 4, 2)]);
    drag('bar', 'aaaaa', 5, 7);
    expect(byId(last(), 'aaaaa')).toMatchObject({ start: 6, duration: 2 });
  });
  it('drag bar below 0 / clamps at 0', () => {
    const { last } = setup([c('aaaaa', 'blurBg', 'm', 1, 2)]);
    drag('bar', 'aaaaa', 2, -3);
    expect(byId(last(), 'aaaaa').start).toBe(0);
  });
  it('drag end-edge near fade end 5s / snaps', () => {
    const { last } = setup([c('aaaaa', 'blurBg', 'm', 1, 3), c('bbbbb', 'fade', 'm', 1, 4)]);
    drag('handle-end', 'aaaaa', 4, 5.1);
    const a = byId(last(), 'aaaaa');
    expect(a.start + a.duration).toBe(5);
  });
  it('drag start-edge near 0s / snaps', () => {
    const { last } = setup([c('aaaaa', 'blurBg', 'm', 2, 2)]);
    drag('handle-start', 'aaaaa', 2, 0.2);
    expect(byId(last(), 'aaaaa').start).toBe(0);
  });
  it('drag holding Alt / no snap', () => {
    const { last } = setup([c('aaaaa', 'blurBg', 'm', 2, 2)]);
    drag('handle-start', 'aaaaa', 2, 0.2, { altKey: true });
    expect(byId(last(), 'aaaaa').start).toBeCloseTo(0.2);
  });
  it('drag past reveal / stops at reveal', () => {
    const { last } = setup([c('aaaaa', 'slidingLanes', 'm', 1, 2), c('bbbbb', 'decode', 'm', 5, 1)]);
    drag('handle-end', 'aaaaa', 3, 8);
    const a = byId(last(), 'aaaaa');
    expect(a.start + a.duration).toBe(5);
  });
  it('release / Chips on the Track re-sorted by start', () => {
    const { last } = setup([c('aaaaa', 'blurBg', 'm', 0, 1), c('bbbbb', 'blurBg', 'm', 3, 1)]);
    drag('bar', 'aaaaa', 0.5, 6.5);
    expect(last().map(x => x.id)).toEqual(['bbbbb', 'aaaaa']);
    const ids = within(screen.getByTestId('slider-blurBg')).getAllByTestId(/^chip-/).map(e => e.dataset.testid);
    expect(ids).toEqual(['chip-bbbbb', 'chip-aaaaa']);
  });
  it('drag keeps row: dragged Chip stays on its Track, left and right', () => {
    const { last } = setup([c('aaaaa', 'blurBg', 'm', 2, 1), c('bbbbb', 'fade', 'm', 0, 1)]);
    drag('bar', 'aaaaa', 2, 6);
    expect(byId(last(), 'aaaaa').kind).toBe('blurBg');
    expect(within(screen.getByTestId('track-blurBg')).getByTestId('chip-aaaaa')).toBeInTheDocument();
    drag('bar', 'aaaaa', 6, 0.5);
    expect(byId(last(), 'aaaaa').kind).toBe('blurBg');
    expect(within(screen.getByTestId('track-blurBg')).getByTestId('chip-aaaaa')).toBeInTheDocument();
  });
  it('drag keeps row during the drag, before pointerup', () => {
    setup([c('aaaaa', 'blurBg', 'm', 2, 1), c('bbbbb', 'fade', 'm', 0, 1)]);
    fireEvent.pointerDown(screen.getByTestId('bar-aaaaa'), { clientX: 2 * PX });
    fireEvent.pointerMove(window, { clientX: 0.2 * PX });
    expect(within(screen.getByTestId('track-blurBg')).getByTestId('chip-aaaaa')).toBeInTheDocument();
    expect(within(screen.getByTestId('track-fade')).queryByTestId('chip-aaaaa')).toBeNull();
    fireEvent.pointerUp(window, { clientX: 0.2 * PX });
  });
  it('live drag: chip left follows pointer on move, before release', () => {
    setup([c('aaaaa', 'blurBg', 'm', 2, 1)]);
    fireEvent.pointerDown(screen.getByTestId('bar-aaaaa'), { clientX: 2 * PX });
    fireEvent.pointerMove(window, { clientX: 5.3 * PX, altKey: true });
    expect(parseFloat(screen.getByTestId('chip-aaaaa').style.left)).toBeCloseTo(5.3 * PX, 0);
    fireEvent.pointerUp(window, { clientX: 5.3 * PX, altKey: true });
  });
  it('snap applies only within threshold of another Chip edge, and is shown live', () => {
    setup([c('aaaaa', 'blurBg', 'm', 2, 1), c('bbbbb', 'blurBg', 'm', 6, 1)]);
    fireEvent.pointerDown(screen.getByTestId('bar-aaaaa'), { clientX: 2 * PX });
    fireEvent.pointerMove(window, { clientX: 5.9 * PX });
    expect(screen.getByTestId('chip-aaaaa').style.left).toBe(6 * PX + 'px'); // start 5.9 snaps to bbbbb start 6
    expect(screen.getByTestId('chip-aaaaa')).toHaveAttribute('data-snapped', 'true');
    fireEvent.pointerMove(window, { clientX: 4.5 * PX });
    expect(parseFloat(screen.getByTestId('chip-aaaaa').style.left)).toBeCloseTo(4.5 * PX, 0);
    expect(screen.getByTestId('chip-aaaaa')).not.toHaveAttribute('data-snapped');
    fireEvent.pointerUp(window, { clientX: 4.5 * PX });
  });
  it('Esc during drag / reverts', () => {
    const init = [c('aaaaa', 'blurBg', 'm', 4, 2)];
    const { last } = setup(init);
    fireEvent.pointerDown(screen.getByTestId('bar-aaaaa'), { clientX: 5 * PX });
    fireEvent.pointerMove(window, { clientX: 8 * PX });
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.pointerUp(window, { clientX: 8 * PX });
    expect(last()).toEqual(init);
    expect(screen.getByTestId('chip-aaaaa').style.left).toBe(4 * PX + 'px');
  });
});

describe('typed start', () => {
  const type = (id, v, key = 'Enter') => {
    const i = screen.getByLabelText('start ' + id);
    fireEvent.change(i, { target: { value: v } });
    fireEvent.keyDown(i, { key });
    return i;
  };
  it('type start 2 / bar moves', () => {
    const { last, chip } = setup([c('aaaaa', 'blurBg', 'm', 0, 1)]);
    type('aaaaa', '2');
    expect(byId(last(), 'aaaaa').start).toBe(2);
    expect(chip('aaaaa').style.left).toBe(2 * PX + 'px');
  });
  it('type start -1s / rebase preview', () => {
    const { spy } = setup([c('aaaaa', 'blurBg', 'm', 2, 1), c('bbbbb', 'fade', 'm', 3, 1)]);
    type('aaaaa', '-1');
    expect(screen.getByRole('dialog')).toHaveTextContent('1');
    expect(spy).not.toHaveBeenCalled();
  });
  it('confirm rebase / all chips shift', () => {
    const { last } = setup([c('aaaaa', 'blurBg', 'm', 2, 1), c('bbbbb', 'fade', 'm', 3, 1)]);
    type('aaaaa', '-1');
    fireEvent.click(screen.getByRole('button', { name: /confirm/i }));
    expect(last().map(x => [x.id, x.start])).toEqual([['aaaaa', 0], ['bbbbb', 4]]);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('cancel rebase / unchanged', () => {
    const { spy, chip } = setup([c('aaaaa', 'blurBg', 'm', 2, 1)]);
    type('aaaaa', '-1');
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(spy).not.toHaveBeenCalled();
    expect(chip('aaaaa').style.left).toBe(2 * PX + 'px');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('type NaN / reverts', () => {
    const { spy } = setup([c('aaaaa', 'blurBg', 'm', 2, 1)]);
    const i = type('aaaaa', 'abc');
    expect(spy).not.toHaveBeenCalled();
    expect(i.value).toBe('2');
  });
  it('type start / Enter commits, Esc reverts', () => {
    const { spy } = setup([c('aaaaa', 'blurBg', 'm', 2, 1)]);
    const i = type('aaaaa', '4', 'Escape');
    expect(spy).not.toHaveBeenCalled();
    expect(i.value).toBe('2');
    type('aaaaa', '4', 'Enter');
    expect(spy).toHaveBeenCalledTimes(1);
  });
});

describe('player controls', () => {
  const props = o => ({ timeline: [c('aaaaa', 'blurBg', 'm', 0, 4)], onChange: noop, playhead: 0, playState: 'stopped', loop: false,
    onPlay: noop, onPause: noop, onSeek: noop, onLoopChange: noop, ...o });
  it('play / playhead advances', () => {
    const onPlay = vi.fn();
    const { rerender } = render(<Tl {...props({ onPlay })} />);
    fireEvent.click(screen.getByRole('button', { name: 'play' }));
    expect(onPlay).toHaveBeenCalledTimes(1);
    rerender(<Tl {...props({ playState: 'playing', playhead: 1.5 })} />);
    expect(screen.getByTestId('playhead').style.left).toBe(1.5 * PX + 'px');
  });
  it('pause / playhead stops', () => {
    const onPause = vi.fn();
    const { rerender } = render(<Tl {...props({ playState: 'playing', playhead: 1, onPause })} />);
    fireEvent.click(screen.getByRole('button', { name: 'pause' }));
    expect(onPause).toHaveBeenCalledTimes(1);
    rerender(<Tl {...props({ playState: 'paused', playhead: 1 })} />);
    expect(screen.getByTestId('playhead').style.left).toBe(PX + 'px');
  });
  it('click ruler / seeks', () => {
    const onSeek = vi.fn();
    render(<Tl {...props({ onSeek })} />);
    fireEvent.pointerDown(screen.getByTestId('ruler'), { clientX: 2.5 * PX });
    expect(onSeek).toHaveBeenCalledWith(2.5);
  });
  it('end / play restarts', () => {
    const onPlay = vi.fn();
    render(<Tl {...props({ playState: 'ended', playhead: 4, onPlay })} />);
    const b = screen.getByRole('button', { name: 'play' });
    expect(b).toBeEnabled();
    fireEvent.click(b);
    expect(onPlay).toHaveBeenCalledTimes(1);
  });
  it('loop on / hold then restart', () => {
    const onLoopChange = vi.fn();
    const { rerender } = render(<Tl {...props({ onLoopChange })} />);
    fireEvent.click(screen.getByRole('button', { name: 'loop' }));
    expect(onLoopChange).toHaveBeenCalledWith(true);
    rerender(<Tl {...props({ loop: true, playState: 'hold', playhead: 4 })} />);
    expect(screen.getByRole('button', { name: 'loop' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('controls')).toHaveAttribute('data-state', 'hold');
    rerender(<Tl {...props({ loop: true, playState: 'playing', playhead: 0 })} />);
    expect(screen.getByTestId('playhead').style.left).toBe('0px');
  });
  it('add 17th chip / refused, message', () => {
    const { spy } = setup(full());
    expect(screen.getByText(/max 16 chips/i)).toBeInTheDocument();
    fireEvent.click(within(screen.getByTestId('palette')).getByRole('button', { name: 'add crawl' }));
    expect(spy).not.toHaveBeenCalled();
  });
  it('add second blur same lane / refused', () => {
    const { spy } = setup([c('aaaaa', 'blurBg', 'm', 0, 1)]);
    const b = within(screen.getByTestId('palette')).getByRole('button', { name: 'add blurBg' });
    expect(b).toBeDisabled();
    expect(b).toHaveAttribute('title', 'one-per-kind');
    fireEvent.click(b);
    expect(spy).not.toHaveBeenCalled();
  });
  it('add blurBg on lane s is allowed while lane m has blur (own timeline)', () => {
    const spyS = vi.fn();
    render(<><Harness lane="m" initial={[c('aaaaa', 'blurBg', 'm', 0, 1)]} spy={noop} />
      <Harness lane="s" initial={[]} spy={spyS} /></>);
    fireEvent.click(within(screen.getByTestId('timeline-s')).getByRole('button', { name: 'add blurBg' }));
    expect(spyS).toHaveBeenCalledTimes(1);
    expect(spyS.mock.calls[0][0].at(-1)).toMatchObject({ kind: 'blurBg', lane: 's' });
  });
});

describe('palette drag-in (Round 6)', () => {
  const dt = () => ({ data: {}, setData(k, v) { this.data[k] = v; }, getData(k) { return this.data[k]; }, effectAllowed: '', dropEffect: '' });
  const dropKind = (lane, kind, targetTestId, clientX) => {
    const d = dt();
    const laneRoot = within(screen.getByTestId(`timeline-${lane}`));
    fireEvent.dragStart(laneRoot.getByTestId(`palette-btn-${kind}`), { dataTransfer: d });
    // happy-dom v21: DragEvent is aliased to Event, so fireEvent.drop drops clientX from its init. Build the event with clientX set explicitly.
    const dropEvt = Object.assign(new Event('drop', { bubbles: true, cancelable: true }), { dataTransfer: d, clientX: clientX * PX });
    fireEvent(within(screen.getByTestId(`timeline-${lane}`)).getByTestId(targetTestId), dropEvt);
  };
  it('palette drag-in onto append zone adds a Chip on the drop Lane timeline', () => {
    const spyS = vi.fn();
    render(<><Harness lane="m" initial={[]} spy={noop} /><Harness lane="s" initial={[]} spy={spyS} /></>);
    dropKind('s', 'blurBg', 'append-zone', 2);
    expect(spyS).toHaveBeenCalledTimes(1);
    expect(spyS.mock.calls[0][0]).toEqual([expect.objectContaining({ kind: 'blurBg', lane: 's', start: 0, duration: expect.any(Number) })]); // Append zone = after endOfStream(s) = 0
  });
  it('palette drag-in never lands on the other Lane timeline', () => {
    const spyM = vi.fn();
    render(<><Harness lane="m" initial={[]} spy={spyM} /><Harness lane="s" initial={[]} spy={noop} /></>);
    dropKind('s', 'fade', 'append-zone', 1);
    expect(spyM).not.toHaveBeenCalled();
  });
  it('palette drag-in onto a Track adds a Chip of that Effect', () => {
    const spy = vi.fn();
    render(<Harness lane="m" initial={[c('aaaaa', 'blurBg', 'm', 0, 1)]} spy={spy} />);
    dropKind('m', 'fade', 'track-blurBg', 3);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0][0].find(x => x.kind === 'fade')).toMatchObject({ lane: 'm', start: 3 });
  });
  it('palette drag-in refused when the Effect is already on that Lane (one-per-kind)', () => {
    const spy = vi.fn();
    render(<Harness lane="m" initial={[c('aaaaa', 'blurBg', 'm', 0, 1)]} spy={spy} />);
    dropKind('m', 'blurBg', 'append-zone', 4);
    expect(spy).not.toHaveBeenCalled();
  });
  it('rejected drop on a Track shows an inline status message and changes nothing', () => {
    const spy = vi.fn();
    render(<Harness lane="m" initial={[c('aaaaa', 'blurBg', 'm', 0, 1)]} spy={spy} />);
    dropKind('m', 'blurBg', 'track-blurBg', 3);
    expect(spy).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent('BlurBg already in this lane');
  });
  it('dragging a rejected Effect over its Track marks the Track invalid and does not accept the drop', () => {
    render(<><Harness lane="m" initial={[c('aaaaa', 'blurBg', 'm', 0, 1)]} spy={noop} />
      <Harness lane="s" initial={[]} spy={noop} /></>);
    fireEvent.dragStart(within(screen.getByTestId('timeline-s')).getByTestId('palette-btn-blurBg'), { dataTransfer: dt() });
    const accepted = fireEvent.dragOver(screen.getByTestId('track-blurBg'), { dataTransfer: dt(), clientX: 3 * PX });
    expect(accepted).toBe(true); // preventDefault not called = no-drop cursor
    expect(screen.getByTestId('track-blurBg')).toHaveAttribute('data-invalid', 'true');
  });
});
