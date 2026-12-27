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
 * Forces and Newton's laws (grade 1, mechanics): a block on a horizontal or inclined surface with friction and the free
 * body diagram, two carts pushing each other apart (third law), and the weight in a lift.
 *
 * @module     filter_physlab/modules/dynamics-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {COLORS, arrow, block, ground, label, line, formatNumber} from '../ui/draw-lazy';
import {G0, range, check, select, deg} from './common-lazy';

/** Length of the surface in metres; the block starts in the middle. */
export const SLOPE_LENGTH = 10;

/**
 * The forces on a block on a slope, along the slope (positive up the slope) and across it.
 *
 * @param {{m: number, angle: number, mu: number, F: number}} p F is the applied force along the slope
 * @param {number} v velocity along the slope
 * @returns {{W: number, N: number, gravity: number, friction: number, net: number, a: number, sticks: boolean}}
 */
export const slopeForces = (p, v) => {
    const alpha = deg(p.angle);
    const W = p.m * G0;
    const N = W * Math.cos(alpha);
    const gravity = -W * Math.sin(alpha);
    const drive = p.F + gravity;
    const limit = p.mu * N;
    let friction;
    let sticks = false;
    if (v !== 0) {
        friction = -Math.sign(v) * limit;
    } else if (Math.abs(drive) <= limit) {
        friction = -drive;
        sticks = true;
    } else {
        friction = -Math.sign(drive) * limit;
    }
    const net = drive + friction;
    return {W, N, gravity, friction, net, a: net / p.m, sticks};
};

/**
 * One step of the block: semi-implicit Euler, stopping at rest instead of reversing through it (friction).
 *
 * @param {{t: number, s: number, v: number}} state
 * @param {Object} p
 * @param {number} dt
 * @returns {{t: number, s: number, v: number}}
 */
export const slopeStep = (state, p, dt) => {
    const f = slopeForces(p, state.v);
    let v = state.v + f.a * dt;
    if (state.v !== 0 && Math.sign(v) !== Math.sign(state.v)) {
        v = 0;
    }
    return {t: state.t + dt, s: state.s + v * dt, v};
};

/** How long the spring pushes the carts apart, in seconds. */
export const PUSH_TIME = 0.2;

/**
 * Two carts pushed apart by a spring with a constant force for PUSH_TIME: equal and opposite forces (third law), so
 * the total momentum stays zero.
 *
 * @param {number} t
 * @param {{m1: number, m2: number, F: number}} p
 * @returns {{v1: number, v2: number, x1: number, x2: number, F1: number, F2: number, p: number}}
 */
export const cartsAt = (t, p) => {
    const tp = Math.min(t, PUSH_TIME);
    const a1 = -p.F / p.m1;
    const a2 = p.F / p.m2;
    const v1 = a1 * tp;
    const v2 = a2 * tp;
    const after = Math.max(0, t - PUSH_TIME);
    const x1 = -0.4 + a1 * tp * tp / 2 + v1 * after;
    const x2 = 0.4 + a2 * tp * tp / 2 + v2 * after;
    const pushing = t < PUSH_TIME;
    return {v1, v2, x1, x2, F1: pushing ? -p.F : 0, F2: pushing ? p.F : 0, p: p.m1 * v1 + p.m2 * v2};
};

/**
 * The acceleration of the lift at a time: a trip up (speed up, steady, slow down) or a fall with the cable cut.
 *
 * @param {number} t
 * @param {{a: number, profile: string}} p
 * @returns {number}
 */
export const liftAcceleration = (t, p) => {
    if (p.profile === 'freefall') {
        return t < 1.5 ? -G0 : 0;
    }
    if (t < 2) {
        return p.a;
    }
    if (t < 6) {
        return 0;
    }
    return t < 8 ? -p.a : 0;
};

/**
 * What the scale under a person in the lift shows: N = m (g + a).
 *
 * @param {number} m
 * @param {number} a acceleration of the lift, up positive
 * @returns {number} newtons
 */
export const scaleReading = (m, a) => Math.max(0, m * (G0 + a));

