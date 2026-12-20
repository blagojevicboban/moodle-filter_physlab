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
 * Plane vectors {x, y} for forces, velocities and fields.
 *
 * @module     filter_physlab/engine/vector-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/**
 * A vector.
 *
 * @param {number} x
 * @param {number} y
 * @returns {{x: number, y: number}}
 */
export const vec = (x, y) => ({x, y});

/**
 * Sum of vectors.
 *
 * @param {...{x: number, y: number}} vs
 * @returns {{x: number, y: number}}
 */
export const add = (...vs) => vs.reduce((s, v) => vec(s.x + v.x, s.y + v.y), vec(0, 0));

/**
 * Difference a - b.
 *
 * @param {{x: number, y: number}} a
 * @param {{x: number, y: number}} b
 * @returns {{x: number, y: number}}
 */
export const sub = (a, b) => vec(a.x - b.x, a.y - b.y);

/**
 * A vector times a number.
 *
 * @param {{x: number, y: number}} a
 * @param {number} k
 * @returns {{x: number, y: number}}
 */
export const scale = (a, k) => vec(a.x * k, a.y * k);

/**
 * Dot product.
 *
 * @param {{x: number, y: number}} a
 * @param {{x: number, y: number}} b
 * @returns {number}
 */
export const dot = (a, b) => a.x * b.x + a.y * b.y;

/**
 * The z component of the cross product (positive when b is counter-clockwise from a).
 *
 * @param {{x: number, y: number}} a
 * @param {{x: number, y: number}} b
 * @returns {number}
 */
export const cross = (a, b) => a.x * b.y - a.y * b.x;

/**
 * Length (magnitude).
 *
 * @param {{x: number, y: number}} a
 * @returns {number}
 */
export const length = (a) => Math.hypot(a.x, a.y);

/**
 * Direction in radians from the positive x axis, counter-clockwise.
 *
 * @param {{x: number, y: number}} a
 * @returns {number}
 */
export const angle = (a) => Math.atan2(a.y, a.x);

/**
 * A vector from its magnitude and direction.
 *
 * @param {number} r
 * @param {number} theta radians
 * @returns {{x: number, y: number}}
 */
export const fromPolar = (r, theta) => vec(r * Math.cos(theta), r * Math.sin(theta));

/**
 * The unit vector of a (the zero vector stays zero).
 *
 * @param {{x: number, y: number}} a
 * @returns {{x: number, y: number}}
 */
export const normalize = (a) => {
    const l = length(a);
    return l === 0 ? vec(0, 0) : scale(a, 1 / l);
};

/**
 * Rotate counter-clockwise.
 *
 * @param {{x: number, y: number}} a
 * @param {number} theta radians
 * @returns {{x: number, y: number}}
 */
export const rotate = (a, theta) => vec(
    a.x * Math.cos(theta) - a.y * Math.sin(theta),
    a.x * Math.sin(theta) + a.y * Math.cos(theta)
);
