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
 * Photons and atoms (grade 2): the photoelectric effect and the energy levels of the hydrogen atom with its spectrum.
 *
 * @module     filter_physlab/modules/quantum-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {COLORS, disc, label, line, arrow, formatNumber} from '../ui/draw-lazy';
import {range, select} from './common-lazy';

/** The product h c in eV nm. */
export const HC = 1239.84;

/** Energy of the ground state of hydrogen in eV. */
export const RYDBERG = 13.6;

/** Work functions of the metals of the photocell in eV. */
export const WORK = {cesium: 2.1, sodium: 2.28, zinc: 4.3, platinum: 5.65};

/**
 * The photoelectric effect.
 *
 * @param {{metal: string, lambda: number, intensity: number}} p wavelength in nm, intensity in per cent
 * @returns {{Eph: number, W: number, Kmax: number, Vstop: number, lambda0: number, current: number}} photon energy,
 *     work function and largest kinetic energy of an electron in eV, stopping voltage in V, threshold wavelength in nm,
 *     photocurrent relative to the largest intensity, in per cent
 */
export const photoeffect = (p) => {
    const W = WORK[p.metal];
    const Eph = HC / p.lambda;
    const Kmax = Math.max(0, Eph - W);
    return {Eph, W, Kmax, Vstop: Kmax, lambda0: HC / W, current: Eph > W ? p.intensity : 0};
};

/**
 * The colour of light of a wavelength: a rough rainbow between 380 and 750 nm, grey outside.
 *
 * @param {number} nm
 * @returns {string} CSS colour
 */
export const wavelengthColor = (nm) => {
    if (nm < 380 || nm > 750) {
        return '#9e9e9e';
    }
    const hue = 270 * (750 - nm) / (750 - 380);
    return `hsl(${Math.round(hue)}, 90%, 50%)`;
};

const photo = {
    params: [
        select('metal', ['cesium', 'sodium', 'zinc', 'platinum'], 'sodium'),
        range('lambda', 100, 800, 5, 400, 'nm'),
        range('intensity', 0, 100, 5, 50, '%'),
    ],
    world: () => ({xmin: 0, xmax: 12, ymin: 0, ymax: 6}),
    init: () => ({t: 0}),
    values: (s, p) => photoeffect(p),
    readouts: [{id: 'Eph', unit: 'eV'}, {id: 'Kmax', unit: 'eV'}, {id: 'Vstop', unit: 'V'}, {id: 'lambda0', unit: 'nm'},
        {id: 'current', unit: '%'}],
    graphs: [],
    draw: (ctx, view, s, p, v) => {
        // The metal plate on the left, light coming from above, electrons (when the photon is strong enough) to the right.
        ctx.save();
        ctx.fillStyle = '#90a4ae';
        ctx.fillRect(view.X(0.5), view.Y(4.5), view.S(1.4), view.S(3.6));
        ctx.restore();
        const color = wavelengthColor(p.lambda);
        const photons = Math.max(1, Math.round(p.intensity / 20));
        for (let i = 0; i < photons; i++) {
            arrow(ctx, view.X(4.4 - 0.5 * i), view.Y(5.6 - 0.5 * i), view.X(1.9), view.Y(4.4 - 0.5 * i), color);
        }
        if (v.current > 0) {
            const electrons = Math.max(1, Math.round(v.current / 20));
            const speed = 0.4 + Math.sqrt(v.Kmax) * 1.2;
            for (let i = 0; i < electrons; i++) {
                const y = 4.2 - 0.7 * i;
                disc(ctx, view.X(2.2 + speed), view.Y(y), 5, COLORS.potential);
                line(ctx, [view.X(2.2), view.Y(y), view.X(2.2 + speed), view.Y(y)], COLORS.potential, 1, [3, 3]);
            }
        }
        label(ctx, `W = ${formatNumber(v.W, 3)} eV`, view.X(0.5), view.Y(0.5), {size: 12});
        label(ctx, `E = ${formatNumber(v.Eph, 3)} eV`, view.X(6), view.Y(5.4), {size: 12, color});
    },
};

/**
 * A transition of the hydrogen atom between two levels.
 *
 * @param {{ni: number, nf: number}} p the level it starts from and the one it goes to
 * @returns {{dE: number, lambda: number, Estart: number, Eend: number}} energy of the photon in eV (negative: absorbed), its
 *     wavelength in nm (NaN when nothing changes), the energies of the two levels in eV
 */
export const hydrogenLine = (p) => {
    const Estart = -RYDBERG / (p.ni * p.ni);
    const Eend = -RYDBERG / (p.nf * p.nf);
    const dE = Estart - Eend;
    return {dE, lambda: dE === 0 ? NaN : HC / Math.abs(dE), Estart, Eend};
};

