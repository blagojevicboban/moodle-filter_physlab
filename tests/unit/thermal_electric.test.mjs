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
 * Tests of the physics of the thermal, fluids and electrostatics modules (grade 1).
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {SIMS as thermal, scalesOf, expanded, RING_BALL, waterDensity, mixtureAt, balanceTemperature, heatingStages,
    heatedTo, freezingPoint, freezerStep, wallLoss, surfaceTemperature, L_FUSION, gasState, engineOutput, R_GAS, lampCost} from '../../amd/src/modules/thermal-lazy.js';
import {SIMS as fluids, airPressure, immersed, capillaryRise, ATMOSPHERE, LIQUIDS} from '../../amd/src/modules/fluids-lazy.js';
import {SIMS as electro, coulombForce, fieldAt, cageField, leafCharge, leafAngle, RESISTORS, COULOMB, BREAKDOWN}
    from '../../amd/src/modules/electrostatics-lazy.js';
import {createRng} from '../../amd/src/engine/noise-lazy.js';
import {paramValues, G0} from '../../amd/src/modules/common-lazy.js';

const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps * Math.max(1, Math.abs(b));

test('temperature scales', () => {
    assert.deepEqual(scalesOf(100), {C: 100, K: 373.15, Fh: 212});
    assert.ok(near(scalesOf(-40).Fh, -40));
    assert.ok(near(scalesOf(-273.15).K, 0));
});

test('the ring and the ball: the hot ball gets stuck, a hot ring lets it pass again', () => {
    const cold = expanded(RING_BALL.ball, 'steel', 20);
    assert.equal(cold, RING_BALL.ball);
    assert.ok(cold < RING_BALL.ring);
    const hot = expanded(RING_BALL.ball, 'steel', 300);
    assert.ok(near(hot - RING_BALL.ball, 25 * 12e-6 * 280));
    assert.ok(hot > RING_BALL.ring);
    assert.ok(hot <= expanded(RING_BALL.ring, 'steel', 300));
    const sim = thermal.expansion;
    const p = paramValues(sim.params, {Tb: 300, Tr: 20});
    assert.equal(sim.status({t: 3}, p), 'expansion_stuck');
    assert.equal(sim.status({t: 3}, paramValues(sim.params, {Tb: 300, Tr: 300})), 'expansion_passes');
    assert.equal(sim.status({t: 0.5}, p), null);
});

test('water is densest at about 4 °C', () => {
    let best = 0;
    for (let t = 0; t <= 10; t += 0.01) {
        if (waterDensity(t) > waterDensity(best)) {
            best = t;
        }
    }
    assert.ok(Math.abs(best - 4) < 0.05, `${best}`);
    assert.ok(near(waterDensity(4), 1000, 1e-4));
    assert.ok(waterDensity(0) < waterDensity(4) && waterDensity(10) < waterDensity(4));
});

test('calorimeter: the mixture settles near the heat balance, a little lower', () => {
    const p = {m1: 0.1, T1: 80, m2: 0.2, T2: 20};
    assert.ok(near(balanceTemperature(p), 40));
    assert.equal(mixtureAt(0, p).T, p.T2);
    const settled = mixtureAt(60, p).T;
    // The vessel takes some heat and the room some more: below 40 °C, but not by much.
    assert.ok(settled < 40 && settled > 37, `${settled}`);
    // Heat given = heat taken, including the vessel.
    const {Teq} = mixtureAt(0, p);
    assert.ok(near(p.m1 * 4186 * (p.T1 - Teq), (p.m2 * 4186 + 60) * (Teq - p.T2), 1e-9));
});

test('phase changes: flat parts at 0 °C and 100 °C', () => {
    const p = {m: 0.2, T0: -20};
    const [ice, melt, warm, boil] = heatingStages(p);
    assert.ok(near(melt, 0.2 * L_FUSION));
    assert.ok(near(heatedTo(ice / 2, p).T, -10));
    assert.deepEqual(heatedTo(ice + melt / 2, p), {T: 0, state: 'melting', part: 0.5});
    assert.ok(near(heatedTo(ice + melt + warm / 2, p).T, 50));
    assert.equal(heatedTo(ice + melt + warm + boil / 3, p).state, 'boiling');
    assert.equal(heatedTo(ice + melt + warm + boil / 3, p).T, 100);
    assert.equal(heatedTo(1e9, p).T, 120);
});

