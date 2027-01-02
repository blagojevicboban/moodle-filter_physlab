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
 * Viewer of PhysLab exercises: finds the embedded scenarios and builds their workspaces.
 *
 * An embed by preset may also carry data-seed (the seed of the measurement noise and hidden values), data-rows
 * (measurements saved earlier, JSON), data-prediction (a locked prediction), data-explain="0" (do not show the
 * explanation of a poe exercise) and data-readonly="1" (disable mutating measurements and predictions); the workspace
 * sends physlab:table, physlab:prediction and physlab:observed events.
 *
 * A scenario whose module comes in a later version shows its title, grade and topic and says so; an invalid one says
 * what is wrong with it.
 *
 * @module     filter_physlab/viewer-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {getString, getStrings} from 'core/str';
import Templates from 'core/templates';
import {parseConfig, topicOf, TOPICS, SCHEMA} from './schema-lazy';
import {expandAsync, presetById} from './presets-lazy';
import {mount, stringKeys, workspaceContext} from './workspace-lazy';
import {setDecimalSeparator} from './ui/draw-lazy';

const component = 'filter_physlab';

/**
 * The scenario of an embed: data-config, or a ready exercise named by data-preset.
 *
 * @param {HTMLElement} element
 * @returns {{config: Object|null, errors: string[], preset: string|null}}
 */
const readEmbed = (element) => {
    const raw = element.getAttribute('data-config');
    if (raw !== null) {
        return {...parseConfig(raw), preset: null};
    }
    const id = element.getAttribute('data-preset');
    const preset = id ? presetById(id) : null;
    if (preset) {
        const config = {schema: SCHEMA, module: preset.module, preset: preset.id};
        // A question gives each attempt its own seed, so the server knows the hidden values of the exercise.
        const seed = element.getAttribute('data-seed');
        if (seed !== null && /^\d{1,10}$/.test(seed) && Number(seed) < 4294967296) {
            config.seed = Number(seed);
        }
        return {config, errors: [], preset: null};
    }
    if (id && /^[a-z0-9-]{1,64}$/.test(id)) {
        return {config: null, errors: [], preset: id};
    }
    return {config: null, errors: ['not_object'], preset: null};
};

/**
 * A paragraph.
 *
 * @param {string} text
 * @param {string} className
 * @returns {HTMLElement}
 */
const paragraph = (text, className) => {
    const p = document.createElement('p');
    p.className = className;
    p.textContent = text;
    return p;
};

/**
 * Fetch strings and return a lookup that fills {$a}.
 *
 * @param {string[]} keys
 * @returns {Promise<Function>} str(key, a)
 */
const loadStrings = async(keys) => {
    const values = await getStrings(keys.map((key) => ({key, component})));
    const map = {};
    keys.forEach((key, i) => {
        map[key] = values[i];
    });
    return (key, a) => {
        const value = Object.prototype.hasOwnProperty.call(map, key) ? map[key] : key;
        return a === undefined ? value : value.split('{$a}').join(String(a));
    };
};

/**
 * A card for an exercise that cannot be run (yet).
 *
 * @param {HTMLElement} element
 * @param {string} title
 * @param {HTMLElement[]} lines
 */
const card = (element, title, lines) => {
    const frame = document.createElement('div');
    frame.className = 'filter-physlab-workspace';
    const heading = document.createElement('div');
    heading.className = 'filter-physlab-title';
    heading.textContent = title;
    frame.appendChild(heading);
    lines.forEach((line) => frame.appendChild(line));
    element.replaceChildren(frame);
};

/**
 * Mount the optional Lab Tutor character (local_labtutor) beside an editable PhysLab simulation.
 *
 * @param {HTMLElement} element
 * @param {Object} handle
 * @param {Object} config
 * @param {?Object} tutor
 */
