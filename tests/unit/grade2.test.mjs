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
 * Tests of the physics of the magnetism, oscillations and waves modules (grade 2).
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {SIMS as magnetism, MU0, sourceField, electromagnet, circleOf, PARTICLES, motorTorque, induction, INDUCTION,
    generatorVoltage, transformer, transmission, tangentDeflection} from '../../amd/src/modules/magnetism-lazy.js';
import {SIMS as oscillations, springPeriod, pendulumPeriod, drivenAmplitude, swingMeasurement}
    from '../../amd/src/modules/oscillations-lazy.js';
import {waveDisplacement, playSound, doppler, noiseLevel, SOUND_SPEED} from '../../amd/src/modules/waves-lazy.js';
import {createRng} from '../../amd/src/engine/noise-lazy.js';
import {paramValues, G0} from '../../amd/src/modules/common-lazy.js';

const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps * Math.max(1, Math.abs(b));

/**
 * Run a simulation from its first state until a condition or a time.
 *
 * @param {Object} sim
 * @param {Object} given parameters
 * @param {number} until seconds
 * @param {Function} [each] called with every state
 * @returns {Object} the last state
 */
const run = (sim, given, until, each = () => null) => {
    const p = paramValues(sim.params, given);
    let s = sim.init(p, createRng(1));
    while (s.t < until && !(sim.done && sim.done(s, p))) {
        s = sim.step(s, p, sim.dt, 0);
        each(s, p);
    }
    return s;
};

test('the field of a straight wire: B = μ0 I / (2π r), counter-clockwise around a current out of the screen', () => {
    const b = sourceField(0.05, 0, {source: 'wire', I: 5});
    assert.ok(near(b.y, MU0 * 5 / (2 * Math.PI * 0.05)));
    assert.ok(near(b.x, 0));
    assert.ok(sourceField(0, 0.05, {source: 'wire', I: 5}).x < 0);
    // A bar magnet: on its axis the field points away from the north pole (right), between the poles inside to the left.
    assert.ok(sourceField(0.15, 0, {source: 'bar', I: 0}).x > 0);
    assert.ok(sourceField(0, 0.05, {source: 'bar', I: 0}).x < 0);
    assert.equal(magnetism.field.values({}, {source: 'coil', I: 0, r: 0.1}).B, 0);
});

test('the electromagnet: the core multiplies the field, the iron saturates', () => {
    const air = electromagnet({N: 200, I: 1, core: 'air'});
    const iron = electromagnet({N: 200, I: 1, core: 'iron'});
    assert.ok(near(air.B, MU0 * 200 / 0.1));
    assert.ok(near(iron.B / air.B, 200));
    assert.equal(electromagnet({N: 1000, I: 3, core: 'iron'}).B, 1.5);
    assert.ok(iron.clips > air.clips);
});

test('a charged particle: r = m v / (|q| B), the sign of the charge turns it', () => {
    const c = circleOf({particle: 'proton', vp: 1, B: 10});
    assert.ok(near(c.r, PARTICLES.proton.m * 1e6 / (PARTICLES.proton.q * 0.01)));
    assert.ok(near(c.T, 2 * Math.PI * c.r / 1e6));
    assert.equal(circleOf({particle: 'electron', vp: 1, B: 10}).sign, -1);
    assert.ok(circleOf({particle: 'alpha', vp: 1, B: 10}).r > c.r);
});

test('the motor turns on with a commutator, and settles across the field without one', () => {
    const p = {I: 2, B: 0.2, N: 50};
    assert.ok(motorTorque(1, {...p, commutator: true}) > 0 && motorTorque(-1, {...p, commutator: true}) > 0);
    const spinning = run(magnetism.motor, {...p, commutator: true}, 5);
    assert.ok(spinning.omega > 10 && spinning.phi > 20);
    const stuck = run(magnetism.motor, {...p, commutator: false}, 10);
    assert.ok(Math.abs(stuck.phi) < 0.05 && Math.abs(stuck.omega) < 0.05, `${stuck.phi} ${stuck.omega}`);
});

test("Faraday's law: the voltage is minus the change of the flux, and changes its sign", () => {
    const p = {vm: 0.2, N: 200, magnet: 'strong'};
    [-0.1, -0.02, 0.03, 0.2].forEach((x) => {
        const h = 1e-6;
        const dPhi = (induction(x + h, p).flux - induction(x - h, p).flux) / (2 * h) * p.vm;
        assert.ok(near(induction(x, p).emf, -dPhi, 1e-5), `${x}`);
    });
    assert.ok(induction(-0.02, p).emf < 0 && induction(0.02, p).emf > 0);
    // Twice as fast, twice the highest voltage.
    const most = (vm) => induction(INDUCTION.radius / 2, {...p, vm}).emf;
    assert.ok(near(most(0.4), 2 * most(0.2)));
});

test('the generator: U max = N B S ω; with a commutator the voltage keeps its sign', () => {
    const p = {f: 2, N: 100, B: 0.5, commutator: false};
    assert.ok(near(generatorVoltage(0, p).most, 100 * 0.5 * 0.01 * 4 * Math.PI));
    assert.ok(generatorVoltage(0.375, p).emf < 0);
    assert.ok(generatorVoltage(0.375, {...p, commutator: true}).emf > 0);
});

