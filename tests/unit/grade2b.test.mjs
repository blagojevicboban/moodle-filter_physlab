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
 * Tests of the physics of the optics, quantum, nuclear and astro modules (grade 2, phase 5b).
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {SIMS as optics, refract, thinImage, spotDiameter, LASER, prismDispersion, eyeModel} from '../../amd/src/modules/optics-lazy.js';
import {photoeffect, hydrogenLine, WORK, xrayTube, laserState} from '../../amd/src/modules/quantum-lazy.js';
import {sampleAt, decayTime, shielding, GRID, bindingEnergy} from '../../amd/src/modules/nuclear-lazy.js';
import {orbit, solarModel, hubble, hrStar} from '../../amd/src/modules/astro-lazy.js';
import {nearestPoint} from '../../amd/src/ui/graph-lazy.js';
import {createRng} from '../../amd/src/engine/noise-lazy.js';
import {linearFit} from '../../amd/src/engine/fit-lazy.js';

const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps * Math.max(1, Math.abs(b));

test('Snell: air into glass bends toward the normal, glass into air at the critical angle is total', () => {
    const into = refract({n1: 1, n2: 1.5, incidence: 40});
    assert.ok(near(into.theta2, 25.37, 1e-3));
    assert.ok(Number.isNaN(into.critical));
    assert.ok(near(into.vlight, 199865, 1e-3));
    const out = refract({n1: 1.5, n2: 1, incidence: 30});
    assert.ok(near(out.theta2, 48.59, 1e-3));
    assert.ok(near(out.critical, 41.81, 1e-3));
    assert.equal(out.total, false);
    const total = refract({n1: 1.5, n2: 1, incidence: 45});
    assert.equal(total.total, true);
    assert.ok(Number.isNaN(total.theta2));
});

test('thin lens and mirror: 1/f = 1/d + 1/di, the magnification, virtual and infinite images', () => {
    const real = thinImage(1.8, 0.6);
    assert.ok(near(real.di, 0.9));
    assert.ok(near(real.m, -0.5));
    const magnifier = thinImage(0.4, 0.6);
    assert.ok(near(magnifier.di, -1.2));
    assert.ok(near(magnifier.m, 3));
    assert.ok(Number.isNaN(thinImage(0.6, 0.6).di));
    const diverging = thinImage(1.8, -0.6);
    assert.ok(diverging.di < 0 && diverging.m > 0 && diverging.m < 1);
    assert.deepEqual(thinImage(2, Infinity), {di: -2, m: 1});
});

test('laser exercise: every seed hides a divergence between 0.8 and 1.4 mrad and the fit finds it', () => {
    const sim = optics.laser;
    [1, 9, 2468, 31337].forEach((seed) => {
        const rng = createRng(seed);
        const state = sim.init({Lwall: 1}, rng);
        assert.ok(state.theta >= LASER.thetaMin && state.theta <= LASER.thetaMin + LASER.thetaRange);
        const rows = [1, 2, 3.5, 5, 7, 8.5, 10].map((L) => sim.actions[0].run(state, {Lwall: L}, rng).row);
        const fit = linearFit(rows.map((r) => r.Lwall), rows.map((r) => r.D));
        assert.ok(Math.abs(fit.slope - state.theta) < 0.15, `seed ${seed}`);
        const summary = sim.table.summary(rows);
        assert.equal(summary[0].id, 'thetafit');
        assert.ok(near(summary[0].value, fit.slope));
    });
    assert.ok(near(spotDiameter(1, 3), 4));
});

test('photoelectric effect: threshold, kinetic energy and the current', () => {
    const blue = photoeffect({metal: 'sodium', lambda: 400, intensity: 50});
    assert.ok(near(blue.Eph, 3.0996, 1e-4));
    assert.ok(near(blue.Kmax, 3.0996 - WORK.sodium, 1e-4));
    assert.equal(blue.current, 50);
    const red = photoeffect({metal: 'sodium', lambda: 700, intensity: 100});
    assert.equal(red.Kmax, 0);
    assert.equal(red.current, 0);
    assert.ok(near(photoeffect({metal: 'zinc', lambda: 400, intensity: 0}).lambda0, 1239.84 / 4.3, 1e-6));
});

test('hydrogen: the red line of the Balmer series and the Lyman limit', () => {
    const h = hydrogenLine({ni: 3, nf: 2});
    assert.ok(near(h.dE, 1.889, 1e-3));
    assert.ok(Math.abs(h.lambda - 656) < 1);
    assert.ok(hydrogenLine({ni: 2, nf: 3}).dE < 0);
    assert.ok(Number.isNaN(hydrogenLine({ni: 2, nf: 2}).lambda));
    assert.ok(hydrogenLine({ni: 6, nf: 1}).lambda < 100);
});

test('decay: the count follows N0 2^(-t/T) and nuclei decay in a fixed order', () => {
    const rng = createRng(5);
    const us = Array.from({length: GRID.count}, () => 1 - rng.next());
    assert.equal(sampleAt(us, 0, 2).N, GRID.count);
    const second = sampleAt(us, 4, 2);
    assert.ok(near(second.expected, 50));
    assert.ok(Math.abs(second.N - 50) < 20);
    assert.ok(sampleAt(us, 100, 2).N === 0);
    assert.ok(near(decayTime(0.5, 3), 3));
    assert.ok(sampleAt(us, 3, 2).N >= sampleAt(us, 6, 2).N);
});