const bohr = {
    params: [
        range('ni', 1, 6, 1, 3, ''),
        range('nf', 1, 6, 1, 2, ''),
    ],
    world: () => ({xmin: 0, xmax: 12, ymin: -15, ymax: 1}),
    init: () => ({t: 0}),
    values: (s, p) => hydrogenLine(p),
    readouts: [{id: 'Estart', unit: 'eV'}, {id: 'Eend', unit: 'eV'}, {id: 'dE', unit: 'eV'}, {id: 'lambda', unit: 'nm'}],
    graphs: [],
    statuses: ['status_emitted', 'status_absorbed', 'status_same'],
    status: (s, p) => {
        if (p.ni === p.nf) {
            return 'status_same';
        }
        return p.ni > p.nf ? 'status_emitted' : 'status_absorbed';
    },
    draw: (ctx, view, s, p, v) => {
        for (let n = 1; n <= 6; n++) {
            const E = -RYDBERG / (n * n);
            const active = n === p.ni || n === p.nf;
            line(ctx, [view.X(1), view.Y(E), view.X(6), view.Y(E)], active ? COLORS.ink : COLORS.muted, active ? 3 : 1.5);
            if (n <= 4 || active) {
                label(ctx, `n = ${n}`, view.X(0.9), view.Y(E), {align: 'right', size: 11, baseline: 'middle'});
            }
        }
        if (p.ni !== p.nf) {
            const x = 3.5;
            const down = p.ni > p.nf;
            const tone = down ? COLORS.acceleration : COLORS.velocity;
            arrow(ctx, view.X(x), view.Y(v.Estart), view.X(x), view.Y(v.Eend), tone);
            label(ctx, `${formatNumber(v.lambda, 3)} nm`, view.X(4), view.Y((v.Estart + v.Eend) / 2), {size: 12});
            // The spectrum of the visible light with the line of the photon.
            const x0 = view.X(7);
            const w = view.S(4.5);
            for (let i = 0; i < 100; i++) {
                ctx.save();
                ctx.fillStyle = wavelengthColor(380 + 370 * i / 100);
                ctx.fillRect(x0 + w * i / 100, view.Y(-4), w / 100 + 1, view.S(2));
                ctx.restore();
            }
            if (v.lambda >= 380 && v.lambda <= 750) {
                const lx = x0 + w * (v.lambda - 380) / 370;
                line(ctx, [lx, view.Y(-4) - 4, lx, view.Y(-4) + view.S(2) + 4], COLORS.ink, 3);
            }
            label(ctx, '380', x0, view.Y(-4) + view.S(2) + 16, {size: 10});
            label(ctx, '750 nm', x0 + w, view.Y(-4) + view.S(2) + 16, {size: 10, align: 'right'});
        }
    },
};

/**
 * X-ray tube (Duane-Hunt law): shortest wavelength and highest photon energy from anode voltage.
 *
 * @param {{Ux: number, Ix: number}} p anode voltage in kV, tube current in mA
 * @returns {{Emax: number, lambdamin: number, Px: number}} max energy in keV, cutoff wavelength in pm, beam power in W
 */
export const xrayTube = (p) => ({
    Emax: p.Ux,
    lambdamin: (HC / p.Ux),
    Px: p.Ux * p.Ix,
});

