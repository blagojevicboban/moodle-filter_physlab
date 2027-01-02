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
 * Introduction to astronomy (grade 2): Kepler's laws on an elliptical orbit, the Solar System in a model of the size of
 * a ball, and Hubble's law of the expanding Universe.
 *
 * @module     filter_physlab/modules/astro-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {COLORS, disc, label, line, formatNumber} from '../ui/draw-lazy';
import {range, select} from './common-lazy';

/** One year lasts this many seconds of the animation. */
export const YEAR_SECONDS = 4;

/** Speed of light in km/s, and kilometres in an astronomical unit. */
export const LIGHT_KMS = 299792.458;
export const AU_KM = 1.496e8;

/**
 * The position of a planet on an elliptical orbit with the Sun in a focus: Kepler's equation M = E - e sin E.
 *
 * @param {number} a semi-major axis in AU
 * @param {number} e eccentricity
 * @param {number} years time since the planet was nearest the Sun
 * @returns {{x: number, y: number, r: number, T: number, v: number}} position in AU with the Sun at the origin,
 *     distance, period in years, speed in km/s
 */
export const orbit = (a, e, years) => {
    const T = Math.pow(a, 1.5);
    const M = 2 * Math.PI * (years / T);
    let E = M;
    for (let i = 0; i < 30; i++) {
        E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    }
    const x = a * (Math.cos(E) - e);
    const y = a * Math.sqrt(1 - e * e) * Math.sin(E);
    const r = Math.hypot(x, y);
    return {x, y, r, T, v: 29.78 * Math.sqrt(2 / r - 1 / a)};
};

