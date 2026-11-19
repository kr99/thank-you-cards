'use strict';
/* STUBS: pure snap(time, targets, tol). targets = sorted seconds (chip starts/ends, 0, endOfStream). NEW cases only. */
const test = require('node:test');

test.todo('snap 1.98s near 2s / 2s');
test.todo('snap 2.5s, tol 0.2 / unchanged');
test.todo('snap at tol / snaps');
test.todo('snap at tol + epsilon / unchanged');
test.todo('snap 0.1s near 0s / 0s');
test.todo('snap past end near endOfStream / endOfStream');
test.todo('snap equidistant targets / earlier target');
test.todo('snap equal targets (dup edges) / that value');
test.todo('snap no targets / unchanged');
test.todo('snap alt held / unchanged');
test.todo('snap own edges excluded / ignores self');
test.todo('snap negative time near 0s / 0s');
test.todo('snap tol 0.25s (seconds; no zoom)');
test.todo('snap result inside reveal clamp / clamp wins');
