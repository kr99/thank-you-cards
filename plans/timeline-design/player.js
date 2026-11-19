'use strict';
/* Pure chip player. Only tick(ms) advances time. UMD-free CJS. See player.test.js for contract. */
const buildEvents = tl => tl.flatMap(c => [
  { type: 'start', id: c.id, t: c.start, o: 1 },
  { type: 'end', id: c.id, t: c.start + c.duration, o: 0 },
]).sort((a, b) => a.t - b.t || a.o - b.o || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  .map(({ type, id, t }) => ({ type, id, t }));

function createChipPlayer({ timeline = [], loop = false, loopHold = 2 } = {}) {
  let tl = timeline, evs = buildEvents(tl), total = 0, t = 0, cur = 0, state = 'stopped', holdLeft = 0;
  const calcTotal = () => { total = tl.reduce((m, c) => Math.max(m, c.start + c.duration), 0); };
  const skipTo = () => { cur = evs.findIndex(e => e.t > t); if (cur < 0) cur = evs.length; };
  const restart = () => { t = 0; cur = 0; state = 'playing'; };
  const atEnd = () => {
    t = total;
    if (!loop) state = 'ended';
    else if (loopHold <= 0) restart();
    else { state = 'hold'; holdLeft = loopHold; }
  };
  calcTotal();
  return {
    get t() { return t; },
    get state() { return state; },
    get total() { return total; },
    get active() { return tl.filter(c => c.start <= t && t < c.start + c.duration).map(c => c.id); },
    play() {
      if (state === 'ended' || state === 'hold') restart();
      else state = 'playing';
      if (total <= 0) atEnd();
    },
    pause() { if (state === 'playing' || state === 'hold') state = 'paused'; },
    seek(s) {
      t = Math.min(Math.max(+s || 0, 0), total);
      skipTo();
      if (state === 'ended' || state === 'hold') state = 'paused';
      if (state === 'playing' && t >= total) atEnd();
    },
    tick(ms) {
      if (state === 'hold') { holdLeft -= ms / 1000; if (holdLeft <= 0) restart(); return []; }
      if (state !== 'playing' || ms <= 0) return [];
      t = Math.min(t + ms / 1000, total);
      const out = [];
      while (cur < evs.length && evs[cur].t <= t) out.push(evs[cur++]);
      if (t >= total) atEnd();
      return out;
    },
    replaceTimeline(next) {
      tl = next; evs = buildEvents(tl); calcTotal();
      t = Math.min(t, total); skipTo();
      if (state === 'playing' && t >= total) atEnd();
    },
  };
}
module.exports = { createChipPlayer };
