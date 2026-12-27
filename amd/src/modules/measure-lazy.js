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
 * Measurement and units (grade 1, introduction to physics): converting units, repeated measurements with an instrument
 * (mean, standard deviation, standard error) and adding vectors.
 *
 * @module     filter_physlab/modules/measure-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {COLORS, arrow, disc, label, line, formatNumber} from '../ui/draw-lazy';
import {parseQuantity, parseUnit, sameDims, BASE} from '../engine/units-lazy';
import {reading} from '../engine/noise-lazy';
import {add, fromPolar, length, angle} from '../engine/vector-lazy';
import {G0, range, select, text, deg, columnStats} from './common-lazy';

/**
 * The SI unit of a dimension vector, as m·kg·s^-2.
 *
 * @param {number[]} dims
 * @returns {string}
 */
export const siUnit = (dims) => dims
    .map((d, i) => (d === 0 ? '' : `${BASE[i]}${d === 1 ? '' : '^' + d}`))
    .filter((s) => s !== '')
    .join('·');

/**
 * Convert a quantity as typed into another unit.
 *
 * @param {string} quantity for example "72 km/h"
 * @param {string} unit for example "m/s"
 * @returns {{value: number, si: number, siUnit: string, error: string|null}} error is 'quantity', 'unit' or 'kind'
 */
export const convertQuantity = (quantity, unit) => {
    const q = parseQuantity(quantity);
    if (!q) {
        return {value: NaN, si: NaN, siUnit: '', error: 'quantity'};
    }
    const u = parseUnit(unit);
    if (!u) {
        return {value: NaN, si: q.value, siUnit: siUnit(q.dims), error: 'unit'};
    }
    if (!sameDims(q.dims, u.dims)) {
        return {value: NaN, si: q.value, siUnit: siUnit(q.dims), error: 'kind'};
    }
    return {value: q.value / u.factor - u.offset, si: q.value, siUnit: siUnit(q.dims), error: null};
};

const convert = {
    params: [text('quantity', '72 km/h'), text('to', 'm/s')],
    world: () => ({xmin: 0, xmax: 10, ymin: 0, ymax: 2}),
    init: () => ({t: 0}),
    values: (s, p) => {
        const r = convertQuantity(p.quantity, p.to);
        return {result: r.value, si: r.si};
    },
    readouts: [{id: 'result', unit: (p) => p.to}, {id: 'si', unit: (p) => convertQuantity(p.quantity, p.to).siUnit}],
    status: (s, p) => {
        const error = convertQuantity(p.quantity, p.to).error;
        return error ? `convert_${error}` : null;
    },
    statuses: ['convert_quantity', 'convert_unit', 'convert_kind'],
    graphs: [],
    draw: (ctx, view, s, p, v) => {
        const right = Number.isFinite(v.result) ? `${formatNumber(v.result, 4)} ${p.to}` : '?';
        label(ctx, `${p.quantity} = ${right}`, view.width / 2, view.height / 2, {align: 'center', size: 22, bold: true,
            baseline: 'middle'});
    },
};

/** The instruments of the measurement exercise: the hidden true value, its unit and the reading. */
export const INSTRUMENTS = {
    // A pencil measured with a ruler read to a millimetre.
    ruler: {unit: 'm', truth: (rng) => Math.round((0.12 + 0.08 * rng.next()) * 10000) / 10000,
        instrument: {sd: 0.0004, resolution: 0.001}},
    // A ball dropped from 1.2 m timed with a hand stopwatch: the reaction of the hand dominates.
    stopwatch: {unit: 's', truth: () => Math.sqrt(2 * 1.2 / G0), instrument: {sd: 0.04, resolution: 0.01}},
};

