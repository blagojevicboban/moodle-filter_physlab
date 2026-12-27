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
 * Oscillations (grade 2): a body on a spring with its energy, the pendulum, forced oscillations and resonance, and
 * laboratory exercise II-2 (the gravitational acceleration from the period of a pendulum).
 *
 * @module     filter_physlab/modules/oscillations-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {COLORS, disc, label, line, formatNumber} from '../ui/draw-lazy';
import {rk4Step} from '../engine/integrator-lazy';
import {originFit} from '../engine/fit-lazy';
import {reading} from '../engine/noise-lazy';
import {G0, GRAVITY, range, select, deg} from './common-lazy';

/**
 * Draw a spring as a zigzag between two points in pixels.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x0
 * @param {number} y0
 * @param {number} x1
 * @param {number} y1
 * @param {number} width half width of the zigzag in pixels
 */
export const spring = (ctx, x0, y0, x1, y1, width = 8) => {
    const n = 14;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.max(Math.hypot(dx, dy), 1);
    const nx = -dy / len;
    const ny = dx / len;
    const points = [x0, y0];
    for (let i = 1; i < n; i++) {
        const side = i % 2 ? 1 : -1;
        points.push(x0 + dx * i / n + side * width * nx, y0 + dy * i / n + side * width * ny);
    }
    points.push(x1, y1);
    line(ctx, points, COLORS.muted, 1.5);
};

/**
 * Energy bars at the right of the scene.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {Object} view
 * @param {{Ek: number, Ep: number}} v
 * @param {number} most the largest energy, for the scale
 */
const energyBars = (ctx, view, v, most) => {
    const left = view.width - 110;
    const base = view.height - 30;
    const tall = view.height - 70;
    [['Ek', v.Ek, COLORS.kinetic], ['Ep', v.Ep, COLORS.potential], ['E', v.Ek + v.Ep, COLORS.total]]
        .forEach(([name, value, color], i) => {
            const hpx = tall * Math.min(value / Math.max(most, 1e-12), 1);
            ctx.save();
            ctx.fillStyle = color;
            ctx.fillRect(left + i * 34, base - hpx, 24, hpx);
            ctx.restore();
            label(ctx, name, left + i * 34 + 12, base + 16, {align: 'center', size: 12, bold: true});
        });
};

/**
 * The period of a body on a spring.
 *
 * @param {{m: number, k: number}} p
 * @returns {number} seconds
 */
export const springPeriod = (p) => 2 * Math.PI * Math.sqrt(p.m / p.k);

const springSim = {
    params: [
        range('m', 0.1, 2, 0.1, 0.5, 'kg'),
        range('k', 5, 100, 1, 20, 'N/m'),
        range('amp', 0.02, 0.2, 0.01, 0.1, 'm'),
        range('b', 0, 2, 0.05, 0, 'kg/s'),
    ],
    dt: 0.001,
    world: () => ({xmin: -0.35, xmax: 0.65, ymin: -0.85, ymax: 0.05}),
    // The state y = [displacement from the equilibrium (up), velocity].
    init: (p) => ({t: 0, y: [-p.amp, 0]}),
    step: (s, p, dt) => ({t: s.t + dt, y: rk4Step((t, y) => [y[1], -(p.k * y[0] + p.b * y[1]) / p.m], s.t, s.y, dt)}),
    done: (s) => s.t >= 20,
    values: (s, p) => {
        const Ek = p.m * s.y[1] * s.y[1] / 2;
        const Ep = p.k * s.y[0] * s.y[0] / 2;
        return {t: s.t, x: s.y[0], v: s.y[1], Ek, Ep, E: Ek + Ep, Tp: springPeriod(p)};
    },
    readouts: [{id: 't', unit: 's'}, {id: 'x', unit: 'm'}, {id: 'v', unit: 'm/s'}, {id: 'Tp', unit: 's'},
        {id: 'E', unit: 'J'}],
    graphs: [{x: 't', y: ['x']}, {x: 't', y: ['Ek', 'Ep', 'E']}],
    units: {Ek: 'J', Ep: 'J'},
    secret: ['Tp'],
    draw: (ctx, view, s, p, v) => {
        const rest = -0.5;
        line(ctx, [view.X(-0.2), view.Y(0), view.X(0.2), view.Y(0)], COLORS.ink, 4);
        line(ctx, [view.X(-0.3), view.Y(rest), view.X(0.3), view.Y(rest)], COLORS.muted, 1, [4, 4]);
        const y = rest + v.x;
        spring(ctx, view.X(0), view.Y(0), view.X(0), view.Y(y + 0.04));
        const size = 0.06 * Math.cbrt(p.m / 0.5);
        ctx.save();
        ctx.fillStyle = COLORS.body;
        ctx.fillRect(view.X(-size / 2), view.Y(y + 0.04), view.S(size), view.S(size));
        ctx.restore();
        energyBars(ctx, view, v, p.k * p.amp * p.amp / 2);
    },
};

