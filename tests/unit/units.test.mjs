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
 * Tests of quantities with units.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseQuantity, parseUnit, parseNumber, convert, sameDims, significantFigures, roundSignificant}
    from '../../amd/src/engine/units-lazy.js';

const close = (a, b) => Math.abs(a - b) <= 1e-12 * Math.max(1, Math.abs(b));

test('numbers as students type them', () => {
    assert.equal(parseNumber('9,81').value, 9.81);
    assert.ok(close(parseNumber('1.6·10^-19').value, 1.6e-19));
    assert.ok(close(parseNumber('1,6 x 10^(-19)').value, 1.6e-19));
    assert.ok(close(parseNumber('3E8').value, 3e8));
    assert.equal(parseNumber('−4').value, -4);
    assert.equal(parseNumber('m'), null);
});

test('speeds, accelerations and energies in SI', () => {
    assert.equal(parseQuantity('72 km/h').value, 20);
    const g = parseQuantity('9.81 m/s²');
    assert.ok(sameDims(g.dims, parseUnit('m/s^2').dims));
    assert.ok(sameDims(g.dims, parseUnit('m s^-2').dims));
    assert.ok(sameDims(parseUnit('N').dims, parseUnit('kg*m/s^2').dims));
    assert.ok(sameDims(parseUnit('J').dims, parseUnit('N m').dims));
    assert.ok(sameDims(parseUnit('V').dims, parseUnit('W/A').dims));
    assert.ok(sameDims(parseUnit('Ω').dims, parseUnit('V/A').dims));
    assert.ok(sameDims(parseUnit('T').dims, parseUnit('Wb/m^2').dims));
    assert.equal(parseQuantity('2 kWh').value, 7.2e6);
    assert.ok(close(parseQuantity('5 MeV').value, 5e6 * 1.602176634e-19));
});

test('prefixes, exact symbols first', () => {
    assert.equal(parseUnit('min').factor, 60);
    assert.equal(parseUnit('mm').factor, 1e-3);
    assert.ok(close(parseUnit('ms').factor, 1e-3));
    assert.equal(parseUnit('h').factor, 3600);
    assert.equal(parseUnit('hPa').factor, 100);
    assert.equal(parseUnit('µm').factor, 1e-6);
    assert.equal(parseUnit('kg').factor, 1);
    assert.equal(parseUnit('kh'), null);
    assert.equal(parseUnit('foo'), null);
});

test('temperatures with an offset', () => {
    assert.equal(parseQuantity('25 °C').value, 298.15);
    assert.ok(close(convert(300, 'K', '°C'), 26.85));
    assert.equal(convert(10, '°C', 'K'), 283.15);
    assert.equal(parseUnit('°C/s'), null);
});

test('specific heat capacity with parentheses', () => {
    const c = parseQuantity('4,2 kJ/(kg·K)');
    assert.equal(c.value, 4200);
    assert.deepEqual(c.dims, [2, 0, -2, 0, -1, 0]);
    assert.equal(parseUnit('J/(kg K'), null);
});

test('conversion between units of the same kind only', () => {
    assert.equal(convert(1, 'atm', 'hPa'), 1013.25);
    assert.equal(convert(5, 'm', 's'), null);
    assert.ok(close(convert(1, 'au', 'km'), 149597870.7));
});

test('significant figures', () => {
    assert.equal(significantFigures('0.0340'), 3);
    assert.equal(significantFigures('9,81'), 3);
    assert.equal(significantFigures('1200'), 2);
    assert.equal(significantFigures('100.'), 3);
    assert.equal(significantFigures('0'), 1);
    assert.equal(roundSignificant(9.80665, 3), 9.81);
    assert.equal(roundSignificant(0.00012345, 2), 0.00012);
    assert.equal(roundSignificant(0, 3), 0);
});
