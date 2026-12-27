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
 * Thermal phenomena (grade 1): temperature scales, thermal expansion, the anomaly of water, the calorimeter (exercise
 * I-4), changes of state with latent heat, the freezing point of salt water (exercise I-3), conduction through a wall
 * a model of the greenhouse effect, the first law of thermodynamics (gas processes) and a heat engine.
 *
 * @module     filter_physlab/modules/thermal-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {COLORS, disc, label, line, arrow, formatNumber} from '../ui/draw-lazy';
import {reading} from '../engine/noise-lazy';
import {linearFit} from '../engine/fit-lazy';
import {range, select, columnStats} from './common-lazy';

/** Specific heat of water in J/(kg·K). */
export const C_WATER = 4186;

/** Specific heat of ice in J/(kg·K). */
export const C_ICE = 2100;

/** Specific heat of steam in J/(kg·K). */
export const C_STEAM = 2010;

/** Latent heat of fusion of ice in J/kg. */
export const L_FUSION = 334000;

/** Latent heat of vaporisation of water in J/kg. */
export const L_VAPOUR = 2.26e6;

/** Stefan-Boltzmann constant in W/(m²·K⁴). */
export const SIGMA = 5.670374e-8;

/** Solar constant in W/m². */
export const SOLAR = 1361;

/**
 * A temperature in degrees Celsius on the three scales.
 *
 * @param {number} celsius
 * @returns {{C: number, K: number, Fh: number}}
 */
export const scalesOf = (celsius) => ({C: celsius, K: celsius + 273.15, Fh: celsius * 9 / 5 + 32});

const SCALE_MIN = -50;
const SCALE_MAX = 150;

const scales = {
    params: [range('T', SCALE_MIN, SCALE_MAX, 1, 20, '°C')],
    world: () => ({xmin: 0, xmax: 3, ymin: -0.15, ymax: 1.15}),
    init: () => ({t: 0}),
    values: (s, p) => scalesOf(p.T),
    readouts: [{id: 'C', unit: '°C'}, {id: 'K', unit: 'K'}, {id: 'Fh', unit: '°F'}],
    graphs: [],
    draw: (ctx, view, s, p, v) => {
        const level = (c) => (c - SCALE_MIN) / (SCALE_MAX - SCALE_MIN);
        const units = [['C', '°C'], ['K', 'K'], ['Fh', '°F']];
        units.forEach(([id, unit], i) => {
            const x = 0.5 + i;
            ctx.save();
            ctx.fillStyle = '#fff';
            ctx.strokeStyle = COLORS.ink;
            ctx.fillRect(view.X(x - 0.06), view.Y(1), view.S(0.12), view.S(1));
            ctx.strokeRect(view.X(x - 0.06), view.Y(1), view.S(0.12), view.S(1));
            ctx.fillStyle = COLORS.acceleration;
            ctx.fillRect(view.X(x - 0.04), view.Y(level(p.T)), view.S(0.08), view.S(level(p.T)));
            ctx.restore();
            disc(ctx, view.X(x), view.Y(-0.05), view.S(0.09), COLORS.acceleration);
            // Freezing and boiling point of water on each scale.
            [0, 100].forEach((c) => {
                const y = view.Y(level(c));
                line(ctx, [view.X(x - 0.12), y, view.X(x + 0.12), y], COLORS.muted, 1, [3, 3]);
                label(ctx, formatNumber(scalesOf(c)[id], 5), view.X(x + 0.15), y + 4, {size: 11, color: COLORS.muted});
            });
            label(ctx, `${formatNumber(v[id], 4)} ${unit}`, view.X(x), view.Y(1.08), {align: 'center', bold: true});
        });
    },
};

/** Linear expansion coefficients in 1/K. */
export const EXPANSION = {steel: 12e-6, copper: 17e-6, aluminium: 23e-6};

/** The ring and ball at 20 °C: diameters in millimetres. */
export const RING_BALL = {ball: 25.0, ring: 25.05, reference: 20};

/**
 * Diameter of a body that expands from its diameter at the reference temperature.
 *
 * @param {number} d0 diameter at the reference temperature
 * @param {string} material
 * @param {number} temperature in °C
 * @returns {number}
 */
export const expanded = (d0, material, temperature) => d0 * (1 + EXPANSION[material] * (temperature - RING_BALL.reference));

/** Seconds the ball takes to come down to the ring. */
const DROP_TIME = 2;

