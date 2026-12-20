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
 * Tests of how numbers are shown: significant figures, the decimal separator of the language, no rounding noise.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {formatNumber, setDecimalSeparator} from '../../amd/src/ui/draw-lazy.js';
import {SIMS as gravity, projectile} from '../../amd/src/modules/gravity-lazy.js';

test('numbers with significant figures and the decimal separator of the language', () => {
    setDecimalSeparator('.');
    assert.equal(formatNumber(6.0812), '6.08');
    assert.equal(formatNumber(146.2), '146');
    assert.equal(formatNumber(0), '0');
    assert.equal(formatNumber(NaN), '–');
    assert.equal(formatNumber(1.6e-19, 2), '1.6·10^-19');
    assert.equal(formatNumber(2.5e6, 2), '2.5·10^6');
    setDecimalSeparator(',');
    assert.equal(formatNumber(6.0812), '6,08');
    assert.equal(formatNumber(1.6e-19, 2), '1,6·10^-19');
    setDecimalSeparator('decsep');
    assert.equal(formatNumber(6.0812), '6.08');
});

test('a thrown ball has height 0 when it lands, for any angle', () => {
    const sim = gravity.throw;
    for (const angle of [10, 30, 45, 60, 80]) {
        const p = {v0: 15, angle, h0: 0, place: 'earth'};
        const end = {t: projectile(p).time};
        assert.equal(sim.values(end, p).y, 0);
        assert.ok(sim.values({t: end.t / 2}, p).y > 0);
    }
});
