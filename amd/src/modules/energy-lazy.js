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
 * Work and energy (grade 1, mechanics): a pendulum with kinetic and potential energy bars, the loop-the-loop, the lever,
 * the inclined plane as a simple machine, and laboratory exercise I-2 (conservation of energy with a pendulum and a
 * light gate).
 *
 * @module     filter_physlab/modules/energy-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {COLORS, arrow, block, disc, ground, label, line, formatNumber} from '../ui/draw-lazy';
import {rk4Step} from '../engine/integrator-lazy';
import {reading} from '../engine/noise-lazy';
import {G0, range, deg, columnStats} from './common-lazy';

/**
 * The derivative of a pendulum, y = [angle, angular velocity].
 *
 * @param {number} L length in metres
 * @returns {Function}
 */
export const pendulumDerivative = (L) => (t, y) => [y[1], -G0 / L * Math.sin(y[0])];

/**
 * Energies of a pendulum bob.
 *
 * @param {number[]} y [angle, angular velocity]
 * @param {{L: number, m: number}} p
 * @returns {{h: number, v: number, Ek: number, Ep: number, E: number}}
 */
export const pendulumEnergy = (y, p) => {
    const h = p.L * (1 - Math.cos(y[0]));
    const v = p.L * y[1];
    const Ek = p.m * v * v / 2;
    const Ep = p.m * G0 * h;
    return {h, v, Ek, Ep, E: Ek + Ep};
};

/**
 * Draw a pendulum hanging from (0, 0) with energy bars on the right.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {Object} view
 * @param {number} angle
 * @param {Object} p
 * @param {Object} v values with Ek, Ep
 */
const drawPendulum = (ctx, view, angle, p, v) => {
    const x = p.L * Math.sin(angle);
    const y = -p.L * Math.cos(angle);
    line(ctx, [view.X(-0.4 * p.L), view.Y(0), view.X(0.4 * p.L), view.Y(0)], COLORS.ink, 4);
    line(ctx, [view.X(0), view.Y(-p.L), view.X(0), view.Y(-p.L) + 1], COLORS.muted, 1);
    line(ctx, [view.X(-1.1 * p.L), view.Y(-p.L), view.X(1.1 * p.L), view.Y(-p.L)], COLORS.muted, 1, [3, 4]);
    line(ctx, [view.X(0), view.Y(0), view.X(x), view.Y(y)], COLORS.ink, 1.5);
    disc(ctx, view.X(x), view.Y(y), Math.max(view.S(0.05 * p.L), 9) * Math.cbrt(p.m / 0.5), COLORS.body);
    // Energy bars.
    const E = Math.max(v.Ek + v.Ep, 1e-9);
    const left = view.width - 110;
    const base = view.height - 30;
    const tall = view.height - 70;
    [['Ek', v.Ek, COLORS.kinetic], ['Ep', v.Ep, COLORS.potential], ['E', v.Ek + v.Ep, COLORS.total]]
        .forEach(([name, value, color], i) => {
            const hpx = tall * value / E;
            ctx.save();
            ctx.fillStyle = color;
            ctx.fillRect(left + i * 34, base - hpx, 24, hpx);
            ctx.restore();
            label(ctx, name, left + i * 34 + 12, base + 16, {align: 'center', size: 12, bold: true});
        });
};

