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
 * Nuclear physics (grade 2): radioactive decay and the half-life of a sample of nuclei, and the shielding of the three
 * kinds of radiation by paper, aluminium and lead.
 *
 * @module     filter_physlab/modules/nuclear-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {COLORS, disc, label, line, formatNumber} from '../ui/draw-lazy';
import {range, select} from './common-lazy';

/** Number of nuclei in the sample, in a grid of GRID.cols by GRID.rows. */
export const GRID = {cols: 20, rows: 10, count: 200};

/**
 * The time at which a nucleus decays: each has a fixed random number u, and decays when the chance of surviving
 * 2^(-t/T) has fallen to u.
 *
 * @param {number} u from (0, 1]
 * @param {number} T12 half-life in seconds
 * @returns {number} seconds
 */
export const decayTime = (u, T12) => -T12 * Math.log2(u);

/**
 * The state of a sample at a time.
 *
 * @param {number[]} us random numbers of the nuclei
 * @param {number} t seconds
 * @param {number} T12 half-life
 * @returns {{N: number, expected: number}} nuclei left, and N0 2^(-t/T12)
 */
export const sampleAt = (us, t, T12) => ({
    N: us.filter((u) => decayTime(u, T12) > t).length,
    expected: us.length * Math.pow(2, -t / T12),
});

const decay = {
    params: [range('T12', 1, 5, 0.5, 2, 's')],
    dt: 0.01,
    world: () => ({xmin: 0, xmax: 20, ymin: 0, ymax: 10}),
    init: (p, rng) => ({t: 0, us: Array.from({length: GRID.count}, () => 1 - rng.next())}),
    step: (s, p, dt) => ({...s, t: s.t + dt}),
    done: (s, p) => s.t >= 6 * p.T12,
    values: (s, p) => {
        const at = sampleAt(s.us, s.t, p.T12);
        return {t: s.t, left: at.N, expected: at.expected, halves: s.t / p.T12};
    },
    readouts: [{id: 't', unit: 's'}, {id: 'left', unit: '', whole: true}, {id: 'expected', unit: ''}, {id: 'halves', unit: ''}],
    graphs: [{x: 't', y: ['left', 'expected']}],
    secret: ['left'],
    draw: (ctx, view, s, p) => {
        for (let i = 0; i < GRID.count; i++) {
            const x = 0.5 + (i % GRID.cols);
            const y = 9.5 - Math.floor(i / GRID.cols);
            const alive = decayTime(s.us[i], p.T12) > s.t;
            disc(ctx, view.X(x), view.Y(y), view.S(0.36), alive ? COLORS.body2 : '#e0e0e0');
        }
    },
};

/** Attenuation coefficients in 1/mm of the three kinds of radiation in the three materials. */
export const ATTENUATION = {
    alpha: {paper: 100, aluminium: 100, lead: 100},
    beta: {paper: 0.2, aluminium: 1.7, lead: 5},
    gamma: {paper: 0.001, aluminium: 0.0166, lead: 0.08},
};

/**
 * The shielding of a radiation by a layer of a material.
 *
 * @param {{radiation: string, material: string, thickness: number}} p thickness in millimetres
 * @returns {{passed: number, hvl: number}} the share that passes in per cent, and the half-value layer in millimetres
 */
export const shielding = (p) => {
    const mu = ATTENUATION[p.radiation][p.material];
    return {passed: 100 * Math.exp(-mu * p.thickness), hvl: Math.LN2 / mu};
};

const shield = {
    params: [
        select('radiation', ['alpha', 'beta', 'gamma'], 'gamma'),
        select('material', ['paper', 'aluminium', 'lead'], 'lead'),
        range('thickness', 0, 50, 0.5, 10, 'mm'),
    ],
    world: () => ({xmin: 0, xmax: 12, ymin: 0, ymax: 6}),
    init: () => ({t: 0}),
    values: (s, p) => shielding(p),
    readouts: [{id: 'passed', unit: '%'}, {id: 'hvl', unit: 'mm'}],
    graphs: [],
    draw: (ctx, view, s, p, v) => {
        // The source, the layer (its width follows the thickness, at least a line), and the rays that get through.
        disc(ctx, view.X(1), view.Y(3), 14, '#ffee58');
        const colors = {paper: '#fff3e0', aluminium: '#cfd8dc', lead: '#546e7a'};
        const w = 0.2 + 3.5 * Math.min(p.thickness, 50) / 50;
        ctx.save();
        ctx.fillStyle = colors[p.material];
        ctx.strokeStyle = COLORS.ink;
        ctx.fillRect(view.X(5), view.Y(5.2), view.S(w), view.S(4.4));
        ctx.strokeRect(view.X(5), view.Y(5.2), view.S(w), view.S(4.4));
        ctx.restore();
        const rays = 8;
        for (let i = 0; i < rays; i++) {
            const y = 5.3 - 0.65 * i;
            const through = (i + 0.5) / rays * 100 < v.passed;
            line(ctx, [view.X(1.4), view.Y(3), view.X(5), view.Y(y)], COLORS.muted, 1);
            if (through) {
                line(ctx, [view.X(5 + w), view.Y(y), view.X(11), view.Y(y)], COLORS.acceleration, 2);
            }
        }
        label(ctx, `${formatNumber(v.passed, 3)} %`, view.X(11), view.Y(0.4), {align: 'right', bold: true});
    },
};

