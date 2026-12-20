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
 * Data attributes of an embed for qtype_physlab: saved rows and a saved prediction.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {savedRows, savedPrediction} from '../../amd/src/workspace-lazy.js';

const embed = (dataset) => ({dataset});
const columns = [{id: 'U'}, {id: 'I'}];

test('saved rows keep only rows with a number in every column', () => {
    const rows = JSON.stringify([{U: 1, I: 4.5, extra: 'x'}, {U: 2}, {U: '3', I: 1}, null, {U: 4, I: 18}]);
    assert.deepEqual(savedRows(embed({rows}), columns), [{U: 1, I: 4.5}, {U: 4, I: 18}]);
});

test('saved rows: none from bad JSON, a non-array or an exercise without a table', () => {
    assert.deepEqual(savedRows(embed({rows: '[{'}), columns), []);
    assert.deepEqual(savedRows(embed({rows: '{"U": 1}'}), columns), []);
    assert.deepEqual(savedRows(embed({}), columns), []);
    assert.deepEqual(savedRows(embed({rows: '[{"U": 1, "I": 2}]'}), []), []);
});

test('saved rows are capped at 200', () => {
    const rows = JSON.stringify(Array.from({length: 250}, (_, i) => ({U: i, I: i})));
    assert.equal(savedRows(embed({rows}), columns).length, 200);
});

test('a saved prediction must be one of the options', () => {
    const poe = {options: 3, answer: 2};
    assert.equal(savedPrediction(embed({prediction: '2'}), poe), 2);
    assert.equal(savedPrediction(embed({prediction: '3'}), poe), 3);
    assert.equal(savedPrediction(embed({prediction: '4'}), poe), null);
    assert.equal(savedPrediction(embed({prediction: '0'}), poe), null);
    assert.equal(savedPrediction(embed({prediction: '1.5'}), poe), null);
    assert.equal(savedPrediction(embed({}), poe), null);
    assert.equal(savedPrediction(embed({prediction: '1'}), null), null);
});
