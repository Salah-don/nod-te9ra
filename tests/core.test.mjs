import test from 'node:test';
import assert from 'node:assert/strict';
import { minutes, modulePct, projectPct, streak, validateTask, addDays, doneMinutes } from '../js/core.js';

const base = { modules: [{ id: 'm' }], chapters: [{ id: 'a', mid: 'm', pct: 100 }, { id: 'b', mid: 'm', pct: 50 }], tasks: [], projects: [], uni: {} };

test('minutes between two times', () => assert.equal(minutes('09:30', '11:00'), 90));
test('module % is the average of its chapters', () => assert.equal(modulePct(base, 'm'), 75));
test('project % counts done steps', () => assert.equal(projectPct({ steps: [{ done: true }, { done: false }] }), 50));
test('revision is refused on a university day', () => {
  const s = { ...base, uni: { '2026-12-01': true } };
  assert.match(validateTask(s, { kind: 'rev', date: '2026-12-01', start: '10:00', end: '11:00', mid: 'm' }), /université/);
});
test('project task allowed on a university day', () => {
  const s = { ...base, uni: { '2026-12-01': true } };
  assert.equal(validateTask(s, { kind: 'proj', date: '2026-12-01', start: '10:00', end: '11:00', pid: 'p' }), '');
});
test('end must be after start', () => assert.match(validateTask(base, { kind: 'rev', date: '2026-12-02', start: '11:00', end: '10:00', mid: 'm' }), /fin/));
test('streak counts consecutive days with done tasks', () => {
  const s = { ...base, tasks: [{ date: '2026-12-03', done: true }, { date: '2026-12-02', done: true }, { date: '2026-12-01', done: false }] };
  assert.equal(streak(s, '2026-12-03'), 2);
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});
test('doneMinutes sums only finished tasks of the day', () => {
  const t = [{ date: 'd', done: true, start: '10:00', end: '11:00' }, { date: 'd', done: false, start: '12:00', end: '13:00' }];
  assert.equal(doneMinutes(t, 'd'), 60);
});

import { weightedPct, migrate, nextEval, evalsOn } from '../js/core.js';
test('global progress is weighted by module coefficients', () => {
  const s = { modules: [{ id: 'a', coef: 3 }, { id: 'b' }], chapters: [{ mid: 'a', pct: 100 }, { mid: 'b', pct: 0 }] };
  assert.equal(weightedPct(s), 75);
});
test('old single exam date becomes an evaluation; empty date stays empty', () => {
  assert.equal(migrate({ modules: [{ id: 'x', exam: '2026-12-20' }] }).modules[0].evals[0].date, '2026-12-20');
  assert.deepEqual(migrate({ modules: [{ id: 'y' }] }).modules[0].evals, []);
});
test('nextEval ignores undated and past evaluations', () => {
  const m = { evals: [{ type: 'tp', date: '' }, { type: 'exam', date: '2026-01-01' }, { type: 'interro', date: '2026-12-05' }] };
  assert.equal(nextEval(m, '2026-11-24').type, 'interro');
  assert.equal(evalsOn({ modules: [{ name: 'M', evals: m.evals }] }, '2026-12-05')[0].module, 'M');
});