const expansion = {
    params: [
        select('material', ['steel', 'copper', 'aluminium'], 'steel'),
        range('Tb', 0, 400, 5, 20, '°C'),
        range('Tr', 0, 400, 5, 20, '°C'),
    ],
    world: () => ({xmin: -1, xmax: 1, ymin: -0.9, ymax: 1.1}),
    init: () => ({t: 0}),
    step: (s, p, dt) => ({t: s.t + dt}),
    done: (s) => s.t >= DROP_TIME * 1.6,
    values: (s, p) => {
        const d = expanded(RING_BALL.ball, p.material, p.Tb);
        const dring = expanded(RING_BALL.ring, p.material, p.Tr);
        return {t: s.t, dball: d, dring, gap: dring - d};
    },
    readouts: [{id: 'dball', unit: 'mm'}, {id: 'dring', unit: 'mm'}, {id: 'gap', unit: 'mm'}],
    secret: ['gap'],
    status: (s, p) => {
        if (s.t < DROP_TIME) {
            return null;
        }
        return expanded(RING_BALL.ball, p.material, p.Tb) <= expanded(RING_BALL.ring, p.material, p.Tr)
            ? 'expansion_passes' : 'expansion_stuck';
    },
    statuses: ['expansion_passes', 'expansion_stuck'],
    graphs: [],
    draw: (ctx, view, s, p, v) => {
        // Differences of a fraction of a millimetre are drawn 40 times larger.
        const radius = (d) => 0.25 + (d - RING_BALL.ball) * 0.4;
        const rb = radius(v.dball);
        const rr = radius(v.dring);
        const passes = v.dball <= v.dring;
        const fall = Math.min(s.t / DROP_TIME, 1);
        let y = 0.8 - fall * 0.8 + rb;
        if (passes && s.t > DROP_TIME) {
            y = rb - Math.min((s.t - DROP_TIME) / (DROP_TIME * 0.5), 1) * 1.2;
        } else if (!passes) {
            y = Math.max(y, Math.sqrt(Math.max(rb * rb - rr * rr, 0)));
        }
        ctx.save();
        ctx.fillStyle = '#9e9e9e';
        ctx.fillRect(view.X(-0.9), view.Y(0.05), view.X(-rr) - view.X(-0.9), view.S(0.1));
        ctx.fillRect(view.X(rr), view.Y(0.05), view.X(0.9) - view.X(rr), view.S(0.1));
        ctx.restore();
        line(ctx, [view.X(-0.9), view.Y(0), view.X(-1), view.Y(0)], COLORS.ink, 3);
        const hot = Math.min(Math.max((p.Tb - 20) / 380, 0), 1);
        disc(ctx, view.X(0), view.Y(y), view.S(rb), `rgb(${Math.round(120 + 135 * hot)}, ${Math.round(120 - 60 * hot)}, 80)`);
        label(ctx, `${formatNumber(v.dball, 5)} mm`, view.X(0) + view.S(rb) + 8, view.Y(y), {baseline: 'middle'});
        label(ctx, `${formatNumber(v.dring, 5)} mm`, view.X(0.9), view.Y(0.1) - 8, {align: 'right', size: 12});
    },
};

/**
 * Density of water from 0 °C to 40 °C (Tilton and Taylor), in kg/m³: largest at about 4 °C.
 *
 * @param {number} t temperature in °C
 * @returns {number}
 */
export const waterDensity = (t) => 1000 * (1 - (t + 288.9414) / (508929.2 * (t + 68.12963)) * Math.pow(t - 3.9863, 2));

/** Cooling rate of the bottle of water in °C per second. */
const COOLING = 0.25;

const water = {
    params: [range('T0', 6, 20, 1, 12, '°C')],
    dt: 0.01,
    world: () => ({xmin: -1, xmax: 1, ymin: -0.1, ymax: 1.2}),
    init: (p) => ({t: 0, T: p.T0}),
    step: (s, p, dt) => ({t: s.t + dt, T: Math.max(0, s.T - COOLING * dt)}),
    done: (s) => s.T <= 0,
    values: (s) => {
        const rho = waterDensity(s.T);
        return {t: s.t, T: s.T, rho, vol: 1e6 / rho};
    },
    readouts: [{id: 'T', unit: '°C'}, {id: 'rho', unit: 'kg/m³'}, {id: 'vol', unit: 'cm³'}],
    graphs: [{x: 'T', y: ['vol'], zero: false}],
    draw: (ctx, view, s, p, v) => {
        // A tube on a bottle of 1 kg of water: the level shows the volume, magnified.
        const level = 0.35 + (v.vol - 1000) * 2.5;
        ctx.save();
        ctx.fillStyle = COLORS.water;
        ctx.fillRect(view.X(-0.4), view.Y(0.3), view.S(0.8), view.S(0.3));
        ctx.fillRect(view.X(-0.03), view.Y(level), view.S(0.06), view.S(level - 0.3));
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2;
        ctx.strokeRect(view.X(-0.4), view.Y(0.3), view.S(0.8), view.S(0.3));
        ctx.strokeRect(view.X(-0.03), view.Y(1.1), view.S(0.06), view.S(0.8));
        ctx.restore();
        line(ctx, [view.X(-0.1), view.Y(level), view.X(0.1), view.Y(level)], COLORS.acceleration, 2);
        label(ctx, `${formatNumber(v.T, 3)} °C`, view.X(0), view.Y(0.15), {align: 'center', bold: true});
    },
};

/** The calorimeter: heat capacity of the vessel (J/K), room temperature, time constants of mixing and of the losses. */
export const CALORIMETER = {capacity: 60, room: 22, mixing: 5, losses: 900};

/** Instruments of the calorimeter exercise. */
export const CAL_INSTRUMENTS = {balance: {sd: 0.0005, resolution: 0.001}, thermometer: {sd: 0.1, resolution: 0.1}};

/**
 * The temperature of the mixture: hot water poured into the cold water of the calorimeter at t = 0; the thermometer
 * follows the mixing, then the vessel slowly loses heat to the room.
 *
 * @param {number} t seconds
 * @param {{m1: number, T1: number, m2: number, T2: number}} p hot and cold water
 * @returns {{T: number, Teq: number}}
 */
