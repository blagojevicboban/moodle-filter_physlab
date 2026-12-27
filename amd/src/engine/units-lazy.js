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
 * Physical quantities with units: parsing what a student types ("72 km/h", "9,81 m/s^2", "1.6·10^-19 C"), SI values,
 * conversion and significant figures.
 *
 * qtype_physlab has a PHP copy of the parser (classes/local/units.php); both are tested against the same vectors
 * (tests/fixtures/units-vectors.json).
 *
 * @module     filter_physlab/engine/units-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** Base dimensions, in the order of a dimension vector: length, mass, time, current, temperature, amount. */
export const BASE = ['m', 'kg', 's', 'A', 'K', 'mol'];

/** SI prefixes. */
export const PREFIXES = {
    'p': 1e-12, 'n': 1e-9, 'u': 1e-6, 'µ': 1e-6, 'μ': 1e-6, 'm': 1e-3, 'c': 1e-2, 'd': 1e-1,
    'h': 1e2, 'k': 1e3, 'M': 1e6, 'G': 1e9,
};

/**
 * Units: [factor to SI, dimension vector, prefixable].
 */
export const UNITS = {
    'm': [1, [1, 0, 0, 0, 0, 0], true],
    'g': [1e-3, [0, 1, 0, 0, 0, 0], true],
    's': [1, [0, 0, 1, 0, 0, 0], true],
    'A': [1, [0, 0, 0, 1, 0, 0], true],
    'K': [1, [0, 0, 0, 0, 1, 0], true],
    'mol': [1, [0, 0, 0, 0, 0, 1], true],
    'N': [1, [1, 1, -2, 0, 0, 0], true],
    'J': [1, [2, 1, -2, 0, 0, 0], true],
    'W': [1, [2, 1, -3, 0, 0, 0], true],
    'Pa': [1, [-1, 1, -2, 0, 0, 0], true],
    'C': [1, [0, 0, 1, 1, 0, 0], true],
    'V': [1, [2, 1, -3, -1, 0, 0], true],
    'Ω': [1, [2, 1, -3, -2, 0, 0], true],
    'ohm': [1, [2, 1, -3, -2, 0, 0], true],
    'F': [1, [-2, -1, 4, 2, 0, 0], true],
    'Hz': [1, [0, 0, -1, 0, 0, 0], true],
    'T': [1, [0, 1, -2, -1, 0, 0], true],
    'Wb': [1, [2, 1, -2, -1, 0, 0], true],
    'H': [1, [2, 1, -2, -2, 0, 0], true],
    'Wh': [3600, [2, 1, -2, 0, 0, 0], true],
    'eV': [1.602176634e-19, [2, 1, -2, 0, 0, 0], true],
    'L': [1e-3, [3, 0, 0, 0, 0, 0], true],
    'Bq': [1, [0, 0, -1, 0, 0, 0], true],
    'Gy': [1, [2, 0, -2, 0, 0, 0], true],
    'Sv': [1, [2, 0, -2, 0, 0, 0], true],
    'min': [60, [0, 0, 1, 0, 0, 0], false],
    'h': [3600, [0, 0, 1, 0, 0, 0], false],
    'day': [86400, [0, 0, 1, 0, 0, 0], false],
    'year': [31557600, [0, 0, 1, 0, 0, 0], false],
    't': [1000, [0, 1, 0, 0, 0, 0], false],
    'bar': [1e5, [-1, 1, -2, 0, 0, 0], false],
    'atm': [101325, [-1, 1, -2, 0, 0, 0], false],
    'cal': [4.184, [2, 1, -2, 0, 0, 0], true],
    'au': [149597870700, [1, 0, 0, 0, 0, 0], false],
    'ly': [9460730472580800, [1, 0, 0, 0, 0, 0], false],
    'pc': [3.085677581491367e16, [1, 0, 0, 0, 0, 0], false],
    'rad': [1, [0, 0, 0, 0, 0, 0], false],
    '°': [Math.PI / 180, [0, 0, 0, 0, 0, 0], false],
    'deg': [Math.PI / 180, [0, 0, 0, 0, 0, 0], false],
    '%': [0.01, [0, 0, 0, 0, 0, 0], false],
};

/** Temperature scales with an offset; only valid as the whole unit. */
const OFFSET_UNITS = {'°C': 273.15, 'degC': 273.15, '℃': 273.15};

const SUPERSCRIPTS = {'⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
    '⁻': '-'};

/**
 * Replace superscript digits by ^digits and the typographic minus by a hyphen.
 *
 * @param {string} text
 * @returns {string}
 */
const normalise = (text) => String(text)
    .replace(/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (s) => '^' + [...s].map((c) => SUPERSCRIPTS[c]).join(''))
    .replace(/[−–]/g, '-')
    .trim();

/**
 * One unit symbol with an optional prefix.
 *
 * @param {string} symbol
 * @returns {{factor: number, dims: number[]}|null}
 */
const lookup = (symbol) => {
    if (Object.prototype.hasOwnProperty.call(UNITS, symbol)) {
        const [factor, dims] = UNITS[symbol];
        return {factor, dims: dims.slice()};
    }
    for (const prefix of Object.keys(PREFIXES)) {
        const rest = symbol.slice(prefix.length);
        if (symbol.startsWith(prefix) && rest !== '' && Object.prototype.hasOwnProperty.call(UNITS, rest) && UNITS[rest][2]) {
            const [factor, dims] = UNITS[rest];
            return {factor: factor * PREFIXES[prefix], dims: dims.slice()};
        }
    }
    return null;
};

/**
 * Parse a unit expression: symbols joined by *, · or a space, / divides the next factor, ^n or ² powers,
 * parentheses group ("J/(kg*K)").
 *
 * @param {string} text
 * @returns {{factor: number, dims: number[], offset: number}|null} SI value = (value + offset) * factor
 */