test('salt lowers the freezing point linearly and the plateau shows it', () => {
    assert.ok(near(freezingPoint(0), 0));
    assert.ok(near(freezingPoint(58.44), -3.72));
    assert.ok(near(freezingPoint(40) / freezingPoint(20), 2));
    // Cool salt water until it starts to freeze: the temperature stops at the freezing point.
    [0, 40].forEach((salt) => {
        let s = {t: 0, T: 20, frozen: 0};
        while (s.frozen === 0 && s.t < 40) {
            s = freezerStep(s, {salt}, 0.002);
        }
        assert.ok(Math.abs(s.T - freezingPoint(salt)) < 0.05, `${salt}: ${s.T}`);
    });
});

test('insulation: 10 cm of wool helps more than a twice thicker brick wall', () => {
    const base = {material: 'brick', wall: 25, ins: 0, A: 100, Tin: 20, Tout: -5};
    const loss = wallLoss(base);
    assert.ok(near(loss.P, loss.U * 100 * 25));
    assert.ok(near(loss.E, loss.P * 24 / 1000));
    assert.ok(wallLoss({...base, ins: 10}).P < wallLoss({...base, wall: 50}).P);
    const sim = thermal.conduction;
    const v = sim.values({t: 0}, paramValues(sim.params, {}));
    assert.ok(near(v.Uw, loss.U) && near(v.Eday, loss.E));
});

test('greenhouse model: −18 °C without an atmosphere, about +15 °C with one', () => {
    assert.ok(Math.abs(surfaceTemperature(0.3, 0) - 273.15 + 18.6) < 1);
    assert.ok(Math.abs(surfaceTemperature(0.3, 0.78) - 273.15 - 15) < 1.5);
    assert.ok(surfaceTemperature(0.3, 0.9) > surfaceTemperature(0.3, 0.78));
});

test('first law: Q = ΔU + W in every process, adiabatic exchanges no heat, isothermal keeps ΔU = 0', () => {
    ['isothermal', 'isobaric', 'isochoric', 'adiabatic'].forEach((process) => {
        [0.5, 2].forEach((k) => {
            const g = gasState(process, k, 300, 1);
            assert.ok(near(g.Q, g.dU + g.W), `${process} ${k}`);
            assert.ok(near(g.p * g.V, R_GAS * g.T), `${process} ${k}: pV = nRT`);
        });
    });
    assert.equal(gasState('adiabatic', 2, 300, 1).Q, 0);
    assert.ok(gasState('adiabatic', 2, 300, 1).T < 300);
    assert.equal(gasState('isothermal', 2, 300, 1).dU, 0);
    assert.equal(gasState('isochoric', 2, 300, 1).W, 0);
    assert.ok(near(gasState('isothermal', 2, 300, 1).W, R_GAS * 300 * Math.LN2));
    const sim = thermal.gasprocess;
    const v = sim.values({t: 4}, paramValues(sim.params, {process: 'isobaric'}));
    assert.ok(near(v.Wg, 1e5 * (v.Vg - R_GAS * 300 / 1e5 * 1000) / 1000));
});

test('heat engine: Carnot limit 1 − Tc/Th, work plus rejected heat equals the heat taken in', () => {
    const e = engineOutput({Th: 600, Tc: 300, Qin: 2000, loss: 0});
    assert.ok(near(e.etamax, 50) && near(e.eta, 50) && near(e.Wout, 1000));
    const real = engineOutput({Th: 600, Tc: 300, Qin: 2000, loss: 30});
    assert.ok(near(real.eta, 35) && near(real.Wout + real.Qc, 2000));
});

test('barometer: 760 mm of mercury and about 10 m of water at sea level', () => {
    assert.equal(airPressure(0), ATMOSPHERE.p0);
    const sim = fluids.barometer;
    const mercury = sim.values({t: 0}, paramValues(sim.params, {}));
    assert.ok(Math.abs(mercury.column - 0.763) < 0.005, `${mercury.column}`);
    assert.ok(near(mercury.pa, 101.325));
    const water = sim.values({t: 0}, paramValues(sim.params, {liquid: 'water'}));
    assert.ok(Math.abs(water.column - 10.3) < 0.1);
    assert.ok(airPressure(1000) / airPressure(0) < 0.9);
});

test("buoyancy: Archimedes' law, and a wooden cube floats", () => {
    const p = {body: 'iron', vol: 1, liquid: 'water'};
    const r = immersed(1, p);
    assert.ok(near(r.Fb, LIQUIDS.water * 0.001 * G0));
    assert.ok(near(r.F, r.W - r.Fb));
    assert.ok(near(immersed(0.05, p).Fb, r.Fb / 2));
    const wood = immersed(1, {body: 'wood', vol: 1, liquid: 'water'});
    assert.equal(wood.floats, true);
    assert.ok(near(wood.F, 0) && near(wood.sub, 0.06));
});