/** Reference nuclides: Z, A, atomic/nuclear mass in u (simplified nuclear masses). */
export const NUCLIDES = {
    h2: {Z: 1, A: 2, Eb: 2.225, label: '²H'},
    he4: {Z: 2, A: 4, Eb: 28.296, label: '⁴He'},
    c12: {Z: 6, A: 12, Eb: 92.162, label: '¹²C'},
    o16: {Z: 8, A: 16, Eb: 127.619, label: '¹⁶O'},
    fe56: {Z: 26, A: 56, Eb: 492.254, label: '⁵⁶Fe'},
    kr92: {Z: 36, A: 92, Eb: 783.18, label: '⁹²Kr'},
    ba141: {Z: 56, A: 141, Eb: 1173.98, label: '¹⁴¹Ba'},
    u235: {Z: 92, A: 235, Eb: 1783.87, label: '²³⁵U'},
    u238: {Z: 92, A: 238, Eb: 1801.69, label: '²³⁸U'},
};

/** Energy equivalent of 1 atomic mass unit in MeV. */
export const MEV_PER_U = 931.494;

/**
 * Mass defect and binding energy per nucleon for a nuclide.
 *
 * @param {{nuclide: string}} p
 * @returns {{Z: number, N: number, dm: number, Eb: number, EbA: number}}
 */
export const bindingEnergy = (p) => {
    const n = NUCLIDES[p.nuclide];
    return {
        Z: n.Z,
        N: n.A - n.Z,
        dm: n.Eb / MEV_PER_U,
        Eb: n.Eb,
        EbA: n.Eb / n.A,
    };
};

const binding = {
    params: [
        select('nuclide', Object.keys(NUCLIDES), 'fe56'),
    ],
    world: () => ({xmin: 0, xmax: 12, ymin: 0, ymax: 6}),
    init: () => ({t: 0}),
    values: (s, p) => bindingEnergy(p),
    readouts: [{id: 'Z', unit: '', whole: true}, {id: 'N', unit: '', whole: true}, {id: 'dm', unit: 'u'},
        {id: 'Eb', unit: 'MeV'}, {id: 'EbA', unit: 'MeV'}],
    graphs: [],
    draw: (ctx, view, s, p) => {
        const x0 = 1.2;
        const y0 = 0.9;
        const w = 10.2;
        const h = 4.4;
        line(ctx, [view.X(x0), view.Y(y0 + h), view.X(x0), view.Y(y0), view.X(x0 + w), view.Y(y0)], COLORS.ink, 1.5);
        const list = Object.entries(NUCLIDES);
        const pts = [];
        list.forEach(([, n]) => {
            pts.push(view.X(x0 + w * n.A / 250), view.Y(y0 + h * (n.Eb / n.A) / 9.5));
        });
        line(ctx, pts, COLORS.velocity, 2);
        list.forEach(([id, n]) => {
            const px = view.X(x0 + w * n.A / 250);
            const py = view.Y(y0 + h * (n.Eb / n.A) / 9.5);
            const sel = id === p.nuclide;
            disc(ctx, px, py, sel ? 7 : 4, sel ? COLORS.acceleration : COLORS.body);
            if (sel || id === 'he4' || id === 'fe56' || id === 'u235') {
                label(ctx, n.label, px, py - 10, {align: 'center', size: sel ? 12 : 10, bold: sel});
            }
        });
        label(ctx, 'A', view.X(x0 + w), view.Y(0.45), {align: 'right', size: 11});
        label(ctx, 'Eb/A (MeV)', view.X(x0 + 0.1), view.Y(y0 + h + 0.2), {size: 11});
    },
};

/** The simulations of the module, by id; the first is the default. */
export const SIMS = {decay, shield, binding};
