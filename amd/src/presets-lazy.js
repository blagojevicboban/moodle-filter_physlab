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
 * Ready exercises. Title, task, hints and the predict-observe-explain question of a preset come from the language
 * strings preset_<id>_title, _task, _hint<n>, _poe, _poe<n> and _explain.
 *
 * @module     filter_physlab/presets-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** Lazy loaders for each physics module, so a page downloads only the module it needs. */
const MODULE_LOADERS = {
    measure: () => import('filter_physlab/modules/measure-lazy'),
    kinematics: () => import('filter_physlab/modules/kinematics-lazy'),
    dynamics: () => import('filter_physlab/modules/dynamics-lazy'),
    energy: () => import('filter_physlab/modules/energy-lazy'),
    gravity: () => import('filter_physlab/modules/gravity-lazy'),
    fluids: () => import('filter_physlab/modules/fluids-lazy'),
    thermal: () => import('filter_physlab/modules/thermal-lazy'),
    electrostatics: () => import('filter_physlab/modules/electrostatics-lazy'),
    magnetism: () => import('filter_physlab/modules/magnetism-lazy'),
    oscillations: () => import('filter_physlab/modules/oscillations-lazy'),
    waves: () => import('filter_physlab/modules/waves-lazy'),
    optics: () => import('filter_physlab/modules/optics-lazy'),
    quantum: () => import('filter_physlab/modules/quantum-lazy'),
    nuclear: () => import('filter_physlab/modules/nuclear-lazy'),
    astro: () => import('filter_physlab/modules/astro-lazy'),
};

/** Cache of loaded module SIMS maps. */
export const MODULE_SIMS = {};

/**
 * Load the simulations of a single module on demand.
 *
 * @param {string} module
 * @returns {Promise<Object|null>}
 */
export const loadModule = async(module) => {
    if (Object.prototype.hasOwnProperty.call(MODULE_SIMS, module)) {
        return MODULE_SIMS[module];
    }
    const loader = MODULE_LOADERS[module];
    if (!loader) {
        return null;
    }
    const mod = await loader();
    MODULE_SIMS[module] = mod.SIMS;
    return mod.SIMS;
};

/**
 * Load all physics modules (used by tests and authoring tools that inspect every simulation).
 *
 * @returns {Promise<Object>}
 */
export const loadAllModules = async() => {
    await Promise.all(Object.keys(MODULE_LOADERS).map((m) => loadModule(m)));
    return MODULE_SIMS;
};

/**
 * The ready exercises: module, simulation, mode, parameters, number of hints, and for poe the number of options and
 * the index (from 1) of the right one.
 */
