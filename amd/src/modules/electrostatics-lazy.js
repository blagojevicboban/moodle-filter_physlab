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
 * Electric phenomena (grade 1): Coulomb's law, field lines and equipotentials, voltage between plates, the Faraday cage,
 * the electroscope, the point effect behind the lightning rod, and Ohm's law with a voltmeter and an ammeter (exercise
 * I-5).
 *
 * @module     filter_physlab/modules/electrostatics-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {COLORS, arrow, disc, label, line, formatNumber} from '../ui/draw-lazy';
import {reading} from '../engine/noise-lazy';
import {originFit} from '../engine/fit-lazy';
import {range, check} from './common-lazy';

/** Coulomb's constant in N·m²/C². */
export const COULOMB = 8.988e9;

/** Electric strength of air in V/m. */
export const BREAKDOWN = 3e6;

const POSITIVE = '#c62828';
const NEGATIVE = '#1565c0';

/**
 * Force between two point charges.
 *
 * @param {number} q1 C
 * @param {number} q2 C
 * @param {number} r m
 * @returns {number} N, positive when they repel
 */
export const coulombForce = (q1, q2, r) => COULOMB * q1 * q2 / (r * r);

/**
 * A charge drawn as a disc with its sign.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x canvas
 * @param {number} y canvas
 * @param {number} r canvas
 * @param {number} q sign
 */
const charge = (ctx, x, y, r, q) => {
    disc(ctx, x, y, r, q >= 0 ? POSITIVE : NEGATIVE);
    label(ctx, q >= 0 ? '+' : '−', x, y + 1, {align: 'center', baseline: 'middle', bold: true, color: '#fff',
        size: Math.max(12, r)});
};

const coulomb = {
    params: [
        range('q1', -5, 5, 0.1, 2, 'µC'),
        range('q2', -5, 5, 0.1, -3, 'µC'),
        range('r', 0.05, 1, 0.01, 0.3, 'm'),
    ],
    world: (p) => ({xmin: -p.r / 2 - 0.25, xmax: p.r / 2 + 0.25, ymin: -0.2, ymax: 0.2}),
    init: () => ({t: 0}),
    values: (s, p) => {
        const F = coulombForce(p.q1 * 1e-6, p.q2 * 1e-6, p.r);
        return {F: Math.abs(F), kind: Math.sign(F)};
    },
    readouts: [{id: 'F', unit: 'N'}],
    graphs: [],
    draw: (ctx, view, s, p, v) => {
        const x1 = view.X(-p.r / 2);
        const x2 = view.X(p.r / 2);
        const y = view.Y(0);
        line(ctx, [x1, y + 30, x2, y + 30], COLORS.muted, 1, [3, 3]);
        label(ctx, `r = ${formatNumber(p.r, 3)} m`, (x1 + x2) / 2, y + 46, {align: 'center', size: 12});
        // Arrows grow with the logarithm of the force; repulsion points away from the other charge.
        const len = v.F > 0 ? Math.min(20 + 12 * Math.log10(1 + v.F * 10), 90) : 0;
        const dir = v.kind > 0 ? 1 : -1;
        arrow(ctx, x1, y, x1 - dir * len, y, COLORS.force, 'F');
        arrow(ctx, x2, y, x2 + dir * len, y, COLORS.force, 'F');
        if (p.q1 !== 0) {
            charge(ctx, x1, y, 14, p.q1);
        }
        if (p.q2 !== 0) {
            charge(ctx, x2, y, 14, p.q2);
        }
    },
};

/** Where the three charges of the field simulation sit, in m. */
export const FIELD_POSITIONS = [{x: -0.5, y: 0}, {x: 0.5, y: 0}, {x: 0, y: 0.7}];

/**
 * Field and potential of point charges at a point.
 *
 * @param {number} x
 * @param {number} y
 * @param {{x: number, y: number, q: number}[]} charges q in C
 * @returns {{Ex: number, Ey: number, E: number, V: number}}
 */
export const fieldAt = (x, y, charges) => {
    let Ex = 0;
    let Ey = 0;
    let V = 0;
    charges.forEach((c) => {
        const dx = x - c.x;
        const dy = y - c.y;
        const r2 = Math.max(dx * dx + dy * dy, 1e-6);
        const r = Math.sqrt(r2);
        Ex += COULOMB * c.q * dx / (r2 * r);
        Ey += COULOMB * c.q * dy / (r2 * r);
        V += COULOMB * c.q / r;
    });
    return {Ex, Ey, E: Math.hypot(Ex, Ey), V};
};

