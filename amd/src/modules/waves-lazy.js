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
 * Waves and sound (grade 2): transverse and longitudinal waves with their wavelength, frequency and speed, a tone
 * generator (played with Web Audio) with tone and noise, the Doppler effect, and the level of noise in decibels.
 *
 * @module     filter_physlab/modules/waves-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {COLORS, disc, label, line, formatNumber} from '../ui/draw-lazy';
import {range, check, select} from './common-lazy';

/** Speed of sound in air at 20 °C, m/s. */
export const SOUND_SPEED = 343;

/** The wave: length of the medium in metres, distance between its particles, and the marked particle. */
export const MEDIUM = {length: 8, spacing: 0.2, marked: 2};

/**
 * The displacement of a particle of the medium at a time: zero until the wave reaches it.
 *
 * @param {number} x position of the particle in metres
 * @param {number} t seconds
 * @param {{f: number, lambda: number, amp: number}} p
 * @returns {number} metres
 */
export const waveDisplacement = (x, t, p) => {
    const v = p.lambda * p.f;
    return x > v * t ? 0 : p.amp * Math.sin(2 * Math.PI * (p.f * t - x / p.lambda));
};

const wave = {
    params: [
        select('kind', ['transverse', 'longitudinal'], 'transverse'),
        range('f', 0.2, 2, 0.1, 0.5, 'Hz'),
        range('lambda', 0.5, 4, 0.1, 2, 'm'),
        range('amp', 0.05, 0.3, 0.01, 0.2, 'm'),
    ],
    dt: 0.002,
    world: () => ({xmin: -0.3, xmax: MEDIUM.length + 0.3, ymin: -0.8, ymax: 0.8}),
    init: () => ({t: 0}),
    step: (s, p, dt) => ({t: s.t + dt}),
    done: (s) => s.t >= 30,
    values: (s, p) => ({t: s.t, v: p.lambda * p.f, Tp: 1 / p.f, y0: waveDisplacement(MEDIUM.marked, s.t, p)}),
    readouts: [{id: 't', unit: 's'}, {id: 'v', unit: 'm/s'}, {id: 'Tp', unit: 's'}],
    graphs: [{x: 't', y: ['y0']}],
    units: {y0: 'm'},
    draw: (ctx, view, s, p) => {
        const n = Math.round(MEDIUM.length / MEDIUM.spacing);
        for (let i = 0; i <= n; i++) {
            const x = i * MEDIUM.spacing;
            const d = waveDisplacement(x, s.t, p);
            const marked = Math.abs(x - MEDIUM.marked) < 1e-9;
            const color = marked ? COLORS.acceleration : COLORS.body;
            if (p.kind === 'transverse') {
                disc(ctx, view.X(x), view.Y(d), marked ? 6 : 4, color);
            } else {
                line(ctx, [view.X(x + d), view.Y(-0.4), view.X(x + d), view.Y(0.4)], color, marked ? 3 : 1.5);
            }
        }
        // One wavelength, measured from the source.
        line(ctx, [view.X(0), view.Y(-0.6), view.X(p.lambda), view.Y(-0.6)], COLORS.muted, 1);
        label(ctx, `λ = ${formatNumber(p.lambda, 3)} m`, view.X(p.lambda / 2), view.Y(-0.68), {align: 'center', size: 12});
    },
};

/**
 * Play one second of the tone or of noise with Web Audio, if the browser has it.
 *
 * @param {{f: number, volume: number, noise: boolean}} p
 * @returns {boolean} whether it plays
 */
export const playSound = (p) => {
    const Context = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
    if (!Context) {
        return false;
    }
    const audio = new Context();
    const gain = audio.createGain();
    gain.gain.value = 0.3 * p.volume / 100;
    let source;
    if (p.noise) {
        const buffer = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        source = audio.createBufferSource();
        source.buffer = buffer;
    } else {
        source = audio.createOscillator();
        source.frequency.value = p.f;
    }
    source.connect(gain);
    gain.connect(audio.destination);
    source.onended = () => audio.close();
    source.start();
    source.stop(audio.currentTime + 1);
    return true;
};

/**
 * A repeatable noise value for a sample, so the drawing does not flicker.
 *
 * @param {number} i
 * @returns {number} from -1 to 1
 */
const noiseSample = (i) => {
    const x = Math.sin(i * 12.9898) * 43758.5453;
    return 2 * (x - Math.floor(x)) - 1;
};

const sound = {
    params: [
        range('f', 20, 2000, 1, 440, 'Hz'),
        range('volume', 0, 100, 5, 30, '%'),
        check('noise', false),
    ],
    world: () => ({xmin: 0, xmax: 10, ymin: -1.2, ymax: 1.2}),
    init: () => ({t: 0}),
    values: (s, p) => ({Tp: p.noise ? NaN : 1000 / p.f, lambda: p.noise ? NaN : SOUND_SPEED / p.f}),
    readouts: [{id: 'Tp', unit: 'ms'}, {id: 'lambda', unit: 'm'}],
    actions: [{id: 'play', run: (s, p) => {
        playSound(p);
        return {state: s};
    }}],
    graphs: [],
    draw: (ctx, view, s, p) => {
        // Ten milliseconds of the pressure in the air.
        line(ctx, [view.X(0), view.Y(0), view.X(10), view.Y(0)], COLORS.grid, 1);
        const points = [];
        const amp = p.volume / 100;
        for (let i = 0; i <= 800; i++) {
            const ms = 10 * i / 800;
            const y = p.noise ? noiseSample(i) : Math.sin(2 * Math.PI * p.f * ms / 1000);
            points.push(view.X(ms), view.Y(amp * y));
        }
        line(ctx, points, COLORS.potential, 1.5);
        label(ctx, '10 ms', view.X(10), view.Y(-1.1), {align: 'right', size: 11});
    },
};

