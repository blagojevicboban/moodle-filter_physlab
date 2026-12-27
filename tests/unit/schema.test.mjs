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
 * Tests of the physlab-v1 scenario format.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {MODULES, TOPICS, validate, parseConfig, topicOf} from '../../amd/src/schema-lazy.js';

const base = {schema: 'physlab-v1', module: 'oscillations'};

test('every module of the curriculum belongs to one topic', () => {
    assert.equal(MODULES.length, 15);
    assert.equal(new Set(MODULES).size, 15);
    assert.equal(topicOf('kinematics'), 'mechanics');
    assert.equal(topicOf('astro'), 'astronomy');
    assert.equal(topicOf('nothing'), null);
    assert.deepEqual(Object.values(TOPICS).map((t) => t.grade), [1, 1, 1, 1, 2, 2, 2, 2]);
});

test('the example of the plan is valid', () => {
    const config = {
        ...base, preset: 'lab-pendulum-g', title: 'g from a pendulum', grade: 2, topic: 'oscillations_waves', mode: 'lab',
        params: {lengths: [0.3, 0.5]}, seed: 'dynamic', show: {table: true}, hints: ['Measure 10 periods.'],
        grading: {type: 'composite', steps: [
            {id: 'table', type: 'lab_table', weight: 30},
            {id: 'g', type: 'numeric', unit: 'm/s^2', tolerance: '5%', weight: 70},
        ]},
    };
    assert.deepEqual(validate(config), {ok: true, errors: []});
});

test('wrong fields are reported by code', () => {
    assert.deepEqual(validate(null).errors, ['not_object']);
    assert.deepEqual(validate({...base, schema: 'cyberlab-v1'}).errors, ['schema']);
    assert.deepEqual(validate({...base, module: 'chemistry'}).errors, ['module']);
    assert.deepEqual(validate({...base, mode: 'play'}).errors, ['mode']);
    assert.deepEqual(validate({...base, grade: 3}).errors, ['grade']);
    assert.deepEqual(validate({...base, topic: 'mechanics'}).errors, ['topic']);
    assert.deepEqual(validate({...base, preset: 'Bad Id'}).errors, ['preset']);
    assert.deepEqual(validate({...base, seed: 1.5}).errors, ['seed']);
    assert.deepEqual(validate({...base, params: []}).errors, ['params']);
    assert.deepEqual(validate({...base, hints: ['a', 2]}).errors, ['hints']);
});

test('grading steps need ids, known types and weights adding up to 100', () => {
    const steps = (list) => validate({...base, grading: {type: 'composite', steps: list}}).errors;
    assert.deepEqual(validate({...base, grading: {type: 'numeric'}}).errors, []);
    assert.deepEqual(validate({...base, grading: {type: 'guess'}}).errors, ['grading_type']);
    assert.deepEqual(steps([]), ['grading_steps']);
    assert.deepEqual(steps([{id: 'a', type: 'numeric', weight: 60}]), ['weights_sum']);
    assert.deepEqual(steps([{id: 'a', type: 'numeric', weight: 50}, {id: 'a', type: 'poe', weight: 50}]), ['step_id']);
    assert.deepEqual(steps([{id: 'a', type: 'essay', weight: 100}]), ['step_type']);
    assert.deepEqual(steps([{id: 'a', type: 'fbd', weight: 0}]), ['step_weight']);
});

test('parseConfig reads the attribute and keeps the error codes', () => {
    assert.deepEqual(parseConfig(JSON.stringify(base)), {config: base, errors: []});
    assert.deepEqual(parseConfig('{nope'), {config: null, errors: ['json']});
    assert.deepEqual(parseConfig(''), {config: null, errors: ['not_object']});
    assert.equal(parseConfig(JSON.stringify({...base, grade: 5})).config, null);
});
