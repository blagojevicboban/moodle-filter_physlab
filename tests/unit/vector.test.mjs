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
 * Tests of plane vectors.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {vec, add, sub, scale, dot, cross, length, angle, fromPolar, normalize, rotate} from '../../amd/src/engine/vector-lazy.js';

const near = (a, b) => Math.abs(a.x - b.x) < 1e-12 && Math.abs(a.y - b.y) < 1e-12;

test('sum of forces and their resultant', () => {
    const weight = vec(0, -9.81);
    const normal = vec(0, 9.81);
    const pull = vec(5, 0);
    assert.deepEqual(add(weight, normal, pull), vec(5, 0));
    assert.deepEqual(add(), vec(0, 0));
    assert.deepEqual(sub(vec(3, 4), vec(1, 1)), vec(2, 3));
    assert.deepEqual(scale(vec(1, -2), 3), vec(3, -6));
});

test('products, length and direction', () => {
    assert.equal(dot(vec(1, 2), vec(3, 4)), 11);
    assert.equal(cross(vec(1, 0), vec(0, 1)), 1);
    assert.equal(length(vec(3, 4)), 5);
    assert.equal(angle(vec(0, 2)), Math.PI / 2);
    assert.ok(near(fromPolar(2, Math.PI / 6), vec(Math.sqrt(3), 1)));
    assert.ok(near(normalize(vec(0, -5)), vec(0, -1)));
    assert.deepEqual(normalize(vec(0, 0)), vec(0, 0));
    assert.ok(near(rotate(vec(1, 0), Math.PI / 2), vec(0, 1)));
});