export const mixtureAt = (t, p) => {
    const c = CALORIMETER;
    const Teq = (p.m1 * C_WATER * p.T1 + (p.m2 * C_WATER + c.capacity) * p.T2) /
        ((p.m1 + p.m2) * C_WATER + c.capacity);
    const settled = c.room + (Teq - c.room) * Math.exp(-t / c.losses);
    return {T: settled + (p.T2 - Teq) * Math.exp(-t / c.mixing), Teq};
};

/**
 * The temperature of the mixture from the equation of heat balance, without the calorimeter.
 *
 * @param {{m1: number, T1: number, m2: number, T2: number}} p
 * @returns {number}
 */
export const balanceTemperature = (p) => (p.m1 * p.T1 + p.m2 * p.T2) / (p.m1 + p.m2);

/** Length of a calorimeter run in seconds. */
const MIX_TIME = 90;

const calorimeter = {
    params: [
        range('m1', 0.05, 0.4, 0.01, 0.1, 'kg'),
        range('T1', 40, 90, 1, 80, '°C'),
        range('m2', 0.05, 0.4, 0.01, 0.2, 'kg'),
        range('T2', 5, 30, 1, 20, '°C'),
    ],
    dt: 0.01,
    world: () => ({xmin: -1, xmax: 1, ymin: -0.1, ymax: 1.1}),
    init: () => ({t: 0}),
    step: (s, p, dt) => ({t: s.t + dt}),
    done: (s) => s.t >= MIX_TIME,
    values: (s, p) => ({t: s.t, T: mixtureAt(s.t, p).T, Tcalc: balanceTemperature(p)}),
    readouts: [{id: 't', unit: 's'}, {id: 'T', unit: '°C'}],
    graphs: [{x: 't', y: ['T']}],
    xMax: MIX_TIME,
    actions: [{id: 'measure', run: (s, p, rng) => {
        const i = CAL_INSTRUMENTS;
        const row = {
            m1: reading(rng, p.m1, i.balance),
            T1: reading(rng, p.T1, i.thermometer),
            m2: reading(rng, p.m2, i.balance),
            T2: reading(rng, p.T2, i.thermometer),
            Tmix: reading(rng, mixtureAt(s.t, p).T, i.thermometer),
        };
        row.Tcalc = balanceTemperature(row);
        row.diff = row.Tmix - row.Tcalc;
        return {state: s, row};
    }}],
    table: {
        columns: [{id: 'm1', unit: 'kg'}, {id: 'T1', unit: '°C'}, {id: 'm2', unit: 'kg'}, {id: 'T2', unit: '°C'},
            {id: 'Tmix', unit: '°C'}, {id: 'Tcalc', unit: '°C'}, {id: 'diff', unit: '°C'}],
        summaryIds: ['diffmean', 'sem'],
        summary: (rows) => {
            const r = columnStats(rows, 'diff');
            return [{id: 'diffmean', value: r.mean, unit: '°C'}, {id: 'sem', value: r.sem, unit: '°C'}];
        },
    },
    draw: (ctx, view, s, p, v) => {
        // The outer and inner vessel, the water and the thermometer.
        ctx.save();
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2;
        ctx.strokeRect(view.X(-0.6), view.Y(0.8), view.S(1.2), view.S(0.8));
        ctx.fillStyle = COLORS.water;
        ctx.fillRect(view.X(-0.45), view.Y(0.55), view.S(0.9), view.S(0.5));
        ctx.strokeRect(view.X(-0.45), view.Y(0.65), view.S(0.9), view.S(0.6));
        ctx.fillStyle = '#fff';
        ctx.fillRect(view.X(0.2), view.Y(1.05), view.S(0.06), view.S(0.9));
        ctx.strokeRect(view.X(0.2), view.Y(1.05), view.S(0.06), view.S(0.9));
        ctx.fillStyle = COLORS.acceleration;
        const h = 0.15 + 0.85 * Math.min(Math.max(v.T / 100, 0), 1) * 0.9;
        ctx.fillRect(view.X(0.215), view.Y(h), view.S(0.03), view.S(h - 0.15));
        ctx.restore();
        label(ctx, `${formatNumber(v.T, 3)} °C`, view.X(0.32), view.Y(1.0), {bold: true});
    },
};

/** Highest temperature of the steam in the heating run, in °C. */
const STEAM_TOP = 120;

/**
 * The heat needed for each stage of heating ice of mass m from T0 to steam at 120 °C, in J.
 *
 * @param {{m: number, T0: number}} p
 * @returns {number[]} ice warming, melting, water warming, boiling, steam warming
 */
export const heatingStages = (p) => [p.m * C_ICE * -p.T0, p.m * L_FUSION, p.m * C_WATER * 100, p.m * L_VAPOUR,
    p.m * C_STEAM * (STEAM_TOP - 100)];

/**
 * Temperature and state of the water after a heat Q.
 *
 * @param {number} q heat in J
 * @param {{m: number, T0: number}} p
 * @returns {{T: number, state: string, part: number}} part is the share of the current stage that is done
 */