/**
 * The charges of the field simulation.
 *
 * @param {{q1: number, q2: number, q3: number}} p nC
 * @returns {{x: number, y: number, q: number}[]} the nonzero ones, q in C
 */
const fieldCharges = (p) => [p.q1, p.q2, p.q3]
    .map((q, i) => ({...FIELD_POSITIONS[i], q: q * 1e-9}))
    .filter((c) => c.q !== 0);

/**
 * A field line from a point, following the field (direction 1) or against it (−1).
 *
 * @param {number} x
 * @param {number} y
 * @param {number} direction
 * @param {{x: number, y: number, q: number}[]} charges
 * @param {Object} box
 * @returns {number[][]}
 */
export const fieldLine = (x, y, direction, charges, box) => {
    const points = [[x, y]];
    const step = 0.01;
    for (let i = 0; i < 900; i++) {
        const f = fieldAt(x, y, charges);
        if (f.E === 0) {
            break;
        }
        x += direction * step * f.Ex / f.E;
        y += direction * step * f.Ey / f.E;
        points.push([x, y]);
        let ends = false;
        for (const c of charges) {
            ends = ends || Math.hypot(x - c.x, y - c.y) < 0.03;
        }
        if (ends || x < box.xmin - 0.2 || x > box.xmax + 0.2 || y < box.ymin - 0.2 || y > box.ymax + 0.2) {
            break;
        }
    }
    return points;
};

/**
 * The potential as colour, with darker bands along equipotentials.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {Object} view
 * @param {Function} potential V at a point in m
 * @param {number} scale V for full colour
 * @param {number} bands V between two equipotentials
 */
const potentialMap = (ctx, view, potential, scale, bands) => {
    const cell = 6;
    const box = view.box;
    const toWorld = (px, py) => [box.xmin + (px - view.X(box.xmin)) / view.S(1), box.ymin + (view.Y(box.ymin) - py) / view.S(1)];
    const cols = Math.ceil(view.width / cell);
    const rows = Math.ceil(view.height / cell);
    const values = [];
    for (let j = 0; j <= rows; j++) {
        values.push([]);
        for (let i = 0; i <= cols; i++) {
            const [x, y] = toWorld(i * cell, j * cell);
            values[j].push(potential(x, y));
        }
    }
    ctx.save();
    for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
            const V = values[j][i];
            const t = Math.tanh(V / scale);
            ctx.fillStyle = t >= 0 ? `rgba(198, 40, 40, ${0.3 * t})` : `rgba(21, 101, 192, ${-0.3 * t})`;
            ctx.fillRect(i * cell, j * cell, cell, cell);
            const band = Math.floor(V / bands);
            if (Math.abs(V) < scale * 4 && (band !== Math.floor(values[j][i + 1] / bands) ||
                    band !== Math.floor(values[j + 1][i] / bands))) {
                ctx.fillStyle = 'rgba(31, 41, 51, 0.45)';
                ctx.fillRect(i * cell + cell / 2 - 1, j * cell + cell / 2 - 1, 2, 2);
            }
        }
    }
    ctx.restore();
};

