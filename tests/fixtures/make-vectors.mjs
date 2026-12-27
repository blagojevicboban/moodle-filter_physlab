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
 * Writes the vectors that the JavaScript engine and the PHP copy in qtype_physlab are both tested against:
 * node --import ./tests/register.mjs tests/fixtures/make-vectors.mjs, then copy the four files to qtype_physlab.
 * lab-vectors.json holds measurements of the laboratory exercises as students get them: the PHP checks must accept
 * every row and compute the same summary.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRng, hashSeed, reading} from '../../amd/src/engine/noise-lazy.js';
import {parseQuantity, convert} from '../../amd/src/engine/units-lazy.js';
import {linearFit, originFit, mean, stdev} from '../../amd/src/engine/fit-lazy.js';
import {SIMS as electro} from '../../amd/src/modules/electrostatics-lazy.js';
import {SIMS as energy} from '../../amd/src/modules/energy-lazy.js';
import {SIMS as thermal, freezerStep} from '../../amd/src/modules/thermal-lazy.js';
import {SIMS as gravity, RULER, reactionTime} from '../../amd/src/modules/gravity-lazy.js';
import {SIMS as magnetism} from '../../amd/src/modules/magnetism-lazy.js';
import {SIMS as oscillations} from '../../amd/src/modules/oscillations-lazy.js';
import {SIMS as optics} from '../../amd/src/modules/optics-lazy.js';
import {SIMS as measureSims} from '../../amd/src/modules/measure-lazy.js';

const dir = path.dirname(fileURLToPath(import.meta.url));

/**
 * The noise vectors: hashes of texts, the first numbers of some seeds, gauss numbers and instrument readings.
 *
 * @returns {Object}
 */
export const noiseVectors = () => {
    const texts = ['', 'a', 'physlab', 'q42-attempt7', 'Ђурђевак čćžšđ'];
    const seeds = [0, 1, 42, 4294967295, 'q42-attempt7'];
    return {
        hashes: texts.map((text) => ({text, hash: hashSeed(text)})),
        sequences: seeds.map((seed) => {
            const rng = createRng(seed);
            return {seed, next: Array.from({length: 8}, () => rng.next())};
        }),
        gauss: seeds.map((seed) => {
            const rng = createRng(seed);
            return {seed, values: Array.from({length: 4}, () => rng.gauss(9.81, 0.05))};
        }),
        readings: [
            {seed: 'stopwatch', value: 1.4189, instrument: {sd: 0.05, resolution: 0.01}},
            {seed: 'ruler', value: 0.4523, instrument: {sd: 0.0005, resolution: 0.001}},
            {seed: 'thermometer', value: 36.6, instrument: {relative: 0.01, resolution: 0.1}},
        ].map((c) => {
            const rng = createRng(c.seed);
            return {...c, readings: Array.from({length: 5}, () => reading(rng, c.value, c.instrument))};
        }),
    };
};

/** Quantities as students type them. */
export const QUANTITIES = [
    '72 km/h', '9,81 m/s^2', '9.81 m/s²', '1.6·10^-19 C', '1,6 × 10⁻¹⁹ C', '3e8 m/s', '25 °C', '300 K', '2 kWh',
    '4200 J/(kg*K)', '4,2 kJ/(kg·K)', '5 MeV', '50 Hz', '230 V', '4.7 kΩ', '100 hPa', '1 atm', '0.5 mm', '2 min',
    '12 N m', '3 kg m/s2', '10 mA', '1 au', '45 °', '-3.5 m/s', '.5 L', '7', 'abc', '5 foo', '5 m//s',
];

/**
 * The unit vectors: parsed quantities and conversions.
 *
 * @returns {Object}
 */
export const unitVectors = () => ({
    quantities: QUANTITIES.map((text) => ({text, result: parseQuantity(text)})),
    conversions: [
        [72, 'km/h', 'm/s'], [1, 'kWh', 'J'], [25, '°C', 'K'], [300, 'K', '°C'], [1, 'atm', 'hPa'], [1, 'eV', 'J'],
        [5, 'm', 's'],
    ].map(([value, from, to]) => ({value, from, to, result: convert(value, from, to)})),
});

/**
 * The fit vectors: a pendulum T²(l) table, a line through the origin and the statistics of a list.
 *
 * @returns {Object}
 */
export const fitVectors = () => {
    const ls = [0.3, 0.5, 0.7, 0.9, 1.1];
    const t2 = [1.21, 2.02, 2.80, 3.63, 4.41];
    const times = [0.212, 0.198, 0.225, 0.205, 0.219, 0.201];
    return {
        linear: {xs: ls, ys: t2, result: linearFit(ls, t2)},
        origin: {xs: ls, ys: t2, result: originFit(ls, t2)},
        stats: {xs: times, mean: mean(times), stdev: stdev(times)},
    };
};

/**
 * Measurements of the laboratory exercises, as the workspace makes them: one seed per case, the first numbers of the
 * generator go to the hidden values (init), then one reading per press of Measure.
 *
 * @returns {Object[]} {preset, seed, rows, summary: {id: value}, truth}
 */