export const heatedTo = (q, p) => {
    const [ice, melt, warm, boil] = heatingStages(p);
    if (q < ice) {
        return {T: p.T0 + q / (p.m * C_ICE), state: 'ice', part: q / ice};
    }
    if (q < ice + melt) {
        return {T: 0, state: 'melting', part: (q - ice) / melt};
    }
    if (q < ice + melt + warm) {
        return {T: (q - ice - melt) / (p.m * C_WATER), state: 'water', part: 1};
    }
    if (q < ice + melt + warm + boil) {
        return {T: 100, state: 'boiling', part: (q - ice - melt - warm) / boil};
    }
    return {T: Math.min(100 + (q - ice - melt - warm - boil) / (p.m * C_STEAM), STEAM_TOP), state: 'steam', part: 1};
};

/** Seconds of heating shown in one second of the run. */
const HEAT_SPEED = 40;

const phase = {
    params: [
        range('m', 0.1, 1, 0.05, 0.2, 'kg'),
        range('P', 200, 2000, 50, 1000, 'W'),
        range('T0', -30, -1, 1, -20, '°C'),
    ],
    dt: 0.01,
    world: () => ({xmin: -1, xmax: 1, ymin: -0.1, ymax: 1.1}),
    init: () => ({t: 0, q: 0}),
    step: (s, p, dt) => ({t: s.t + dt, q: s.q + p.P * dt * HEAT_SPEED}),
    done: (s, p) => s.q >= heatingStages(p).reduce((a, b) => a + b, 0),
    values: (s, p) => ({t: s.t, Q: s.q / 1000, theat: s.q / p.P / 60, T: heatedTo(s.q, p).T}),
    readouts: [{id: 'theat', unit: 'min'}, {id: 'Q', unit: 'kJ'}, {id: 'T', unit: '°C'}],
    graphs: [{x: 'Q', y: ['T']}],
    status: (s, p) => `state_${heatedTo(s.q, p).state}`,
    statuses: ['state_ice', 'state_melting', 'state_water', 'state_boiling', 'state_steam'],
    draw: (ctx, view, s, p, v) => {
        const at = heatedTo(s.q, p);
        ctx.save();
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2;
        ctx.strokeRect(view.X(-0.5), view.Y(0.9), view.S(1), view.S(0.75));
        let waterShare = 0;
        if (at.state === 'melting') {
            waterShare = at.part;
        } else if (at.state === 'water' || at.state === 'boiling') {
            waterShare = 1 - (at.state === 'boiling' ? at.part : 0);
        }
        const iceShares = {ice: 1, melting: 1 - at.part};
        const iceShare = iceShares[at.state] || 0;
        ctx.fillStyle = COLORS.water;
        ctx.fillRect(view.X(-0.48), view.Y(0.15 + 0.5 * waterShare), view.S(0.96), view.S(0.5 * waterShare));
        ctx.fillStyle = '#e3f2fd';
        ctx.strokeStyle = '#90caf9';
        for (let i = 0; i < Math.round(6 * iceShare); i++) {
            const x = -0.4 + (i % 3) * 0.27;
            const y = 0.17 + Math.floor(i / 3) * 0.2;
            ctx.fillRect(view.X(x), view.Y(y + 0.17), view.S(0.2), view.S(0.17));
            ctx.strokeRect(view.X(x), view.Y(y + 0.17), view.S(0.2), view.S(0.17));
        }
        ctx.restore();
        if (at.state === 'boiling' || at.state === 'steam') {
            for (let i = 0; i < 7; i++) {
                const x = -0.4 + i * 0.13;
                const y = 0.95 + ((s.t * 0.6 + i * 0.37) % 0.15);
                disc(ctx, view.X(x), view.Y(y), 5, '#cfd8dc');
            }
        }
        // The heater under the vessel.
        line(ctx, [view.X(-0.45), view.Y(0.08), view.X(0.45), view.Y(0.08)], COLORS.acceleration, 6);
        label(ctx, `${formatNumber(v.T, 3)} °C`, view.X(0), view.Y(1.0), {align: 'center', bold: true});
    },
};

/** The freezing-point test: freezer temperature, mass of water, heat transfer coefficient (W/K). */
export const FREEZER = {temperature: -18, mass: 0.1, transfer: 1.5, start: 20};

/** Molar mass of NaCl in g/mol, its van 't Hoff factor and the cryoscopic constant of water in K·kg/mol. */
export const NACL = {molar: 58.44, ions: 2, cryoscopic: 1.86};

/**
 * Freezing point of salt water: ΔT = −K i b, with b the molality of the salt.
 *
 * @param {number} salt grams of NaCl per kilogram of water
 * @returns {number} °C
 */
export const freezingPoint = (salt) => -NACL.cryoscopic * NACL.ions * salt / NACL.molar;

/**
 * One step of cooling a test tube of (salt) water in the freezer; t is in minutes.
 *
 * While the water freezes, the salt stays in the liquid, which gets saltier: the plateau of salt water slopes down.
 *
 * @param {{t: number, T: number, frozen: number}} s
 * @param {{salt: number}} p
 * @param {number} dt minutes
 * @returns {{t: number, T: number, frozen: number}}
 */