const field = {
    params: [
        range('q1', -5, 5, 0.5, 3, 'nC'),
        range('q2', -5, 5, 0.5, -3, 'nC'),
        range('q3', -5, 5, 0.5, 0, 'nC'),
        range('px', -1.2, 1.2, 0.05, 0, 'm'),
        range('py', -0.8, 1.1, 0.05, 0.4, 'm'),
    ],
    world: () => ({xmin: -1.4, xmax: 1.4, ymin: -0.9, ymax: 1.2}),
    init: () => ({t: 0}),
    values: (s, p) => {
        const f = fieldAt(p.px, p.py, fieldCharges(p));
        return {Ef: f.E, V: f.V};
    },
    readouts: [{id: 'Ef', unit: 'N/C'}, {id: 'V', unit: 'V'}],
    graphs: [],
    draw: (ctx, view, s, p) => {
        const charges = fieldCharges(p);
        potentialMap(ctx, view, (x, y) => fieldAt(x, y, charges).V, 150, 20);
        const sources = charges.some((c) => c.q > 0) ? charges.filter((c) => c.q > 0) : charges;
        sources.forEach((c) => {
            const n = Math.max(6, Math.round(Math.abs(c.q) * 1e9 * 3));
            for (let k = 0; k < n; k++) {
                const a = 2 * Math.PI * (k + 0.5) / n;
                const points = fieldLine(c.x + 0.04 * Math.cos(a), c.y + 0.04 * Math.sin(a), c.q > 0 ? 1 : -1, charges,
                    view.box);
                line(ctx, points.flatMap(([x, y]) => [view.X(x), view.Y(y)]), COLORS.ink, 1);
            }
        });
        charges.forEach((c) => charge(ctx, view.X(c.x), view.Y(c.y), 11, c.q));
        // The probe and the field there, its length growing with the logarithm of E.
        const f = fieldAt(p.px, p.py, charges);
        const len = f.E > 0 ? Math.min(10 + 12 * Math.log10(1 + f.E), 80) : 0;
        const x = view.X(p.px);
        const y = view.Y(p.py);
        disc(ctx, x, y, 4, COLORS.velocity);
        if (len) {
            arrow(ctx, x, y, x + len * f.Ex / f.E, y - len * f.Ey / f.E, COLORS.velocity, 'E');
        }
    },
};

const plates = {
    params: [
        range('U', 0, 500, 10, 100, 'V'),
        range('d', 1, 10, 0.5, 5, 'cm'),
        range('q', 1, 10, 0.5, 2, 'nC'),
    ],
    world: () => ({xmin: -0.08, xmax: 0.08, ymin: -0.06, ymax: 0.06}),
    init: () => ({t: 0}),
    values: (s, p) => {
        const E = p.U / (p.d / 100);
        return {Ef: E, F: p.q * 1e-9 * E, Wq: p.q * 1e-9 * p.U};
    },
    readouts: [{id: 'Ef', unit: 'V/m'}, {id: 'F', unit: 'N'}, {id: 'Wq', unit: 'J'}],
    graphs: [],
    draw: (ctx, view, s, p, v) => {
        const half = p.d / 200;
        ctx.save();
        ctx.fillStyle = POSITIVE;
        ctx.fillRect(view.X(-half) - 6, view.Y(0.05), 6, view.S(0.1));
        ctx.fillStyle = NEGATIVE;
        ctx.fillRect(view.X(half), view.Y(0.05), 6, view.S(0.1));
        ctx.restore();
        label(ctx, '+', view.X(-half) - 14, view.Y(0.05) - 4, {bold: true, color: POSITIVE});
        label(ctx, '−', view.X(half) + 6, view.Y(0.05) - 4, {bold: true, color: NEGATIVE});
        if (p.U > 0) {
            for (let y = -0.04; y <= 0.041; y += 0.02) {
                arrow(ctx, view.X(-half) + 2, view.Y(y), view.X(half) - 2, view.Y(y), COLORS.muted);
            }
        }
        charge(ctx, view.X(0), view.Y(0.01), 9, 1);
        const len = Math.min(10 + 10 * Math.log10(1 + v.F * 1e6), 60);
        if (v.F > 0) {
            arrow(ctx, view.X(0), view.Y(0.01) - 16, view.X(0) + len, view.Y(0.01) - 16, COLORS.force, 'F');
        }
        label(ctx, `U = ${formatNumber(p.U, 3)} V`, view.X(0), view.Y(-0.055), {align: 'center', bold: true});
    },
};

/** Radius of the cage in m. */
const CAGE = 0.4;

/** Seconds the outer field takes to switch on. */
const RAMP = 1.5;

/**
 * Field around a long conducting cylinder (radius a) in a uniform field E0 along x; zero inside.
 *
 * @param {number} x
 * @param {number} y
 * @param {number} a radius, 0 for no cylinder
 * @returns {{Ex: number, Ey: number}} as multiples of E0
 */
export const cageField = (x, y, a) => {
    const r2 = x * x + y * y;
    if (a === 0) {
        return {Ex: 1, Ey: 0};
    }
    if (r2 < a * a) {
        return {Ex: 0, Ey: 0};
    }
    const r4 = r2 * r2;
    return {Ex: 1 - a * a * (y * y - x * x) / r4, Ey: 2 * a * a * x * y / r4};
};

/**
 * A field line of the cage from a point, forward or back.
 *
 * @param {number} x
 * @param {number} y
 * @param {number} direction
 * @param {number} a
 * @returns {number[][]}
 */
