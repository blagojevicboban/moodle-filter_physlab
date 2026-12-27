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
 * Tests of the physics of the mechanics modules (grade 1).
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {cartAt, crossing} from '../../amd/src/modules/kinematics-lazy.js';
import {slopeForces, slopeStep, cartsAt, scaleReading, liftAcceleration, PUSH_TIME} from '../../amd/src/modules/dynamics-lazy.js';
import {SIMS as energy, pendulumEnergy, pendulumDerivative, minimumLoopHeight, leverTorques, rampMachine, gateMeasurement,
    trackAt} from '../../amd/src/modules/energy-lazy.js';
import {SIMS as gravity, tubeStep, projectile, surfaceGravity, reactionTime, RULER} from '../../amd/src/modules/gravity-lazy.js';
import {convertQuantity, siUnit, resultant} from '../../amd/src/modules/measure-lazy.js';
import {rk4Step} from '../../amd/src/engine/integrator-lazy.js';
import {createRng} from '../../amd/src/engine/noise-lazy.js';
import {paramValues, G0} from '../../amd/src/modules/common-lazy.js';

const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps * Math.max(1, Math.abs(b));

test('uniform, accelerated and braking motion of the cart', () => {
    assert.deepEqual(cartAt(3, {x0: 1, v0: 2, a: 0, stop: false}), {x: 7, v: 2, a: 0, stopped: false});
    assert.equal(cartAt(4, {x0: 0, v0: 0, a: 1, stop: false}).x, 8);
    // Braking from 20 m/s at 4 m/s²: stops after 5 s and 50 m, and stays there.
    const p = {x0: 0, v0: 20, a: -4, stop: true};
    assert.equal(cartAt(5, p).x, 50);
    assert.deepEqual(cartAt(8, p), {x: 50, v: 0, a: 0, stopped: true});
    assert.equal(cartAt(8, {...p, stop: false}).v, -12);
});

test('crossing a river: drift, and the heading that cancels it', () => {
    const straight = crossing({vb: 2, vr: 1, heading: 0, width: 60});
    assert.equal(straight.time, 30);
    assert.equal(straight.drift, 30);
    assert.ok(near(straight.v, Math.sqrt(5)));
    const upstream = crossing({vb: 2, vr: 1, heading: -30, width: 60});
    assert.ok(Math.abs(upstream.drift) < 1e-9);
    assert.ok(near(upstream.time, 60 / Math.sqrt(3)));
});

test('static and kinetic friction on a horizontal surface', () => {
    const base = {m: 2, angle: 0, mu: 0.3};
    const still = slopeForces({...base, F: 5}, 0);
    assert.equal(still.sticks, true);
    assert.equal(still.a, 0);
    assert.ok(near(still.friction, -5));
    const moving = slopeForces({...base, F: 10}, 0);
    assert.ok(near(moving.a, (10 - 0.3 * 2 * G0) / 2));
    assert.ok(near(slopeForces({...base, F: 0}, 1).a, -0.3 * G0));
});

test('a block slides down a steep slope and stays on a rough one', () => {
    const p = {m: 1, angle: 25, mu: 0.2, F: 0};
    const a = -G0 * (Math.sin(25 * Math.PI / 180) - 0.2 * Math.cos(25 * Math.PI / 180));
    let s = {t: 0, s: 5, v: 0};
    for (let i = 0; i < 1000; i++) {
        s = slopeStep(s, p, 0.001);
    }
    assert.ok(near(s.v, a, 1e-6));
    const rough = {m: 1, angle: 30, mu: 0.7, F: 0};
    let r = {t: 0, s: 5, v: 0};
    for (let i = 0; i < 1000; i++) {
        r = slopeStep(r, rough, 0.001);
    }
    assert.deepEqual([r.s, r.v], [5, 0]);
});

test('a block pushed and released stops instead of turning back', () => {
    let s = {t: 0, s: 5, v: 2};
    for (let i = 0; i < 3000; i++) {
        s = slopeStep(s, {m: 1, angle: 0, mu: 0.3, F: 0}, 0.001);
    }
    assert.equal(s.v, 0);
    assert.ok(near(s.s - 5, 4 / (2 * 0.3 * G0), 1e-2));
});

