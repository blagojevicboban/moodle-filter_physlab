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
 * Tests of the seeded measurement noise.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRng, hashSeed, reading, roundHalfUp} from '../../amd/src/engine/noise-lazy.js';
import {mean, stdev} from '../../amd/src/engine/fit-lazy.js';

test('FNV-1a hashes match the published values', () => {
    assert.equal(hashSeed(''), 0x811c9dc5);
    assert.equal(hashSeed('a'), 0xe40c292c);
    assert.equal(hashSeed('foobar'), 0xbf9cf968);
});

test('the same seed gives the same sequence, another seed another one', () => {
    const a = createRng('student-1');
    const b = createRng('student-1');
    const c = createRng('student-2');
    const sa = Array.from({length: 20}, () => a.next());
    assert.deepEqual(sa, Array.from({length: 20}, () => b.next()));
    assert.notDeepEqual(sa, Array.from({length: 20}, () => c.next()));
    assert.ok(sa.every((x) => x >= 0 && x < 1));
});

test('mulberry32 gives its known first number for seed 0', () => {
    // Reference value of the published mulberry32 for seed 0.
    assert.equal(createRng(0).next(), 0.26642920868471265);
});

test('uniform, int and gauss have the right ranges and moments', () => {
    const rng = createRng(7);
    const ints = Array.from({length: 2000}, () => rng.int(1, 6));
    assert.ok(ints.every((x) => Number.isInteger(x) && x >= 1 && x <= 6));
    assert.equal(new Set(ints).size, 6);
    const us = Array.from({length: 2000}, () => rng.uniform(-2, 3));
    assert.ok(us.every((x) => x >= -2 && x < 3));
    const gs = Array.from({length: 20000}, () => rng.gauss(10, 2));
    assert.ok(Math.abs(mean(gs) - 10) < 0.05);
    assert.ok(Math.abs(stdev(gs) - 2) < 0.05);
});

test('a reading is rounded to the resolution of the instrument', () => {
    const rng = createRng('stopwatch');
    for (let i = 0; i < 50; i++) {
        const r = reading(rng, 1.4189, {sd: 0.05, resolution: 0.01});
        assert.ok(Math.abs(r * 100 - Math.round(r * 100)) < 1e-9);
        assert.ok(Math.abs(r - 1.4189) < 0.3);
    }
    assert.equal(reading(createRng(1), 5, {}), 5);
    assert.equal(roundHalfUp(-2.5), -2);
    assert.equal(roundHalfUp(2.5), 3);
});
