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
 * Electromagnetism (grade 2): the field of a magnet, a wire and a coil shown by compasses (Oersted's experiment), the
 * electromagnet, a charged particle in a magnetic field, the electric motor, Faraday's law with a magnet through a
 * coil, the generator, the transformer, transmission of power over a long line, and laboratory exercise II-1 (the
 * horizontal component of the Earth's magnetic field with a tangent galvanometer).
 *
 * @module     filter_physlab/modules/magnetism-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {COLORS, arrow, disc, label, line, formatNumber} from '../ui/draw-lazy';
import {originFit} from '../engine/fit-lazy';
import {reading} from '../engine/noise-lazy';
import {range, check, select, deg} from './common-lazy';

/** The magnetic constant μ₀ in T·m/A. */
export const MU0 = 4 * Math.PI * 1e-7;

/** The horizontal component of the Earth's field in Serbia, in tesla, pointing north (up on the screen). */
export const EARTH_FIELD = 21e-6;

/**
 * Draw a compass needle: the north end red, the south end blue.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x pixels
 * @param {number} y pixels
 * @param {number} angle direction of the north end, radians counter-clockwise from the right
 * @param {number} size half length in pixels
 */
export const needle = (ctx, x, y, angle, size) => {
    const dx = size * Math.cos(angle);
    const dy = -size * Math.sin(angle);
    const wx = -dy * 0.25;
    const wy = dx * 0.25;
    ctx.save();
    [[1, '#c62828'], [-1, '#1565c0']].forEach(([end, color]) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(x + end * dx, y + end * dy);
        ctx.lineTo(x + wx, y + wy);
        ctx.lineTo(x - wx, y - wy);
        ctx.closePath();
        ctx.fill();
    });
    ctx.restore();
};

/** Bar magnet and coil of the field tool: distance between the poles in metres, and the coil. */
export const FIELD_SOURCES = {pole: 0.1, magnetMoment: 1, coilTurns: 100, coilRadius: 0.02};

/**
 * The magnetic field of a source at a point, in tesla. A magnet and a coil are two poles 10 cm apart (north on the
 * right); a wire carries the current out of the screen at the origin.
 *
 * @param {number} x metres
 * @param {number} y metres
 * @param {{source: string, I: number}} p
 * @returns {{x: number, y: number}}
 */
export const sourceField = (x, y, p) => {
    if (p.source === 'wire') {
        const r2 = Math.max(x * x + y * y, 1e-6);
        const k = MU0 * p.I / (2 * Math.PI * r2);
        return {x: -k * y, y: k * x};
    }
    const s = FIELD_SOURCES;
    const moment = p.source === 'coil' ? s.coilTurns * p.I * Math.PI * s.coilRadius ** 2 : s.magnetMoment;
    const strength = MU0 / (4 * Math.PI) * moment / s.pole;
    const field = {x: 0, y: 0};
    [[s.pole / 2, 1], [-s.pole / 2, -1]].forEach(([px, sign]) => {
        const dx = x - px;
        const r3 = Math.max(Math.pow(dx * dx + y * y, 1.5), 1e-9);
        field.x += sign * strength * dx / r3;
        field.y += sign * strength * y / r3;
    });
    return field;
};

const field = {
    params: [
        select('source', ['bar', 'wire', 'coil'], 'bar'),
        range('I', 0, 10, 0.1, 5, 'A'),
        range('r', 0.02, 0.2, 0.01, 0.08, 'm'),
        check('earth', true),
    ],
    world: () => ({xmin: -0.22, xmax: 0.22, ymin: -0.15, ymax: 0.15}),
    init: () => ({t: 0}),
    values: (s, p) => {
        const b = sourceField(p.r, 0, p);
        return {B: Math.hypot(b.x, b.y) * 1e6};
    },
    readouts: [{id: 'B', unit: 'µT'}],
    graphs: [],
    draw: (ctx, view, s, p) => {
        const inside = (x, y) => p.source !== 'wire' && Math.abs(x) < 0.07 && Math.abs(y) < 0.025;
        for (let x = -0.2; x <= 0.201; x += 0.04) {
            for (let y = -0.12; y <= 0.121; y += 0.04) {
                if (!inside(x, y) && Math.hypot(x, y) > 0.015) {
                    const b = sourceField(x, y, p);
                    const total = {x: b.x, y: b.y + (p.earth ? EARTH_FIELD : 0)};
                    needle(ctx, view.X(x), view.Y(y), Math.atan2(total.y, total.x), 9);
                }
            }
        }
        if (p.source === 'bar') {
            ctx.save();
            ctx.fillStyle = '#1565c0';
            ctx.fillRect(view.X(-0.06), view.Y(0.015), view.S(0.06), view.S(0.03));
            ctx.fillStyle = '#c62828';
            ctx.fillRect(view.X(0), view.Y(0.015), view.S(0.06), view.S(0.03));
            ctx.restore();
            label(ctx, 'S', view.X(-0.045), view.Y(0), {color: '#fff', bold: true, baseline: 'middle'});
            label(ctx, 'N', view.X(0.035), view.Y(0), {color: '#fff', bold: true, baseline: 'middle'});
        } else if (p.source === 'coil') {
            for (let i = 0; i < 10; i++) {
                const x = -0.05 + i * 0.011;
                line(ctx, [view.X(x), view.Y(0.022), view.X(x + 0.006), view.Y(-0.022)], COLORS.friction, 3);
            }
        } else {
            disc(ctx, view.X(0), view.Y(0), 9, COLORS.friction);
            disc(ctx, view.X(0), view.Y(0), 3, COLORS.ink);
        }
        // The probe on the axis, where B is shown.
        line(ctx, [view.X(p.r), view.Y(-0.14), view.X(p.r), view.Y(0.14)], COLORS.muted, 1, [3, 4]);
        disc(ctx, view.X(p.r), view.Y(0), 4, COLORS.ink);
        label(ctx, 'N ↑', view.X(0.2), view.Y(0.135), {align: 'right', size: 11});
    },
};

/** The electromagnet: length of the coil in metres, relative permeability of the iron core, saturation in tesla. */
export const ELECTROMAGNET = {length: 0.1, iron: 200, saturation: 1.5, area: 2e-6, clip: 0.01, most: 60};

/**
 * Field and lifting force of an electromagnet.
 *
 * @param {{N: number, I: number, core: string}} p
 * @returns {{B: number, F: number, clips: number}} B in tesla, F in newtons
 */
export const electromagnet = (p) => {
    const e = ELECTROMAGNET;
    const mu = p.core === 'iron' ? e.iron : 1;
    const B = Math.min(MU0 * mu * p.N * p.I / e.length, e.saturation);
    const F = B * B * e.area / (2 * MU0);
    return {B, F, clips: Math.min(Math.floor(F / e.clip), e.most)};
};

const electromagnetSim = {
    params: [
        range('N', 50, 1000, 50, 200, ''),
        range('I', 0, 3, 0.1, 1, 'A'),
        select('core', ['iron', 'air'], 'iron'),
    ],
    world: () => ({xmin: -0.12, xmax: 0.12, ymin: -0.2, ymax: 0.08}),
    init: () => ({t: 0}),
    values: (s, p) => {
        const e = electromagnet(p);
        return {B: e.B * 1000, Flift: e.F, clips: e.clips};
    },
    readouts: [{id: 'B', unit: 'mT'}, {id: 'Flift', unit: 'N'}, {id: 'clips', unit: '', whole: true}],
    graphs: [],
    draw: (ctx, view, s, p, v) => {
        ctx.save();
        ctx.fillStyle = p.core === 'iron' ? '#90a4ae' : '#eceff1';
        ctx.fillRect(view.X(-0.06), view.Y(0.06), view.S(0.12), view.S(0.04));
        ctx.restore();
        const loops = Math.max(3, Math.round(p.N / 50));
        for (let i = 0; i < loops; i++) {
            const x = -0.055 + 0.11 * i / loops;
            line(ctx, [view.X(x), view.Y(0.065), view.X(x + 0.004), view.Y(0.015)], COLORS.friction, 2);
        }
        // A chain of paper clips under the core.
        for (let i = 0; i < Math.min(v.clips, 12); i++) {
            ctx.save();
            ctx.strokeStyle = COLORS.muted;
            ctx.lineWidth = 2;
            ctx.strokeRect(view.X(-0.006), view.Y(0.015 - i * 0.014), view.S(0.012), view.S(0.012));
            ctx.restore();
        }
        if (v.clips > 12) {
            label(ctx, `+${v.clips - 12}`, view.X(0.02), view.Y(-0.15), {size: 12});
        }
        // The clips that were not lifted lie on the table.
        line(ctx, [view.X(-0.11), view.Y(-0.19), view.X(0.11), view.Y(-0.19)], COLORS.ground, 3);
    },
};

/** Charged particles: mass in kg and charge in C. */
export const PARTICLES = {
    electron: {m: 9.109e-31, q: -1.602e-19},
    proton: {m: 1.673e-27, q: 1.602e-19},
    alpha: {m: 6.645e-27, q: 3.204e-19},
};

/**
 * The circle of a charged particle in a magnetic field perpendicular to its velocity.
 *
 * @param {{particle: string, vp: number, B: number}} p vp in Mm/s, B in mT
 * @returns {{r: number, T: number, F: number, sign: number}} radius in m, period in s, force in N
 */
export const circleOf = (p) => {
    const {m, q} = PARTICLES[p.particle];
    const v = p.vp * 1e6;
    const B = p.B * 1e-3;
    return {r: m * v / (Math.abs(q) * B), T: 2 * Math.PI * m / (Math.abs(q) * B), F: Math.abs(q) * v * B,
        sign: Math.sign(q)};
};

const particle = {
    params: [
        select('particle', ['electron', 'proton', 'alpha'], 'proton'),
        range('vp', 0.1, 10, 0.1, 1, 'Mm/s'),
        range('B', 1, 100, 1, 10, 'mT'),
    ],
    // The animation shows one turn per second; t is the time of the particle.
    dt: 0.002,
    world: (p) => {
        const r = circleOf(p).r;
        return {xmin: -1.6 * r, xmax: 1.6 * r, ymin: -2.3 * r, ymax: 2.3 * r};
    },
    init: () => ({t: 0, turns: 0}),
    step: (s, p, dt) => ({t: (s.turns + dt) * circleOf(p).T, turns: s.turns + dt}),
    done: (s) => s.turns >= 2,
    values: (s, p) => {
        const c = circleOf(p);
        return {t: s.t, r: c.r, Tp: c.T, Fm: c.F};
    },
    readouts: [{id: 'r', unit: 'm'}, {id: 'Tp', unit: 's'}, {id: 'Fm', unit: 'N'}],
    graphs: [],
    draw: (ctx, view, s, p) => {
        const c = circleOf(p);
        const box = view.box;
        // The field points into the screen.
        for (let x = box.xmin + 0.2 * c.r; x < box.xmax; x += 0.4 * c.r) {
            for (let y = box.ymin + 0.2 * c.r; y < box.ymax; y += 0.4 * c.r) {
                label(ctx, '×', view.X(x), view.Y(y), {color: COLORS.grid, align: 'center', baseline: 'middle'});
            }
        }
        // It starts at the origin moving right; a positive charge turns left (counter-clockwise), a negative one right.
        const phi = 2 * Math.PI * s.turns;
        const cx = 0;
        const cy = c.sign * c.r;
        const at = (a) => [view.X(cx + c.r * Math.sin(a)), view.Y(cy - c.sign * c.r * Math.cos(a))];
        const points = [];
        for (let i = 0; i <= 80; i++) {
            points.push(...at(phi * Math.min(i / 80, 1)));
        }
        line(ctx, points, COLORS.muted, 1.5, [4, 3]);
        const [x, y] = at(phi);
        disc(ctx, x, y, 7, c.sign > 0 ? COLORS.acceleration : COLORS.potential);
        label(ctx, c.sign > 0 ? '+' : '−', x, y, {color: '#fff', align: 'center', baseline: 'middle', bold: true});
        const vx = Math.cos(phi);
        const vy = c.sign * Math.sin(phi);
        arrow(ctx, x, y, x + 40 * vx, y - 40 * vy, COLORS.velocity, 'v');
        arrow(ctx, x, y, x + 30 * (view.X(cx) - x) / view.S(c.r), y + 30 * (view.Y(cy) - y) / view.S(c.r),
            COLORS.force, 'F');
        label(ctx, `B = ${formatNumber(p.B, 3)} mT (×)`, 10, 18, {bold: true, size: 12});
    },
};

/** The motor: side of the coil and its width in metres, moment of inertia in kg·m², friction in N·m·s. */
export const MOTOR = {side: 0.05, width: 0.04, inertia: 5e-4, friction: 1e-3};

/**
 * The torque on the coil of a motor at an angle (between the normal of the coil and the field).
 *
 * @param {number} phi radians
 * @param {{N: number, I: number, B: number, commutator: boolean}} p
 * @returns {number} N·m
 */
export const motorTorque = (phi, p) => {
    const most = p.N * p.I * p.B * MOTOR.side * MOTOR.width;
    // The commutator reverses the current every half turn, so the torque never changes its sign.
    return p.commutator ? most * Math.abs(Math.sin(phi)) : -most * Math.sin(phi);
};

const motor = {
    params: [
        range('I', 0, 5, 0.1, 2, 'A'),
        range('B', 0.05, 0.5, 0.01, 0.2, 'T'),
        range('N', 1, 200, 1, 50, ''),
        check('commutator', true),
    ],
    dt: 0.0005,
    world: () => ({xmin: -0.1, xmax: 0.1, ymin: -0.07, ymax: 0.07}),
    init: () => ({t: 0, phi: -Math.PI / 2, omega: 0}),
    step: (s, p, dt) => {
        const omega = s.omega + (motorTorque(s.phi, p) - MOTOR.friction * s.omega) / MOTOR.inertia * dt;
        return {t: s.t + dt, phi: s.phi + omega * dt, omega};
    },
    done: (s) => s.t >= 10,
    values: (s, p) => ({t: s.t, Fm: p.N * p.B * p.I * MOTOR.side, n: s.omega / (2 * Math.PI) * 60,
        torque: motorTorque(s.phi, p)}),
    readouts: [{id: 't', unit: 's'}, {id: 'Fm', unit: 'N'}, {id: 'n', unit: 'rpm'}],
    graphs: [{x: 't', y: ['n']}],
    xMax: 10,
    draw: (ctx, view, s) => {
        ctx.save();
        ctx.fillStyle = '#c62828';
        ctx.fillRect(view.X(-0.095), view.Y(0.05), view.S(0.025), view.S(0.1));
        ctx.fillStyle = '#1565c0';
        ctx.fillRect(view.X(0.07), view.Y(0.05), view.S(0.025), view.S(0.1));
        ctx.restore();
        label(ctx, 'N', view.X(-0.0825), view.Y(0), {color: '#fff', align: 'center', baseline: 'middle', bold: true});
        label(ctx, 'S', view.X(0.0825), view.Y(0), {color: '#fff', align: 'center', baseline: 'middle', bold: true});
        for (let y = -0.04; y <= 0.041; y += 0.02) {
            line(ctx, [view.X(-0.068), view.Y(y), view.X(0.068), view.Y(y)], COLORS.grid, 1, [4, 4]);
        }
        // The coil seen along its axle: a bar whose ends carry the current into and out of the screen.
        const half = MOTOR.width / 2;
        const ex = half * Math.cos(s.phi + Math.PI / 2);
        const ey = half * Math.sin(s.phi + Math.PI / 2);
        line(ctx, [view.X(-ex), view.Y(-ey), view.X(ex), view.Y(ey)], COLORS.friction, 5);
        disc(ctx, view.X(ex), view.Y(ey), 7, '#fff');
        label(ctx, '⊗', view.X(ex), view.Y(ey), {align: 'center', baseline: 'middle'});
        disc(ctx, view.X(-ex), view.Y(-ey), 7, '#fff');
        label(ctx, '⊙', view.X(-ex), view.Y(-ey), {align: 'center', baseline: 'middle'});
        disc(ctx, view.X(0), view.Y(0), 3, COLORS.ink);
    },
};

/** Faraday's law: radius of the coil in metres, magnetic moments of the magnets in A·m², start and end of the path. */
export const INDUCTION = {radius: 0.05, moments: {weak: 2, strong: 8}, from: -0.5, to: 0.5};

/**
 * Flux through the coil and the induced voltage while a magnet moves along its axis (a dipole on the axis).
 *
 * @param {number} x position of the magnet from the centre of the coil, metres
 * @param {{vm: number, N: number, magnet: string}} p
 * @returns {{flux: number, emf: number}} Wb and V
 */
export const induction = (x, p) => {
    const a = INDUCTION.radius;
    const m = INDUCTION.moments[p.magnet];
    const d = a * a + x * x;
    const flux = p.N * MU0 * m * a * a / (2 * Math.pow(d, 1.5));
    // The voltage ε = −dΦ/dt = −dΦ/dx · v.
    const emf = 3 * p.N * MU0 * m * a * a * x * p.vm / (2 * Math.pow(d, 2.5));
    return {flux, emf};
};

const inductionSim = {
    params: [
        range('vm', 0.05, 1, 0.05, 0.2, 'm/s'),
        range('N', 50, 500, 50, 200, ''),
        select('magnet', ['strong', 'weak'], 'strong'),
    ],
    dt: 0.001,
    world: () => ({xmin: -0.55, xmax: 0.55, ymin: -0.15, ymax: 0.15}),
    init: () => ({t: 0, x: INDUCTION.from}),
    step: (s, p, dt) => ({t: s.t + dt, x: s.x + p.vm * dt}),
    done: (s) => s.x >= INDUCTION.to,
    values: (s, p) => {
        const i = induction(s.x, p);
        return {t: s.t, flux: i.flux * 1000, emf: i.emf * 1000};
    },
    readouts: [{id: 't', unit: 's'}, {id: 'flux', unit: 'mWb'}, {id: 'emf', unit: 'mV'}],
    graphs: [{x: 't', y: ['flux']}, {x: 't', y: ['emf']}],
    draw: (ctx, view, s, p, v) => {
        for (let i = 0; i < 12; i++) {
            const x = -0.06 + i * 0.011;
            line(ctx, [view.X(x), view.Y(0.07), view.X(x + 0.006), view.Y(-0.07)], COLORS.friction, 3);
        }
        ctx.save();
        ctx.fillStyle = '#1565c0';
        ctx.fillRect(view.X(s.x - 0.08), view.Y(0.02), view.S(0.08), view.S(0.04));
        ctx.fillStyle = '#c62828';
        ctx.fillRect(view.X(s.x), view.Y(0.02), view.S(0.08), view.S(0.04));
        ctx.restore();
        label(ctx, 'N', view.X(s.x + 0.04), view.Y(0), {color: '#fff', align: 'center', baseline: 'middle', bold: true});
        arrow(ctx, view.X(s.x + 0.1), view.Y(0), view.X(s.x + 0.1) + 30, view.Y(0), COLORS.velocity, 'v');
        // The voltmeter: its needle swings with the induced voltage.
        const cx = view.X(0);
        const cy = view.Y(-0.12);
        const most = induction(INDUCTION.radius / 2, p).emf * 1000;
        const angle = Math.max(-1, Math.min(1, v.emf / most)) * deg(60);
        disc(ctx, cx, cy, 24, COLORS.grid);
        disc(ctx, cx, cy, 22, '#fff');
        line(ctx, [cx, cy, cx + 20 * Math.sin(angle), cy - 20 * Math.cos(angle)], COLORS.acceleration, 2);
        label(ctx, 'V', cx, cy + 12, {align: 'center', size: 11, bold: true});
    },
};

/** The generator: area of the coil in m². */
export const GENERATOR = {area: 0.01};

/**
 * The voltage of a generator at a time.
 *
 * @param {number} t seconds
 * @param {{f: number, N: number, B: number, commutator: boolean}} p
 * @returns {{emf: number, most: number}} volts
 */
export const generatorVoltage = (t, p) => {
    const omega = 2 * Math.PI * p.f;
    const most = p.N * p.B * GENERATOR.area * omega;
    const emf = most * Math.sin(omega * t);
    return {emf: p.commutator ? Math.abs(emf) : emf, most};
};

const generator = {
    params: [
        range('f', 0.2, 5, 0.1, 1, 'Hz'),
        range('N', 10, 500, 10, 100, ''),
        range('B', 0.1, 1, 0.05, 0.5, 'T'),
        check('commutator', false),
    ],
    dt: 0.001,
    world: () => ({xmin: -0.1, xmax: 0.1, ymin: -0.07, ymax: 0.07}),
    init: () => ({t: 0}),
    step: (s, p, dt) => ({t: s.t + dt}),
    done: (s) => s.t >= 10,
    values: (s, p) => {
        const g = generatorVoltage(s.t, p);
        return {t: s.t, emf: g.emf, Umax: g.most, Ueff: p.commutator ? NaN : g.most / Math.SQRT2};
    },
    readouts: [{id: 't', unit: 's'}, {id: 'emf', unit: 'V'}, {id: 'Umax', unit: 'V'}, {id: 'Ueff', unit: 'V'}],
    graphs: [{x: 't', y: ['emf']}],
    xMax: 10,
    draw: (ctx, view, s, p) => motor.draw(ctx, view, {phi: 2 * Math.PI * p.f * s.t - Math.PI / 2}, p),
};

/**
 * An ideal transformer with a load.
 *
 * @param {{N1: number, N2: number, U1: number, Rl: number}} p
 * @returns {{U2: number, I2: number, I1: number, P2: number}}
 */
export const transformer = (p) => {
    const U2 = p.U1 * p.N2 / p.N1;
    const I2 = U2 / p.Rl;
    return {U2, I2, I1: I2 * p.N2 / p.N1, P2: U2 * I2};
};

const transformerSim = {
    params: [
        range('N1', 50, 2000, 50, 500, ''),
        range('N2', 10, 5000, 10, 50, ''),
        range('U1', 1, 400, 1, 230, 'V'),
        range('Rl', 1, 1000, 1, 100, 'Ω'),
    ],
    world: () => ({xmin: -0.12, xmax: 0.12, ymin: -0.07, ymax: 0.07}),
    init: () => ({t: 0}),
    values: (s, p) => transformer(p),
    readouts: [{id: 'U2', unit: 'V'}, {id: 'I2', unit: 'A'}, {id: 'I1', unit: 'A'}, {id: 'P2', unit: 'W'}],
    graphs: [],
    draw: (ctx, view, s, p, v) => {
        ctx.save();
        ctx.strokeStyle = '#78909c';
        ctx.lineWidth = view.S(0.012);
        ctx.strokeRect(view.X(-0.05), view.Y(0.05), view.S(0.1), view.S(0.1));
        ctx.restore();
        const coil = (x, turns, color) => {
            const n = Math.max(2, Math.min(20, Math.round(turns / 100) + 2));
            for (let i = 0; i < n; i++) {
                const y = 0.035 - 0.07 * i / n;
                line(ctx, [view.X(x - 0.012), view.Y(y), view.X(x + 0.012), view.Y(y - 0.003)], color, 2);
            }
        };
        coil(-0.05, p.N1, COLORS.potential);
        coil(0.05, p.N2, COLORS.friction);
        label(ctx, `${formatNumber(p.U1, 3)} V ~`, view.X(-0.11), view.Y(0), {baseline: 'middle'});
        label(ctx, `${formatNumber(v.U2, 3)} V`, view.X(0.07), view.Y(0), {baseline: 'middle', bold: true});
        label(ctx, `N₁ = ${p.N1}`, view.X(-0.05), view.Y(-0.065), {align: 'center', size: 12});
        label(ctx, `N₂ = ${p.N2}`, view.X(0.05), view.Y(-0.065), {align: 'center', size: 12});
    },
};

/**
 * Power sent over a line: current, loss in the wires and the share lost.
 *
 * @param {{Pw: number, Ul: number, Rline: number}} p Pw in kW, Ul in kV, Rline in Ω
 * @returns {{Iline: number, Ploss: number, share: number}} A, kW, %
 */
export const transmission = (p) => {
    const Iline = p.Pw / p.Ul;
    const Ploss = Math.min(Iline * Iline * p.Rline / 1000, p.Pw);
    return {Iline, Ploss, share: 100 * Ploss / p.Pw};
};

const transmissionSim = {
    params: [
        range('Pw', 10, 1000, 10, 100, 'kW'),
        range('Ul', 0.4, 400, 0.1, 0.4, 'kV'),
        range('Rline', 0.1, 20, 0.1, 0.5, 'Ω'),
    ],
    world: () => ({xmin: 0, xmax: 10, ymin: 0, ymax: 4}),
    init: () => ({t: 0}),
    values: (s, p) => transmission(p),
    readouts: [{id: 'Iline', unit: 'A'}, {id: 'Ploss', unit: 'kW'}, {id: 'share', unit: '%'}],
    graphs: [],
    draw: (ctx, view, s, p, v) => {
        // The power plant, the line on its pylons, the town; the line glows the more it loses.
        ctx.save();
        ctx.fillStyle = '#90a4ae';
        ctx.fillRect(view.X(0.2), view.Y(1.6), view.S(1.2), view.S(1.4));
        ctx.fillStyle = '#ffe082';
        [7.8, 8.6, 9.3].forEach((x, i) => ctx.fillRect(view.X(x), view.Y(1 + 0.3 * i), view.S(0.6), view.S(1 + 0.3 * i)));
        ctx.restore();
        [2.5, 4.5, 6.5].forEach((x) => line(ctx, [view.X(x), view.Y(0.2), view.X(x), view.Y(2.6)], COLORS.muted, 3));
        const hot = Math.min(v.share / 30, 1);
        const color = `rgb(${Math.round(60 + 195 * hot)}, ${Math.round(90 * (1 - hot))}, ${Math.round(140 * (1 - hot))})`;
        line(ctx, [view.X(1.4), view.Y(2.6), view.X(7.8), view.Y(2.6)], color, 2 + 6 * hot);
        label(ctx, `${formatNumber(p.Ul, 3)} kV`, view.X(4.5), view.Y(3.2), {align: 'center', bold: true});
        label(ctx, `${formatNumber(v.share, 3)} %`, view.X(4.5), view.Y(2.9), {align: 'center', size: 12, color});
    },
};

/** The tangent galvanometer of exercise II-1: radius of the coil, and the instruments. */
export const TANGENT = {radius: 0.1, ammeter: {relative: 0.01, resolution: 0.01}, compass: {sd: 0.7, resolution: 1}};

/**
 * The deflection of the compass in the centre of the coil: tan α = Bc / Bh.
 *
 * @param {number} turns
 * @param {number} current A
 * @param {number} earth horizontal field of the Earth in µT
 * @returns {{Bc: number, alpha: number}} field of the coil in µT, deflection in degrees
 */
export const tangentDeflection = (turns, current, earth) => {
    const Bc = MU0 * turns * current / (2 * TANGENT.radius) * 1e6;
    return {Bc, alpha: Math.atan2(Bc, earth) * 180 / Math.PI};
};

const tangent = {
    params: [
        range('N', 1, 20, 1, 5, ''),
        range('I', 0, 1, 0.02, 0.3, 'A'),
    ],
    world: () => ({xmin: -0.15, xmax: 0.15, ymin: -0.15, ymax: 0.15}),
    // Each student's place has its own horizontal field, between 19 and 24 µT.
    init: (p, rng) => ({t: 0, Bh: 19 + 5 * rng.next()}),
    values: (s, p) => ({I: p.I, alpha: tangentDeflection(p.N, p.I, s.Bh).alpha}),
    readouts: [{id: 'I', unit: 'A'}, {id: 'alpha', unit: '°'}],
    actions: [{id: 'measure', run: (s, p, rng) => {
        const I = reading(rng, p.I, TANGENT.ammeter);
        const alpha = reading(rng, tangentDeflection(p.N, p.I, s.Bh).alpha, TANGENT.compass);
        return {state: s, row: {turns: p.N, I, alpha, tan: Math.tan(deg(alpha)), Bc: tangentDeflection(p.N, I, 1).Bc}};
    }}],
    table: {
        columns: [{id: 'turns', unit: '', whole: true}, {id: 'I', unit: 'A'}, {id: 'alpha', unit: '°'}, {id: 'tan', unit: ''},
            {id: 'Bc', unit: 'µT'}],
        summaryIds: ['Bhfit', 'Bherr'],
        summary: (rows) => {
            const fit = originFit(rows.map((r) => r.Bc), rows.map((r) => r.tan));
            return fit && fit.slope > 0 ? [{id: 'Bhfit', value: 1 / fit.slope, unit: 'µT'},
                {id: 'Bherr', value: fit.slopeError / (fit.slope * fit.slope), unit: 'µT'}] : [];
        },
    },
    graphs: [{x: 'Bc', y: ['tan'], from: 'table', fit: 'origin'}],
    draw: (ctx, view, s, p, v) => {
        // The coil seen from above lies north-south; the compass sits in its centre.
        ctx.save();
        ctx.strokeStyle = COLORS.friction;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(view.X(-0.004), view.Y(TANGENT.radius));
        ctx.lineTo(view.X(-0.004), view.Y(-TANGENT.radius));
        ctx.stroke();
        ctx.restore();
        disc(ctx, view.X(0), view.Y(0), view.S(0.06), '#fff');
        for (let a = 0; a < 360; a += 10) {
            const r1 = view.S(a % 30 === 0 ? 0.05 : 0.055);
            const r2 = view.S(0.06);
            const x = Math.sin(deg(a));
            const y = Math.cos(deg(a));
            line(ctx, [view.X(0) + r1 * x, view.Y(0) - r1 * y, view.X(0) + r2 * x, view.Y(0) - r2 * y], COLORS.muted, 1);
        }
        needle(ctx, view.X(0), view.Y(0), Math.PI / 2 - deg(v.alpha), view.S(0.045));
        label(ctx, 'N', view.X(0), view.Y(0.07), {align: 'center', bold: true, size: 12});
        label(ctx, `${formatNumber(p.I, 3)} A`, view.X(0.02), view.Y(-0.12), {size: 12});
    },
};

/** The simulations of the module, by id; the first is the default. */
export const SIMS = {field, electromagnet: electromagnetSim, particle, motor, induction: inductionSim, generator,
    transformer: transformerSim, transmission: transmissionSim, tangent};
