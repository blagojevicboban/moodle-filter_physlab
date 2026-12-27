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
 * Fluids (grade 1, mechanics): atmospheric pressure and the barometer, buoyancy, and capillarity.
 *
 * @module     filter_physlab/modules/fluids-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {COLORS, arrow, label, line, formatNumber} from '../ui/draw-lazy';
import {G0, range, select, deg} from './common-lazy';

/** Pressure at sea level in Pa and the scale height of the atmosphere in m. */
export const ATMOSPHERE = {p0: 101325, height: 8400};

/** Densities of liquids in kg/m³. */
export const LIQUIDS = {mercury: 13534, water: 1000, saltwater: 1030, oil: 900};

/**
 * Air pressure at an altitude, from the barometric formula with a constant temperature.
 *
 * @param {number} h altitude in m
 * @returns {number} Pa
 */
export const airPressure = (h) => ATMOSPHERE.p0 * Math.exp(-h / ATMOSPHERE.height);

const barometer = {
    params: [
        range('alt', 0, 9000, 100, 0, 'm'),
        select('liquid', ['mercury', 'water'], 'mercury'),
    ],
    world: (p) => {
        const top = p.liquid === 'water' ? 11 : 0.85;
        return {xmin: -top * 0.6, xmax: top * 0.6, ymin: -top * 0.12, ymax: top * 1.05};
    },
    init: () => ({t: 0}),
    values: (s, p) => {
        const pressure = airPressure(p.alt);
        return {pa: pressure / 1000, column: pressure / (LIQUIDS[p.liquid] * G0)};
    },
    readouts: [{id: 'pa', unit: 'kPa'}, {id: 'column', unit: 'm'}],
    graphs: [],
    draw: (ctx, view, s, p, v) => {
        const top = p.liquid === 'water' ? 11 : 0.85;
        const w = top * 0.05;
        const color = p.liquid === 'water' ? COLORS.water : '#b0bec5';
        ctx.save();
        // The dish and the tube closed at the top, with vacuum above the column.
        ctx.fillStyle = color;
        ctx.fillRect(view.X(-top * 0.4), view.Y(top * 0.06), view.S(top * 0.8), view.S(top * 0.08));
        ctx.fillRect(view.X(-w / 2), view.Y(v.column), view.S(w), view.S(v.column + top * 0.02));
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2;
        ctx.strokeRect(view.X(-w / 2), view.Y(top), view.S(w), view.S(top + top * 0.02));
        ctx.strokeRect(view.X(-top * 0.4), view.Y(top * 0.1), view.S(top * 0.8), view.S(top * 0.12));
        ctx.restore();
        line(ctx, [view.X(w), view.Y(v.column), view.X(top * 0.3), view.Y(v.column)], COLORS.muted, 1, [4, 4]);
        label(ctx, `${formatNumber(v.column, 3)} m`, view.X(top * 0.32), view.Y(v.column) + 4, {bold: true});
        arrow(ctx, view.X(-top * 0.3), view.Y(top * 0.4), view.X(-top * 0.3), view.Y(top * 0.12), COLORS.normal, 'p');
    },
};

/** Densities of the bodies in kg/m³. */
export const BODIES = {wood: 600, aluminium: 2700, iron: 7870};

/**
 * A cube hanging on a spring balance, lowered into a liquid.
 *
 * @param {number} depth how deep its bottom is below the surface, in m
 * @param {{body: string, vol: number, liquid: string}} p vol in dm³
 * @returns {{W: number, Fb: number, F: number, sub: number, floats: boolean}} weight, buoyant force, reading of the
 *     balance and the submerged depth, in N and m
 */
export const immersed = (depth, p) => {
    const volume = p.vol / 1000;
    const side = Math.cbrt(volume);
    const W = BODIES[p.body] * volume * G0;
    let sub = Math.min(Math.max(depth, 0), side);
    let Fb = LIQUIDS[p.liquid] * side * side * sub * G0;
    let floats = false;
    if (Fb >= W) {
        // It floats: only as deep as needed to carry its weight, and the balance hangs slack.
        sub = W / (LIQUIDS[p.liquid] * side * side * G0);
        Fb = W;
        floats = true;
    }
    return {W, Fb, F: W - Fb, sub, floats};
};

/** Speed at which the body is lowered, in m/s. */
const LOWER = 0.04;