export const freezerStep = (s, p, dt) => {
    const f = FREEZER;
    const seconds = dt * 60;
    const flow = f.transfer * (s.T - f.temperature);
    const liquidFreezes = (frozen) => freezingPoint(p.salt / Math.max(1 - frozen, 0.2));
    if (s.frozen <= 0 && s.T > liquidFreezes(0)) {
        const T = s.T - flow * seconds / (f.mass * C_WATER);
        return {t: s.t + dt, T: Math.max(T, liquidFreezes(0)), frozen: 0};
    }
    if (s.frozen < 0.8) {
        const frozen = Math.min(s.frozen + flow * seconds / (f.mass * L_FUSION), 0.8);
        return {t: s.t + dt, T: liquidFreezes(frozen), frozen};
    }
    return {t: s.t + dt, T: s.T - flow * seconds / (f.mass * C_ICE), frozen: s.frozen};
};

/** Length of a freezer run in minutes. */
const FREEZE_TIME = 40;

const freezing = {
    params: [range('salt', 0, 100, 5, 0, 'g/kg')],
    dt: 0.002,
    world: () => ({xmin: -1, xmax: 1, ymin: -0.1, ymax: 1.1}),
    init: () => ({t: 0, T: FREEZER.start, frozen: 0}),
    step: (s, p, dt) => freezerStep(s, p, dt),
    done: (s) => s.t >= FREEZE_TIME,
    values: (s) => ({t: s.t, T: s.T}),
    readouts: [{id: 't', unit: 'min'}, {id: 'T', unit: '°C'}],
    graphs: [{x: 't', y: ['T']}, {x: 'salt', y: ['T'], from: 'table', fit: 'linear'}],
    xMax: FREEZE_TIME,
    actions: [{id: 'measure', run: (s, p, rng) => ({state: s,
        row: {salt: p.salt, t: s.t, T: reading(rng, s.T, {sd: 0.05, resolution: 0.1})}})}],
    table: {
        columns: [{id: 'salt', unit: 'g/kg'}, {id: 't', unit: 'min'}, {id: 'T', unit: '°C'}],
        summaryIds: ['slope', 'slopeerror'],
        summary: (rows) => {
            const fit = linearFit(rows.map((r) => r.salt), rows.map((r) => r.T));
            const unit = '°C·kg/g';
            return fit ? [{id: 'slope', value: fit.slope, unit}, {id: 'slopeerror', value: fit.slopeError, unit}] : [];
        },
    },
    draw: (ctx, view, s, p, v) => {
        // The freezer and a test tube with its thermometer.
        ctx.save();
        ctx.fillStyle = '#eceff1';
        ctx.fillRect(view.X(-0.9), view.Y(1), view.S(1.8), view.S(1));
        ctx.fillStyle = COLORS.water;
        ctx.fillRect(view.X(-0.12), view.Y(0.6), view.S(0.24), view.S(0.45));
        ctx.fillStyle = '#e3f2fd';
        ctx.fillRect(view.X(-0.12), view.Y(0.15 + 0.45 * s.frozen), view.S(0.24), view.S(0.45 * s.frozen));
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2;
        ctx.strokeRect(view.X(-0.12), view.Y(0.8), view.S(0.24), view.S(0.65));
        ctx.restore();
        line(ctx, [view.X(0), view.Y(0.95), view.X(0), view.Y(0.25)], COLORS.acceleration, 3);
        label(ctx, `${formatNumber(v.T, 3)} °C`, view.X(0.2), view.Y(0.5), {bold: true});
        label(ctx, `${FREEZER.temperature} °C`, view.X(-0.85), view.Y(0.9), {size: 11, color: COLORS.muted});
    },
};

/** Thermal conductivity of building materials in W/(m·K). */
export const CONDUCTIVITY = {brick: 0.7, concrete: 1.7, wood: 0.13, wool: 0.04};

/** Surface resistance of the inner and outer side of a wall together, in m²·K/W. */
const SURFACE = 0.17;

/**
 * Heat flow through a wall with insulation.
 *
 * @param {{material: string, wall: number, ins: number, A: number, Tin: number, Tout: number}} p thicknesses in cm
 * @returns {{U: number, P: number, E: number}} U in W/(m²·K), P in W, energy per day in kWh
 */
export const wallLoss = (p) => {
    const resistance = SURFACE + p.wall / 100 / CONDUCTIVITY[p.material] + p.ins / 100 / CONDUCTIVITY.wool;
    const U = 1 / resistance;
    const P = U * p.A * (p.Tin - p.Tout);
    return {U, P, E: P * 24 / 1000};
};