const pendulum = {
    params: [
        range('L', 0.2, 2, 0.05, 1, 'm'),
        range('m', 0.1, 2, 0.1, 0.5, 'kg'),
        range('theta0', 5, 90, 1, 30, '°'),
    ],
    dt: 0.001,
    world: (p) => ({xmin: -1.4 * p.L, xmax: 2.2 * p.L, ymin: -1.2 * p.L, ymax: 0.2 * p.L}),
    init: (p) => ({t: 0, y: [deg(p.theta0), 0]}),
    step: (s, p, dt) => ({t: s.t + dt, y: rk4Step(pendulumDerivative(p.L), s.t, s.y, dt)}),
    done: (s) => s.t >= 20,
    values: (s, p) => ({t: s.t, angle: s.y[0] * 180 / Math.PI, ...pendulumEnergy(s.y, p)}),
    readouts: [{id: 't', unit: 's'}, {id: 'h', unit: 'm'}, {id: 'v', unit: 'm/s'}, {id: 'Ek', unit: 'J'},
        {id: 'Ep', unit: 'J'}, {id: 'E', unit: 'J'}],
    graphs: [{x: 't', y: ['Ek', 'Ep', 'E']}],
    draw: (ctx, view, s, p, v) => drawPendulum(ctx, view, s.y[0], p, v),
};

/** Ramp angle of the loop-the-loop track. */
const RAMP = deg(40);

/**
 * The loop-the-loop track: a straight ramp from height h, a flat stretch, a full circle of radius R and a flat exit.
 * Returns the point and direction of the track at a distance s along it.
 *
 * @param {number} s
 * @param {{h: number, R: number}} p
 * @returns {{x: number, y: number, phi: number|null, part: string}} phi is the angle on the loop from the bottom,
 *     counter-clockwise
 */
export const trackAt = (s, p) => {
    const ramp = p.h / Math.sin(RAMP);
    const x0 = -p.h / Math.tan(RAMP) - 1;
    if (s < ramp) {
        return {x: x0 + s * Math.cos(RAMP), y: p.h - s * Math.sin(RAMP), phi: null, part: 'ramp'};
    }
    if (s < ramp + 1) {
        return {x: s - ramp - 1, y: 0, phi: null, part: 'flat'};
    }
    const loop = 2 * Math.PI * p.R;
    if (s < ramp + 1 + loop) {
        const phi = (s - ramp - 1) / p.R;
        return {x: p.R * Math.sin(phi), y: p.R - p.R * Math.cos(phi), phi, part: 'loop'};
    }
    return {x: s - ramp - 1 - loop, y: 0, phi: null, part: 'exit'};
};

/**
 * The lowest starting height that takes a cart round a loop of radius R without friction: at the top v² = g R,
 * so h = 2R + R/2.
 *
 * @param {number} R
 * @returns {number}
 */
export const minimumLoopHeight = (R) => 2.5 * R;

/**
 * One step of the cart on the track: speed from energy, falling off the loop when the normal force would be negative,
 * then a free flight.
 *
 * @param {Object} s state {t, s, dir, flying, x, y, vx, vy, result}
 * @param {Object} p
 * @param {number} dt
 * @returns {Object}
 */
export const loopStep = (s, p, dt) => {
    if (s.result) {
        return s;
    }
    if (s.flying) {
        const vy = s.vy - G0 * dt;
        const x = s.x + s.vx * dt;
        const y = s.y + vy * dt;
        return y <= 0 ? {...s, t: s.t + dt, x, y: 0, vy: 0, vx: 0, result: 'fell'} : {...s, t: s.t + dt, x, y, vy};
    }
    const here = trackAt(s.s, p);
    const v2 = 2 * G0 * (p.h - here.y);
    const v = Math.sqrt(Math.max(v2, 0));
    if (here.phi !== null) {
        // Normal force per mass: v²/R + g cos(phi); the cart leaves the track when it would be negative.
        if (v * v / p.R + G0 * Math.cos(here.phi) < 0) {
            return {...s, flying: true, x: here.x, y: here.y, vx: s.dir * v * Math.cos(here.phi),
                vy: s.dir * v * Math.sin(here.phi)};
        }
    }
    let dir = s.dir;
    let next = s.s + dir * Math.max(v, 0.05) * dt;
    if (2 * G0 * (p.h - trackAt(next, p).y) <= 0) {
        dir = -dir;
        next = s.s;
    }
    const after = trackAt(next, p);
    const ramp = p.h / Math.sin(RAMP);
    let result = null;
    if (after.part === 'exit' && after.x > 1.5 * p.R) {
        result = 'completed';
    } else if (next < ramp * 0.02 && dir < 0) {
        result = 'back';
    }
    return {...s, t: s.t + dt, s: next, dir, x: after.x, y: after.y, result};
};