test('third law: equal and opposite forces, zero total momentum', () => {
    const p = {m1: 1, m2: 2, F: 20};
    const during = cartsAt(0.1, p);
    assert.equal(during.F1, -during.F2);
    const after = cartsAt(1, p);
    assert.ok(near(after.v1, -20 * PUSH_TIME / 1));
    assert.ok(near(after.v2, 20 * PUSH_TIME / 2));
    assert.ok(Math.abs(after.p) < 1e-12);
    assert.deepEqual([after.F1, after.F2], [0, 0]);
});

test('the scale in a lift', () => {
    assert.ok(near(scaleReading(60, 2), 60 * (G0 + 2)));
    assert.equal(scaleReading(60, -G0), 0);
    assert.equal(liftAcceleration(1, {a: 2, profile: 'trip'}), 2);
    assert.equal(liftAcceleration(4, {a: 2, profile: 'trip'}), 0);
    assert.equal(liftAcceleration(7, {a: 2, profile: 'trip'}), -2);
    assert.equal(liftAcceleration(1, {a: 2, profile: 'freefall'}), -G0);
});

test('a pendulum keeps its energy and has the small-angle period', () => {
    const p = {L: 1, m: 0.5};
    const f = pendulumDerivative(p.L);
    let y = [5 * Math.PI / 180, 0];
    const e0 = pendulumEnergy(y, p).E;
    const crossings = [];
    let t = 0;
    for (let i = 0; i < 10000; i++) {
        const next = rk4Step(f, t, y, 0.001);
        if (y[0] > 0 && next[0] <= 0) {
            crossings.push(t);
        }
        y = next;
        t += 0.001;
    }
    assert.ok(Math.abs(pendulumEnergy(y, p).E - e0) / e0 < 1e-6);
    const period = crossings[1] - crossings[0];
    assert.ok(Math.abs(period - 2 * Math.PI * Math.sqrt(1 / G0)) < 0.005);
});

/**
 * Run the loop-the-loop until it ends.
 *
 * @param {number} h
 * @param {number} R
 * @returns {string}
 */
const loopResult = (h, R) => {
    const sim = energy.loop;
    const p = {h, R};
    let s = sim.init(p);
    while (!sim.done(s, p)) {
        s = sim.step(s, p, sim.dt);
    }
    return s.result;
};

test('loop-the-loop: 2.5 R is the lowest height that goes round', () => {
    assert.equal(minimumLoopHeight(1), 2.5);
    assert.equal(loopResult(2.6, 1), 'completed');
    assert.equal(loopResult(2.2, 1), 'fell');
    assert.equal(loopResult(0.8, 1), 'back');
    const top = trackAt(2 / Math.sin(40 * Math.PI / 180) + 1 + Math.PI, {h: 2, R: 1});
    assert.ok(near(top.y, 2) && Math.abs(top.x) < 1e-9);
});

test('lever and inclined plane', () => {
    const r = leverTorques({m1: 2, d1: 0.5, m2: 1, d2: 1});
    assert.equal(r.balanced, true);
    assert.ok(near(r.F2, G0));
    assert.ok(leverTorques({m1: 2, d1: 0.5, m2: 1, d2: 0.5}).net < 0);
    const ideal = rampMachine({m: 50, h: 1, L: 4, mu: 0});
    assert.ok(near(ideal.eta, 1));
    assert.ok(near(ideal.gain, 4));
    assert.ok(rampMachine({m: 50, h: 1, L: 4, mu: 0.1}).eta < 1);
});

test('the light gate readings of exercise I-2 are repeatable and near Ek = Ep', () => {
    const p = {L: 1, m: 0.2, theta0: 40};
    const a = gateMeasurement(createRng(5), p);
    assert.deepEqual(gateMeasurement(createRng(5), p), a);
    const rng = createRng(9);
    const ratios = Array.from({length: 200}, () => gateMeasurement(rng, p).ratio);
    const mean = ratios.reduce((x, y) => x + y, 0) / ratios.length;
    assert.ok(mean > 0.95 && mean < 1.03);
});