const conduction = {
    params: [
        select('material', ['brick', 'concrete', 'wood'], 'brick'),
        range('wall', 10, 50, 1, 25, 'cm'),
        range('ins', 0, 20, 1, 0, 'cm'),
        range('A', 10, 200, 5, 100, 'm²'),
        range('Tin', 15, 25, 1, 20, '°C'),
        range('Tout', -20, 15, 1, -5, '°C'),
    ],
    world: () => ({xmin: -0.6, xmax: 1.4, ymin: -0.1, ymax: 1.1}),
    init: () => ({t: 0}),
    values: (s, p) => {
        const w = wallLoss(p);
        return {Uw: w.U, P: w.P, Eday: w.E};
    },
    readouts: [{id: 'Uw', unit: 'W/(m²·K)'}, {id: 'P', unit: 'W'}, {id: 'Eday', unit: 'kWh'}],
    graphs: [],
    draw: (ctx, view, s, p, v) => {
        // The wall and the insulation to scale (1 m = the width of the scene), with the temperature through them.
        const wall = p.wall / 100;
        const ins = p.ins / 100;
        const colors = {brick: '#c0705a', concrete: '#9e9e9e', wood: '#b07b47'};
        ctx.save();
        ctx.fillStyle = colors[p.material];
        ctx.fillRect(view.X(0), view.Y(1), view.S(wall), view.S(1));
        ctx.fillStyle = '#fff59d';
        ctx.fillRect(view.X(wall), view.Y(1), view.S(ins), view.S(1));
        ctx.restore();
        const level = (T) => 0.1 + (T + 20) / 50 * 0.8;
        // Temperature drops in proportion to the resistance of each layer.
        const rIn = SURFACE / 2;
        const rWall = wall / CONDUCTIVITY[p.material];
        const rIns = ins / CONDUCTIVITY.wool;
        const drop = (p.Tin - p.Tout) * v.Uw;
        const T1 = p.Tin - drop * rIn;
        const T2 = T1 - drop * rWall;
        const T3 = T2 - drop * rIns;
        line(ctx, [view.X(-0.5), view.Y(level(p.Tin)), view.X(0), view.Y(level(T1)), view.X(wall), view.Y(level(T2)),
            view.X(wall + ins), view.Y(level(T3)), view.X(1.3), view.Y(level(p.Tout))], COLORS.acceleration, 2.5);
        label(ctx, `${p.Tin} °C`, view.X(-0.5), view.Y(level(p.Tin)) - 8, {bold: true});
        label(ctx, `${p.Tout} °C`, view.X(1.3), view.Y(level(p.Tout)) - 8, {bold: true, align: 'right'});
    },
};

/**
 * Surface temperature of a planet with one layer of atmosphere that absorbs a share ε of the infrared radiation.
 *
 * @param {number} albedo share of sunlight reflected
 * @param {number} eps share of the infrared absorbed by the atmosphere
 * @returns {number} kelvin
 */
export const surfaceTemperature = (albedo, eps) => Math.pow(SOLAR * (1 - albedo) / (4 * SIGMA * (1 - eps / 2)), 0.25);

const greenhouse = {
    params: [
        range('albedo', 0, 0.7, 0.01, 0.3, ''),
        range('eps', 0, 1, 0.01, 0.78, ''),
    ],
    world: () => ({xmin: -1, xmax: 1, ymin: -0.2, ymax: 1.1}),
    init: () => ({t: 0}),
    values: (s, p) => ({Ts: surfaceTemperature(p.albedo, p.eps) - 273.15,
        T0: surfaceTemperature(p.albedo, 0) - 273.15}),
    readouts: [{id: 'Ts', unit: '°C'}, {id: 'T0', unit: '°C'}],
    graphs: [],
    draw: (ctx, view, s, p, v) => {
        ctx.save();
        ctx.fillStyle = `rgba(144, 164, 174, ${0.15 + 0.6 * p.eps})`;
        ctx.fillRect(view.X(-1), view.Y(0.7), view.S(2), view.S(0.25));
        ctx.fillStyle = '#81c784';
        ctx.fillRect(view.X(-1), view.Y(0.1), view.S(2), view.S(0.3));
        ctx.restore();
        // Sunlight in and the part reflected, infrared out and the part sent back down.
        const k = 0.5;
        line(ctx, [view.X(-0.6), view.Y(1.05), view.X(-0.4), view.Y(0.1)], '#f9a825', 4);
        line(ctx, [view.X(-0.4), view.Y(0.1), view.X(-0.25), view.Y(0.1 + k * p.albedo * 2)], '#f9a825', 2, [5, 4]);
        line(ctx, [view.X(0.3), view.Y(0.1), view.X(0.3), view.Y(1.05)], COLORS.acceleration, Math.max(1, 4 * (1 - p.eps)));
        line(ctx, [view.X(0.5), view.Y(0.7), view.X(0.5), view.Y(0.1)], COLORS.acceleration, Math.max(1, 4 * p.eps), [5, 4]);
        label(ctx, `${formatNumber(v.Ts, 3)} °C`, view.X(0), view.Y(0.0), {align: 'center', bold: true});
    },
};

/** Gas constant in J/(mol·K). */
export const R_GAS = 8.314;

/** Adiabatic exponent of a monatomic ideal gas, and the molar heat capacity at constant volume in units of R. */
export const GAMMA = 5 / 3;

/** One mole of gas starts at the pressure of 100 kPa. */
const GAS_P1 = 1e5;

/** Duration of a process in seconds. */
const GAS_TIME = 4;

/**
 * The state of one mole of monatomic ideal gas after the process has gone a share x of the way, with the heat Q given
 * to the gas, the work W done by the gas and the change of internal energy ΔU = Q − W (the first law).
 *
 * @param {string} process isothermal, isobaric, isochoric or adiabatic
 * @param {number} k final to initial volume (pressure for the isochoric process)
 * @param {number} T1 initial temperature in kelvin
 * @param {number} x share of the process, 0 to 1
 * @returns {{V: number, p: number, T: number, Q: number, W: number, dU: number}} V in m³, p in Pa, energies in J
 */
