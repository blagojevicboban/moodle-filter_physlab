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
 * The physlab-v1 scenario format: validation of an exercise configuration.
 *
 * Pure functions without Moodle imports, so the same file is used by the viewer, tiny_physlab and the Node tests.
 *
 * @module     filter_physlab/schema-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

export const SCHEMA = 'physlab-v1';

/** Modules by grade and topic of the Physics curriculum (Prosvetni glasnik 12/2024). */
export const TOPICS = {
    'introduction': {grade: 1, modules: ['measure']},
    'mechanics': {grade: 1, modules: ['kinematics', 'dynamics', 'energy', 'gravity', 'fluids']},
    'thermal': {grade: 1, modules: ['thermal']},
    'electricity': {grade: 1, modules: ['electrostatics']},
    'electromagnetism': {grade: 2, modules: ['magnetism']},
    'oscillations_waves': {grade: 2, modules: ['oscillations', 'waves', 'optics']},
    'microworld': {grade: 2, modules: ['quantum', 'nuclear']},
    'astronomy': {grade: 2, modules: ['astro']},
};

/** Modules a scenario can use. */
export const MODULES = Object.values(TOPICS).flatMap((topic) => topic.modules);

/** Sandbox: free play; demo: the teacher shows; poe: predict, observe, explain; lab: a laboratory exercise. */
export const MODES = ['sandbox', 'demo', 'poe', 'lab'];

/** Step types of a grading definition (checked by qtype_physlab). */
export const STEP_TYPES = ['numeric', 'lab_table', 'lab_result', 'graph_read', 'graph_draw', 'fbd', 'poe'];

/** Largest serialized scenario in bytes. */
export const MAX_BYTES = 256 * 1024;

/**
 * The topic of a module.
 *
 * @param {string} module
 * @returns {string|null}
 */
export const topicOf = (module) => Object.keys(TOPICS).find((topic) => TOPICS[topic].modules.includes(module)) || null;

const isPlainObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);

/**
 * Validate a grading definition: one step, or composite steps whose weights add up to 100.
 *
 * @param {*} grading
 * @returns {string[]} error codes, empty when valid
 */
const validateGrading = (grading) => {
    if (grading === undefined) {
        return [];
    }
    if (!isPlainObject(grading)) {
        return ['grading'];
    }
    if (grading.type !== 'composite') {
        return STEP_TYPES.includes(grading.type) ? [] : ['grading_type'];
    }
    const steps = grading.steps;
    if (!Array.isArray(steps) || steps.length === 0) {
        return ['grading_steps'];
    }
    const errors = [];
    let total = 0;
    const ids = new Set();
    steps.forEach((step) => {
        if (!isPlainObject(step) || typeof step.id !== 'string' || !/^[a-z][a-z0-9_]{0,31}$/.test(step.id) ||
                ids.has(step.id)) {
            errors.push('step_id');
            return;
        }
        ids.add(step.id);
        if (!STEP_TYPES.includes(step.type)) {
            errors.push('step_type');
        }
        if (!Number.isInteger(step.weight) || step.weight <= 0) {
            errors.push('step_weight');
        } else {
            total += step.weight;
        }
    });
    if (!errors.length && total !== 100) {
        errors.push('weights_sum');
    }
    return errors;
};

// Field checks in the order their error codes are reported: [code, predicate that is true when the field is invalid].
const FIELD_CHECKS = [
    ['schema', (c) => c.schema !== SCHEMA],
    ['module', (c) => !MODULES.includes(c.module)],
    ['mode', (c) => c.mode !== undefined && !MODES.includes(c.mode)],
    ['grade', (c) => c.grade !== undefined && c.grade !== 1 && c.grade !== 2],
    ['topic', (c) => c.topic !== undefined && c.topic !== topicOf(c.module)],
    ['title', (c) => c.title !== undefined && typeof c.title !== 'string'],
    ['preset', (c) => c.preset !== undefined && (typeof c.preset !== 'string' || !/^[a-z0-9-]{1,64}$/.test(c.preset))],
    ['sim', (c) => c.sim !== undefined && (typeof c.sim !== 'string' || !/^[a-z0-9_]{1,32}$/.test(c.sim))],
    ['seed', (c) => c.seed !== undefined && c.seed !== 'dynamic' && !Number.isInteger(c.seed)],
    ['params', (c) => c.params !== undefined && !isPlainObject(c.params)],
    ['show', (c) => c.show !== undefined && !isPlainObject(c.show)],
    ['hints', (c) => c.hints !== undefined && (!Array.isArray(c.hints) || c.hints.some((h) => typeof h !== 'string'))],
];

/**
 * Validate a physlab-v1 scenario.
 *
 * The scenario holds no answer: expected values are kept by the question on the server.
 *
 * @param {*} config parsed JSON
 * @returns {{ok: boolean, errors: string[]}}
 */
export const validate = (config) => {
    if (!isPlainObject(config)) {
        return {ok: false, errors: ['not_object']};
    }
    const errors = FIELD_CHECKS.filter(([, invalid]) => invalid(config)).map(([code]) => code);
    errors.push(...validateGrading(config.grading));
    return {ok: errors.length === 0, errors};
};

/**
 * Parse the data-config attribute of an embed.
 *
 * @param {string|null} raw
 * @returns {{config: Object|null, errors: string[]}}
 */
export const parseConfig = (raw) => {
    if (typeof raw !== 'string' || raw === '' || raw.length > MAX_BYTES) {
        return {config: null, errors: ['not_object']};
    }
    let config;
    try {
        config = JSON.parse(raw);
    } catch (e) {
        return {config: null, errors: ['json']};
    }
    const result = validate(config);
    return {config: result.ok ? config : null, errors: result.errors};
};
