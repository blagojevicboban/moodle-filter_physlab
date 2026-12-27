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
 * Tests of the statistics and straight-line fits.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {mean, stdev, standardError, linearFit, originFit} from '../../amd/src/engine/fit-lazy.js';

const close = (a, b, eps = 1e-12) => Math.abs(a - b) <= eps * Math.max(1, Math.abs(b));

test('mean, standard deviation and standard error', () => {
    assert.equal(mean([2, 4, 4, 4, 5, 5, 7, 9]), 5);
    assert.ok(close(stdev([2, 4, 4, 4, 5, 5, 7, 9]), Math.sqrt(32 / 7)));
    assert.ok(close(standardError([1, 3]), 1));
    assert.ok(Number.isNaN(mean([])));
    assert.ok(Number.isNaN(stdev([1])));
});

test('an exact line is found with zero errors', () => {
    const fit = linearFit([0, 1, 2, 3], [1, 3, 5, 7]);
    assert.ok(close(fit.slope, 2));
    assert.ok(close(fit.intercept, 1));
    assert.ok(fit.slopeError < 1e-12);
    assert.ok(close(fit.r2, 1));
});

test('the slope error of a known data set', () => {
    // Example: x 1..5, y 2.1 3.9 6.2 7.8 10.1 -> slope 1.99, its standard error sqrt(0.107 / 3 / 10) = 0.0597 (by hand).
    const fit = linearFit([1, 2, 3, 4, 5], [2.1, 3.9, 6.2, 7.8, 10.1]);
    assert.ok(close(fit.slope, 1.99, 1e-9));
    assert.ok(close(fit.intercept, 0.05, 1e-9));
    assert.ok(Math.abs(fit.slopeError - Math.sqrt(0.107 / 3 / 10)) < 1e-9);
    assert.ok(fit.r2 > 0.99);
});

test('g from a pendulum: T² = (4π²/g) l', () => {
    const g = 9.81;
    const ls = [0.3, 0.5, 0.7, 0.9, 1.1];
    const t2 = ls.map((l) => 4 * Math.PI * Math.PI * l / g);
    const fit = originFit(ls, t2);
    assert.ok(close(4 * Math.PI * Math.PI / fit.slope, g));
});

test('impossible fits give null', () => {
    assert.equal(linearFit([1], [2]), null);
    assert.equal(linearFit([1, 1], [2, 3]), null);
    assert.equal(linearFit([1, 2], [2]), null);
    assert.equal(originFit([0, 0], [1, 2]), null);
});
