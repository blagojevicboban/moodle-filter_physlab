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
 * Seeded measurement noise: the same seed gives the same readings in the browser and on the server.
 *
 * The generator is mulberry32 and the seed of a text is its FNV-1a hash. qtype_physlab has a PHP copy of this file
 * (classes/local/noise.php); both are tested against the same vectors (tests/fixtures/noise-vectors.json), so the
 * server can rebuild the measurements a student saw.
 *
 * @module     filter_physlab/engine/noise-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/* eslint-disable no-bitwise */

/**
 * The 32-bit FNV-1a hash of the UTF-8 bytes of a text.
 *
 * @param {string} text
 * @returns {number} unsigned 32-bit integer
 */
export const hashSeed = (text) => {
    let hash = 0x811c9dc5;
    for (const byte of new TextEncoder().encode(String(text))) {
        hash = Math.imul((hash ^ byte) >>> 0, 0x01000193) >>> 0;
    }
    return hash;
};

/**
 * Round half up, the same in JavaScript and PHP (PHP's round() rounds half away from zero).
 *
 * @param {number} value
 * @returns {number}
 */
export const roundHalfUp = (value) => Math.floor(value + 0.5);

/**
 * A seeded random number generator.
 *
 * @param {number|string} seed a whole number (used modulo 2^32) or a text that is hashed
 * @returns {{next: Function, uniform: Function, int: Function, gauss: Function}}
 */
export const createRng = (seed) => {
    let state = typeof seed === 'number' ? (Math.floor(seed) >>> 0) : hashSeed(seed);

    /**
     * The next number in [0, 1).
     *
     * @returns {number}
     */
    const next = () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul((t ^ (t >>> 15)) >>> 0, (t | 1) >>> 0) >>> 0;
        t = (t ^ ((t + Math.imul((t ^ (t >>> 7)) >>> 0, (t | 61) >>> 0)) >>> 0)) >>> 0;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    return {
        next,
        /**
         * A number in [min, max).
         *
         * @param {number} min
         * @param {number} max
         * @returns {number}
         */
        uniform: (min, max) => min + (max - min) * next(),
        /**
         * A whole number from min to max, both included.
         *
         * @param {number} min
         * @param {number} max
         * @returns {number}
         */
        'int': (min, max) => min + Math.floor(next() * (max - min + 1)),
        /**
         * A normally distributed number (Box-Muller; uses two numbers of the sequence).
         *
         * @param {number} mean
         * @param {number} sd standard deviation
         * @returns {number}
         */
        gauss: (mean = 0, sd = 1) => {
            const u1 = 1 - next();
            const u2 = next();
            return mean + sd * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
        },
    };
};

/**
 * One reading of an instrument: the true value with normal noise, rounded to the resolution of the instrument.
 *
 * @param {{gauss: Function}} rng
 * @param {number} value the true value
 * @param {{sd?: number, relative?: number, resolution?: number}} instrument absolute and relative standard deviation,
 *     smallest step of the scale
 * @returns {number}
 */
export const reading = (rng, value, instrument = {}) => {
    const sd = (instrument.sd || 0) + Math.abs(value) * (instrument.relative || 0);
    let result = rng.gauss(value, sd);
    const resolution = instrument.resolution || 0;
    if (resolution > 0) {
        result = roundHalfUp(result / resolution) * resolution;
    }
    return result;
};