const loop = {
    params: [
        range('h', 0.5, 5, 0.05, 2, 'm'),
        range('R', 0.4, 1.5, 0.05, 1, 'm'),
    ],
    dt: 0.0005,
    world: (p) => ({xmin: -p.h / Math.tan(RAMP) - 1.6, xmax: 3 * p.R + 0.5, ymin: -0.4, ymax: Math.max(p.h, 2 * p.R) + 0.6}),
    init: (p) => {
        const start = trackAt(0.001, p);
        return {t: 0, s: 0.001, dir: 1, flying: false, x: start.x, y: start.y, vx: 0, vy: 0, result: null};
    },
    step: loopStep,
    done: (s) => s.result !== null || s.t >= 30,
    values: (s, p) => {
        let v = s.flying ? Math.hypot(s.vx, s.vy) : Math.sqrt(Math.max(2 * G0 * (p.h - s.y), 0));
        if (s.t === 0) {
            v = 0;
        }
        return {t: s.t, y: s.y, v, hmin: minimumLoopHeight(p.R)};
    },
    readouts: [{id: 't', unit: 's'}, {id: 'y', unit: 'm'}, {id: 'v', unit: 'm/s'}, {id: 'hmin', unit: 'm'}],
    // The answer of the loop-the-loop question: hidden in a poe exercise until the experiment has been observed.
    secret: ['hmin'],
    graphs: [{x: 't', y: ['v']}],
    draw: (ctx, view, s, p, values) => {
        ground(ctx, view, 0);
        const total = p.h / Math.sin(RAMP) + 1 + 2 * Math.PI * p.R + 3 * p.R;
        const points = [];
        for (let i = 0; i <= 400; i++) {
            const at = trackAt(total * i / 400, p);
            points.push(view.X(at.x), view.Y(at.y));
        }
        line(ctx, points, COLORS.ink, 3);
        if (Number.isFinite(values.hmin)) {
            line(ctx, [view.X(view.box.xmin), view.Y(values.hmin), view.X(view.box.xmax), view.Y(values.hmin)],
                COLORS.muted, 1, [4, 4]);
            label(ctx, '2.5 R', view.X(view.box.xmax) - 4, view.Y(values.hmin) - 4, {align: 'right', size: 11,
                color: COLORS.muted});
        }
        disc(ctx, view.X(s.x), view.Y(s.y), Math.max(view.S(0.1), 7), s.result === 'fell' ? COLORS.acceleration : COLORS.body2);
    },
};

/**
 * The turning effects (torques) of two masses on a lever: m1 on the left at d1, m2 on the right at d2.
 *
 * @param {{m1: number, d1: number, m2: number, d2: number}} p
 * @returns {{M1: number, M2: number, net: number, balanced: boolean, F2: number}} F2 is the force on the right that
 *     balances the left
 */
export const leverTorques = (p) => {
    const M1 = p.m1 * G0 * p.d1;
    const M2 = p.m2 * G0 * p.d2;
    return {M1, M2, net: M2 - M1, balanced: Math.abs(M2 - M1) < 1e-9 * Math.max(M1, M2, 1), F2: M1 / p.d2};
};