/**
 * The period of a pendulum for small swings.
 *
 * @param {{L: number, place: string}} p
 * @returns {number} seconds
 */
export const pendulumPeriod = (p) => 2 * Math.PI * Math.sqrt(p.L / GRAVITY[p.place]);

const pendulum = {
    params: [
        range('L', 0.1, 3, 0.05, 1, 'm'),
        range('m', 0.1, 2, 0.1, 0.5, 'kg'),
        range('theta0', 2, 60, 1, 10, '°'),
        select('place', ['earth', 'moon', 'mars'], 'earth'),
    ],
    dt: 0.001,
    world: (p) => ({xmin: -1.1 * p.L, xmax: 1.1 * p.L, ymin: -1.2 * p.L, ymax: 0.1 * p.L}),
    init: (p) => ({t: 0, y: [deg(p.theta0), 0]}),
    step: (s, p, dt) => ({t: s.t + dt,
        y: rk4Step((t, y) => [y[1], -GRAVITY[p.place] / p.L * Math.sin(y[0])], s.t, s.y, dt)}),
    done: (s) => s.t >= 30,
    values: (s, p) => ({t: s.t, theta: s.y[0] * 180 / Math.PI, Tp: pendulumPeriod(p)}),
    readouts: [{id: 't', unit: 's'}, {id: 'theta', unit: '°'}, {id: 'Tp', unit: 's'}],
    graphs: [{x: 't', y: ['theta']}],
    secret: ['Tp'],
    draw: (ctx, view, s, p) => {
        const x = p.L * Math.sin(s.y[0]);
        const y = -p.L * Math.cos(s.y[0]);
        line(ctx, [view.X(-0.3 * p.L), view.Y(0), view.X(0.3 * p.L), view.Y(0)], COLORS.ink, 4);
        line(ctx, [view.X(0), view.Y(0), view.X(0), view.Y(-p.L)], COLORS.grid, 1, [3, 4]);
        line(ctx, [view.X(0), view.Y(0), view.X(x), view.Y(y)], COLORS.ink, 1.5);
        disc(ctx, view.X(x), view.Y(y), Math.max(view.S(0.05 * p.L), 8) * Math.cbrt(p.m / 0.5), COLORS.body);
    },
};

/** Forced oscillations: the mass in kg and the amplitude of the driving force in N. */
export const DRIVEN = {m: 1, F0: 1};

/**
 * The amplitude of the steady forced oscillation.
 *
 * @param {number} fd driving frequency in Hz
 * @param {{f0: number, b: number}} p
 * @returns {number} metres
 */
export const drivenAmplitude = (fd, p) => {
    const w0 = 2 * Math.PI * p.f0;
    const w = 2 * Math.PI * fd;
    return DRIVEN.F0 / DRIVEN.m / Math.hypot(w0 * w0 - w * w, p.b * w / DRIVEN.m);
};