const addTutor = async(element, handle, config, tutor) => {
    if (!tutor || element.dataset.readonly === '1' || element.closest('.que') || !handle || !handle.root) {
        return;
    }
    const before = element.previousElementSibling;
    const prev = before && /^(P|H[1-6]|DIV)$/.test(before.tagName) && !before.querySelector('[data-physlab]')
        ? before.textContent.trim().slice(0, 1200) : '';
    const task = [config.title || '', prev].filter(Boolean).join('\n').slice(0, 1500);
    try {
        const {mount: mountTutor} = await import('local_labtutor/avatar');
        await mountTutor(handle.root, {
            contextid: tutor.contextid,
            kind: 'physlab',
            name: tutor.name,
            ai: tutor.ai,
            openquiz: tutor.openquiz || '',
            speech: Boolean(tutor.speech),
            speechlang: tutor.speechlang || '',
            lang: () => config.module || 'Physics',
            getTask: () => task,
            getWork: () => {
                try {
                    return typeof handle.getState === 'function' ? String(handle.getState()).slice(0, 4000) : '';
                } catch (e) {
                    return '';
                }
            },
            getProblem: () => {
                const el = handle.root.querySelector('.alert-danger, .filter-physlab-error, [role="alert"]');
                return el ? el.textContent.trim().slice(0, 1000) : '';
            },
            getOutcome: () => (handle.root.querySelector('.alert-danger, .filter-physlab-error') ? 'error' : ''),
        });
    } catch (e) {
        // Optional companion plugin: without local_labtutor the simulation works as before.
    }
};

/**
 * Show one embedded exercise.
 *
 * @param {HTMLElement} element
 * @param {Object|null} [work]
 * @param {Object|null} [tutor]
 */
const show = async(element, work = null, tutor = null) => {
    element.setAttribute('data-physlab-ready', '1');
    setDecimalSeparator(await getString('decsep', 'langconfig'));
    const {config, errors, preset} = readEmbed(element);
    if (config) {
        const run = await expandAsync(config);
        if (run) {
            const str = await loadStrings(stringKeys(run));
            const {html, js} = await Templates.renderForPromise('filter_physlab/workspace', workspaceContext(run, str));
            Templates.replaceNodeContents(element, html, js);
            const handle = mount(element, run, config, str);
            addTutor(element, handle, config, tutor);
            if (work && work.contextid && element.dataset.readonly !== '1' && !element.closest('.que')) {
                const {attach} = await import('filter_physlab/classlive-lazy');
                const original = handle.getState();
                attach({
                    adapter: {
                        root: handle.root,
                        editable: true,
                        original,
                        getState: handle.getState,
                        setState: handle.setState,
                        onChange: handle.onChange,
                        mount: (target, json) => {
                            // The teacher only looks at the copy of a student.
                            target.dataset.readonly = '1';
                            Templates.replaceNodeContents(target, html, js);
                            const h = mount(target, run, config, str);
                            if (json) {
                                h.setState(json);
                            }
                        },
                    },
                    work,
                });
            }
            return;
        }
        const moduleName = await getString(`module_${config.module}`, component);
        const topic = config.topic || topicOf(config.module);
        const where = await getString('where', component, {
            grade: config.grade || TOPICS[topic].grade,
            topic: await getString(`topic_${topic}`, component),
        });
        const notice = config.preset ? await getString('notyetpreset', component, config.preset)
            : await getString('notyet', component, moduleName);
        card(element, config.title || moduleName, [paragraph(where, 'filter-physlab-where'),
            paragraph(notice, 'filter-physlab-notice')]);
    } else if (preset) {
        card(element, await getString('pluginname', component),
            [paragraph(await getString('notyetpreset', component, preset), 'filter-physlab-notice')]);
    } else {
        card(element, await getString('pluginname', component),
            [paragraph(await getString('error_config', component, errors.join(', ')), 'filter-physlab-error')]);
    }
};

/**
 * Show every embedded exercise of the page that is not shown yet.
 *
 * @param {Object|null} [work]
 * @param {Object|null} [tutor]
 */
export const init = (work = null, tutor = null) => {
    document.querySelectorAll('[data-physlab]:not([data-physlab-ready])').forEach((element) => {
        show(element, work, tutor).catch(() => {
            element.removeAttribute('data-physlab-ready');
        });
    });
};
