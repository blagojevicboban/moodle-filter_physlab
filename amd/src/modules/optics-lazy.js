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
 * Light and optics (grade 2): refraction and total reflection, plane and curved mirrors, thin lenses with their ray
 * diagrams, and the laboratory exercise II-3 (the angular divergence of a laser beam).
 *
 * @module     filter_physlab/modules/optics-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {COLORS, disc, label, line, formatNumber} from '../ui/draw-lazy';
import {linearFit} from '../engine/fit-lazy';
import {reading} from '../engine/noise-lazy';
import {range, select, deg} from './common-lazy';

/** Speed of light in vacuum, m/s. */
export const LIGHT_SPEED = 2.998e8;

/**
 * Refraction of a ray from a medium 1 into a medium 2 (Snell's law).
 *
 * @param {{n1: number, n2: number, incidence: number}} p angle of incidence in degrees
 * @returns {{theta2: number, critical: number, vlight: number, total: boolean}} angle of refraction in degrees (NaN with
 *     total reflection), the critical angle (NaN when the light goes into a thinner medium), speed in medium 2 in km/s
 */
export const refract = (p) => {
    const s = p.n1 * Math.sin(deg(p.incidence)) / p.n2;
    const total = s > 1;
    return {
        theta2: total ? NaN : Math.asin(s) * 180 / Math.PI,
        critical: p.n1 > p.n2 ? Math.asin(p.n2 / p.n1) * 180 / Math.PI : NaN,
        vlight: LIGHT_SPEED / p.n2 / 1000,
        total,
    };
};

const refraction = {
    params: [
        range('n1', 1, 2.5, 0.01, 1.5, ''),
        range('n2', 1, 2.5, 0.01, 1, ''),
        range('incidence', 0, 89, 1, 30, '°'),
    ],
    world: () => ({xmin: -1.6, xmax: 1.6, ymin: -1, ymax: 1}),
    init: () => ({t: 0}),
    values: (s, p) => refract(p),
    readouts: [{id: 'theta2', unit: '°'}, {id: 'critical', unit: '°'}, {id: 'vlight', unit: 'km/s'}],
    graphs: [],
    statuses: ['status_total'],
    status: (s, p) => (refract(p).total ? 'status_total' : null),
    draw: (ctx, view, s, p, v) => {
        const a = deg(p.incidence);
        ctx.save();
        ctx.fillStyle = `rgba(63, 114, 175, ${0.08 + 0.12 * (p.n2 - 1)})`;
        ctx.fillRect(view.X(-1.6), view.Y(0), view.S(3.2), view.S(1));
        ctx.fillStyle = `rgba(63, 114, 175, ${0.08 + 0.12 * (p.n1 - 1)})`;
        ctx.fillRect(view.X(-1.6), view.Y(1), view.S(3.2), view.S(1));
        ctx.restore();
        line(ctx, [view.X(-1.6), view.Y(0), view.X(1.6), view.Y(0)], COLORS.ink, 2);
        line(ctx, [view.X(0), view.Y(-0.95), view.X(0), view.Y(0.95)], COLORS.muted, 1, [4, 4]);
        // The incident ray comes from the upper left, the reflected one leaves to the upper right.
        line(ctx, [view.X(-0.95 * Math.sin(a)), view.Y(0.95 * Math.cos(a)), view.X(0), view.Y(0)], COLORS.acceleration, 2.5);
        line(ctx, [view.X(0), view.Y(0), view.X(0.95 * Math.sin(a)), view.Y(0.95 * Math.cos(a))], COLORS.acceleration,
            v.total ? 2.5 : 1, v.total ? [] : [5, 4]);
        if (!v.total) {
            const b = deg(v.theta2);
            line(ctx, [view.X(0), view.Y(0), view.X(0.95 * Math.sin(b)), view.Y(-0.95 * Math.cos(b))], COLORS.velocity, 2.5);
            label(ctx, `${formatNumber(v.theta2, 3)}°`, view.X(0.1), view.Y(-0.5), {size: 12, color: COLORS.velocity});
        }
        label(ctx, `${formatNumber(p.incidence, 3)}°`, view.X(-0.55), view.Y(0.45), {size: 12, color: COLORS.acceleration});
        label(ctx, `n₁ = ${formatNumber(p.n1, 3)}`, view.X(-1.55), view.Y(0.9), {size: 12});
        label(ctx, `n₂ = ${formatNumber(p.n2, 3)}`, view.X(-1.55), view.Y(-0.9), {size: 12});
    },
};

/** The size of the object of the mirror and lens scenes in metres. */
export const OBJECT_HEIGHT = 0.5;