export const gasState = (process, k, T1, x) => {
    const V1 = R_GAS * T1 / GAS_P1;
    const r = 1 + (k - 1) * x;
    const cv = 1.5 * R_GAS;
    let V = V1 * r;
    let p = GAS_P1;
    let T = T1;
    let W = 0;
    if (process === 'isothermal') {
        p = GAS_P1 / r;
        W = R_GAS * T1 * Math.log(r);
    } else if (process === 'isobaric') {
        T = T1 * r;
        W = GAS_P1 * (V - V1);
    } else if (process === 'isochoric') {
        V = V1;
        p = GAS_P1 * r;
        T = T1 * r;
    } else {
        p = GAS_P1 * Math.pow(r, -GAMMA);
        T = T1 * Math.pow(r, 1 - GAMMA);
    }
    const dU = cv * (T - T1);
    if (process === 'adiabatic') {
        return {V, p, T, Q: 0, W: -dU, dU};
    }
    return {V, p, T, Q: dU + W, W, dU};
};

const gasprocess = {
    params: [
        select('process', ['isothermal', 'isobaric', 'isochoric', 'adiabatic'], 'isothermal'),
        range('kfac', 0.5, 3, 0.1, 2, ''),
        range('Tstart', 250, 500, 10, 300, 'K'),
    ],
    dt: 0.01,
    world: () => ({xmin: -1, xmax: 1, ymin: -0.1, ymax: 1.2}),
    init: () => ({t: 0}),
    step: (s, p, dt) => ({t: Math.min(s.t + dt, GAS_TIME)}),
    done: (s) => s.t >= GAS_TIME,
    values: (s, p) => {
        const g = gasState(p.process, p.kfac, p.Tstart, s.t / GAS_TIME);
        return {t: s.t, Vg: g.V * 1000, pg: g.p / 1000, Tg: g.T, Q: g.Q, Wg: g.W, dU: g.dU};
    },
    readouts: [{id: 'Vg', unit: 'L'}, {id: 'pg', unit: 'kPa'}, {id: 'Tg', unit: 'K'}, {id: 'Q', unit: 'J'},
        {id: 'Wg', unit: 'J'}, {id: 'dU', unit: 'J'}],
    graphs: [{x: 'Vg', y: ['pg'], zero: false}],
    draw: (ctx, view, s, p, v) => {
        // A cylinder: the piston rises with the volume (at most 125 L) and the gas is redder when hotter.
        const top = 0.15 + v.Vg / 140 * 0.95;
        const heat = Math.min(Math.max((v.Tg - 150) / 500, 0), 1);
        ctx.save();
        ctx.fillStyle = `rgba(239, 83, 80, ${0.12 + 0.5 * heat})`;
        ctx.fillRect(view.X(-0.4), view.Y(top), view.S(0.8), view.S(top - 0.1));
        ctx.fillStyle = COLORS.muted;
        ctx.fillRect(view.X(-0.4), view.Y(top + 0.04), view.S(0.8), view.S(0.04));
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(view.X(-0.4), view.Y(1.15));
        ctx.lineTo(view.X(-0.4), view.Y(0.1));
        ctx.lineTo(view.X(0.4), view.Y(0.1));
        ctx.lineTo(view.X(0.4), view.Y(1.15));
        ctx.stroke();
        ctx.restore();
        line(ctx, [view.X(0), view.Y(top + 0.04), view.X(0), view.Y(Math.min(top + 0.3, 1.15))], COLORS.ink, 4);
        label(ctx, `${formatNumber(v.Tg, 3)} K`, view.X(0.5), view.Y(0.4), {bold: true});
        if (v.Q > 1) {
            arrow(ctx, view.X(0), view.Y(0.0), view.X(0), view.Y(0.1), COLORS.acceleration);
        }
    },
};

/**
 * A heat engine between a hot and a cold reservoir: the best possible efficiency is 1 − Tc/Th (Carnot), a real engine
 * loses a share of it to friction and leaks.
 *
 * @param {{Th: number, Tc: number, Qin: number, loss: number}} p temperatures in K, heat in J, loss in percent
 * @returns {{etamax: number, eta: number, Wout: number, Qc: number}} efficiencies in percent
 */
export const engineOutput = (p) => {
    const etamax = 1 - p.Tc / p.Th;
    const eta = etamax * (1 - p.loss / 100);
    return {etamax: etamax * 100, eta: eta * 100, Wout: eta * p.Qin, Qc: (1 - eta) * p.Qin};
};

