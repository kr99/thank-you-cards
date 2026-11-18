'use strict';
/* STUBS: chip player. createChipPlayer({timeline, loop, loopHold}) + fake clock tick(ms) -> effect schedule/events. NEW cases only. */
const test = require('node:test');

test.todo('schedule 2 chips / start-end events sorted');
test.todo('play / "pulse" starts 1s');
test.todo('tick past chip end / effect ends');
test.todo('two chips end same tick / both end');
test.todo('two chips start same tick / start order kept');
test.todo('overlap across lanes / both active');
test.todo('first chip at 2s / idle 0-2s');
test.todo('zero chips / ended at 0');
test.todo('tick 0ms / no events');
test.todo('big tick spans chips / all events fire once');
test.todo('seek back past start / chip inactive');
test.todo('seek forward past chip / chip ended');
test.todo('seek into chip / chip active');
test.todo('seek during play / keeps playing');
test.todo('seek past end / clamps cardTotal');
test.todo('play at end / restarts 0s');
test.todo('end loop off / ended');
test.todo('end loop on / hold then restart');
test.todo('loop hold 2s / no events in hold');
test.todo('restart / chips fire again');
test.todo('pause / events stop');
test.todo('timeline replaced mid-play / clamps t');
test.todo('total from cardTotal / both lanes');