const xray = {
    params: [
        range('Ux', 10, 150, 5, 60, 'kV'),
        range('Ix', 1, 20, 1, 5, 'mA'),
    ],
    world: () => ({xmin: 0, xmax: 12, ymin: 0, ymax: 6}),
    init: () => ({t: 0}),
    values: (s, p) => xrayTube(p),
    readouts: [{id: 'Emax', unit: 'keV'}, {id: 'lambdamin', unit: 'pm'}, {id: 'Px', unit: 'W'}],
    graphs: [],
    draw: (ctx, view, s, p, v) => {
        // Glass tube, cathode on left, angled tungsten anode in middle, continuous X-ray spectrum on right.
        ctx.save();
        ctx.strokeStyle = COLORS.muted;
        ctx.lineWidth = 2;
        ctx.strokeRect(view.X(0.4), view.Y(4.6), view.S(5.2), view.S(3.2));
        ctx.restore();
        line(ctx, [view.X(0.9), view.Y(3.4), view.X(0.9), view.Y(2.6)], COLORS.acceleration, 3);
        line(ctx, [view.X(4.4), view.Y(2.3), view.X(5.1), view.Y(3.7)], '#607d8b', 5);
        const rays = Math.max(2, Math.round(p.Ix / 4));
        for (let i = 0; i < rays; i++) {
            const y = 3.2 - 0.12 * i;
            arrow(ctx, view.X(1.1), view.Y(y), view.X(4.5), view.Y(y), COLORS.potential);
        }
        arrow(ctx, view.X(4.7), view.Y(2.8), view.X(5.8), view.Y(1.2), COLORS.velocity);
        // Bremsstrahlung spectrum: intensity vs wavelength (0 .. 150 pm).
        const x0 = 6.6;
        const y0 = 1.1;
        const w = 4.9;
        const h = 4.0;
        line(ctx, [view.X(x0), view.Y(y0 + h), view.X(x0), view.Y(y0), view.X(x0 + w), view.Y(y0)], COLORS.ink, 1.5);
        const pts = [];
        for (let pm = 5; pm <= 150; pm += 2) {
            const inten = pm > v.lambdamin ? (p.Ix / 20) * (p.Ux / 150) * ((pm - v.lambdamin) / (pm * pm)) * 600 : 0;
            pts.push(view.X(x0 + w * pm / 150), view.Y(y0 + Math.min(h * 0.92, inten)));
        }
        line(ctx, pts, COLORS.velocity, 2);
        const cutX = x0 + w * Math.min(v.lambdamin, 150) / 150;
        line(ctx, [view.X(cutX), view.Y(y0), view.X(cutX), view.Y(y0 + h * 0.6)], COLORS.acceleration, 1.5, [4, 3]);
        label(ctx, `λmin = ${formatNumber(v.lambdamin, 3)} pm`, view.X(x0 + w), view.Y(y0 + h), {align: 'right', size: 11});
        label(ctx, 'λ (pm)', view.X(x0 + w), view.Y(0.55), {align: 'right', size: 10});
    },
};

/**
 * Laser cavity: population inversion and stimulated emission threshold.
 *
 * @param {{pump: number, reflect: number}} p pump power (%), output mirror reflectivity (%)
 * @returns {{N2: number, N1: number, gain: number, lasing: boolean}}
 */
export const laserState = (p) => {
    const N2 = Math.round(p.pump);
    const N1 = 100 - N2;
    const inv = Math.max(0, N2 - N1) / 50;
    const loss = (100 - p.reflect) / 50;
    const gain = inv > loss ? (inv - loss) * 100 : 0;
    return {N2, N1, gain, lasing: gain > 0};
};

const laser = {
    params: [
        range('pump', 0, 100, 2, 70, '%'),
        range('reflect', 50, 99, 1, 90, '%'),
    ],
    world: () => ({xmin: 0, xmax: 12, ymin: 0, ymax: 6}),
    init: () => ({t: 0}),
    values: (s, p) => laserState(p),
    readouts: [{id: 'N2', unit: '%', whole: true}, {id: 'N1', unit: '%', whole: true}, {id: 'gain', unit: '%'}],
    graphs: [],
    statuses: ['status_lasing', 'status_below_threshold'],
    status: (s, p) => (laserState(p).lasing ? 'status_lasing' : 'status_below_threshold'),
    draw: (ctx, view, s, p, v) => {
        // Resonant cavity between full mirror (x=1) and partial mirror (x=8), coherent beam leaving to x=11.5.
        line(ctx, [view.X(1), view.Y(1.4), view.X(1), view.Y(4.6)], COLORS.ink, 5);
        line(ctx, [view.X(8), view.Y(1.4), view.X(8), view.Y(4.6)], COLORS.velocity, 3, [6, 3]);
        ctx.save();
        ctx.fillStyle = v.lasing ? 'rgba(229, 57, 53, 0.14)' : 'rgba(144, 164, 174, 0.12)';
        ctx.fillRect(view.X(1.2), view.Y(4.4), view.S(6.6), view.S(2.8));
        ctx.restore();
        for (let i = 0; i < 16; i++) {
            const x = 1.6 + (i % 8) * 0.8;
            const y = 3.8 - Math.floor(i / 8) * 1.4;
            const excited = (i / 16) * 100 < v.N2;
            disc(ctx, view.X(x), view.Y(y), 6, excited ? COLORS.acceleration : COLORS.muted);
        }
        if (v.lasing) {
            const beamW = 2 + 4 * Math.min(1, v.gain / 80);
            line(ctx, [view.X(1.1), view.Y(3), view.X(11.6), view.Y(3)], '#e53935', beamW);
        }
        label(ctx, `N₂ = ${v.N2}%`, view.X(1.2), view.Y(5.1), {size: 11, color: COLORS.acceleration});
        label(ctx, `N₁ = ${v.N1}%`, view.X(4.5), view.Y(5.1), {size: 11, color: COLORS.muted});
    },
};

/** The simulations of the module, by id; the first is the default. */
export const SIMS = {photo, bohr, xray, laser};
