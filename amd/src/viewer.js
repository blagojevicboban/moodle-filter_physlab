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
 * Viewer of PhysLab exercises: finds the embedded scenarios and shows their frame.
 *
 * Version 0.1 has the engine but no simulation module yet: a valid exercise shows its title, grade and topic and says
 * that its module comes in a later version; an invalid one says what is wrong with it.
 *
 * @module     filter_physlab/viewer
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {getString} from 'core/str';
import {parseConfig, topicOf, TOPICS} from './schema';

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
    const preset = element.getAttribute('data-preset');
    if (preset && /^[a-z0-9-]{1,64}$/.test(preset)) {
        return {config: null, errors: [], preset};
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
 * Show one embedded exercise.
 *
 * @param {HTMLElement} element
 */
const show = async(element) => {
    element.setAttribute('data-physlab-ready', '1');
    const {config, errors, preset} = readEmbed(element);
    const frame = document.createElement('div');
    frame.className = 'filter-physlab-workspace';
    const heading = document.createElement('div');
    heading.className = 'filter-physlab-title';
    frame.appendChild(heading);

    if (config) {
        const moduleName = await getString(`module_${config.module}`, component);
        heading.textContent = config.title || moduleName;
        const topic = config.topic || topicOf(config.module);
        const grade = config.grade || TOPICS[topic].grade;
        const where = await getString('where', component, {
            grade,
            topic: await getString(`topic_${topic}`, component),
        });
        frame.appendChild(paragraph(where, 'filter-physlab-where'));
        frame.appendChild(paragraph(await getString('notyet', component, moduleName), 'filter-physlab-notice'));
    } else if (preset) {
        heading.textContent = await getString('pluginname', component);
        frame.appendChild(paragraph(await getString('notyetpreset', component, preset), 'filter-physlab-notice'));
    } else {
        heading.textContent = await getString('pluginname', component);
        frame.appendChild(paragraph(await getString('error_config', component, errors.join(', ')),
            'filter-physlab-error'));
    }
    element.replaceChildren(frame);
};

/**
 * Show every embedded exercise of the page that is not shown yet.
 */
export const init = () => {
    document.querySelectorAll('[data-physlab]:not([data-physlab-ready])').forEach((element) => {
        show(element).catch(() => {
            element.removeAttribute('data-physlab-ready');
        });
    });
};
