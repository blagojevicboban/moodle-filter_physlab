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
 * Motion (grade 1, mechanics): a cart in uniform and uniformly accelerated motion with live x-t, v-t and a-t graphs,
 * and the relativity of velocity (a boat crossing a river).
 *
 * @module     filter_physlab/modules/kinematics-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {COLORS, arrow, block, ground, label, line, disc, formatNumber} from '../ui/draw-lazy';
import {range, check, deg} from './common-lazy';

/** Length of a run of the cart in seconds. */
export const CART_TIME = 10;

/**
 * Position of the cart: x = x0 + v0 t + a t² / 2, or the stopping point when it brakes to rest.
 *
 * @param {number} t
 * @param {{x0: number, v0: number, a: number, stop: boolean}} p
 * @returns {{x: number, v: number, a: number, stopped: boolean}}
 */
export const cartAt = (t, p) => {
    const tStop = p.stop && p.a !== 0 && p.v0 * p.a < 0 ? -p.v0 / p.a : Infinity;
    if (t >= tStop) {
        return {x: p.x0 + p.v0 * tStop + p.a * tStop * tStop / 2, v: 0, a: 0, stopped: true};
    }
    return {x: p.x0 + p.v0 * t + p.a * t * t / 2, v: p.v0 + p.a * t, a: p.a, stopped: false};
};

/**
 * The positions the cart reaches in a run, for the size of the scene.
 *
 * @param {Object} p
 * @returns {{lo: number, hi: number}}
 */
const cartSpan = (p) => {
    let lo = Math.min(0, p.x0);
    let hi = Math.max(10, p.x0);
    for (let i = 0; i <= 100; i++) {
        const x = cartAt(CART_TIME * i / 100, p).x;
        lo = Math.min(lo, x);
        hi = Math.max(hi, x);
    }
    return {lo, hi};
};

/**
 * Crossing a river: the velocity of the boat relative to the water plus the velocity of the water.
 *
 * @param {{vb: number, vr: number, heading: number, width: number}} p heading in degrees from straight across,
 *     positive downstream
 * @returns {{vx: number, vy: number, v: number, time: number, drift: number}}
 */
export const crossing = (p) => {
    const h = deg(p.heading);
    const vx = p.vr + p.vb * Math.sin(h);
    const vy = p.vb * Math.cos(h);
    const time = vy > 0 ? p.width / vy : Infinity;
    return {vx, vy, v: Math.hypot(vx, vy), time, drift: vx * time};
};

const cart = {
    params: [
        range('x0', -20, 20, 1, 0, 'm'),
        range('v0', -10, 20, 0.5, 2, 'm/s'),
        range('a', -5, 5, 0.1, 0, 'm/s²'),
        check('stop', false),
    ],
    world: (p) => {
        const {lo, hi} = cartSpan(p);
        const pad = (hi - lo) * 0.06 + 1;
        return {xmin: lo - pad, xmax: hi + pad, ymin: -(hi - lo) * 0.05 - 1, ymax: (hi - lo) * 0.18 + 2};
    },
    init: () => ({t: 0}),
    step: (s, p, dt) => ({t: s.t + dt}),
    done: (s, p) => s.t >= CART_TIME || cartAt(s.t, p).stopped,
    values: (s, p) => {
        const at = cartAt(s.t, p);
        return {t: s.t, x: at.x, v: at.v, a: at.a, d: Math.abs(at.x - p.x0)};
    },
    readouts: [{id: 't', unit: 's'}, {id: 'x', unit: 'm'}, {id: 'v', unit: 'm/s'}, {id: 'a', unit: 'm/s²'}],
    graphs: [{x: 't', y: ['x']}, {x: 't', y: ['v']}, {x: 't', y: ['a']}],
    xMax: CART_TIME,
    draw: (ctx, view, s, p, v) => {
        ground(ctx, view, 0);
        const box = view.box;
        const step = Math.pow(10, Math.floor(Math.log10(Math.max(box.xmax - box.xmin, 1)))) / 2;
        for (let x = Math.ceil(box.xmin / step) * step; x <= box.xmax; x += step) {
            line(ctx, [view.X(x), view.Y(0), view.X(x), view.Y(0) + 6], COLORS.muted, 1);
            label(ctx, formatNumber(x, 3), view.X(x), view.Y(0) + 20, {align: 'center', size: 11, color: COLORS.muted});
        }
        const w = Math.max(view.S(1.2), 28);
        block(ctx, view.X(v.x), view.Y(0), w, w * 0.55, 0, COLORS.body);
        const y = view.Y(0) - w * 0.9;
        arrow(ctx, view.X(v.x), y, view.X(v.x) + 8 * v.v, y, COLORS.velocity, v.v ? 'v' : '');
        arrow(ctx, view.X(v.x), y - 18, view.X(v.x) + 16 * v.a, y - 18, COLORS.acceleration, v.a ? 'a' : '');
    },
};

const river = {
    params: [
        range('vb', 0.5, 5, 0.1, 2, 'm/s'),
        range('vr', 0, 4, 0.1, 1, 'm/s'),
        range('heading', -80, 80, 1, 0, '°'),
        range('width', 20, 200, 5, 60, 'm'),
    ],
    world: (p) => {
        const c = crossing(p);
        const drift = Number.isFinite(c.drift) ? c.drift : 0;
        return {xmin: Math.min(0, drift) - p.width * 0.4, xmax: Math.max(0, drift) + p.width * 0.4, ymin: -p.width * 0.15,
            ymax: p.width * 1.15};
    },
    init: () => ({t: 0}),
    step: (s, p, dt) => ({t: s.t + dt}),
    done: (s, p) => s.t >= Math.min(crossing(p).time, 600),
    values: (s, p) => {
        const c = crossing(p);
        const t = Math.min(s.t, c.time);
        return {t, x: c.vx * t, y: c.vy * t, v: c.v, time: c.time, drift: c.drift};
    },
    readouts: [{id: 't', unit: 's'}, {id: 'v', unit: 'm/s'}, {id: 'time', unit: 's'}, {id: 'drift', unit: 'm'}],
    graphs: [],
    draw: (ctx, view, s, p, v) => {
        ctx.save();
        ctx.fillStyle = COLORS.water;
        ctx.fillRect(0, view.Y(p.width), view.width, view.Y(0) - view.Y(p.width));
        ctx.restore();
        line(ctx, [0, view.Y(0), view.width, view.Y(0)], COLORS.ground, 3);
        line(ctx, [0, view.Y(p.width), view.width, view.Y(p.width)], COLORS.ground, 3);
        line(ctx, [view.X(0), view.Y(0), view.X(v.x), view.Y(v.y)], COLORS.muted, 1.5, [4, 4]);
        disc(ctx, view.X(v.x), view.Y(v.y), 7, COLORS.body2);
        const k = view.S(p.width) / 12;
        const c = crossing(p);
        const h = deg(p.heading);
        const bx = view.X(v.x);
        const by = view.Y(v.y);
        arrow(ctx, bx, by, bx + k * p.vb * Math.sin(h), by - k * p.vb * Math.cos(h), COLORS.body, 'vb');
        arrow(ctx, bx, by, bx + k * p.vr, by, COLORS.normal, 'vr');
        arrow(ctx, bx, by, bx + k * c.vx, by - k * c.vy, COLORS.velocity, 'v');
    },
};

/** The simulations of the module, by id; the first is the default. */
export const SIMS = {cart, river};