test('capillarity: water rises, mercury falls, h ∝ 1/r', () => {
    assert.ok(capillaryRise('water', 0.5) > 0);
    assert.ok(capillaryRise('mercury', 0.5) < 0);
    assert.ok(near(capillaryRise('water', 0.25), 2 * capillaryRise('water', 0.5)));
    assert.ok(Math.abs(capillaryRise('water', 0.5) - 29.7) < 0.5);
});

test("Coulomb's law and the field of point charges", () => {
    assert.ok(near(coulombForce(1e-6, 1e-6, 1), COULOMB * 1e-12));
    assert.ok(near(coulombForce(1e-6, 1e-6, 2), coulombForce(1e-6, 1e-6, 1) / 4));
    assert.ok(coulombForce(1e-6, -1e-6, 1) < 0);
    const one = fieldAt(1, 0, [{x: 0, y: 0, q: 1e-9}]);
    assert.ok(near(one.E, COULOMB * 1e-9) && near(one.V, COULOMB * 1e-9));
    // Halfway between equal charges the field is zero, between opposite ones the potential is.
    assert.ok(near(fieldAt(0, 0, [{x: -1, y: 0, q: 1e-9}, {x: 1, y: 0, q: 1e-9}]).E, 0));
    assert.ok(near(fieldAt(0, 0.3, [{x: -1, y: 0, q: 1e-9}, {x: 1, y: 0, q: -1e-9}]).V, 0));
});

test('plates: E = U/d and the work does not depend on d', () => {
    const sim = electro.plates;
    const a = sim.values({t: 0}, paramValues(sim.params, {U: 100, d: 5, q: 2}));
    const b = sim.values({t: 0}, paramValues(sim.params, {U: 100, d: 10, q: 2}));
    assert.ok(near(a.Ef, 2000) && near(b.Ef, 1000));
    assert.ok(near(a.Wq, 2e-7) && near(a.Wq, b.Wq));
});

test('Faraday cage: no field inside, the outer field far away', () => {
    assert.deepEqual(cageField(0.1, 0.1, 0.5), {Ex: 0, Ey: 0});
    const far = cageField(100, 0, 0.5);
    assert.ok(near(far.Ex, 1, 1e-4) && near(far.Ey, 0, 1e-4));
    assert.deepEqual(cageField(0, 0, 0), {Ex: 1, Ey: 0});
});

test('electroscope: induction opens the leaves, grounding closes them', () => {
    assert.ok(leafAngle(leafCharge(0, 3, 10)) > leafAngle(leafCharge(0, 3, 40)));
    assert.equal(leafAngle(leafCharge(0, 0, 10)), 0);
    const sim = electro.electroscope;
    const p = paramValues(sim.params, {});
    let s = sim.init(p);
    s = sim.actions.find((a) => a.id === 'touch').run(s, p).state;
    assert.ok(s.own > 0);
    s = sim.actions.find((a) => a.id === 'ground').run(s, p).state;
    assert.equal(s.own, 0);
});

test('lightning rod: the small sphere starts corona discharge', () => {
    const sim = electro.point;
    assert.equal(sim.status({t: 0}, {V: 100, R2: 2}), 'corona_on');
    assert.equal(sim.status({t: 0}, {V: 100, R2: 50}), 'corona_off');
    assert.ok(100e3 / 0.02 > BREAKDOWN);
});

test("Ohm's law exercise: the fit through the origin finds the hidden resistance", () => {
    const sim = electro.ohm;
    const rng = createRng(7);
    const s = sim.init({U: 3}, rng);
    assert.ok(RESISTORS.includes(s.R));
    const rows = [1, 2, 4, 6, 8, 10, 12].map((U) => sim.actions[0].run(s, {U}, rng).row);
    const [fit, error] = sim.table.summary(rows);
    assert.ok(Math.abs(fit.value - s.R) / s.R < 0.03, `${fit.value} vs ${s.R}`);
    assert.ok(error.value > 0 && error.value < s.R * 0.03);
});

test('lamps: the same light, the LED uses the least electricity and is the cheapest over ten years', () => {
    const p = {hours: 3, price: 0.15, years: 10};
    const bulb = lampCost('incandescent', p);
    const led = lampCost('led', p);
    assert.ok(near(bulb.Eyear, 60 * 3 * 365 / 1000));
    assert.ok(near(led.eff, 100) && near(bulb.eff, 800 / 60));
    assert.equal(bulb.n, Math.ceil(3 * 365 * 10 / 1000));
    assert.equal(led.n, 1);
    assert.ok(near(led.total, led.Eyear * 0.15 * 10 + 3));
    assert.ok(led.total < bulb.total);
    // Used a few minutes a year the cheap bulb wins: one lamp each, and the bulb costs less to buy.
    const rare = {hours: 1, price: 0.05, years: 1};
    assert.ok(lampCost('incandescent', rare).total < lampCost('led', rare).total);
});