/**
 * The image of a thin lens or a spherical mirror: 1/f = 1/d + 1/di. A positive di is a real image, a negative one a
 * virtual image; f is negative for a diverging lens and a convex mirror, infinite for a plane mirror.
 *
 * @param {number} d distance of the object in metres
 * @param {number} f focal length in metres
 * @returns {{di: number, m: number}} image distance and magnification (NaN for the image at infinity)
 */
export const thinImage = (d, f) => {
    if (!Number.isFinite(f)) {
        return {di: -d, m: 1};
    }
    if (Math.abs(d - f) < 1e-9) {
        return {di: NaN, m: NaN};
    }
    const di = d * f / (d - f);
    return {di, m: -di / d};
};

/**
 * The two principal rays from the tip of the object to the image, with the dashed extensions of a virtual image.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {Object} view
 * @param {number} d distance of the object
 * @param {{di: number, m: number}} image
 * @param {number} side -1 for a mirror (the light returns to the left), 1 for a lens (it goes on to the right)
 */
const drawRays = (ctx, view, d, image, side) => {
    const tip = [-d, OBJECT_HEIGHT];
    line(ctx, [view.X(-d), view.Y(0), view.X(-d), view.Y(OBJECT_HEIGHT)], COLORS.body2, 4);
    disc(ctx, view.X(-d), view.Y(OBJECT_HEIGHT), 4, COLORS.body2);
    if (!Number.isFinite(image.di)) {
        return;
    }
    const xi = side * image.di;
    const hi = image.m * OBJECT_HEIGHT;
    const real = xi * side > 0;
    line(ctx, [view.X(xi), view.Y(0), view.X(xi), view.Y(hi)], real ? COLORS.potential : COLORS.muted, 4, real ? [] : [4, 3]);
    [OBJECT_HEIGHT, 0].forEach((y) => {
        line(ctx, [view.X(tip[0]), view.Y(tip[1]), view.X(0), view.Y(y)], COLORS.velocity, 1.5);
        if (real) {
            line(ctx, [view.X(0), view.Y(y), view.X(xi), view.Y(hi)], COLORS.velocity, 1.5);
        } else {
            // A virtual image: the ray goes on diverging, and its extension backwards meets the others at the image.
            const k = Math.min(3.3 / Math.max(Math.abs(xi), 1e-6), 1.2 / Math.max(Math.abs(y - hi), 1e-6));
            line(ctx, [view.X(0), view.Y(y), view.X(-k * xi), view.Y(y + k * (y - hi))], COLORS.velocity, 1.5);
            line(ctx, [view.X(0), view.Y(y), view.X(xi), view.Y(hi)], COLORS.muted, 1, [4, 3]);
        }
    });
};

/**
 * Describe the image: real, virtual or at infinity.
 *
 * @param {{di: number}} image
 * @returns {string} the string key
 */
const imageStatus = (image) => {
    if (!Number.isFinite(image.di)) {
        return 'status_infinity';
    }
    return image.di > 0 ? 'status_real' : 'status_virtual';
};

/**
 * A mirror or a lens drawn at x = 0 with its axis and focal points.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {Object} view
 * @param {boolean} lens true for a lens
 * @param {number} f focal length
 */
const drawElement = (ctx, view, lens, f) => {
    line(ctx, [view.X(-3.3), view.Y(0), view.X(3.3), view.Y(0)], COLORS.grid, 1);
    line(ctx, [view.X(0), view.Y(-1.2), view.X(0), view.Y(1.2)], COLORS.ink, lens ? 2 : 4);
    // The focal points: both sides of a lens, in front of a concave mirror.
    let points = [];
    if (lens) {
        points = [f, -f];
    } else if (Number.isFinite(f)) {
        points = [-f];
    }
    points.forEach((x) => {
        disc(ctx, view.X(x), view.Y(0), 3, COLORS.ink);
        label(ctx, 'F', view.X(x), view.Y(0.12), {align: 'center', size: 11, baseline: 'bottom'});
    });
};

/**
 * The signed focal length of a mirror: infinite for a plane one, negative for a convex one.
 *
 * @param {{shape: string, focal: number}} p
 * @returns {number}
 */
export const mirrorFocal = (p) => {
    if (p.shape === 'plane') {
        return Infinity;
    }
    return p.shape === 'convex' ? -p.focal : p.focal;
};