export const parseUnit = (text) => {
    const source = normalise(text);
    if (source === '') {
        return {factor: 1, dims: [0, 0, 0, 0, 0, 0], offset: 0};
    }
    if (Object.prototype.hasOwnProperty.call(OFFSET_UNITS, source)) {
        return {factor: 1, dims: [0, 0, 0, 0, 1, 0], offset: OFFSET_UNITS[source]};
    }
    const tokens = source.match(/[A-Za-zµμΩ°%]+|\^-?\d+|\d+|[*·/()]|\s+|./g);
    let pos = 0;
    const peek = () => tokens[pos];
    const skipSpace = () => {
        while (pos < tokens.length && /^\s+$/.test(tokens[pos])) {
            pos++;
        }
    };

    /**
     * Factor: a symbol or a group in parentheses, with an optional power.
     *
     * @returns {{factor: number, dims: number[]}|null}
     */
    const factor = () => {
        skipSpace();
        let unit = null;
        if (peek() === '(') {
            pos++;
            unit = product();
            skipSpace();
            if (!unit || peek() !== ')') {
                return null;
            }
            pos++;
        } else if (peek() !== undefined && /^[A-Za-zµμΩ°%]+$/.test(peek())) {
            unit = lookup(tokens[pos++]);
        }
        if (!unit) {
            return null;
        }
        // A power: m^2, m², or m2 as students often type it.
        if (peek() !== undefined && /^\^?-?\d+$/.test(peek())) {
            const power = parseInt(tokens[pos++].replace('^', ''), 10);
            unit = {factor: Math.pow(unit.factor, power), dims: unit.dims.map((d) => d * power)};
        }
        return unit;
    };

    /**
     * Product: factors joined by *, ·, a space or /.
     *
     * @returns {{factor: number, dims: number[]}|null}
     */
    const product = () => {
        let result = factor();
        if (!result) {
            return null;
        }
        for (;;) {
            const before = pos;
            skipSpace();
            const op = peek();
            if (op === undefined || op === ')') {
                pos = op === ')' ? pos : before;
                return result;
            }
            let divide = false;
            if (op === '/' || op === '*' || op === '·') {
                divide = op === '/';
                pos++;
            } else if (pos === before) {
                return null;
            }
            const next = factor();
            if (!next) {
                return null;
            }
            result = divide
                ? {factor: result.factor / next.factor, dims: result.dims.map((d, i) => d - next.dims[i])}
                : {factor: result.factor * next.factor, dims: result.dims.map((d, i) => d + next.dims[i])};
        }
    };

    const unit = product();
    skipSpace();
    if (!unit || pos !== tokens.length) {
        return null;
    }
    return {factor: unit.factor, dims: unit.dims, offset: 0};
};

/** A number: decimal point or comma, optional exponent as e-19, ×10^-19, *10^-19 or ·10^-19. */
const NUMBER = /^([+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+))(?:\s*[eE]([+-]?\d+)|\s*[x×*·]\s*10\s*\^\s*\(?([+-]?\d+)\)?)?\s*(.*)$/;

/**
 * Parse a number as a student types it.
 *
 * @param {string} text
 * @returns {{value: number, rest: string, digits: string}|null} digits is the mantissa as typed, for significant figures
 */
export const parseNumber = (text) => {
    const m = NUMBER.exec(normalise(text));
    if (!m) {
        return null;
    }
    const exponent = m[2] !== undefined ? m[2] : m[3];
    const value = parseFloat(m[1].replace(',', '.')) * (exponent !== undefined ? Math.pow(10, parseInt(exponent, 10)) : 1);
    return Number.isFinite(value) ? {value, rest: m[4], digits: m[1]} : null;
};

/**
 * Parse a quantity: a number followed by a unit.
 *
 * @param {string} text
 * @returns {{value: number, dims: number[], digits: string}|null} the value in SI units
 */
export const parseQuantity = (text) => {
    const number = parseNumber(text);
    if (!number) {
        return null;
    }
    const unit = parseUnit(number.rest);
    if (!unit) {
        return null;
    }
    return {value: (number.value + unit.offset) * unit.factor, dims: unit.dims, digits: number.digits};
};

/**
 * Are two dimension vectors equal?
 *
 * @param {number[]} a
 * @param {number[]} b
 * @returns {boolean}
 */
export const sameDims = (a, b) => a.length === b.length && a.every((d, i) => d === b[i]);

/**
 * Convert a value between two units.
 *
 * @param {number} value
 * @param {string} from
 * @param {string} to
 * @returns {number|null} null when the units do not measure the same thing
 */
export const convert = (value, from, to) => {
    const a = parseUnit(from);
    const b = parseUnit(to);
    if (!a || !b || !sameDims(a.dims, b.dims)) {
        return null;
    }
    return (value + a.offset) * a.factor / b.factor - b.offset;
};

/**
 * The number of significant figures of a number as typed ("0.0340" has 3).
 *
 * @param {string} digits
 * @returns {number}
 */
export const significantFigures = (digits) => {
    const mantissa = String(digits).replace(/^[+-]/, '').replace(',', '.');
    const hasPoint = mantissa.includes('.');
    let all = mantissa.replace('.', '').replace(/^0+/, '');
    if (!hasPoint) {
        all = all.replace(/0+$/, '');
    }
    return Math.max(all.length, 1);
};

/**
 * Round a number to n significant figures.
 *
 * @param {number} value
 * @param {number} n
 * @returns {number}
 */
export const roundSignificant = (value, n) => (value === 0 || !Number.isFinite(value)) ? value : Number(value.toPrecision(n));