const slope = {
    params: [
        range('m', 0.5, 10, 0.5, 2, 'kg'),
        range('angle', 0, 60, 1, 0, '°'),
        range('mu', 0, 1, 0.01, 0.2, ''),
        range('F', -60, 60, 1, 10, 'N'),
        check('forces', true),
    ],
    dt: 0.001,
    world: (p) => {
        const alpha = deg(p.angle);
        return {xmin: -1, xmax: SLOPE_LENGTH * Math.cos(alpha) + 1, ymin: -1.8,
            ymax: Math.max(SLOPE_LENGTH * Math.sin(alpha), 2) + 2.5};
    },
    init: () => ({t: 0, s: SLOPE_LENGTH / 2, v: 0}),
    step: slopeStep,
    done: (s) => s.s <= 0.4 || s.s >= SLOPE_LENGTH - 0.4 || s.t >= 15,
    values: (s, p) => {
        const f = slopeForces(p, s.v);
        return {t: s.t, x: s.s - SLOPE_LENGTH / 2, v: s.v, a: s.v === 0 && f.sticks ? 0 : f.a, net: f.net, N: f.N,
            friction: f.friction, W: f.W};
    },
    readouts: [{id: 't', unit: 's'}, {id: 'v', unit: 'm/s'}, {id: 'a', unit: 'm/s²'}, {id: 'net', unit: 'N'},
        {id: 'friction', unit: 'N'}, {id: 'N', unit: 'N'}],
    graphs: [{x: 't', y: ['v']}],
    draw: (ctx, view, s, p) => {
        const alpha = deg(p.angle);
        const c = Math.cos(alpha);
        const sn = Math.sin(alpha);
        ground(ctx, view, 0);
        ctx.save();
        ctx.fillStyle = '#d7ccc8';
        ctx.beginPath();
        ctx.moveTo(view.X(0), view.Y(0));
        ctx.lineTo(view.X(SLOPE_LENGTH * c), view.Y(SLOPE_LENGTH * sn));
        ctx.lineTo(view.X(SLOPE_LENGTH * c), view.Y(0));
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        line(ctx, [view.X(0), view.Y(0), view.X(SLOPE_LENGTH * c), view.Y(SLOPE_LENGTH * sn)], COLORS.ground, 3);
        const size = Math.max(view.S(0.9), 46);
        const bx = view.X(s.s * c);
        const by = view.Y(s.s * sn);
        block(ctx, bx, by, size, size * 0.7, alpha, COLORS.body, `${formatNumber(p.m, 2)} kg`);
        if (!p.forces) {
            return;
        }
        // The forces act at the centre of the block; arrows are scaled to the largest force.
        const cx = bx - Math.sin(alpha) * size * 0.35;
        const cy = by - Math.cos(alpha) * size * 0.35;
        const f = slopeForces(p, s.v);
        const k = 60 / Math.max(f.W, Math.abs(p.F), 1);
        arrow(ctx, cx, cy, cx, cy + k * f.W, COLORS.weight, 'G');
        arrow(ctx, cx, cy, cx - k * f.N * sn, cy - k * f.N * c, COLORS.normal, 'N');
        arrow(ctx, cx, cy, cx + k * f.friction * c, cy - k * f.friction * sn, COLORS.friction, 'Ftr');
        arrow(ctx, cx, cy, cx + k * p.F * c, cy - k * p.F * sn, COLORS.applied, 'F');
    },
};

