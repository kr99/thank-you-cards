/* STUBS (vitest + React Testing Library; not runnable yet). Timeline component: gantt rows, start box left, bar. */
import { describe, it } from 'vitest';

describe('Timeline rows', () => {
  it.todo('renders 0 chips / empty row prompt');
  it.todo('renders chip / start box + bar');
  it.todo('right padding / drop target after end');
  it.todo('16 chips / palette disabled');
  it.todo('blocked kind / disabled with reason');
});
describe('drag', () => {
  it.todo('drag start edge 4s to 2s / end fixed');
  it.todo('drag end edge / start fixed');
  it.todo('drag bar / duration kept');
  it.todo('drag below 0 / clamps at 0');
  it.todo('drag end near "pulse" end / snaps');
  it.todo('drag near 0s / snaps');
  it.todo('drag holding Alt / no snap');
  it.todo('drag past reveal / stops at reveal');
  it.todo('release / rows sorted by start');
  it.todo('Esc during drag / reverts');
});
describe('typed start', () => {
  it.todo('type start 2 / bar moves');
  it.todo('type start -1s / rebase preview');
  it.todo('confirm rebase / all chips shift');
  it.todo('cancel rebase / unchanged');
  it.todo('type NaN / reverts');
  it.todo('type start / Enter commits, Esc reverts');
});
describe('player controls', () => {
  it.todo('play / playhead advances');
  it.todo('pause / playhead stops');
  it.todo('click ruler / seeks');
  it.todo('end / play restarts');
  it.todo('loop on / hold then restart');
  it.todo('add 17th chip / refused, message');
  it.todo('add second "blur" same lane / refused');
});