test('the transformer keeps the power; a ten times higher voltage loses a hundred times less', () => {
    const t = transformer({N1: 500, N2: 50, U1: 230, Rl: 10});
    assert.ok(near(t.U2, 23));
    assert.ok(near(230 * t.I1, t.U2 * t.I2));
    const low = transmission({Pw: 100, Ul: 1, Rline: 5});
    const high = transmission({Pw: 100, Ul: 10, Rline: 5});
    assert.ok(near(low.Ploss / high.Ploss, 100));
    assert.equal(transmission({Pw: 100, Ul: 0.4, Rline: 20}).share, 100);
});

test('the tangent galvanometer: tan α = Bc / Bh, and the measurements give back the hidden Bh', () => {
    const d = tangentDeflection(5, 0.3, 20);
    assert.ok(near(Math.tan(d.alpha * Math.PI / 180), d.Bc / 20));
    const sim = magnetism.tangent;
    [1, 7, 99].forEach((seed) => {
        const rng = createRng(seed);
        const s = sim.init({N: 5, I: 0}, rng);
        assert.ok(s.Bh >= 19 && s.Bh <= 24);
        const rows = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7].map((I) => sim.actions[0].run(s, {N: 5, I}, rng).row);
        const [fit, error] = sim.table.summary(rows);
        assert.ok(Math.abs(fit.value - s.Bh) < 4 * error.value + 0.3, `${seed}: ${fit.value} ${s.Bh} ± ${error.value}`);
    });
});

test('a body on a spring: the period of the run is 2π √(m/k), and the energy stays without damping', () => {
    const given = {m: 0.5, k: 20, amp: 0.1, b: 0};
    const crossings = [];
    let last = null;
    const E0 = given.k * given.amp * given.amp / 2;
    run(oscillations.spring, given, 10, (s, p) => {
        if (last !== null && last < 0 && s.y[0] >= 0) {
            crossings.push(s.t);
        }
        last = s.y[0];
        const v = oscillations.spring.values(s, p);
        assert.ok(near(v.E, E0, 1e-6));
    });
    const period = (crossings[crossings.length - 1] - crossings[0]) / (crossings.length - 1);
    assert.ok(near(period, springPeriod(given), 1e-3), `${period}`);
});

test('the pendulum: the period does not depend on the mass, and is longer on the Moon', () => {
    assert.equal(pendulumPeriod({L: 1, place: 'earth'}), oscillations.pendulum.values({t: 0, y: [0, 0]},
        {L: 1, m: 2, place: 'earth'}).Tp);
    assert.ok(near(pendulumPeriod({L: 1, place: 'earth'}), 2 * Math.PI * Math.sqrt(1 / 9.81)));
    assert.ok(pendulumPeriod({L: 1, place: 'moon'}) > 2 * pendulumPeriod({L: 1, place: 'earth'}));
});

test('resonance: the largest amplitude near the natural frequency, and the run reaches the steady amplitude', () => {
    const p = {f0: 1, b: 0.2};
    assert.ok(drivenAmplitude(1, p) > 5 * drivenAmplitude(0.5, p));
    assert.ok(drivenAmplitude(1, p) > drivenAmplitude(1.1, p) && drivenAmplitude(1, p) > drivenAmplitude(0.9, p));
    let most = 0;
    run(oscillations.resonance, {f0: 1, fd: 0.7, b: 0.5}, 40, (s) => {
        if (s.t > 30) {
            most = Math.max(most, Math.abs(s.y[0]));
        }
    });
    assert.ok(near(most, drivenAmplitude(0.7, {f0: 1, b: 0.5}), 0.02), `${most}`);
});

test('exercise II-2: g from the slope of T² against L', () => {
    const sim = oscillations.pendulum_g;
    [3, 42, 2024].forEach((seed) => {
        const rng = createRng(seed);
        const rows = [0.3, 0.6, 0.9, 1.2, 1.5, 1.8].map((L) => swingMeasurement(rng, L));
        rows.forEach((r) => assert.ok(near(r.Tsq, r.Tp * r.Tp) && near(r.Tp, r.t10 / 10)));
        const [g, error] = sim.table.summary(rows);
        assert.ok(Math.abs(g.value - G0) < 4 * error.value + 0.05, `${seed}: ${g.value} ± ${error.value}`);
    });
});

test('waves: v = λ f, the medium is still ahead of the wave, sound plays only in a browser', () => {
    const p = {f: 0.5, lambda: 2, amp: 0.2};
    assert.equal(waveDisplacement(3, 2, p), 0);
    assert.ok(near(waveDisplacement(0, 0.5, p), 0.2));
    assert.ok(near(waveDisplacement(2, 4.5, p), waveDisplacement(0, 0.5, p)));
    assert.equal(playSound({f: 440, volume: 30, noise: false}), false);
    const d = doppler({f: 400, vs: 100});
    assert.ok(d.fa > 400 && d.fb < 400);
    assert.ok(near(d.fa, 400 * SOUND_SPEED / (SOUND_SPEED - 100)));
    const one = noiseLevel({L1: 70, n: 1, r: 1}).level;
    assert.ok(near(noiseLevel({L1: 70, n: 2, r: 1}).level - one, 10 * Math.log10(2)));
    assert.ok(near(noiseLevel({L1: 70, n: 1, r: 10}).level, 50));
});
