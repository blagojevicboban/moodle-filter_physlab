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
 * Predict-Observe-Explain (POE) UI box for PhysLab exercises.
 *
 * @module     filter_physlab/ui/poe-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/**
 * Create an element.
 *
 * @param {string} tag
 * @param {string} [className]
 * @param {string} [text]
 * @returns {HTMLElement}
 */
const el = (tag, className = '', text = '') => {
    const node = document.createElement(tag);
    if (className) {
        node.className = className;
    }
    if (text) {
        node.textContent = text;
    }
    return node;
};

/**
 * Build the Predict-Observe-Explain box for a POE exercise.
 *
 * @param {Object} poe
 * @param {Object} preset
 * @param {boolean} readonly
 * @param {Function} str
 * @param {Function} onLock
 * @returns {HTMLElement}
 */
export const buildPoeBox = (poe, preset, readonly, str, onLock) => {
    const poeBox = el('div', 'filter-physlab-poe');
    poeBox.appendChild(el('div', 'filter-physlab-poe-question', str(`preset_${preset.id}_poe`)));
    const name = `physlab-poe-${Math.random().toString(36).slice(2)}`;
    for (let i = 1; i <= poe.options; i++) {
        const option = el('label', 'filter-physlab-poe-option');
        const input = document.createElement('input');
        input.type = 'radio';
        input.name = name;
        input.value = String(i);
        input.disabled = readonly;
        option.appendChild(input);
        option.appendChild(document.createTextNode(` ${str(`preset_${preset.id}_poe${i}`)}`));
        poeBox.appendChild(option);
    }
    const lock = el('button', 'btn btn-secondary btn-sm', str('lockprediction'));
    lock.type = 'button';
    lock.disabled = readonly;
    lock.addEventListener('click', () => {
        const chosen = poeBox.querySelector('input:checked');
        if (chosen) {
            onLock(Number(chosen.value));
        }
    });
    poeBox.appendChild(lock);
    return poeBox;
};

/**
 * Render the observation comparison and optional explanation into the POE box.
 *
 * @param {HTMLElement} poeBox
 * @param {Object} poe
 * @param {Object} preset
 * @param {number} prediction
 * @param {boolean} showExplain
 * @param {Function} str
 */
export const renderPoeResult = (poeBox, poe, preset, prediction, showExplain, str) => {
    const result = el('div', 'filter-physlab-poe-result');
    result.appendChild(el('p', '', str('yourprediction', str(`preset_${preset.id}_poe${prediction}`))));
    result.appendChild(el('p', prediction === poe.answer ? 'text-success' : 'text-danger',
        str('rightanswer', str(`preset_${preset.id}_poe${poe.answer}`))));
    if (showExplain) {
        result.appendChild(el('p', '', `${str('explanation')}: ${str(`preset_${preset.id}_explain`)}`));
    }
    poeBox.appendChild(result);
};