const repeat = {
    params: [select('instrument', ['ruler', 'stopwatch'], 'ruler')],
    world: () => ({xmin: -0.02, xmax: 0.24, ymin: -0.06, ymax: 0.06}),
    init: (p, rng) => ({t: 0, truth: INSTRUMENTS[p.instrument].truth(rng), last: NaN}),
    actions: [{id: 'measure', run: (s, p, rng) => {
        const value = reading(rng, s.truth, INSTRUMENTS[p.instrument].instrument);
        return {state: {...s, last: value}, row: {value}};
    }}],
    values: (s) => ({last: s.last}),
    readouts: [{id: 'last', unit: (p) => INSTRUMENTS[p.instrument].unit}],
    graphs: [],
    table: {
        columns: (p) => [{id: 'value', unit: INSTRUMENTS[p.instrument].unit}],
        summaryIds: ['mean', 'sd', 'sem'],
        summary: (rows, p) => {
            const r = columnStats(rows, 'value');
            const unit = INSTRUMENTS[p.instrument].unit;
            return [{id: 'mean', value: r.mean, unit}, {id: 'sd', value: r.sd, unit}, {id: 'sem', value: r.sem, unit}];
        },
    },
    draw: (ctx, view, s, p) => {
        if (p.instrument === 'stopwatch') {
            disc(ctx, view.width / 2, view.height / 2, 46, COLORS.ink);
            disc(ctx, view.width / 2, view.height / 2, 40, '#fff');
            const shown = Number.isFinite(s.last) ? s.last.toFixed(2) : '0.00';
            label(ctx, `${shown} s`, view.width / 2, view.height / 2, {align: 'center', baseline: 'middle', size: 18,
                bold: true});
            return;
        }
        // The pencil on a ruler with millimetre marks.
        ctx.save();
        ctx.fillStyle = '#fff3c4';
        ctx.fillRect(view.X(0), view.Y(0), view.S(0.22), view.S(0.03));
        ctx.restore();
        for (let mm = 0; mm <= 220; mm++) {
            const x = view.X(mm / 1000);
            let tall = 6;
            if (mm % 10 === 0) {
                tall = 14;
            } else if (mm % 5 === 0) {
                tall = 10;
            }
            line(ctx, [x, view.Y(0), x, view.Y(0) + tall], COLORS.ink, 1);
            if (mm % 10 === 0) {
                label(ctx, `${mm / 10}`, x, view.Y(0) + 26, {align: 'center', size: 10});
            }
        }
        ctx.save();
        ctx.fillStyle = COLORS.body2;
        ctx.fillRect(view.X(0), view.Y(0.03), view.S(s.truth), view.S(0.012));
        ctx.restore();
    },
};

/**
 * The resultant of two forces given by magnitude and direction.
 *
 * @param {{F1: number, a1: number, F2: number, a2: number}} p directions in degrees
 * @returns {{Rx: number, Ry: number, R: number, angle: number}}
 */
export const resultant = (p) => {
    const r = add(fromPolar(p.F1, deg(p.a1)), fromPolar(p.F2, deg(p.a2)));
    const a = angle(r) * 180 / Math.PI;
    return {Rx: r.x, Ry: r.y, R: length(r), angle: a < 0 ? a + 360 : a};
};

const vectors = {
    params: [
        range('F1', 0, 10, 0.5, 4, 'N'),
        range('a1', 0, 360, 5, 0, '°'),
        range('F2', 0, 10, 0.5, 3, 'N'),
        range('a2', 0, 360, 5, 90, '°'),
    ],
    world: (p) => {
        const r = (p.F1 + p.F2) * 1.15 + 0.5;
        return {xmin: -r, xmax: r, ymin: -r, ymax: r};
    },
    init: () => ({t: 0}),
    values: (s, p) => resultant(p),
    readouts: [{id: 'R', unit: 'N'}, {id: 'angle', unit: '°'}, {id: 'Rx', unit: 'N'}, {id: 'Ry', unit: 'N'}],
    graphs: [],
    draw: (ctx, view, s, p, v) => {
        line(ctx, [view.X(view.box.xmin), view.Y(0), view.X(view.box.xmax), view.Y(0)], COLORS.grid, 1);
        line(ctx, [view.X(0), view.Y(view.box.ymin), view.X(0), view.Y(view.box.ymax)], COLORS.grid, 1);
        const a = fromPolar(p.F1, deg(p.a1));
        const b = fromPolar(p.F2, deg(p.a2));
        line(ctx, [view.X(a.x), view.Y(a.y), view.X(v.Rx), view.Y(v.Ry)], COLORS.muted, 1, [4, 4]);
        line(ctx, [view.X(b.x), view.Y(b.y), view.X(v.Rx), view.Y(v.Ry)], COLORS.muted, 1, [4, 4]);
        arrow(ctx, view.X(0), view.Y(0), view.X(a.x), view.Y(a.y), COLORS.normal, 'F₁');
        arrow(ctx, view.X(0), view.Y(0), view.X(b.x), view.Y(b.y), COLORS.friction, 'F₂');
        arrow(ctx, view.X(0), view.Y(0), view.X(v.Rx), view.Y(v.Ry), COLORS.acceleration, 'R');
    },
};

/** The simulations of the module, by id; the first is the default. */
export const SIMS = {convert, repeat, vectors};
