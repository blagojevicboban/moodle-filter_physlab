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
 * Gravity and free fall (grade 1, mechanics): Newton's tube (a coin and a feather with and without air), the projectile,
 * Newton's law of gravitation on other planets, and laboratory exercise I-1 (reaction time from a falling ruler).
 *
 * @module     filter_physlab/modules/gravity-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {COLORS, arrow, disc, ground, label, line, formatNumber} from '../ui/draw-lazy';
import {reading} from '../engine/noise-lazy';
import {G0, GRAVITY, GRAVITATIONAL, EARTH, range, check, select, deg, columnStats} from './common-lazy';

/** The two bodies of Newton's tube: mass in kg and the drag constant k of F = k v² in kg/m. */
export const TUBE_BODIES = [{m: 0.005, k: 2e-6}, {m: 0.0005, k: 5e-4}];

/**
 * The drag constant of a body in a place: no air on the Moon, thin air on Mars.
 *
 * @param {{k: number}} body
 * @param {{air: boolean, place: string}} p
 * @returns {number}
 */
export const dragConstant = (body, p) => {
    if (!p.air || p.place === 'moon') {
        return 0;
    }
    return p.place === 'mars' ? body.k * 0.01 : body.k;
};

/**
 * One step of the bodies in the tube: gravity and quadratic air drag, a body stops on the bottom.
 *
 * @param {{t: number, bodies: {y: number, v: number}[]}} s
 * @param {Object} p
 * @param {number} dt
 * @returns {Object}
 */
export const tubeStep = (s, p, dt) => ({
    t: s.t + dt,
    bodies: s.bodies.map((b, i) => {
        if (b.y <= 0) {
            return b;
        }
        const body = TUBE_BODIES[i];
        const a = -GRAVITY[p.place] + dragConstant(body, p) * b.v * b.v / body.m;
        const v = b.v + a * dt;
        const y = b.y + v * dt;
        return y <= 0 ? {y: 0, v: 0, landed: s.t + dt} : {y, v};
    }),
});

const tube = {
    params: [
        select('place', ['earth', 'moon', 'mars'], 'earth'),
        check('air', true),
        range('h', 0.5, 3, 0.1, 1.5, 'm'),
    ],
    dt: 0.0005,
    world: (p) => ({xmin: -0.8 * p.h, xmax: 0.8 * p.h, ymin: -0.1 * p.h, ymax: 1.1 * p.h}),
    init: (p) => ({t: 0, bodies: [{y: p.h, v: 0}, {y: p.h, v: 0}]}),
    step: tubeStep,
    done: (s) => s.bodies.every((b) => b.y <= 0) || s.t >= 10,
    values: (s) => ({t: s.t, y1: s.bodies[0].y, y2: s.bodies[1].y, v1: -s.bodies[0].v, v2: -s.bodies[1].v,
        t1: s.bodies[0].landed || NaN, t2: s.bodies[1].landed || NaN}),
    readouts: [{id: 't', unit: 's'}, {id: 'v1', unit: 'm/s'}, {id: 'v2', unit: 'm/s'}, {id: 't1', unit: 's'},
        {id: 't2', unit: 's'}],
    graphs: [{x: 't', y: ['y1', 'y2']}],
    units: {y1: 'm', y2: 'm'},
    draw: (ctx, view, s, p) => {
        ground(ctx, view, 0);
        ctx.save();
        ctx.strokeStyle = COLORS.muted;
        ctx.lineWidth = 2;
        ctx.strokeRect(view.X(-0.3 * p.h), view.Y(1.05 * p.h), view.S(0.6 * p.h), view.S(1.05 * p.h));
        if (p.air && p.place !== 'moon') {
            ctx.fillStyle = 'rgba(187, 222, 251, 0.35)';
            ctx.fillRect(view.X(-0.3 * p.h), view.Y(1.05 * p.h), view.S(0.6 * p.h), view.S(1.05 * p.h));
        }
        ctx.restore();
        disc(ctx, view.X(-0.12 * p.h), view.Y(s.bodies[0].y) - 6, 7, COLORS.body2);
        ctx.save();
        ctx.fillStyle = COLORS.muted;
        ctx.beginPath();
        ctx.ellipse(view.X(0.12 * p.h), view.Y(s.bodies[1].y) - 5, 14, 4, -0.3, 0, 2 * Math.PI);
        ctx.fill();
        ctx.restore();
    },
};

/**
 * Range, highest point and time of flight of a projectile from height h0.
 *
 * @param {{v0: number, angle: number, h0: number, place: string}} p
 * @returns {{vx: number, vy: number, g: number, time: number, range: number, hmax: number}}
 */