export const PRESETS = [
    {id: 'units-convert', module: 'measure', sim: 'convert', mode: 'sandbox', hints: 2},
    {id: 'measure-ruler', module: 'measure', sim: 'repeat', mode: 'lab', params: {instrument: 'ruler'}, hints: 2},
    {id: 'measure-stopwatch', module: 'measure', sim: 'repeat', mode: 'lab', params: {instrument: 'stopwatch'}, hints: 2},
    {id: 'vector-add', module: 'measure', sim: 'vectors', mode: 'sandbox', hints: 2},
    {id: 'uniform-motion', module: 'kinematics', sim: 'cart', mode: 'sandbox', params: {v0: 2, a: 0}, hints: 2},
    {id: 'accelerated-motion', module: 'kinematics', sim: 'cart', mode: 'sandbox', params: {v0: 0, a: 1}, hints: 2},
    {id: 'braking', module: 'kinematics', sim: 'cart', mode: 'sandbox', params: {v0: 20, a: -4, stop: true}, hints: 2},
    {id: 'relative-velocity', module: 'kinematics', sim: 'river', mode: 'sandbox', hints: 2},
    {id: 'newton-second', module: 'dynamics', sim: 'slope', mode: 'poe', params: {angle: 0, mu: 0, F: 10, m: 2},
        poe: {options: 3, answer: 3}, hints: 1},
    {id: 'friction-horizontal', module: 'dynamics', sim: 'slope', mode: 'sandbox', params: {angle: 0, mu: 0.3, F: 5},
        hints: 2},
    {id: 'inclined-plane', module: 'dynamics', sim: 'slope', mode: 'sandbox', params: {angle: 25, mu: 0.2, F: 0},
        hints: 2},
    {id: 'forces-diagram', module: 'dynamics', sim: 'slope', mode: 'demo', params: {angle: 30, mu: 0.7, F: 0}, hints: 2},
    {id: 'newton-third', module: 'dynamics', sim: 'carts', mode: 'poe', poe: {options: 3, answer: 3}, hints: 1},
    {id: 'lift-weight', module: 'dynamics', sim: 'lift', mode: 'sandbox', hints: 2},
    {id: 'weightlessness', module: 'dynamics', sim: 'lift', mode: 'poe', params: {profile: 'freefall'},
        poe: {options: 3, answer: 1}, hints: 1},
    {id: 'energy-pendulum', module: 'energy', sim: 'pendulum', mode: 'sandbox', hints: 2},
    {id: 'loop-the-loop', module: 'energy', sim: 'loop', mode: 'poe', poe: {options: 3, answer: 2}, hints: 2},
    {id: 'lever', module: 'energy', sim: 'lever', mode: 'sandbox', hints: 2},
    {id: 'inclined-plane-machine', module: 'energy', sim: 'machine', mode: 'sandbox', hints: 2},
    {id: 'newton-tube', module: 'gravity', sim: 'tube', mode: 'poe', params: {air: false}, poe: {options: 3, answer: 3},
        hints: 1},
    {id: 'projectile', module: 'gravity', sim: 'throw', mode: 'sandbox', hints: 2},
    {id: 'gravitation', module: 'gravity', sim: 'gravitation', mode: 'sandbox', hints: 2},
    {id: 'lab-reaction-time', module: 'gravity', sim: 'reaction', mode: 'lab', hints: 2},
    {id: 'lab-energy-pendulum', module: 'energy', sim: 'pendulum_lab', mode: 'lab', hints: 2},
    {id: 'atmospheric-pressure', module: 'fluids', sim: 'barometer', mode: 'sandbox', hints: 2},
    {id: 'buoyancy', module: 'fluids', sim: 'buoyancy', mode: 'sandbox', params: {body: 'aluminium'}, hints: 2},
    {id: 'archimedes', module: 'fluids', sim: 'buoyancy', mode: 'poe',
        params: {body: 'iron', vol: 1, liquid: 'water', depth: 15}, poe: {options: 3, answer: 2}, hints: 1},
    {id: 'capillarity', module: 'fluids', sim: 'capillary', mode: 'sandbox', hints: 2},
    {id: 'temperature-scales', module: 'thermal', sim: 'scales', mode: 'sandbox', hints: 2},
    {id: 'thermal-expansion', module: 'thermal', sim: 'expansion', mode: 'poe', params: {Tb: 300, Tr: 20},
        poe: {options: 3, answer: 2}, hints: 1},
    {id: 'water-anomaly', module: 'thermal', sim: 'water', mode: 'poe', poe: {options: 3, answer: 2}, hints: 1},
    {id: 'calorimeter', module: 'thermal', sim: 'calorimeter', mode: 'sandbox', hints: 2},
    {id: 'phase-changes', module: 'thermal', sim: 'phase', mode: 'sandbox', hints: 2},
    {id: 'house-insulation', module: 'thermal', sim: 'conduction', mode: 'sandbox', hints: 2},
    {id: 'greenhouse-effect', module: 'thermal', sim: 'greenhouse', mode: 'sandbox', hints: 2},
    {id: 'first-law', module: 'thermal', sim: 'gasprocess', mode: 'sandbox', hints: 2},
    {id: 'heat-engine', module: 'thermal', sim: 'engine', mode: 'sandbox', hints: 2},
    {id: 'project-led-lamp', module: 'thermal', sim: 'lamps', mode: 'sandbox', hints: 2},
    {id: 'project-house-insulation', module: 'thermal', sim: 'conduction', mode: 'sandbox',
        params: {material: 'brick', wall: 0.25, ins: 0}, hints: 2},
    {id: 'lab-salt-freezing', module: 'thermal', sim: 'freezing', mode: 'lab', hints: 2},
    {id: 'lab-mixing-water', module: 'thermal', sim: 'calorimeter', mode: 'lab', hints: 2},
    {id: 'coulomb-law', module: 'electrostatics', sim: 'coulomb', mode: 'sandbox', hints: 2},
    {id: 'field-lines', module: 'electrostatics', sim: 'field', mode: 'sandbox', hints: 2},
    {id: 'potential-voltage', module: 'electrostatics', sim: 'plates', mode: 'sandbox', hints: 2},
    {id: 'faraday-cage', module: 'electrostatics', sim: 'cage', mode: 'poe', poe: {options: 3, answer: 1}, hints: 1},
    {id: 'electroscope', module: 'electrostatics', sim: 'electroscope', mode: 'sandbox', hints: 2},
    {id: 'lightning-rod', module: 'electrostatics', sim: 'point', mode: 'sandbox', hints: 2},
    {id: 'lab-ohm', module: 'electrostatics', sim: 'ohm', mode: 'lab', hints: 2},
    {id: 'magnet-field', module: 'magnetism', sim: 'field', mode: 'sandbox', params: {source: 'bar'}, hints: 2},
    {id: 'oersted', module: 'magnetism', sim: 'field', mode: 'sandbox', params: {source: 'wire', I: 0}, hints: 2},
    {id: 'electromagnet', module: 'magnetism', sim: 'electromagnet', mode: 'sandbox', hints: 2},
    {id: 'charged-particle', module: 'magnetism', sim: 'particle', mode: 'sandbox', hints: 2},
    {id: 'electric-motor', module: 'magnetism', sim: 'motor', mode: 'sandbox', hints: 2},
    {id: 'motor-commutator', module: 'magnetism', sim: 'motor', mode: 'poe', params: {commutator: false},
        poe: {options: 3, answer: 2}, hints: 1},
    {id: 'faraday-induction', module: 'magnetism', sim: 'induction', mode: 'sandbox', hints: 2},
    {id: 'induction-speed', module: 'magnetism', sim: 'induction', mode: 'poe', params: {vm: 0.4},
        poe: {options: 3, answer: 2}, hints: 1},
    {id: 'ac-generator', module: 'magnetism', sim: 'generator', mode: 'sandbox', hints: 2},
    {id: 'dc-generator', module: 'magnetism', sim: 'generator', mode: 'sandbox', params: {commutator: true}, hints: 2},
    {id: 'transformer', module: 'magnetism', sim: 'transformer', mode: 'sandbox', hints: 2},
    {id: 'power-transmission', module: 'magnetism', sim: 'transmission', mode: 'sandbox', hints: 2},
    {id: 'project-war-of-currents', module: 'magnetism', sim: 'transmission', mode: 'sandbox',
        params: {Pw: 100, Ul: 2, Rline: 5}, hints: 2},
    {id: 'lab-tangent-galvanometer', module: 'magnetism', sim: 'tangent', mode: 'lab', hints: 2},
    {id: 'spring-oscillator', module: 'oscillations', sim: 'spring', mode: 'sandbox', hints: 2},
    {id: 'spring-period', module: 'oscillations', sim: 'spring', mode: 'poe', params: {m: 2, k: 20},
        poe: {options: 3, answer: 2}, hints: 1},
    {id: 'pendulum-period', module: 'oscillations', sim: 'pendulum', mode: 'poe', params: {m: 2},
        poe: {options: 3, answer: 2}, hints: 1},
    {id: 'resonance', module: 'oscillations', sim: 'resonance', mode: 'sandbox', hints: 2},
    {id: 'lab-g-pendulum', module: 'oscillations', sim: 'pendulum_g', mode: 'lab', hints: 2},
    {id: 'wave-types', module: 'waves', sim: 'wave', mode: 'sandbox', hints: 2},
    {id: 'sound-tone', module: 'waves', sim: 'sound', mode: 'sandbox', hints: 2},
    {id: 'doppler', module: 'waves', sim: 'doppler', mode: 'sandbox', hints: 2},
    {id: 'noise-level', module: 'waves', sim: 'noise', mode: 'sandbox', hints: 2},
    {id: 'refraction', module: 'optics', sim: 'refraction', mode: 'sandbox', params: {n1: 1, n2: 1.5, incidence: 40}, hints: 2},
    {id: 'total-reflection', module: 'optics', sim: 'refraction', mode: 'sandbox', params: {n1: 1.5, n2: 1, incidence: 30},
        hints: 2},
    {id: 'plane-mirror', module: 'optics', sim: 'mirror', mode: 'sandbox', params: {shape: 'plane'}, hints: 2},
    {id: 'curved-mirror', module: 'optics', sim: 'mirror', mode: 'sandbox', params: {shape: 'concave'}, hints: 2},
    {id: 'thin-lens', module: 'optics', sim: 'lens', mode: 'sandbox', hints: 2},
    {id: 'magnifying-glass', module: 'optics', sim: 'lens', mode: 'sandbox', params: {focal: 0.6, dobj: 0.4}, hints: 2},
    {id: 'prism-dispersion', module: 'optics', sim: 'prism', mode: 'sandbox', hints: 2},
    {id: 'human-eye', module: 'optics', sim: 'eye', mode: 'sandbox', hints: 2},
    {id: 'lab-laser-divergence', module: 'optics', sim: 'laser', mode: 'lab', hints: 2},
    {id: 'photoelectric-effect', module: 'quantum', sim: 'photo', mode: 'sandbox', hints: 2},
    {id: 'hydrogen-spectrum', module: 'quantum', sim: 'bohr', mode: 'sandbox', hints: 2},
    {id: 'xray-tube', module: 'quantum', sim: 'xray', mode: 'sandbox', hints: 2},
    {id: 'laser-emission', module: 'quantum', sim: 'laser', mode: 'sandbox', hints: 2},
    {id: 'binding-energy', module: 'nuclear', sim: 'binding', mode: 'sandbox', hints: 2},
    {id: 'half-life', module: 'nuclear', sim: 'decay', mode: 'sandbox', hints: 2},
    {id: 'half-life-prediction', module: 'nuclear', sim: 'decay', mode: 'poe', params: {T12: 2},
        poe: {options: 3, answer: 2}, hints: 1},
    {id: 'radiation-shielding', module: 'nuclear', sim: 'shield', mode: 'sandbox', hints: 2},
    {id: 'alpha-paper', module: 'nuclear', sim: 'shield', mode: 'sandbox',
        params: {radiation: 'alpha', material: 'paper', thickness: 0.5}, hints: 2},
    {id: 'project-nuclear-safety', module: 'nuclear', sim: 'shield', mode: 'sandbox',
        params: {radiation: 'gamma', material: 'lead', thickness: 1}, hints: 2},
    {id: 'kepler-laws', module: 'astro', sim: 'kepler', mode: 'sandbox', hints: 2},
    {id: 'solar-system-model', module: 'astro', sim: 'solar', mode: 'sandbox', hints: 2},
    {id: 'hubble-law', module: 'astro', sim: 'expansion', mode: 'sandbox', hints: 2},
    {id: 'hr-diagram', module: 'astro', sim: 'hr', mode: 'sandbox', hints: 2},
];