const mirror = {
    params: [
        select('shape', ['plane', 'concave', 'convex'], 'concave'),
        range('focal', 0.2, 1, 0.05, 0.6, 'm'),
        range('dobj', 0.1, 3, 0.05, 1.8, 'm'),
    ],
    world: () => ({xmin: -3.3, xmax: 3.3, ymin: -1.3, ymax: 1.3}),
    init: () => ({t: 0}),
    values: (s, p) => {
        const image = thinImage(p.dobj, mirrorFocal(p));
        return {di: image.di, m: image.m};
    },
    readouts: [{id: 'di', unit: 'm'}, {id: 'm', unit: ''}],
    graphs: [],
    statuses: ['status_real', 'status_virtual', 'status_infinity'],
    status: (s, p) => imageStatus(thinImage(p.dobj, mirrorFocal(p))),
    draw: (ctx, view, s, p) => {
        const f = mirrorFocal(p);
        drawElement(ctx, view, false, p.shape === 'concave' ? p.focal : NaN);
        drawRays(ctx, view, p.dobj, thinImage(p.dobj, f), -1);
        label(ctx, 'd = ' + formatNumber(p.dobj, 3) + ' m', view.X(-p.dobj), view.Y(-0.8), {align: 'center', size: 12});
    },
};

const lens = {
    params: [
        select('shape', ['converging', 'diverging'], 'converging'),
        range('focal', 0.2, 1, 0.05, 0.6, 'm'),
        range('dobj', 0.1, 3, 0.05, 1.8, 'm'),
    ],
    world: () => ({xmin: -3.3, xmax: 3.3, ymin: -1.3, ymax: 1.3}),
    init: () => ({t: 0}),
    values: (s, p) => {
        const image = thinImage(p.dobj, p.shape === 'diverging' ? -p.focal : p.focal);
        return {di: image.di, m: image.m};
    },
    readouts: [{id: 'di', unit: 'm'}, {id: 'm', unit: ''}],
    graphs: [],
    statuses: ['status_real', 'status_virtual', 'status_infinity'],
    status: (s, p) => imageStatus(thinImage(p.dobj, p.shape === 'diverging' ? -p.focal : p.focal)),
    draw: (ctx, view, s, p) => {
        drawElement(ctx, view, true, p.focal);
        drawRays(ctx, view, p.dobj, thinImage(p.dobj, p.shape === 'diverging' ? -p.focal : p.focal), 1);
        label(ctx, 'd = ' + formatNumber(p.dobj, 3) + ' m', view.X(-p.dobj), view.Y(-0.8), {align: 'center', size: 12});
    },
};

/** Exercise II-3: the diameter of the spot of the laser on a wall at a distance, and the instruments. */
export const LASER = {d0: 1, thetaMin: 0.8, thetaRange: 0.6, ruler: {sd: 0.01, resolution: 0.01},
    caliper: {sd: 0.3, resolution: 0.5}};

/**
 * The diameter of the spot of the beam at a distance: D = D0 + θ L.
 *
 * @param {number} theta divergence in mrad
 * @param {number} L distance in metres
 * @returns {number} millimetres
 */
export const spotDiameter = (theta, L) => LASER.d0 + theta * L;

/**
 * One measurement of exercise II-3: the distance on the ruler and the diameter of the spot on the caliper.
 *
 * @param {Object} rng
 * @param {number} theta hidden divergence of the student's laser in mrad
 * @param {number} L true distance in metres
 * @returns {{Lwall: number, D: number}}
 */
export const spotMeasurement = (rng, theta, L) => ({
    Lwall: reading(rng, L, LASER.ruler),
    D: reading(rng, spotDiameter(theta, L), LASER.caliper),
});