test('shielding: exponential, alpha stopped by paper, gamma weakened most by lead', () => {
    assert.ok(shielding({radiation: 'alpha', material: 'paper', thickness: 0.5}).passed < 1e-15);
    assert.equal(shielding({radiation: 'gamma', material: 'lead', thickness: 0}).passed, 100);
    const lead = shielding({radiation: 'gamma', material: 'lead', thickness: 8.66});
    assert.ok(near(lead.hvl, Math.LN2 / 0.08));
    assert.ok(near(lead.passed, 50, 1e-2));
    assert.ok(shielding({radiation: 'gamma', material: 'lead', thickness: 10}).passed
        < shielding({radiation: 'gamma', material: 'aluminium', thickness: 10}).passed);
});

test('Kepler: T² = a³, nearest and farthest distance, faster near the Sun', () => {
    const near0 = orbit(2, 0.5, 0);
    assert.ok(near(near0.r, 1));
    assert.ok(near(near0.T, Math.pow(2, 1.5)));
    const far = orbit(2, 0.5, near0.T / 2);
    assert.ok(near(far.r, 3, 1e-6));
    assert.ok(near0.v > far.v);
    const earth = orbit(1, 0, 0.3);
    assert.ok(near(earth.v, 29.78, 1e-3));
    assert.ok(near(earth.r, 1));
});

test('Solar System model and Hubble: the Earth in a 10 cm Sun and a galaxy at 500 Mpc', () => {
    const earth = solarModel({planet: 'earth', sun: 10});
    assert.ok(Math.abs(earth.model - 10.7) < 0.1);
    assert.ok(Math.abs(earth.size - 0.92) < 0.02);
    assert.ok(Math.abs(earth.minutes - 8.3) < 0.1);
    assert.ok(solarModel({planet: 'neptune', sun: 10}).minutes > 240);
    const galaxy = hubble({H0: 70, gdist: 500});
    assert.equal(galaxy.v, 35000);
    assert.ok(near(galaxy.z, 35000 / 299792.458));
    assert.ok(Math.abs(hubble({H0: 70, gdist: 10}).age - 13.97) < 0.01);
});

test('X-ray tube: Duane-Hunt cutoff wavelength scales as 1/U and beam power is U*I', () => {
    const lo = xrayTube({Ux: 50, Ix: 4});
    const hi = xrayTube({Ux: 100, Ix: 4});
    assert.ok(near(lo.lambdamin, 1239.84 / 50, 1e-6));
    assert.ok(near(hi.lambdamin, lo.lambdamin / 2, 1e-6));
    assert.equal(lo.Px, 200);
});

test('laser: population inversion above cavity losses crosses lasing threshold', () => {
    assert.equal(laserState({pump: 40, reflect: 95}).lasing, false);
    assert.equal(laserState({pump: 75, reflect: 95}).lasing, true);
    assert.ok(laserState({pump: 80, reflect: 95}).gain > laserState({pump: 80, reflect: 70}).gain);
});

test('binding energy: Fe-56 has higher Eb/A than H-2 and U-235', () => {
    const fe = bindingEnergy({nuclide: 'fe56'});
    const h2 = bindingEnergy({nuclide: 'h2'});
    const u = bindingEnergy({nuclide: 'u235'});
    assert.equal(fe.Z, 26);
    assert.equal(fe.N, 30);
    assert.ok(fe.EbA > h2.EbA && fe.EbA > u.EbA);
    assert.ok(fe.EbA > 8.7 && fe.EbA < 8.9);
});

test('prism dispersion: violet bends more than red and flint disperses more than crown', () => {
    const flint = prismDispersion({glass: 'flint', apex: 60, incidence: 50});
    const crown = prismDispersion({glass: 'crown', apex: 60, incidence: 50});
    assert.ok(flint.devViolet > flint.devRed);
    assert.ok(flint.spread > crown.spread);
});

test('human eye: negative dioptre corrects myopia, positive corrects hyperopia', () => {
    assert.equal(eyeModel({vision: 'myopia', diopter: 0, dobj: 2}).sharp, false);
    assert.equal(eyeModel({vision: 'myopia', diopter: -2.5, dobj: 2}).sharp, true);
    assert.equal(eyeModel({vision: 'hyperopia', diopter: 2.0, dobj: 2}).sharp, true);
});

test('HR diagram: Sun has R=1 R_sun, Betelgeuse is huge and Sirius B is tiny', () => {
    assert.ok(near(hrStar({star: 'sun'}).Rstar, 1, 1e-4));
    assert.ok(hrStar({star: 'betelgeuse'}).Rstar > 500);
    assert.ok(hrStar({star: 'siriusb'}).Rstar < 0.02);
});

test('nearestPoint finds the closest finite point in x', () => {
    const pts = [[0, 1], [1, 3], [2, 5], [3, NaN]];
    assert.deepEqual(nearestPoint(pts, 1.2), [1, 3]);
    assert.deepEqual(nearestPoint(pts, 2.9), [2, 5]);
    assert.equal(nearestPoint([], 1), null);
});