export const projectile = (p) => {
    const g = GRAVITY[p.place];
    const vx = p.v0 * Math.cos(deg(p.angle));
    const vy = p.v0 * Math.sin(deg(p.angle));
    const time = (vy + Math.sqrt(vy * vy + 2 * g * p.h0)) / g;
    return {vx, vy, g, time, range: vx * time, hmax: p.h0 + vy * vy / (2 * g)};
};

const throwing = {
    params: [
        range('v0', 1, 30, 0.5, 15, 'm/s'),
        range('angle', 0, 90, 1, 45, '°'),
        range('h0', 0, 20, 0.5, 0, 'm'),
        select('place', ['earth', 'moon', 'mars'], 'earth'),
    ],
    world: (p) => {
        const r = projectile(p);
        const w = Math.max(r.range, 1);
        return {xmin: -0.05 * w - 0.5, xmax: 1.08 * w + 0.5, ymin: -0.05 * r.hmax - 0.5, ymax: 1.15 * r.hmax + 0.5};
    },
    init: () => ({t: 0}),
    step: (s, p, dt) => ({t: Math.min(s.t + dt, projectile(p).time)}),
    done: (s, p) => s.t >= projectile(p).time,
    values: (s, p) => {
        const r = projectile(p);
        const vy = r.vy - r.g * s.t;
        // At the landing time the height is 0, not a rounding error such as 3.55e-15.
        const y = s.t >= r.time ? 0 : Math.max(0, p.h0 + r.vy * s.t - r.g * s.t * s.t / 2);
        return {t: s.t, x: r.vx * s.t, y, v: Math.hypot(r.vx, vy), vy, vx: r.vx, range: r.range, hmax: r.hmax,
            time: r.time};
    },
    readouts: [{id: 't', unit: 's'}, {id: 'x', unit: 'm'}, {id: 'y', unit: 'm'}, {id: 'v', unit: 'm/s'},
        {id: 'range', unit: 'm'}, {id: 'hmax', unit: 'm'}],
    graphs: [{x: 'x', y: ['y']}],
    draw: (ctx, view, s, p, v) => {
        ground(ctx, view, 0);
        if (p.h0 > 0) {
            ctx.save();
            ctx.fillStyle = '#d7ccc8';
            ctx.fillRect(view.X(-0.5), view.Y(p.h0), view.X(0) - view.X(-0.5), view.Y(0) - view.Y(p.h0));
            ctx.restore();
        }
        const r = projectile(p);
        const points = [];
        for (let i = 0; i <= 60; i++) {
            const t = s.t * i / 60;
            points.push(view.X(r.vx * t), view.Y(p.h0 + r.vy * t - r.g * t * t / 2));
        }
        line(ctx, points, COLORS.muted, 1.5, [4, 3]);
        const bx = view.X(v.x);
        const by = view.Y(v.y);
        disc(ctx, bx, by, 7, COLORS.body2);
        const k = 3;
        arrow(ctx, bx, by, bx + k * v.vx, by, COLORS.velocity, 'vx');
        arrow(ctx, bx, by, bx, by - k * v.vy, COLORS.velocity, 'vy');
    },
};

/**
 * Gravitational acceleration and weight on the surface of a planet given in Earth masses and Earth radii.
 *
 * @param {{M: number, R: number, m: number}} p
 * @returns {{g: number, W: number, ratio: number}}
 */
export const surfaceGravity = (p) => {
    const g = GRAVITATIONAL * p.M * EARTH.mass / Math.pow(p.R * EARTH.radius, 2);
    return {g, W: p.m * g, ratio: g / G0};
};

const gravitation = {
    params: [
        range('M', 0.01, 320, 0.01, 1, 'M⊕'),
        range('R', 0.1, 12, 0.01, 1, 'R⊕'),
        range('m', 20, 150, 1, 70, 'kg'),
    ],
    world: () => ({xmin: -14, xmax: 14, ymin: -14, ymax: 16}),
    init: () => ({t: 0}),
    values: (s, p) => surfaceGravity(p),
    readouts: [{id: 'g', unit: 'm/s²'}, {id: 'W', unit: 'N'}, {id: 'ratio', unit: ''}],
    graphs: [],
    draw: (ctx, view, s, p, v) => {
        disc(ctx, view.X(0), view.Y(0), view.S(p.R), COLORS.potential);
        line(ctx, [view.X(0), view.Y(p.R), view.X(0), view.Y(p.R) - 22], COLORS.ink, 3);
        disc(ctx, view.X(0), view.Y(p.R) - 26, 5, COLORS.ink);
        arrow(ctx, view.X(0) + 14, view.Y(p.R) - 22, view.X(0) + 14, view.Y(p.R) - 22 + Math.min(4 * v.g, 120),
            COLORS.weight, 'G');
        label(ctx, `g = ${formatNumber(v.g, 3)} m/s²`, 10, 20, {bold: true});
    },
};