const laser = {
    params: [range('Lwall', 1, 10, 0.5, 3, 'm')],
    world: () => ({xmin: 0, xmax: 12, ymin: -5, ymax: 2.5}),
    // Each student's laser has its own divergence, between 0.8 and 1.4 mrad.
    init: (p, rng) => ({t: 0, theta: LASER.thetaMin + LASER.thetaRange * rng.next()}),
    values: (s, p) => ({Lwall: p.Lwall, D: spotDiameter(s.theta, p.Lwall)}),
    readouts: [{id: 'Lwall', unit: 'm'}, {id: 'D', unit: 'mm'}],
    actions: [{id: 'measure', run: (s, p, rng) => ({state: s, row: spotMeasurement(rng, s.theta, p.Lwall)})}],
    table: {
        columns: [{id: 'Lwall', unit: 'm'}, {id: 'D', unit: 'mm'}],
        summaryIds: ['thetafit', 'thetaerr'],
        summary: (rows) => {
            const fit = linearFit(rows.map((r) => r.Lwall), rows.map((r) => r.D));
            return fit && fit.slope > 0 ? [{id: 'thetafit', value: fit.slope, unit: 'mrad'},
                {id: 'thetaerr', value: fit.slopeError, unit: 'mrad'}] : [];
        },
    },
    graphs: [{x: 'Lwall', y: ['D'], from: 'table', fit: 'linear'}],
    draw: (ctx, view, s, p, v) => {
        // The laser on the left, the beam (its opening exaggerated 150 times) and the wall at the chosen distance.
        const x1 = 1 + p.Lwall;
        const half = (LASER.d0 + s.theta * p.Lwall) / 2000 * 150;
        ctx.save();
        ctx.fillStyle = 'rgba(198, 40, 40, 0.35)';
        ctx.beginPath();
        ctx.moveTo(view.X(1), view.Y(0.01));
        ctx.lineTo(view.X(x1), view.Y(half));
        ctx.lineTo(view.X(x1), view.Y(-half));
        ctx.lineTo(view.X(1), view.Y(-0.01));
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = COLORS.ink;
        ctx.fillRect(view.X(0.2), view.Y(0.2), view.S(0.8), view.S(0.4));
        ctx.restore();
        line(ctx, [view.X(x1), view.Y(-2.3), view.X(x1), view.Y(2.3)], COLORS.ink, 4);
        label(ctx, `L = ${formatNumber(p.Lwall, 3)} m`, view.X(x1 / 2 + 0.5), view.Y(-1.9), {align: 'center', size: 12});
        // The spot on the wall, to scale in a window on the right: a 5 mm ruler grid.
        const cx = view.X(6);
        const cy = view.Y(-3.6);
        const r = view.S(1.2);
        disc(ctx, cx, cy, r, '#fff');
        const spot = Math.min(v.D / 2 / 12.5, 1) * r;
        disc(ctx, cx, cy, spot, 'rgba(198, 40, 40, 0.75)');
        [-10, -5, 0, 5, 10].forEach((mm) => line(ctx, [cx + mm / 12.5 * r, cy - 4, cx + mm / 12.5 * r, cy + 4], COLORS.muted, 1));
        line(ctx, [cx - r, cy, cx + r, cy], COLORS.muted, 1);
        label(ctx, '5 mm', cx + 5 / 12.5 * r, cy + 16, {align: 'center', size: 10});
    },
};

/** Cauchy coefficients (n = A + B / lambda^2, lambda in um) for crown and flint glass. */
export const GLASS = {
    crown: {A: 1.5046, B: 0.00420},
    flint: {A: 1.6050, B: 0.01340},
};

/**
 * Deviation of a ray of wavelength nm through a prism of apex angle (degrees) and incidence angle (degrees).
 *
 * @param {number} apex degrees
 * @param {number} incidence degrees
 * @param {number} n refractive index
 * @returns {number} deviation in degrees (NaN on total internal reflection at second face)
 */
const prismDeviation = (apex, incidence, n) => {
    const r1 = Math.asin(Math.sin(deg(incidence)) / n);
    const r2 = deg(apex) - r1;
    const sinI2 = n * Math.sin(r2);
    if (Math.abs(sinI2) > 1) {
        return NaN;
    }
    const i2 = Math.asin(sinI2);
    return incidence + i2 * 180 / Math.PI - apex;
};

/**
 * Dispersion of white light through a glass prism.
 *
 * @param {{glass: string, apex: number, incidence: number}} p
 * @returns {{devRed: number, devViolet: number, spread: number}}
 */
export const prismDispersion = (p) => {
    const g = GLASS[p.glass];
    const nRed = g.A + g.B / (0.656 * 0.656);
    const nViolet = g.A + g.B / (0.405 * 0.405);
    const devRed = prismDeviation(p.apex, p.incidence, nRed);
    const devViolet = prismDeviation(p.apex, p.incidence, nViolet);
    return {devRed, devViolet, spread: devViolet - devRed};
};