const engine = {
    params: [
        range('Th', 400, 900, 10, 600, 'K'),
        range('Tc', 250, 400, 10, 300, 'K'),
        range('Qin', 500, 5000, 100, 2000, 'J'),
        range('loss', 0, 80, 5, 30, '%'),
    ],
    world: () => ({xmin: -1, xmax: 1, ymin: -0.1, ymax: 1.1}),
    init: () => ({t: 0}),
    values: (s, p) => engineOutput(p),
    readouts: [{id: 'etamax', unit: '%'}, {id: 'eta', unit: '%'}, {id: 'Wout', unit: 'J'}, {id: 'Qc', unit: 'J'}],
    graphs: [],
    draw: (ctx, view, s, p, v) => {
        // The hot reservoir on top, the engine in the middle and the cold reservoir below; the width of an arrow is the heat.
        const unit = 22 / p.Qin;
        ctx.save();
        ctx.fillStyle = '#ef9a9a';
        ctx.fillRect(view.X(-0.9), view.Y(1.05), view.S(1.8), view.S(0.2));
        ctx.fillStyle = '#90caf9';
        ctx.fillRect(view.X(-0.9), view.Y(0.2), view.S(1.8), view.S(0.2));
        ctx.fillStyle = '#eceff1';
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2;
        ctx.fillRect(view.X(-0.3), view.Y(0.72), view.S(0.6), view.S(0.35));
        ctx.strokeRect(view.X(-0.3), view.Y(0.72), view.S(0.6), view.S(0.35));
        ctx.restore();
        line(ctx, [view.X(0), view.Y(0.85), view.X(0), view.Y(0.72)], COLORS.acceleration, Math.max(2, p.Qin * unit));
        line(ctx, [view.X(0), view.Y(0.37), view.X(0), view.Y(0.2)], COLORS.acceleration, Math.max(2, v.Qc * unit));
        line(ctx, [view.X(0.3), view.Y(0.545), view.X(0.75), view.Y(0.545)], '#fb8c00', Math.max(2, v.Wout * unit));
        label(ctx, `${p.Th} K`, view.X(-0.85), view.Y(0.95), {bold: true});
        label(ctx, `${p.Tc} K`, view.X(-0.85), view.Y(0.3), {bold: true});
        label(ctx, `W = ${formatNumber(v.Wout, 3)} J`, view.X(0.52), view.Y(0.62), {align: 'center', bold: true});
        label(ctx, `η = ${formatNumber(v.eta, 3)} %`, view.X(0), view.Y(0.52), {align: 'center', bold: true});
    },
};

/** Lamps that give the same light, about 800 lm: power in W, price in euro and life in hours. */
export const LAMPS = {
    incandescent: {P: 60, price: 0.8, life: 1000},
    halogen: {P: 43, price: 2, life: 2000},
    cfl: {P: 13, price: 4, life: 8000},
    led: {P: 8, price: 3, life: 25000},
};

/** The light of every lamp in lm. */
export const LAMP_LIGHT = 800;

/**
 * The cost of the light of one lamp type over some years: electricity and the lamps bought to replace the burnt ones.
 *
 * @param {string} lamp key of LAMPS
 * @param {{hours: number, price: number, years: number}} p hours per day, price of 1 kWh in euro, years
 * @returns {{P: number, eff: number, Eyear: number, costyear: number, n: number, total: number}} W, lm/W, kWh, euro
 */
export const lampCost = (lamp, p) => {
    const l = LAMPS[lamp];
    const Eyear = l.P * p.hours * 365 / 1000;
    const n = Math.ceil(p.hours * 365 * p.years / l.life);
    return {P: l.P, eff: LAMP_LIGHT / l.P, Eyear, costyear: Eyear * p.price, n,
        total: Eyear * p.price * p.years + n * l.price};
};

const lamps = {
    params: [
        select('lamp', Object.keys(LAMPS), 'incandescent'),
        range('hours', 1, 12, 1, 3, 'h'),
        range('price', 0.05, 0.4, 0.01, 0.15, '€/kWh'),
        range('years', 1, 20, 1, 10, ''),
    ],
    world: () => ({xmin: 0, xmax: 4, ymin: -0.1, ymax: 1.2}),
    init: () => ({t: 0}),
    values: (s, p) => {
        const c = lampCost(p.lamp, p);
        return {Plamp: c.P, eff: c.eff, Eyear: c.Eyear, costyear: c.costyear, nlamps: c.n, total: c.total};
    },
    readouts: [{id: 'Plamp', unit: 'W'}, {id: 'eff', unit: 'lm/W'}, {id: 'Eyear', unit: 'kWh'}, {id: 'costyear', unit: '€'},
        {id: 'nlamps', unit: ''}, {id: 'total', unit: '€'}],
    graphs: [],
    draw: (ctx, view, s, p) => {
        // The total cost of the four lamps as bars, the chosen one in colour.
        const keys = Object.keys(LAMPS);
        const totals = keys.map((k) => lampCost(k, p).total);
        const top = Math.max(...totals);
        keys.forEach((k, i) => {
            const h = totals[i] / top;
            ctx.save();
            ctx.fillStyle = k === p.lamp ? '#fb8c00' : '#cfd8dc';
            ctx.fillRect(view.X(i + 0.2), view.Y(0.1 + h), view.S(0.6), view.S(h));
            ctx.restore();
            label(ctx, `${formatNumber(totals[i], 3)} €`, view.X(i + 0.5), view.Y(0.1 + h) - 8,
                {align: 'center', bold: k === p.lamp});
            label(ctx, `${LAMPS[k].P} W`, view.X(i + 0.5), view.Y(0.02), {align: 'center', size: 11, color: COLORS.muted});
        });
    },
};

/** The simulations of the module, by id; the first is the default. */
export const SIMS = {scales, expansion, water, calorimeter, phase, freezing, conduction, greenhouse, gasprocess, engine,
    lamps};