export const labVectors = () => {
    const cases = [];
    const add = (preset, seed, sim, rows, p, truth = {}) => {
        const summary = {};
        sim.table.summary(rows, p).forEach((s) => {
            summary[s.id] = s.value;
        });
        cases.push({preset, seed, rows, summary, truth});
    };
    const measure = (sim, state, p, rng) => sim.actions.find((a) => a.id === 'measure').run(state, p, rng).row;
    [1, 7, 12345, 4000000000].forEach((seed) => {
        const rng = createRng(seed);
        const state = electro.ohm.init({U: 3}, rng);
        const rows = [1, 2.5, 4, 5.5, 7, 8.5, 10, 12].map((U) => measure(electro.ohm, state, {U}, rng));
        add('lab-ohm', seed, electro.ohm, rows, {U: 12}, {R: state.R});
    });
    [3, 99].forEach((seed) => {
        const rng = createRng(seed);
        const rows = [];
        [[1, 0.2, 10], [1, 0.2, 30], [0.5, 0.5, 45], [1.5, 0.1, 60], [1, 0.2, 70]].forEach(([L, m, theta0]) => {
            const p = {L, m, theta0};
            rows.push(measure(energy.pendulum_lab, energy.pendulum_lab.init(p, rng), p, rng));
        });
        add('lab-energy-pendulum', seed, energy.pendulum_lab, rows, {});
    });
    [5, 77].forEach((seed) => {
        const rng = createRng(seed);
        const rows = [];
        [[0.1, 80, 0.2, 20, 30], [0.2, 60, 0.2, 10, 45], [0.05, 90, 0.4, 25, 60], [0.3, 45, 0.1, 5, 89],
            [0.15, 70, 0.15, 15, 20]].forEach(([m1, T1, m2, T2, t]) => {
            rows.push(measure(thermal.calorimeter, {t}, {m1, T1, m2, T2}, rng));
        });
        add('lab-mixing-water', seed, thermal.calorimeter, rows, {});
    });
    [11, 2024].forEach((seed) => {
        const rng = createRng(seed);
        const rows = [];
        [0, 20, 40, 60, 80, 100].forEach((salt, i) => {
            const p = {salt};
            let state = thermal.freezing.init(p, rng);
            // Early on the plateau, as a student reads it; the step limit keeps a case that never freezes finite.
            const frozen = 0.02 + 0.03 * i;
            for (let step = 0; state.frozen < frozen && step < 100000; step++) {
                state = freezerStep(state, p, 0.002);
            }
            rows.push(measure(thermal.freezing, state, p, rng));
        });
        add('lab-salt-freezing', seed, thermal.freezing, rows, {});
    });
    [8, 31].forEach((seed) => {
        const rng = createRng(seed);
        const rows = Array.from({length: 10}, () => {
            const d = reading(rng, rng.uniform(0.08, 0.3), {resolution: RULER.resolution});
            return {d, t: reactionTime(d)};
        });
        add('lab-reaction-time', seed, gravity.reaction, rows, {});
    });
    [4, 1234].forEach((seed) => {
        const rng = createRng(seed);
        const sim = magnetism.tangent;
        const state = sim.init({N: 5, I: 0}, rng);
        const rows = [[5, 0.1], [5, 0.2], [5, 0.3], [5, 0.5], [10, 0.3], [10, 0.4], [20, 0.25]]
            .map(([N, I]) => measure(sim, state, {N, I}, rng));
        add('lab-tangent-galvanometer', seed, sim, rows, {}, {Bh: state.Bh});
    });
    [6, 500].forEach((seed) => {
        const rng = createRng(seed);
        const sim = oscillations.pendulum_g;
        const rows = [0.3, 0.6, 0.9, 1.2, 1.5, 2].map((L) => measure(sim, sim.init({L}, rng), {L}, rng));
        add('lab-g-pendulum', seed, sim, rows, {});
    });
    [9, 2468].forEach((seed) => {
        const rng = createRng(seed);
        const sim = optics.laser;
        const state = sim.init({Lwall: 1}, rng);
        const rows = [1, 2, 3.5, 5, 7, 8.5, 10].map((Lwall) => measure(sim, state, {Lwall}, rng));
        add('lab-laser-divergence', seed, sim, rows, {}, {theta: state.theta});
    });
    ['ruler', 'stopwatch'].forEach((instrument) => {
        [5, 77].forEach((seed) => {
            const rng = createRng(seed);
            const sim = measureSims.repeat;
            const p = {instrument};
            let state = sim.init(p, rng);
            const truth = state.truth;
            const rows = [];
            for (let i = 0; i < 10; i++) {
                const result = sim.actions[0].run(state, p, rng);
                state = result.state;
                rows.push(result.row);
            }
            add('measure-' + instrument, seed, sim, rows, p, {truth});
        });
    });
    return cases;
};

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
    const write = (name, data) => fs.writeFileSync(path.join(dir, name), JSON.stringify(data, null, 2) + '\n');
    write('noise-vectors.json', noiseVectors());
    write('units-vectors.json', unitVectors());
    write('fit-vectors.json', fitVectors());
    write('lab-vectors.json', labVectors());
}
