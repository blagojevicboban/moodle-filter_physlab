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
 * Shared pieces of the simulation modules: parameter definitions and constants.
 *
 * A simulation is an object with:
 * - params: the controls (range, check, select or text), each with an id and a default value;
 * - world(p): the box of the scene in metres; init(p, rng): the first state, with t;
 * - step(s, p, dt, now): the next state (omitted for a static tool, which is redrawn when a control changes);
 * - done(s, p): true when a run is over; values(s, p): the numbers of the state by id;
 * - readouts, graphs, table, actions: what the workspace shows and the buttons of the tool (a readout or a column with
 *   whole: true is a count, shown without decimals);
 * - draw(ctx, view, s, p, values): the scene.
 * Labels come from the language strings: param_<id>, q_<id> for quantities, opt_<param>_<value>, action_<id>.
 *
 * @module     filter_physlab/modules/common-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {mean, stdev} from '../engine/fit-lazy';

/** Standard gravity in m/s². */
export const G0 = 9.81;

/** The gravitational constant in N m²/kg². */
export const GRAVITATIONAL = 6.674e-11;

/** Mass and radius of the Earth. */
export const EARTH = {mass: 5.972e24, radius: 6.371e6};

/** Gravitational acceleration on the surface, by place. */
export const GRAVITY = {earth: 9.81, moon: 1.62, mars: 3.71, jupiter: 24.79};

/**
 * Degrees to radians.
 *
 * @param {number} degrees
 * @returns {number}
 */
export const deg = (degrees) => degrees * Math.PI / 180;

/**
 * A slider.
 *
 * @param {string} id
 * @param {number} min
 * @param {number} max
 * @param {number} step
 * @param {number} value default
 * @param {string} unit
 * @returns {Object}
 */
export const range = (id, min, max, step, value, unit = '') => ({id, type: 'range', min, max, step, value, unit});

/**
 * A check box.
 *
 * @param {string} id
 * @param {boolean} value default
 * @returns {Object}
 */
export const check = (id, value) => ({id, type: 'check', value});

/**
 * A choice; the labels are the strings opt_<id>_<option>.
 *
 * @param {string} id
 * @param {string[]} options
 * @param {string} value default
 * @returns {Object}
 */
export const select = (id, options, value) => ({id, type: 'select', options, value});

/**
 * A text field.
 *
 * @param {string} id
 * @param {string} value default
 * @returns {Object}
 */
export const text = (id, value) => ({id, type: 'text', value});

/**
 * The values of the parameters: the defaults, then the given ones that are valid (a slider value is clamped).
 *
 * @param {Object[]} params definitions
 * @param {Object} [given] values from the scenario or the controls
 * @returns {Object} by id
 */
export const paramValues = (params, given = {}) => {
    const values = {};
    params.forEach((def) => {
        const value = given[def.id];
        values[def.id] = def.value;
        if (def.type === 'range' && typeof value === 'number' && Number.isFinite(value)) {
            values[def.id] = Math.min(def.max, Math.max(def.min, value));
        } else if (def.type === 'check' && typeof value === 'boolean') {
            values[def.id] = value;
        } else if (def.type === 'select' && def.options.includes(value)) {
            values[def.id] = value;
        } else if (def.type === 'text' && typeof value === 'string' && value.length <= 200) {
            values[def.id] = value;
        }
    });
    return values;
};

/**
 * Mean, standard deviation and standard error of a column of a table.
 *
 * @param {Object[]} rows
 * @param {string} id column
 * @returns {{mean: number, sd: number, sem: number, n: number}}
 */
export const columnStats = (rows, id) => {
    const xs = rows.map((r) => r[id]).filter((x) => Number.isFinite(x));
    const sd = stdev(xs);
    return {mean: mean(xs), sd, sem: sd / Math.sqrt(xs.length), n: xs.length};
};