test("Newton's tube: together without air, the feather later with air", () => {
    const run = (p) => {
        let s = gravity.tube.init(p);
        while (!gravity.tube.done(s, p)) {
            s = tubeStep(s, p, 0.0005);
        }
        return s.bodies.map((b) => b.landed);
    };
    const vacuum = run({place: 'earth', air: false, h: 1.5});
    assert.ok(Math.abs(vacuum[0] - vacuum[1]) < 1e-9);
    assert.ok(Math.abs(vacuum[0] - Math.sqrt(2 * 1.5 / G0)) < 0.002);
    const air = run({place: 'earth', air: true, h: 1.5});
    assert.ok(air[1] > air[0] + 0.1);
    const moon = run({place: 'moon', air: true, h: 1.5});
    assert.ok(Math.abs(moon[0] - moon[1]) < 1e-9);
});

test('projectile range, height and time', () => {
    const r = projectile({v0: 20, angle: 45, h0: 0, place: 'earth'});
    assert.ok(near(r.range, 400 / G0));
    assert.ok(near(r.hmax, 100 / G0));
    const high = projectile({v0: 10, angle: 0, h0: 5, place: 'earth'});
    assert.ok(near(high.time, Math.sqrt(2 * 5 / G0)));
});

test('surface gravity from mass and radius', () => {
    assert.ok(Math.abs(surfaceGravity({M: 1, R: 1, m: 70}).g - 9.82) < 0.01);
    const big = surfaceGravity({M: 2, R: 2, m: 70});
    assert.ok(near(big.g, surfaceGravity({M: 1, R: 1, m: 70}).g / 2));
});

test('reaction time from the falling ruler, with the real timing of the actions', () => {
    assert.ok(near(reactionTime(0.2), Math.sqrt(0.4 / G0)));
    const sim = gravity.reaction;
    const rng = createRng(1);
    let s = sim.init({});
    s = sim.actions[0].run(s, {}, rng, 100).state;
    assert.equal(s.phase, 'waiting');
    assert.ok(s.waitUntil >= 101 && s.waitUntil <= 103);
    const early = sim.actions[1].run(s, {}, rng, 100.5).state;
    assert.equal(early.phase, 'early');
    s = sim.step(s, {}, 0.016, s.waitUntil);
    assert.equal(s.phase, 'falling');
    const caught = sim.actions[1].run(s, {}, rng, s.startAt + 0.2);
    assert.equal(caught.state.phase, 'caught');
    assert.ok(Math.abs(caught.row.d - G0 * 0.04 / 2) <= RULER.resolution / 2 + 1e-12);
    assert.ok(near(caught.row.t, reactionTime(caught.row.d)));
    const missed = sim.step(s, {}, 0.016, s.startAt + 0.5);
    assert.equal(missed.phase, 'missed');
});

test('unit conversion tool and vectors', () => {
    assert.equal(convertQuantity('72 km/h', 'm/s').value, 20);
    assert.equal(convertQuantity('72 km/h', 'm/s').siUnit, 'm·s^-1');
    assert.equal(convertQuantity('5 kg', 'm').error, 'kind');
    assert.equal(convertQuantity('five', 'm').error, 'quantity');
    assert.equal(convertQuantity('5 m', 'parsec2').error, 'unit');
    assert.equal(siUnit([1, 1, -2, 0, 0, 0]), 'm·kg·s^-2');
    const r = resultant({F1: 3, a1: 0, F2: 4, a2: 90});
    assert.ok(near(r.R, 5));
    assert.ok(near(r.angle, Math.atan2(4, 3) * 180 / Math.PI));
    assert.ok(near(resultant({F1: 1, a1: 180, F2: 1, a2: 270}).angle, 225));
});

test('parameters are clamped to their range and keep their type', () => {
    const p = paramValues(energy.loop.params, {h: 99, R: 'x'});
    assert.deepEqual(p, {h: 5, R: 1});
});