/**
 * The frequencies heard in front of and behind a moving source.
 *
 * @param {{f: number, vs: number}} p
 * @returns {{fa: number, fb: number}}
 */
export const doppler = (p) => ({fa: p.f * SOUND_SPEED / (SOUND_SPEED - p.vs), fb: p.f * SOUND_SPEED / (SOUND_SPEED + p.vs)});

/** The Doppler scene: where the source starts, how long it runs, how often a wave front is drawn (seconds). */
export const DOPPLER = {start: -150, time: 1.2, every: 0.05};

const dopplerSim = {
    params: [
        range('vs', 0, 300, 5, 100, 'm/s'),
        range('f', 100, 1000, 10, 400, 'Hz'),
    ],
    dt: 0.001,
    world: () => ({xmin: -260, xmax: 320, ymin: -170, ymax: 170}),
    init: () => ({t: 0}),
    step: (s, p, dt) => ({t: s.t + dt}),
    done: (s) => s.t >= DOPPLER.time,
    values: (s, p) => ({t: s.t, ...doppler(p)}),
    readouts: [{id: 'fa', unit: 'Hz'}, {id: 'fb', unit: 'Hz'}],
    graphs: [],
    draw: (ctx, view, s, p) => {
        // Every front is a circle around the point where the source was when it sent it.
        for (let te = 0; te <= s.t; te += DOPPLER.every) {
            const r = SOUND_SPEED * (s.t - te);
            ctx.save();
            ctx.strokeStyle = COLORS.potential;
            ctx.globalAlpha = 0.6;
            ctx.beginPath();
            ctx.arc(view.X(DOPPLER.start + p.vs * te), view.Y(0), view.S(r), 0, 2 * Math.PI);
            ctx.stroke();
            ctx.restore();
        }
        disc(ctx, view.X(DOPPLER.start + p.vs * s.t), view.Y(0), 8, COLORS.acceleration);
        [[300, 'fa'], [-240, 'fb']].forEach(([x]) => disc(ctx, view.X(x), view.Y(0), 6, COLORS.ink));
    },
};

/**
 * The level of noise of identical sources at a distance, from the level of one source at 1 m.
 *
 * @param {{L1: number, n: number, r: number}} p
 * @returns {{level: number, Isound: number}} dB and W/m²
 */
export const noiseLevel = (p) => {
    const level = p.L1 + 10 * Math.log10(p.n) - 20 * Math.log10(p.r);
    return {level, Isound: 1e-12 * Math.pow(10, level / 10)};
};

const noise = {
    params: [
        range('L1', 30, 110, 1, 70, 'dB'),
        range('n', 1, 10, 1, 1, ''),
        range('r', 1, 100, 1, 1, 'm'),
    ],
    world: () => ({xmin: 0, xmax: 10, ymin: 0, ymax: 14}),
    init: () => ({t: 0}),
    values: (s, p) => noiseLevel(p),
    readouts: [{id: 'level', unit: 'dB'}, {id: 'Isound', unit: 'W/m²'}],
    graphs: [],
    draw: (ctx, view, s, p, v) => {
        // A scale from 0 to 130 dB: quiet, loud, and harmful from 85 dB.
        [[0, 55, '#a5d6a7'], [55, 85, '#fff59d'], [85, 130, '#ef9a9a']].forEach(([from, to, color]) => {
            ctx.save();
            ctx.fillStyle = color;
            ctx.fillRect(view.X(1), view.Y(to / 10), view.S(1.2), view.S((to - from) / 10));
            ctx.restore();
        });
        for (let db = 0; db <= 130; db += 10) {
            line(ctx, [view.X(2.2), view.Y(db / 10), view.X(2.5), view.Y(db / 10)], COLORS.ink, 1);
            label(ctx, `${db}`, view.X(2.7), view.Y(db / 10), {size: 11, baseline: 'middle'});
        }
        const y = view.Y(Math.max(0, Math.min(v.level, 130)) / 10);
        line(ctx, [view.X(0.8), y, view.X(2.4), y], COLORS.acceleration, 3);
        label(ctx, `${formatNumber(v.level, 3)} dB`, view.X(4), y, {bold: true, baseline: 'middle'});
        for (let i = 0; i < p.n; i++) {
            disc(ctx, view.X(6 + 0.35 * (i % 5)), view.Y(12 - 0.6 * Math.floor(i / 5)), 7, COLORS.body2);
        }
        line(ctx, [view.X(6), view.Y(10.5), view.X(9.5), view.Y(10.5)], COLORS.muted, 1, [4, 3]);
        label(ctx, `r = ${formatNumber(p.r, 3)} m`, view.X(7.7), view.Y(9.7), {align: 'center', size: 12});
    },
};

/** The simulations of the module, by id; the first is the default. */
export const SIMS = {wave, sound, doppler: dopplerSim, noise};