const buoyancy = {
    params: [
        select('body', ['iron', 'aluminium', 'wood'], 'iron'),
        range('vol', 0.2, 2, 0.1, 1, 'dm³'),
        select('liquid', ['water', 'saltwater', 'oil'], 'water'),
        range('depth', 0, 20, 1, 15, 'cm'),
    ],
    dt: 0.01,
    world: () => ({xmin: -0.4, xmax: 0.4, ymin: -0.3, ymax: 0.45}),
    init: () => ({t: 0}),
    step: (s, p, dt) => ({t: s.t + dt}),
    done: (s, p) => s.t * LOWER >= p.depth / 100,
    values: (s, p) => {
        const depth = Math.min(s.t * LOWER, p.depth / 100);
        const r = immersed(depth, p);
        return {t: s.t, sub: r.sub * 100, W: r.W, Fb: r.Fb, Fs: r.F};
    },
    readouts: [{id: 'W', unit: 'N'}, {id: 'Fb', unit: 'N'}, {id: 'Fs', unit: 'N'}],
    units: {sub: 'cm'},
    graphs: [{x: 'sub', y: ['Fs', 'Fb']}],
    draw: (ctx, view, s, p, v) => {
        const side = Math.cbrt(p.vol / 1000);
        const bottom = -v.sub / 100;
        ctx.save();
        ctx.fillStyle = p.liquid === 'oil' ? '#fff59d' : COLORS.water;
        ctx.fillRect(view.X(-0.35), view.Y(0), view.S(0.7), view.S(0.28));
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2;
        ctx.strokeRect(view.X(-0.35), view.Y(0.05), view.S(0.7), view.S(0.33));
        const colors = {iron: '#616161', aluminium: '#bdbdbd', wood: '#b07b47'};
        ctx.fillStyle = colors[p.body];
        ctx.fillRect(view.X(-side / 2), view.Y(bottom + side), view.S(side), view.S(side));
        ctx.strokeRect(view.X(-side / 2), view.Y(bottom + side), view.S(side), view.S(side));
        ctx.restore();
        // The spring balance above it.
        const hook = bottom + side;
        line(ctx, [view.X(0), view.Y(hook), view.X(0), view.Y(0.33)], COLORS.ink, 1.5);
        ctx.save();
        ctx.fillStyle = '#fff';
        ctx.strokeStyle = COLORS.ink;
        ctx.fillRect(view.X(-0.03), view.Y(0.44), view.S(0.06), view.S(0.11));
        ctx.strokeRect(view.X(-0.03), view.Y(0.44), view.S(0.06), view.S(0.11));
        ctx.restore();
        label(ctx, `${formatNumber(v.Fs, 3)} N`, view.X(0.05), view.Y(0.39), {bold: true});
    },
};

/** Surface tension (N/m) and contact angle with glass (degrees) of the liquids. */
export const WETTING = {water: {tension: 0.0728, angle: 0}, mercury: {tension: 0.485, angle: 140}};

/**
 * Rise of a liquid in a thin tube (Jurin's law): h = 2 γ cos θ / (ρ g r); a negative height is a depression.
 *
 * @param {string} liquid water or mercury
 * @param {number} r radius of the tube in mm
 * @returns {number} height in mm
 */
export const capillaryRise = (liquid, r) => {
    const w = WETTING[liquid];
    return 2 * w.tension * Math.cos(deg(w.angle)) / (LIQUIDS[liquid] * G0 * r / 1000) * 1000;
};

const capillary = {
    params: [
        select('liquid', ['water', 'mercury'], 'water'),
        range('rt', 0.1, 2, 0.05, 0.5, 'mm'),
    ],
    world: () => ({xmin: -60, xmax: 60, ymin: -40, ymax: 80}),
    init: () => ({t: 0}),
    values: (s, p) => ({h: capillaryRise(p.liquid, p.rt)}),
    readouts: [{id: 'h', unit: 'mm'}],
    graphs: [],
    draw: (ctx, view, s, p) => {
        // The dish and three tubes: the chosen one, one twice and one four times as wide.
        const color = p.liquid === 'water' ? COLORS.water : '#b0bec5';
        ctx.save();
        ctx.fillStyle = color;
        ctx.fillRect(view.X(-55), view.Y(0), view.S(110), view.S(30));
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2;
        ctx.strokeRect(view.X(-55), view.Y(10), view.S(110), view.S(40));
        [1, 2, 4].forEach((k, i) => {
            const x = -30 + i * 30;
            const r = p.rt * k;
            const h = Math.min(Math.max(capillaryRise(p.liquid, r), -25), 75);
            const w = Math.max(view.S(2 * r), 3);
            ctx.fillStyle = '#fff';
            ctx.fillRect(view.X(x) - w / 2, view.Y(78), w, view.Y(-25) - view.Y(78));
            ctx.fillStyle = color;
            ctx.fillRect(view.X(x) - w / 2, view.Y(Math.max(h, -25)), w, view.Y(-25) - view.Y(Math.max(h, -25)));
            ctx.strokeRect(view.X(x) - w / 2, view.Y(78), w, view.Y(-25) - view.Y(78));
            label(ctx, `${formatNumber(r, 2)} mm`, view.X(x), view.Y(-32), {align: 'center', size: 11});
        });
        ctx.restore();
    },
};

/** The simulations of the module, by id; the first is the default. */
export const SIMS = {barometer, buoyancy, capillary};