const prism = {
    params: [
        select('glass', ['crown', 'flint'], 'flint'),
        range('apex', 30, 70, 2, 60, '°'),
        range('incidence', 25, 75, 1, 50, '°'),
    ],
    world: () => ({xmin: -3, xmax: 5, ymin: -2.2, ymax: 2.2}),
    init: () => ({t: 0}),
    values: (s, p) => prismDispersion(p),
    readouts: [{id: 'devRed', unit: '°'}, {id: 'devViolet', unit: '°'}, {id: 'spread', unit: '°'}],
    graphs: [],
    draw: (ctx, view, s, p, v) => {
        const half = deg(p.apex / 2);
        const h = 2.6;
        const base = h * Math.tan(half);
        ctx.save();
        ctx.fillStyle = 'rgba(144, 202, 249, 0.25)';
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(view.X(0), view.Y(1.3));
        ctx.lineTo(view.X(-base), view.Y(-1.3));
        ctx.lineTo(view.X(base), view.Y(-1.3));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        // Incoming white beam hitting the left face.
        const hitX = -base * 0.45;
        const hitY = 0.13;
        const inAng = deg(p.incidence) - half;
        line(ctx, [view.X(hitX - 2.2 * Math.cos(inAng)), view.Y(hitY - 2.2 * Math.sin(inAng)),
            view.X(hitX), view.Y(hitY)], COLORS.ink, 3);
        const colors = ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa'];
        if (Number.isFinite(v.devRed) && Number.isFinite(v.devViolet)) {
            const exitX = base * 0.48;
            const exitY = -0.05;
            colors.forEach((col, idx) => {
                const frac = idx / (colors.length - 1);
                const dev = v.devRed + frac * v.spread;
                const outAng = inAng - deg(dev);
                line(ctx, [view.X(hitX), view.Y(hitY), view.X(exitX), view.Y(exitY - 0.18 * frac)], col, 1.5);
                line(ctx, [view.X(exitX), view.Y(exitY - 0.18 * frac),
                    view.X(exitX + 3.4 * Math.cos(outAng)), view.Y(exitY - 0.18 * frac + 3.4 * Math.sin(outAng))], col, 2.2);
            });
        }
        label(ctx, `Δδ = ${formatNumber(v.spread, 3)}°`, view.X(4.6), view.Y(1.8), {align: 'right', size: 12});
    },
};

/** Refractive error of the eye in dioptres (myopia: too strong, hyperopia: too weak). */
export const VISION_ERROR = {normal: 0, myopia: 2.5, hyperopia: -2.0};

/**
 * Optical model of the human eye with an optional corrective lens.
 *
 * @param {{vision: string, diopter: number, dobj: number}} p
 * @returns {{Pnet: number, focusShift: number, sharp: boolean}} net error in D, focus shift from retina in mm
 */
export const eyeModel = (p) => {
    const Pnet = VISION_ERROR[p.vision] + p.diopter;
    // A 1 D error shifts the focus by roughly 0.35 mm relative to the 24 mm eyeball.
    const focusShift = -Pnet * 0.35;
    return {Pnet, focusShift, sharp: Math.abs(Pnet) <= 0.25};
};

const eye = {
    params: [
        select('vision', ['normal', 'myopia', 'hyperopia'], 'myopia'),
        range('diopter', -5, 5, 0.25, 0, 'D'),
        range('dobj', 0.25, 5, 0.25, 2, 'm'),
    ],
    world: () => ({xmin: -4, xmax: 5, ymin: -2.4, ymax: 2.4}),
    init: () => ({t: 0}),
    values: (s, p) => eyeModel(p),
    readouts: [{id: 'Pnet', unit: 'D'}, {id: 'focusShift', unit: 'mm'}],
    graphs: [],
    statuses: ['status_sharp', 'status_blurry'],
    status: (s, p) => (eyeModel(p).sharp ? 'status_sharp' : 'status_blurry'),
    draw: (ctx, view, s, p, v) => {
        // Eyeball circle centered at x=2, radius 1.8; eye lens at x=0.3; retina at x=3.8.
        ctx.save();
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(view.X(2), view.Y(0), view.S(1.8), 0, 2 * Math.PI);
        ctx.stroke();
        ctx.fillStyle = 'rgba(100, 181, 246, 0.35)';
        ctx.beginPath();
        ctx.ellipse(view.X(0.3), view.Y(0), view.S(0.22), view.S(0.75), 0, 0, 2 * Math.PI);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        if (Math.abs(p.diopter) > 0.01) {
            line(ctx, [view.X(-0.9), view.Y(-1.0), view.X(-0.9), view.Y(1.0)], COLORS.velocity, 3);
            label(ctx, `${formatNumber(p.diopter, 2)} D`, view.X(-0.9), view.Y(1.35), {align: 'center', size: 11});
        }
        const fx = 3.8 + Math.max(-1.6, Math.min(1.1, v.focusShift * 0.7));
        [-0.55, 0.55].forEach((y) => {
            line(ctx, [view.X(-3.6), view.Y(y), view.X(0.3), view.Y(y), view.X(fx), view.Y(0)], COLORS.acceleration, 2);
        });
        disc(ctx, view.X(fx), view.Y(0), 4.5, v.sharp ? COLORS.velocity : COLORS.acceleration);
        label(ctx, 'Retina', view.X(3.8), view.Y(-2.05), {align: 'center', size: 10});
    },
};

/** The simulations of the module, by id; the first is the default. */
export const SIMS = {refraction, mirror, lens, laser, prism, eye};