const lever = {
    params: [
        range('m1', 0.1, 5, 0.1, 2, 'kg'),
        range('d1', 0.1, 1, 0.05, 0.5, 'm'),
        range('m2', 0.1, 5, 0.1, 1, 'kg'),
        range('d2', 0.1, 1, 0.05, 1, 'm'),
    ],
    world: () => ({xmin: -1.3, xmax: 1.3, ymin: -0.6, ymax: 0.9}),
    init: () => ({t: 0}),
    values: (s, p) => {
        const r = leverTorques(p);
        return {M1: r.M1, M2: r.M2, net: r.net, F2: r.F2};
    },
    readouts: [{id: 'M1', unit: 'N·m'}, {id: 'M2', unit: 'N·m'}, {id: 'net', unit: 'N·m'}, {id: 'F2', unit: 'N'}],
    graphs: [],
    draw: (ctx, view, s, p, v) => {
        ground(ctx, view, -0.5);
        ctx.save();
        ctx.fillStyle = COLORS.muted;
        ctx.beginPath();
        ctx.moveTo(view.X(0), view.Y(0));
        ctx.lineTo(view.X(-0.15), view.Y(-0.5));
        ctx.lineTo(view.X(0.15), view.Y(-0.5));
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        // The beam tilts towards the larger torque, at most 12 degrees.
        const tilt = Math.abs(v.net) < 1e-9 ? 0 : -Math.sign(v.net) * Math.min(deg(12), Math.abs(v.net) / 20);
        const end = (d) => ({x: d * Math.cos(tilt), y: d * Math.sin(tilt)});
        const a = end(-1.1);
        const b = end(1.1);
        line(ctx, [view.X(a.x), view.Y(a.y), view.X(b.x), view.Y(b.y)], COLORS.ink, 5);
        const left = end(-p.d1);
        const right = end(p.d2);
        block(ctx, view.X(left.x), view.Y(left.y), view.S(0.12) * Math.cbrt(p.m1) * 1.5,
            view.S(0.12) * Math.cbrt(p.m1) * 1.5, tilt, COLORS.body, '1');
        block(ctx, view.X(right.x), view.Y(right.y), view.S(0.12) * Math.cbrt(p.m2) * 1.5,
            view.S(0.12) * Math.cbrt(p.m2) * 1.5, tilt, COLORS.body2, '2');
    },
};

/**
 * The inclined plane as a simple machine: pushing a load slowly up a ramp of length L to height h with friction.
 *
 * @param {{m: number, h: number, L: number, mu: number}} p
 * @returns {{F: number, Win: number, Wuse: number, eta: number, gain: number}}
 */
export const rampMachine = (p) => {
    const alpha = Math.asin(Math.min(p.h / p.L, 1));
    const F = p.m * G0 * (Math.sin(alpha) + p.mu * Math.cos(alpha));
    const Win = F * p.L;
    const Wuse = p.m * G0 * p.h;
    return {F, Win, Wuse, eta: Wuse / Win, gain: p.m * G0 / F};
};

const machine = {
    params: [
        range('m', 10, 200, 5, 50, 'kg'),
        range('h', 0.2, 2, 0.1, 1, 'm'),
        range('L', 2, 8, 0.1, 4, 'm'),
        range('mu', 0, 0.5, 0.01, 0.1, ''),
    ],
    world: (p) => ({xmin: -0.5, xmax: p.L + 0.5, ymin: -0.4, ymax: Math.max(p.h, 1) + 0.6}),
    init: () => ({t: 0}),
    values: (s, p) => ({...rampMachine(p), eta: rampMachine(p).eta * 100}),
    readouts: [{id: 'F', unit: 'N'}, {id: 'Win', unit: 'J'}, {id: 'Wuse', unit: 'J'}, {id: 'eta', unit: '%'},
        {id: 'gain', unit: ''}],
    graphs: [],
    draw: (ctx, view, s, p, v) => {
        ground(ctx, view, 0);
        const run = Math.sqrt(Math.max(p.L * p.L - p.h * p.h, 0));
        line(ctx, [view.X(0), view.Y(0), view.X(run), view.Y(p.h)], COLORS.ground, 3);
        line(ctx, [view.X(run), view.Y(p.h), view.X(run), view.Y(0)], COLORS.muted, 1, [4, 4]);
        label(ctx, `h = ${formatNumber(p.h, 2)} m`, view.X(run) + 6, view.Y(p.h / 2));
        const alpha = Math.atan2(p.h, run);
        const at = 0.45;
        const bx = view.X(run * at);
        const by = view.Y(p.h * at);
        block(ctx, bx, by, view.S(0.4), view.S(0.3), alpha, COLORS.body, `${formatNumber(p.m, 3)} kg`);
        const k = 60 / (p.m * G0);
        arrow(ctx, bx - 30 * Math.cos(alpha), by + 30 * Math.sin(alpha) - 12, bx - 30 * Math.cos(alpha) +
            k * v.F * Math.cos(alpha), by + 30 * Math.sin(alpha) - 12 - k * v.F * Math.sin(alpha), COLORS.applied, 'F');
    },
};