const resonance = {
    params: [
        range('f0', 0.5, 2, 0.05, 1, 'Hz'),
        range('fd', 0.1, 3, 0.05, 0.8, 'Hz'),
        range('b', 0.05, 2, 0.05, 0.2, 'kg/s'),
    ],
    dt: 0.002,
    world: (p) => {
        const most = Math.max(drivenAmplitude(p.f0, p), 0.05);
        return {xmin: -1.5 * most - 0.4, xmax: 2.4 * most + 0.4, ymin: -0.8 * most - 0.2, ymax: 0.8 * most + 0.2};
    },
    init: () => ({t: 0, y: [0, 0]}),
    step: (s, p, dt) => {
        const k = DRIVEN.m * Math.pow(2 * Math.PI * p.f0, 2);
        const f = (t, y) => [y[1], (DRIVEN.F0 * Math.cos(2 * Math.PI * p.fd * t) - k * y[0] - p.b * y[1]) / DRIVEN.m];
        return {t: s.t + dt, y: rk4Step(f, s.t, s.y, dt)};
    },
    done: (s) => s.t >= 40,
    values: (s, p) => ({t: s.t, x: s.y[0], amp: drivenAmplitude(p.fd, p)}),
    readouts: [{id: 't', unit: 's'}, {id: 'x', unit: 'm'}, {id: 'amp', unit: 'm'}],
    graphs: [{x: 't', y: ['x']}],
    xMax: 40,
    draw: (ctx, view, s, p, v) => {
        const box = view.box;
        const most = Math.max(drivenAmplitude(p.f0, p), 0.05);
        // The wall, the spring and the body moving left and right.
        const wall = box.xmin + 0.1;
        line(ctx, [view.X(wall), view.Y(box.ymin), view.X(wall), view.Y(box.ymax)], COLORS.ink, 4);
        line(ctx, [view.X(0), view.Y(box.ymin + 0.1), view.X(0), view.Y(box.ymax - 0.1)], COLORS.grid, 1, [4, 4]);
        spring(ctx, view.X(wall), view.Y(0), view.X(v.x - 0.08), view.Y(0));
        ctx.save();
        ctx.fillStyle = COLORS.body;
        ctx.fillRect(view.X(v.x - 0.08), view.Y(0.08), view.S(0.16), view.S(0.16));
        ctx.restore();
        // The resonance curve: amplitude against the driving frequency, with the present one marked.
        const gx = view.X(1.5 * most + 0.4);
        const gy = view.Y(box.ymin) - 10;
        const w = view.X(box.xmax) - gx - 10;
        const h = view.height * 0.6;
        const curve = [];
        for (let i = 0; i <= 100; i++) {
            const fd = 3 * i / 100;
            curve.push(gx + w * i / 100, gy - h * Math.min(drivenAmplitude(fd, p) / most, 1.05));
        }
        line(ctx, [gx, gy - h - 5, gx, gy, gx + w, gy], COLORS.muted, 1);
        line(ctx, curve, COLORS.potential, 2);
        disc(ctx, gx + w * p.fd / 3, gy - h * v.amp / most, 5, COLORS.acceleration);
        label(ctx, `A(f), f₀ = ${formatNumber(p.f0, 3)} Hz`, gx + 4, gy - h - 8, {size: 11});
    },
};

/** Exercise II-2: the ruler and the stopwatch (started and stopped by hand) of the pendulum. */
export const PENDULUM_LAB = {ruler: {sd: 0.002, resolution: 0.001}, stopwatch: {sd: 0.08, resolution: 0.01}, swings: 10,
    angle: 5};

/**
 * One measurement of exercise II-2: the length on the ruler and the time of ten swings on the stopwatch.
 *
 * @param {Object} rng
 * @param {number} L true length in metres
 * @returns {{L: number, t10: number, Tp: number, Tsq: number}}
 */
export const swingMeasurement = (rng, L) => {
    const lab = PENDULUM_LAB;
    const length = reading(rng, L, lab.ruler);
    const t10 = reading(rng, lab.swings * 2 * Math.PI * Math.sqrt(L / G0), lab.stopwatch);
    const Tp = t10 / lab.swings;
    return {L: length, t10, Tp, Tsq: Tp * Tp};
};

const pendulumG = {
    params: [range('L', 0.2, 2, 0.01, 1, 'm')],
    dt: 0.002,
    world: (p) => ({xmin: -0.6 * p.L, xmax: 0.6 * p.L, ymin: -1.15 * p.L, ymax: 0.1 * p.L}),
    init: () => ({t: 0}),
    step: (s, p, dt) => ({t: s.t + dt}),
    done: (s) => s.t >= 60,
    values: (s, p) => ({t: s.t, theta: PENDULUM_LAB.angle * Math.cos(Math.sqrt(G0 / p.L) * s.t)}),
    readouts: [{id: 't', unit: 's'}],
    graphs: [{x: 'L', y: ['Tsq'], from: 'table', fit: 'origin'}],
    actions: [{id: 'measure', run: (s, p, rng) => ({state: s, row: swingMeasurement(rng, p.L)})}],
    table: {
        columns: [{id: 'L', unit: 'm'}, {id: 't10', unit: 's'}, {id: 'Tp', unit: 's'}, {id: 'Tsq', unit: 's²'}],
        summaryIds: ['gfit', 'gerr'],
        summary: (rows) => {
            const fit = originFit(rows.map((r) => r.L), rows.map((r) => r.Tsq));
            if (!fit || fit.slope <= 0) {
                return [];
            }
            const g = 4 * Math.PI * Math.PI / fit.slope;
            return [{id: 'gfit', value: g, unit: 'm/s²'}, {id: 'gerr', value: g * fit.slopeError / fit.slope, unit: 'm/s²'}];
        },
    },
    draw: (ctx, view, s, p, v) => pendulum.draw(ctx, view, {y: [deg(v.theta), 0]}, {L: p.L, m: 0.5}),
};

/** The simulations of the module, by id; the first is the default. */
export const SIMS = {spring: springSim, pendulum, resonance, 'pendulum_g': pendulumG};
