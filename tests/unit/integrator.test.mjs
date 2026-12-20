// This file is part of Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <http://www.gnu.org/licenses/>.

/**
 * Tests of the numerical integration.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {eulerStep, rk4Step, verletStep, simulate} from '../../amd/src/engine/integrator-lazy.js';

const g = 9.81;
const fall = (t, y) => [y[1], -g];
const spring = (k, m) => (t, y) => [y[1], -k / m * y[0]];

test('rk4 is exact for free fall (a polynomial of degree two)', () => {
    const samples = simulate(fall, [100, 0], {dt: 0.1, steps: 30});
    const last = samples[samples.length - 1];
    assert.ok(Math.abs(last.t - 3) < 1e-12);
    assert.ok(Math.abs(last.y[0] - (100 - g * 9 / 2)) < 1e-9);
    assert.ok(Math.abs(last.y[1] + g * 3) < 1e-9);
});

test('a run stops when the body hits the ground', () => {
    const samples = simulate(fall, [20, 0], {dt: 0.01, steps: 10000, every: 10, stop: (t, y) => y[0] <= 0});
    const last = samples[samples.length - 1];
    assert.ok(last.y[0] <= 0);
    assert.ok(Math.abs(last.t - Math.sqrt(2 * 20 / g)) < 0.011);
    assert.ok(samples.length < 30);
});

test('rk4 keeps the energy of an oscillator over ten periods, Euler does not', () => {
    const k = 40;
    const m = 0.5;
    const period = 2 * Math.PI * Math.sqrt(m / k);
    const steps = Math.round(10 * period / 0.001);
    const energy = (y) => 0.5 * k * y[0] * y[0] + 0.5 * m * y[1] * y[1];
    const e0 = energy([0.1, 0]);
    const rk = simulate(spring(k, m), [0.1, 0], {dt: 0.001, steps});
    const eu = simulate(spring(k, m), [0.1, 0], {dt: 0.001, steps, method: 'euler'});
    assert.ok(Math.abs(energy(rk[rk.length - 1].y) - e0) / e0 < 1e-6);
    assert.ok(Math.abs(energy(eu[eu.length - 1].y) - e0) / e0 > 0.1);
});

test('verlet keeps an orbit closed', () => {
    // A circular orbit with GM = 1, r = 1, v = 1: after one period (2π) the body is back.
    const accel = (t, x) => {
        const r3 = Math.pow(x[0] * x[0] + x[1] * x[1], 1.5);
        return [-x[0] / r3, -x[1] / r3];
    };
    let state = {x: [1, 0], v: [0, 1]};
    const dt = 2 * Math.PI / 2000;
    for (let i = 0; i < 2000; i++) {
        state = verletStep(accel, i * dt, state, dt);
    }
    assert.ok(Math.hypot(state.x[0] - 1, state.x[1]) < 1e-4);
});

test('single steps and determinism', () => {
    assert.deepEqual(eulerStep(fall, 0, [0, 0], 1), [0, -g]);
    assert.deepEqual(rk4Step(spring(1, 1), 0, [1, 0], 0.1), rk4Step(spring(1, 1), 0, [1, 0], 0.1));
    const a = simulate(spring(3, 2), [1, 0], {dt: 0.01, steps: 500, every: 50});
    const b = simulate(spring(3, 2), [1, 0], {dt: 0.01, steps: 500, every: 50});
    assert.deepEqual(a, b);
    assert.equal(a.length, 11);
});