const cageLine = (x, y, direction, a) => {
    const points = [[x, y]];
    for (let i = 0; i < 600; i++) {
        const f = cageField(x, y, a);
        const e = Math.hypot(f.Ex, f.Ey);
        if (e < 1e-6 || Math.abs(x) > 1.6) {
            break;
        }
        x += direction * 0.01 * f.Ex / e;
        y += direction * 0.01 * f.Ey / e;
        points.push([x, y]);
        if (a && x * x + y * y < a * a) {
            break;
        }
    }
    return points;
};

const cage = {
    params: [
        range('E0', 100, 1000, 50, 500, 'V/m'),
        check('cage', true),
    ],
    dt: 0.01,
    world: () => ({xmin: -1.5, xmax: 1.5, ymin: -0.9, ymax: 0.9}),
    init: () => ({t: 0}),
    step: (s, p, dt) => ({t: s.t + dt}),
    done: (s) => s.t >= RAMP * 2,
    values: (s, p) => {
        const on = Math.min(s.t / RAMP, 1);
        return {t: s.t, Eout: p.E0 * on, Ein: p.cage ? 0 : p.E0 * on};
    },
    readouts: [{id: 'Eout', unit: 'V/m'}, {id: 'Ein', unit: 'V/m'}],
    secret: ['Ein'],
    graphs: [],
    draw: (ctx, view, s, p) => {
        const on = Math.min(s.t / RAMP, 1);
        const a = p.cage ? CAGE : 0;
        if (on > 0) {
            ctx.save();
            ctx.globalAlpha = on;
            for (let y = -0.8; y <= 0.81; y += 0.16) {
                [[-1.5, 1], [1.5, -1]].forEach(([x, direction]) => {
                    const points = cageLine(x, y, direction, a);
                    line(ctx, points.flatMap(([px, py]) => [view.X(px), view.Y(py)]), COLORS.muted, 1.2);
                });
                arrow(ctx, view.X(-1.45), view.Y(y), view.X(-1.3), view.Y(y), COLORS.muted);
            }
            ctx.restore();
        }
        if (p.cage) {
            ctx.save();
            ctx.strokeStyle = '#757575';
            ctx.lineWidth = 3;
            ctx.setLineDash([6, 3]);
            ctx.beginPath();
            ctx.arc(view.X(0), view.Y(0), view.S(CAGE), 0, 2 * Math.PI);
            ctx.stroke();
            ctx.restore();
            // Charges pushed to the surface by the outer field.
            const n = Math.round(6 * on);
            for (let k = 0; k < n; k++) {
                const angle = (k - (n - 1) / 2) * 0.3;
                charge(ctx, view.X(CAGE * Math.cos(angle)), view.Y(CAGE * Math.sin(angle)), 6, 1);
                charge(ctx, view.X(-CAGE * Math.cos(angle)), view.Y(CAGE * Math.sin(angle)), 6, -1);
            }
        }
        disc(ctx, view.X(0), view.Y(0), 5, COLORS.velocity);
    },
};

/**
 * Charge of the leaves of an electroscope: its own charge plus the share induced by a charged rod nearby.
 *
 * @param {number} own nC on the electroscope
 * @param {number} q nC on the rod
 * @param {number} d distance of the rod from the knob, cm
 * @returns {number} nC
 */
export const leafCharge = (own, q, d) => own + q * 0.5 * Math.min(1, Math.pow(5 / d, 2));

/**
 * Opening of the leaves for their charge, in degrees.
 *
 * @param {number} charge nC
 * @returns {number}
 */
export const leafAngle = (charge) => Math.min(70, 15 * Math.abs(charge));