const kepler = {
    params: [
        range('axis', 0.4, 5, 0.1, 1.5, 'AU'),
        range('ecc', 0, 0.9, 0.05, 0.6, ''),
    ],
    dt: 0.01,
    world: (p) => {
        const high = Math.max(1.15 * p.axis * Math.sqrt(1 - p.ecc * p.ecc), 0.3 * p.axis);
        return {xmin: -1.15 * p.axis * (1 + p.ecc), xmax: Math.max(1.15 * p.axis * (1 - p.ecc), 0.2 * p.axis), ymin: -high,
            ymax: high};
    },
    init: () => ({t: 0}),
    step: (s, p, dt) => ({t: s.t + dt}),
    done: (s, p) => s.t / YEAR_SECONDS >= Math.pow(p.axis, 1.5),
    values: (s, p) => {
        const o = orbit(p.axis, p.ecc, s.t / YEAR_SECONDS);
        return {ty: s.t / YEAR_SECONDS, rdist: o.r, v: o.v, Torb: o.T, kratio: o.T * o.T / Math.pow(p.axis, 3)};
    },
    readouts: [{id: 'ty', unit: 'yr'}, {id: 'rdist', unit: 'AU'}, {id: 'v', unit: 'km/s'}, {id: 'Torb', unit: 'yr'},
        {id: 'kratio', unit: ''}],
    graphs: [{x: 'ty', y: ['rdist']}],
    draw: (ctx, view, s, p) => {
        const years = s.t / YEAR_SECONDS;
        const T = Math.pow(p.axis, 1.5);
        const path = [];
        for (let i = 0; i <= 120; i++) {
            const o = orbit(p.axis, p.ecc, T * i / 120);
            path.push(view.X(o.x), view.Y(o.y));
        }
        line(ctx, path, COLORS.grid, 1.5);
        // The area swept in the last twelfth of a period is shaded: the same area in the same time anywhere.
        const wedge = [view.X(0), view.Y(0)];
        for (let i = 0; i <= 12; i++) {
            const o = orbit(p.axis, p.ecc, years - T / 12 * (1 - i / 12));
            wedge.push(view.X(o.x), view.Y(o.y));
        }
        ctx.save();
        ctx.fillStyle = 'rgba(224, 122, 31, 0.3)';
        ctx.beginPath();
        ctx.moveTo(wedge[0], wedge[1]);
        for (let i = 2; i < wedge.length; i += 2) {
            ctx.lineTo(wedge[i], wedge[i + 1]);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        disc(ctx, view.X(0), view.Y(0), 9, '#ffb300');
        const o = orbit(p.axis, p.ecc, years);
        disc(ctx, view.X(o.x), view.Y(o.y), 6, COLORS.body);
    },
};

/** The planets: distance from the Sun in AU and diameter in km. */
export const PLANETS = {
    mercury: {au: 0.387, km: 4879},
    venus: {au: 0.723, km: 12104},
    earth: {au: 1, km: 12742},
    mars: {au: 1.524, km: 6779},
    jupiter: {au: 5.203, km: 139820},
    saturn: {au: 9.537, km: 116460},
    uranus: {au: 19.19, km: 50724},
    neptune: {au: 30.07, km: 49244},
};

/** Diameter of the Sun in km. */
export const SUN_KM = 1.392e6;

/**
 * A planet in a model in which the Sun has a given diameter.
 *
 * @param {{planet: string, sun: number}} p diameter of the model Sun in centimetres
 * @returns {{au: number, model: number, size: number, minutes: number}} distance in AU, in the model in metres,
 *     diameter of the planet in the model in millimetres, and the time light needs from the Sun in minutes
 */
export const solarModel = (p) => {
    const planet = PLANETS[p.planet];
    const scale = p.sun / SUN_KM;
    return {au: planet.au, model: planet.au * AU_KM * scale / 100, size: planet.km * scale * 10,
        minutes: planet.au * AU_KM / LIGHT_KMS / 60};
};

const solar = {
    params: [
        select('planet', Object.keys(PLANETS), 'earth'),
        range('sun', 1, 100, 1, 10, 'cm'),
    ],
    world: () => ({xmin: -0.5, xmax: 12.5, ymin: -1, ymax: 1}),
    init: () => ({t: 0}),
    values: (s, p) => solarModel(p),
    readouts: [{id: 'au', unit: 'AU'}, {id: 'model', unit: 'm'}, {id: 'size', unit: 'mm'}, {id: 'minutes', unit: 'min'}],
    graphs: [],
    draw: (ctx, view, s, p) => {
        // The axis is to scale up to 31 AU: the inner planets crowd close to the Sun, as they do in the sky.
        const scale = 12 / 31;
        line(ctx, [view.X(0), view.Y(0), view.X(12), view.Y(0)], COLORS.grid, 1);
        disc(ctx, view.X(0), view.Y(0), 8, '#ffb300');
        Object.keys(PLANETS).forEach((name) => {
            const x = PLANETS[name].au * scale;
            const chosen = name === p.planet;
            disc(ctx, view.X(x), view.Y(0), chosen ? 7 : 3.5, chosen ? COLORS.body : COLORS.muted);
        });
        [0, 10, 20, 30].forEach((au) => {
            line(ctx, [view.X(au * scale), view.Y(0.05), view.X(au * scale), view.Y(-0.05)], COLORS.ink, 1);
            label(ctx, `${au}`, view.X(au * scale), view.Y(-0.25), {align: 'center', size: 11});
        });
        label(ctx, 'AU', view.X(-0.4), view.Y(-0.25), {size: 11});
    },
};

/**
 * Hubble's law: the speed of recession of a galaxy at a distance, v = H0 d.
 *
 * @param {{H0: number, gdist: number}} p constant in km/s/Mpc, distance in Mpc
 * @returns {{v: number, z: number, age: number, lobs: number}} km/s, redshift, 1/H0 in billions of years, and the
 *     observed H-beta line in nm
 */
export const hubble = (p) => {
    const v = p.H0 * p.gdist;
    const z = v / LIGHT_KMS;
    return {v, z, age: 977.8 / p.H0, lobs: 486.1 * (1 + z)};
};

const expansion = {
    params: [
        range('gdist', 10, 1000, 10, 200, 'Mpc'),
        range('H0', 50, 100, 1, 70, 'km/s/Mpc'),
    ],
    world: () => ({xmin: 0, xmax: 12, ymin: 0, ymax: 6}),
    init: () => ({t: 0}),
    values: (s, p) => hubble(p),
    readouts: [{id: 'v', unit: 'km/s'}, {id: 'z', unit: ''}, {id: 'lobs', unit: 'nm'}, {id: 'age', unit: 'Gyr'}],
    graphs: [],
    draw: (ctx, view, s, p, v) => {
        // We are on the left; the galaxy is farther to the right the larger d is, and the arrow shows its speed.
        disc(ctx, view.X(1), view.Y(4.5), 6, COLORS.body);
        const x = 1.5 + 9 * p.gdist / 1000;
        disc(ctx, view.X(x), view.Y(4.5), 8, COLORS.body2);
        line(ctx, [view.X(x + 0.3), view.Y(4.5), view.X(Math.min(x + 0.3 + 1.2 * v.v / 100000 * 3, 12)), view.Y(4.5)],
            COLORS.acceleration, 3);
        // The hydrogen line H-beta in the spectrum of the galaxy, shifted to the red.
        const x0 = view.X(1);
        const w = view.S(10);
        for (let i = 0; i < 100; i++) {
            ctx.save();
            ctx.fillStyle = `hsl(${Math.round(270 * (1 - i / 100))}, 80%, 55%)`;
            ctx.fillRect(x0 + w * i / 100, view.Y(2.6), w / 100 + 1, view.S(0.8));
            ctx.restore();
        }
        const mark = (nm, color) => {
            const lx = x0 + w * Math.min(Math.max((nm - 400) / 350, 0), 1);
            line(ctx, [lx, view.Y(2.6) - 4, lx, view.Y(2.6) + view.S(0.8) + 4], color, 3);
        };
        mark(486.1, COLORS.muted);
        mark(v.lobs, COLORS.ink);
        label(ctx, '400', x0, view.Y(2.6) + view.S(0.8) + 18, {size: 10});
        label(ctx, '750 nm', x0 + w, view.Y(2.6) + view.S(0.8) + 18, {size: 10, align: 'right'});
        label(ctx, `${formatNumber(v.lobs, 4)} nm`, x0 + w / 2, view.Y(1), {align: 'center', size: 12});
    },
};

/** Notable stars on the Hertzsprung-Russell diagram: surface temperature (K), luminosity (Lsun) and spectral class. */
export const STARS = {
    sun: {T: 5778, L: 1, cls: 'G2V', color: '#fdd835'},
    sirius: {T: 9940, L: 25.4, cls: 'A1V', color: '#bbdefb'},
    vega: {T: 9600, L: 40, cls: 'A0V', color: '#e3f2fd'},
    proxima: {T: 3042, L: 0.0017, cls: 'M5V', color: '#ef5350'},
    aldebaran: {T: 3910, L: 439, cls: 'K5III', color: '#ff7043'},
    betelgeuse: {T: 3500, L: 126000, cls: 'M1I', color: '#e53935'},
    rigel: {T: 12100, L: 120000, cls: 'B8I', color: '#64b5f6'},
    siriusb: {T: 25200, L: 0.056, cls: 'DA2', color: '#ffffff'},
};

/**
 * Stefan-Boltzmann radius of a star in solar radii from its temperature and luminosity.
 *
 * @param {{star: string}} p
 * @returns {{Tstar: number, Lstar: number, Rstar: number}}
 */
export const hrStar = (p) => {
    const st = STARS[p.star];
    const ratio = 5778 / st.T;
    return {Tstar: st.T, Lstar: st.L, Rstar: Math.sqrt(st.L) * ratio * ratio};
};

const hr = {
    params: [
        select('star', Object.keys(STARS), 'sun'),
    ],
    world: () => ({xmin: 0, xmax: 12, ymin: 0, ymax: 6}),
    init: () => ({t: 0}),
    values: (s, p) => hrStar(p),
    readouts: [{id: 'Tstar', unit: 'K', whole: true}, {id: 'Lstar', unit: 'L☉'}, {id: 'Rstar', unit: 'R☉'}],
    graphs: [],
    draw: (ctx, view, s, p) => {
        // Log T (reversed: 30000 K on left to 2500 K on right) vs Log L (-4 to +6).
        const x0 = 1.2;
        const y0 = 0.8;
        const w = 10.2;
        const h = 4.6;
        const tx = (T) => x0 + w * (Math.log10(35000) - Math.log10(T)) / (Math.log10(35000) - Math.log10(2500));
        const ty = (L) => y0 + h * (Math.log10(L) + 4) / 10;
        line(ctx, [view.X(x0), view.Y(y0 + h), view.X(x0), view.Y(y0), view.X(x0 + w), view.Y(y0)], COLORS.ink, 1.5);
        // Main sequence diagonal band.
        line(ctx, [view.X(tx(25000)), view.Y(ty(30000)), view.X(tx(5800)), view.Y(ty(1)),
            view.X(tx(3000)), view.Y(ty(0.002))], COLORS.grid, 10);
        Object.entries(STARS).forEach(([id, st]) => {
            const px = view.X(tx(st.T));
            const py = view.Y(ty(st.L));
            const sel = id === p.star;
            disc(ctx, px, py, sel ? 8 : 5, st.color);
            if (sel) {
                ctx.save();
                ctx.strokeStyle = COLORS.ink;
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(px, py, 10, 0, 2 * Math.PI);
                ctx.stroke();
                ctx.restore();
                label(ctx, `${st.cls}`, px + 12, py + 4, {size: 11, bold: true});
            }
        });
        label(ctx, '30 000 K', view.X(x0), view.Y(0.4), {size: 10});
        label(ctx, '3 000 K', view.X(x0 + w), view.Y(0.4), {align: 'right', size: 10});
        label(ctx, 'L / L☉', view.X(x0 + 0.1), view.Y(y0 + h + 0.15), {size: 11});
    },
};

/** The simulations of the module, by id; the first is the default. */
export const SIMS = {kepler, solar, expansion, hr};