/**
 * A preset by id.
 *
 * @param {string} id
 * @returns {Object|null}
 */
export const presetById = (id) => PRESETS.find((p) => p.id === id) || null;

/**
 * Turn a scenario into what the workspace runs, loading only the required module on demand.
 *
 * @param {Object} config physlab-v1 scenario, valid
 * @returns {Promise<Object|null>}
 */
export const expandAsync = async(config) => {
    await loadModule(config.module);
    return expand(config);
};

/**
 * Turn a scenario into what the workspace runs: the preset's settings under the scenario's own.
 * Requires the scenario's module to be loaded first (via loadModule or expandAsync).
 *
 * @param {Object} config physlab-v1 scenario, valid
 * @returns {{module: string, simId: string, sim: Object, preset: Object|null, mode: string, params: Object,
 *     title: string|null, hints: string[]}|null} null when the module has no simulation yet, the simulation is unknown,
 *     or the preset is unknown or of another module
 */
export const expand = (config) => {
    const preset = config.preset ? presetById(config.preset) : null;
    const sims = MODULE_SIMS[config.module];
    if (!sims || (config.preset && (!preset || preset.module !== config.module))) {
        return null;
    }
    const simId = config.sim || (preset ? preset.sim : Object.keys(sims)[0]);
    if (!Object.prototype.hasOwnProperty.call(sims, simId)) {
        return null;
    }
    return {
        module: config.module,
        simId,
        sim: sims[simId],
        preset,
        mode: config.mode || (preset ? preset.mode : 'sandbox'),
        params: {...(preset ? preset.params : {}), ...(config.params || {})},
        title: config.title || null,
        hints: Array.isArray(config.hints) ? config.hints : [],
    };
};