const electroscope = {
    params: [
        range('qrod', -5, 5, 0.5, 3, 'nC'),
        range('dist', 5, 50, 1, 20, 'cm'),
    ],
    world: () => ({xmin: -0.3, xmax: 0.7, ymin: -0.3, ymax: 0.35}),
    init: () => ({t: 0, own: 0}),
    actions: [
        {id: 'touch', run: (s, p) => ({state: {...s, own: s.own + 0.3 * p.qrod}})},
        {id: 'ground', run: (s) => ({state: {...s, own: 0}})},
    ],
    values: (s, p) => {
        const leaves = leafCharge(s.own, p.qrod, p.dist);
        return {own: s.own, leaf: leafAngle(leaves)};
    },
    readouts: [{id: 'own', unit: 'nC'}, {id: 'leaf', unit: '°'}],
    graphs: [],
    draw: (ctx, view, s, p, v) => {
        const leaves = leafCharge(s.own, p.qrod, p.dist);
        // Glass housing, rod and knob.
        ctx.save();
        ctx.strokeStyle = COLORS.muted;
        ctx.lineWidth = 2;
        ctx.strokeRect(view.X(-0.2), view.Y(0.1), view.S(0.4), view.S(0.38));
        ctx.restore();
        line(ctx, [view.X(0), view.Y(0.25), view.X(0), view.Y(-0.05)], COLORS.ink, 4);
        disc(ctx, view.X(0), view.Y(0.25), view.S(0.04), '#9e9e9e');
        const half = v.leaf / 2 * Math.PI / 180;
        const length = 0.18;
        [-1, 1].forEach((side) => {
            const x = view.X(side * length * Math.sin(half));
            const y = view.Y(-0.05 - length * Math.cos(half));
            line(ctx, [view.X(0), view.Y(-0.05), x, y], '#f9a825', 4);
            if (Math.abs(leaves) > 0.05) {
                label(ctx, leaves > 0 ? '+' : '−', x + side * 10, y, {align: 'center', bold: true,
                    color: leaves > 0 ? POSITIVE : NEGATIVE});
            }
        });
        // The charged rod.
        const rodX = 0.04 + p.dist / 100;
        ctx.save();
        ctx.fillStyle = p.qrod >= 0 ? '#ffcdd2' : '#bbdefb';
        ctx.fillRect(view.X(rodX), view.Y(0.29), view.S(0.5), view.S(0.08));
        ctx.restore();
        if (p.qrod !== 0) {
            for (let k = 0; k < Math.min(6, Math.round(Math.abs(p.qrod))); k++) {
                label(ctx, p.qrod > 0 ? '+' : '−', view.X(rodX + 0.04 + k * 0.07), view.Y(0.24), {bold: true,
                    baseline: 'middle', color: p.qrod > 0 ? POSITIVE : NEGATIVE});
            }
        }
    },
};

/** Radius of the big sphere of the point-effect model in m. */
const BIG = 0.5;

const point = {
    params: [
        range('V', 10, 300, 10, 100, 'kV'),
        range('R2', 0.5, 50, 0.5, 2, 'cm'),
    ],
    world: () => ({xmin: -0.7, xmax: 1.3, ymin: -0.6, ymax: 0.6}),
    init: () => ({t: 0}),
    values: (s, p) => ({E1: p.V * 1000 / BIG / 1000, E2: p.V * 1000 / (p.R2 / 100) / 1000}),
    readouts: [{id: 'E1', unit: 'kV/m'}, {id: 'E2', unit: 'kV/m'}],
    status: (s, p) => (p.V * 1000 / (p.R2 / 100) > BREAKDOWN ? 'corona_on' : 'corona_off'),
    statuses: ['corona_on', 'corona_off'],
    graphs: [],
    draw: (ctx, view, s, p, v) => {
        const r2 = p.R2 / 100;
        const x2 = 1.0;
        line(ctx, [view.X(0), view.Y(0), view.X(x2), view.Y(0)], COLORS.ink, 2);
        disc(ctx, view.X(0), view.Y(0), view.S(BIG), '#b0bec5');
        disc(ctx, view.X(x2), view.Y(0), Math.max(view.S(r2), 3), '#b0bec5');
        if (v.E2 * 1000 > BREAKDOWN) {
            for (let k = 0; k < 12; k++) {
                const a = 2 * Math.PI * k / 12;
                const r0 = Math.max(view.S(r2), 3) + 3;
                line(ctx, [view.X(x2) + r0 * Math.cos(a), view.Y(0) + r0 * Math.sin(a),
                    view.X(x2) + (r0 + 14) * Math.cos(a), view.Y(0) + (r0 + 14) * Math.sin(a)], '#7e57c2', 2);
            }
        }
        label(ctx, `${formatNumber(v.E1, 3)} kV/m`, view.X(0), view.Y(-BIG) + 18, {align: 'center', size: 12});
        label(ctx, `${formatNumber(v.E2, 3)} kV/m`, view.X(x2), view.Y(0) + 40, {align: 'center', size: 12, bold: true});
    },
};

