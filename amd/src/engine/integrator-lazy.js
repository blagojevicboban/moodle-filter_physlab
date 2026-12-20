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
 * Numerical integration of the simulations with a fixed time step, so a simulation gives the same numbers on every
 * computer and at every frame rate: the animation shows the state at the nearest step, it never changes the step.
 *
 * @module     filter_physlab/engine/integrator-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/**
 * y + h * k, element by element.
 *
 * @param {number[]} y
 * @param {number[]} k
 * @param {number} h
 * @returns {number[]}
 */
const axpy = (y, k, h) => y.map((v, i) => v + h * k[i]);

/**
 * One explicit Euler step (for teaching the error it makes; the simulations use rk4 or verlet).
 *
 * @param {Function} f derivative, f(t, y) returns dy/dt as an array
 * @param {number} t
 * @param {number[]} y
 * @param {number} dt
 * @returns {number[]}
 */
export const eulerStep = (f, t, y, dt) => axpy(y, f(t, y), dt);

/**
 * One classical Runge-Kutta step of fourth order.
 *
 * @param {Function} f derivative, f(t, y) returns dy/dt as an array
 * @param {number} t
 * @param {number[]} y
 * @param {number} dt
 * @returns {number[]}
 */
export const rk4Step = (f, t, y, dt) => {
    const k1 = f(t, y);
    const k2 = f(t + dt / 2, axpy(y, k1, dt / 2));
    const k3 = f(t + dt / 2, axpy(y, k2, dt / 2));
    const k4 = f(t + dt, axpy(y, k3, dt));
    return y.map((v, i) => v + dt / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
};

/**
 * One velocity Verlet step: keeps the energy of a conservative system bounded over long runs (orbits, oscillators).
 *
 * @param {Function} accel acceleration, accel(t, x, v) returns an array like x
 * @param {number} t
 * @param {{x: number[], v: number[]}} state
 * @param {number} dt
 * @returns {{x: number[], v: number[]}}
 */
export const verletStep = (accel, t, state, dt) => {
    const a0 = accel(t, state.x, state.v);
    const x = state.x.map((xi, i) => xi + state.v[i] * dt + 0.5 * a0[i] * dt * dt);
    const a1 = accel(t + dt, x, state.v);
    const v = state.v.map((vi, i) => vi + 0.5 * (a0[i] + a1[i]) * dt);
    return {x, v};
};

/** Integration methods by name. */
export const METHODS = ['euler', 'rk4'];

/**
 * Run a simulation of y' = f(t, y) and keep every n-th state.
 *
 * @param {Function} f derivative
 * @param {number[]} y0 initial state
 * @param {{dt: number, steps: number, method?: string, every?: number, t0?: number, stop?: Function}} options
 *     stop(t, y) ends the run early when it returns true (the body hit the ground)
 * @returns {{t: number, y: number[]}[]} the samples, the first is the initial state
 */
export const simulate = (f, y0, options) => {
    const dt = options.dt;
    const step = options.method === 'euler' ? eulerStep : rk4Step;
    const every = Math.max(1, options.every || 1);
    const t0 = options.t0 || 0;
    let y = y0.slice();
    const samples = [{t: t0, y}];
    for (let i = 1; i <= options.steps; i++) {
        // The time from the step count, not by adding dt, so it does not drift.
        const t = t0 + (i - 1) * dt;
        y = step(f, t, y, dt);
        const now = t0 + i * dt;
        const stop = options.stop ? options.stop(now, y) : false;
        if (i % every === 0 || stop) {
            samples.push({t: now, y});
        }
        if (stop) {
            break;
        }
    }
    return samples;
};
