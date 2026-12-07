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
 * node --import ./tests/register.mjs tests/fixtures/make-vectors.mjs, then copy the three files to qtype_physlab.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRng, hashSeed, reading} from '../../amd/src/engine/noise.js';
import {parseQuantity, convert} from '../../amd/src/engine/units.js';
import {linearFit, originFit, mean, stdev} from '../../amd/src/engine/fit.js';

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

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
    const write = (name, data) => fs.writeFileSync(path.join(dir, name), JSON.stringify(data, null, 2) + '\n');
    write('noise-vectors.json', noiseVectors());
    write('units-vectors.json', unitVectors());
    write('fit-vectors.json', fitVectors());
}