/** Resistances of the unknown resistor (E12 series) in Ω. */
export const RESISTORS = [47, 56, 68, 82, 100, 120, 150, 180, 220, 270, 330, 390, 470];

/** The meters of the Ohm's law exercise; the current is read in mA. */
export const METERS = {voltmeter: {relative: 0.005, resolution: 0.01}, ammeter: {relative: 0.01, resolution: 0.01}};

const ohm = {
    params: [range('U', 0, 12, 0.5, 3, 'V')],
    world: () => ({xmin: -1, xmax: 1, ymin: -0.7, ymax: 0.7}),
    init: (p, rng) => ({t: 0, R: RESISTORS[Math.floor(rng.next() * RESISTORS.length)]}),
    values: (s, p) => ({U: p.U, I: Math.round(p.U / s.R * 1000 * 100) / 100}),
    readouts: [{id: 'U', unit: 'V'}, {id: 'I', unit: 'mA'}],
    actions: [{id: 'measure', run: (s, p, rng) => ({state: s, row: {
        U: reading(rng, p.U, METERS.voltmeter),
        I: reading(rng, p.U / s.R * 1000, METERS.ammeter),
    }})}],
    table: {
        columns: [{id: 'U', unit: 'V'}, {id: 'I', unit: 'mA'}],
        summaryIds: ['Rfit', 'Rerr'],
        summary: (rows) => {
            const fit = originFit(rows.map((r) => r.I), rows.map((r) => r.U));
            return fit ? [{id: 'Rfit', value: fit.slope * 1000, unit: 'Ω'},
                {id: 'Rerr', value: fit.slopeError * 1000, unit: 'Ω'}] : [];
        },
    },
    graphs: [{x: 'I', y: ['U'], from: 'table', fit: 'origin'}],
    draw: (ctx, view, s, p, v) => {
        // The circuit: battery on the left, the unknown resistor on top with the voltmeter across it, ammeter on the
        // right.
        const loop = [view.X(-0.7), view.Y(0.3), view.X(0.7), view.Y(0.3), view.X(0.7), view.Y(-0.5), view.X(-0.7),
            view.Y(-0.5), view.X(-0.7), view.Y(0.3)];
        line(ctx, loop, COLORS.ink, 2);
        ctx.save();
        ctx.fillStyle = '#fff';
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2;
        ctx.fillRect(view.X(-0.2), view.Y(0.36), view.S(0.4), view.S(0.12));
        ctx.strokeRect(view.X(-0.2), view.Y(0.36), view.S(0.4), view.S(0.12));
        ctx.fillRect(view.X(-0.74), view.Y(-0.02), view.S(0.08), view.S(0.16));
        ctx.restore();
        line(ctx, [view.X(-0.78), view.Y(-0.04), view.X(-0.62), view.Y(-0.04)], COLORS.ink, 4);
        line(ctx, [view.X(-0.74), view.Y(-0.12), view.X(-0.66), view.Y(-0.12)], COLORS.ink, 2);
        label(ctx, 'R = ?', view.X(0), view.Y(0.3), {align: 'center', baseline: 'middle', bold: true});
        label(ctx, `${formatNumber(p.U, 3)} V`, view.X(-0.6), view.Y(-0.08), {size: 12});
        const meter = (x, y, letter, text) => {
            disc(ctx, view.X(x), view.Y(y), view.S(0.09), '#fff');
            ctx.save();
            ctx.strokeStyle = COLORS.ink;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(view.X(x), view.Y(y), view.S(0.09), 0, 2 * Math.PI);
            ctx.stroke();
            ctx.restore();
            label(ctx, letter, view.X(x), view.Y(y) + 1, {align: 'center', baseline: 'middle', bold: true});
            label(ctx, text, view.X(x) + view.S(0.12), view.Y(y), {baseline: 'middle', bold: true});
        };
        line(ctx, [view.X(-0.35), view.Y(0.3), view.X(-0.35), view.Y(0.58), view.X(0.35), view.Y(0.58), view.X(0.35),
            view.Y(0.3)], COLORS.ink, 1.5);
        meter(0, 0.58, 'V', `${formatNumber(v.U, 3)} V`);
        meter(0.7, -0.1, 'A', `${formatNumber(v.I, 3)} mA`);
    },
};

/** The simulations of the module, by id; the first is the default. */
export const SIMS = {coulomb, field, plates, cage, electroscope, point, ohm};