/** Light gate of laboratory exercise I-2: diameter of the ball, and the instruments. */
export const GATE = {diameter: 0.02, ruler: {sd: 0.002, resolution: 0.001}, timer: {relative: 0.01, resolution: 0.0001}};

/**
 * One measurement of exercise I-2: the height of release read on a ruler and the time the ball takes through the
 * light gate at the bottom; the speed, Ep and Ek follow.
 *
 * @param {Object} rng seeded generator
 * @param {{L: number, m: number, theta0: number}} p
 * @returns {{h: number, dt: number, v: number, Ep: number, Ek: number, ratio: number}}
 */
export const gateMeasurement = (rng, p) => {
    const hTrue = p.L * (1 - Math.cos(deg(p.theta0)));
    // A little energy is lost to air: about one percent.
    const vTrue = Math.sqrt(2 * G0 * hTrue * 0.99);
    const h = reading(rng, hTrue, GATE.ruler);
    const dt = reading(rng, GATE.diameter / vTrue, GATE.timer);
    const v = GATE.diameter / dt;
    const Ep = p.m * G0 * h;
    const Ek = p.m * v * v / 2;
    return {h, dt, v, Ep, Ek, ratio: Ek / Ep};
};

const pendulumLab = {
    ...pendulum,
    params: [
        range('L', 0.5, 1.5, 0.05, 1, 'm'),
        range('m', 0.1, 1, 0.05, 0.2, 'kg'),
        range('theta0', 10, 70, 1, 30, '°'),
    ],
    actions: [{id: 'measure', run: (s, p, rng) => ({state: s, row: gateMeasurement(rng, p)})}],
    table: {
        columns: [{id: 'h', unit: 'm'}, {id: 'dt', unit: 's'}, {id: 'v', unit: 'm/s'}, {id: 'Ep', unit: 'J'},
            {id: 'Ek', unit: 'J'}, {id: 'ratio', unit: ''}],
        summaryIds: ['ratiomean', 'sem'],
        summary: (rows) => {
            const r = columnStats(rows, 'ratio');
            return [{id: 'ratiomean', value: r.mean, unit: ''}, {id: 'sem', value: r.sem, unit: ''}];
        },
    },
    draw: (ctx, view, s, p, v) => {
        drawPendulum(ctx, view, s.y[0], p, v);
        // The light gate at the bottom.
        const y = view.Y(-p.L);
        ctx.save();
        ctx.fillStyle = COLORS.acceleration;
        ctx.fillRect(view.X(-0.08 * p.L) - 4, y - 18, 8, 36);
        ctx.fillRect(view.X(0.08 * p.L) - 4, y - 18, 8, 36);
        ctx.restore();
        line(ctx, [view.X(-0.08 * p.L), y, view.X(0.08 * p.L), y], COLORS.acceleration, 1, [2, 2]);
    },
};

/** The simulations of the module, by id; the first is the default. */
export const SIMS = {pendulum, loop, lever, machine, 'pendulum_lab': pendulumLab};