const carts = {
    params: [
        range('m1', 0.5, 5, 0.1, 1, 'kg'),
        range('m2', 0.5, 5, 0.1, 2, 'kg'),
        range('F', 5, 50, 1, 20, 'N'),
    ],
    world: (p) => {
        const reach = p.F * PUSH_TIME / Math.min(p.m1, p.m2) * 3 + 1.5;
        return {xmin: -reach, xmax: reach, ymin: -0.5, ymax: reach * 0.35};
    },
    init: () => ({t: 0}),
    step: (s, p, dt) => ({t: s.t + dt}),
    done: (s) => s.t >= 3,
    values: (s, p) => ({t: s.t, ...cartsAt(s.t, p)}),
    readouts: [{id: 'v1', unit: 'm/s'}, {id: 'v2', unit: 'm/s'}, {id: 'F1', unit: 'N'}, {id: 'F2', unit: 'N'},
        {id: 'p', unit: 'kg·m/s'}],
    graphs: [{x: 't', y: ['v1', 'v2']}],
    xMax: 3,
    draw: (ctx, view, s, p, v) => {
        ground(ctx, view, 0);
        const h = Math.max(view.S(0.35), 22);
        block(ctx, view.X(v.x1 - 0.2), view.Y(0), Math.max(h, view.S(0.4)) * Math.sqrt(p.m1), h, 0, COLORS.body, '1');
        block(ctx, view.X(v.x2 + 0.2), view.Y(0), Math.max(h, view.S(0.4)) * Math.sqrt(p.m2), h, 0, COLORS.body2, '2');
        if (v.F2) {
            const y = view.Y(0) - h * 1.6;
            arrow(ctx, view.X(0), y, view.X(0) - 2 * p.F, y, COLORS.force, 'F₁');
            arrow(ctx, view.X(0), y, view.X(0) + 2 * p.F, y, COLORS.force, 'F₂');
        }
    },
};

const lift = {
    params: [
        range('m', 30, 120, 1, 60, 'kg'),
        range('a', 0.5, 5, 0.1, 2, 'm/s²'),
        select('profile', ['trip', 'freefall'], 'trip'),
    ],
    dt: 0.002,
    world: (p) => (p.profile === 'freefall'
        ? {xmin: -8, xmax: 8, ymin: -14, ymax: 4}
        : {xmin: -8, xmax: 8, ymin: -3, ymax: 12 * p.a + 4}),
    init: () => ({t: 0, y: 0, v: 0}),
    step: (s, p, dt) => {
        const a = liftAcceleration(s.t, p);
        // After the fall the brake holds the cabin.
        const v = p.profile === 'freefall' && s.t >= 1.5 ? 0 : s.v + a * dt;
        return {t: s.t + dt, v, y: s.y + v * dt};
    },
    done: (s, p) => s.t >= (p.profile === 'freefall' ? 2.5 : 9),
    values: (s, p) => {
        const a = liftAcceleration(s.t, p);
        const N = scaleReading(p.m, a);
        return {t: s.t, a, v: s.v, y: s.y, N, scale: N / G0, W: p.m * G0};
    },
    readouts: [{id: 't', unit: 's'}, {id: 'a', unit: 'm/s²'}, {id: 'v', unit: 'm/s'}, {id: 'W', unit: 'N'},
        {id: 'N', unit: 'N'}, {id: 'scale', unit: 'kg'}],
    graphs: [{x: 't', y: ['N']}, {x: 't', y: ['v']}],
    draw: (ctx, view, s, p, v) => {
        line(ctx, [view.X(-3), view.Y(view.box.ymin), view.X(-3), view.Y(view.box.ymax)], COLORS.muted, 2);
        line(ctx, [view.X(3), view.Y(view.box.ymin), view.X(3), view.Y(view.box.ymax)], COLORS.muted, 2);
        line(ctx, [view.X(0), view.Y(view.box.ymax), view.X(0), view.Y(s.y + 3)], COLORS.ink, 1.5);
        ctx.save();
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2;
        ctx.strokeRect(view.X(-2.5), view.Y(s.y + 3), view.S(5), view.S(3));
        ctx.restore();
        block(ctx, view.X(0), view.Y(s.y + 0.25), view.S(0.7), view.S(1.8), 0, COLORS.body);
        block(ctx, view.X(0), view.Y(s.y), view.S(1.4), view.S(0.25), 0, COLORS.muted);
        label(ctx, `${formatNumber(v.scale, 3)} kg`, view.X(-3.5), view.Y(s.y + 1.5), {bold: true,
            align: 'right'});
        arrow(ctx, view.X(4.5), view.Y(s.y + 1.5), view.X(4.5), view.Y(s.y + 1.5) - 12 * v.a, COLORS.acceleration,
            v.a ? 'a' : '');
    },
};

/** The simulations of the module, by id; the first is the default. */
export const SIMS = {slope, carts, lift};