/** Exercise I-1: length of the ruler in metres and the resolution it is read with. */
export const RULER = {length: 0.5, resolution: 0.005};

/**
 * The reaction time from the distance a dropped ruler falls before it is caught: d = g t² / 2.
 *
 * @param {number} d metres
 * @returns {number} seconds
 */
export const reactionTime = (d) => Math.sqrt(2 * d / G0);

/**
 * Press Ready, wait for the ruler to drop, press Catch: the reaction of the student is measured for real.
 */
const reaction = {
    params: [],
    realtime: true,
    world: () => ({xmin: -0.4, xmax: 0.4, ymin: -0.95, ymax: 0.12}),
    init: () => ({t: 0, phase: 'idle', d: 0, startAt: 0, waitUntil: 0}),
    step: (s, p, dt, now) => {
        if (s.phase === 'waiting' && now >= s.waitUntil) {
            return {...s, t: s.t + dt, phase: 'falling', startAt: now};
        }
        if (s.phase === 'falling') {
            const d = G0 * Math.pow(now - s.startAt, 2) / 2;
            return d > RULER.length ? {...s, t: s.t + dt, phase: 'missed', d: RULER.length} : {...s, t: s.t + dt, d};
        }
        return {...s, t: s.t + dt};
    },
    actions: [
        {id: 'ready', run: (s, p, rng, now) => (s.phase === 'waiting' || s.phase === 'falling' ? {state: s}
            : {state: {...s, phase: 'waiting', d: 0, waitUntil: now + rng.uniform(1, 3)}})},
        {id: 'catch', run: (s, p, rng, now) => {
            if (s.phase === 'waiting') {
                return {state: {...s, phase: 'early'}};
            }
            if (s.phase !== 'falling') {
                return {state: s};
            }
            const d = G0 * Math.pow(now - s.startAt, 2) / 2;
            if (d > RULER.length) {
                return {state: {...s, phase: 'missed', d: RULER.length}};
            }
            const read = reading(rng, d, {resolution: RULER.resolution});
            return {state: {...s, phase: 'caught', d}, row: {d: read, t: reactionTime(read)}};
        }},
    ],
    values: (s) => ({d: s.d}),
    readouts: [{id: 'd', unit: 'm'}],
    graphs: [],
    status: (s) => `phase_${s.phase}`,
    statuses: ['phase_idle', 'phase_waiting', 'phase_falling', 'phase_caught', 'phase_early', 'phase_missed'],
    table: {
        columns: [{id: 'd', unit: 'm'}, {id: 't', unit: 's'}],
        summaryIds: ['tmean', 'sem'],
        summary: (rows) => {
            const r = columnStats(rows, 't');
            return [{id: 'tmean', value: r.mean, unit: 's'}, {id: 'sem', value: r.sem, unit: 's'}];
        },
    },
    draw: (ctx, view, s) => {
        // The ruler hangs with its zero mark between the open fingers at y = 0 and falls by d.
        const top = view.Y(0.1 - s.d);
        const bottom = view.Y(-0.4 - s.d);
        ctx.save();
        ctx.fillStyle = '#fff3c4';
        ctx.fillRect(view.X(-0.04), top, view.S(0.08), bottom - top);
        ctx.strokeStyle = COLORS.ink;
        ctx.strokeRect(view.X(-0.04), top, view.S(0.08), bottom - top);
        ctx.restore();
        for (let cm = 0; cm <= 50; cm++) {
            const y = view.Y(-0.4 - s.d + cm / 100);
            const long = cm % 5 === 0;
            line(ctx, [view.X(-0.04), y, view.X(-0.04) + (long ? 12 : 6), y], COLORS.ink, 1);
            if (cm % 10 === 0) {
                label(ctx, `${cm}`, view.X(-0.04) + 14, y + 4, {size: 10});
            }
        }
        const fingers = view.Y(-0.4);
        const closed = s.phase === 'caught';
        line(ctx, [view.X(-0.2), fingers - 6, view.X(closed ? -0.04 : -0.07), fingers - 6], COLORS.body2, 8);
        line(ctx, [view.X(0.2), fingers + 6, view.X(closed ? 0.04 : 0.07), fingers + 6], COLORS.body2, 8);
    },
};

/** The simulations of the module, by id; the first is the default. */
export const SIMS = {tube, 'throw': throwing, gravitation, reaction};
