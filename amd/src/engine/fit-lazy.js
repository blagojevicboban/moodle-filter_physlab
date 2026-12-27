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
 * Statistics of the laboratory exercises: mean, standard deviation, standard error and straight-line fits.
 *
 * qtype_physlab has a PHP copy (classes/local/fit.php), tested against the same vectors (tests/fixtures/fit-vectors.json).
 *
 * @module     filter_physlab/engine/fit-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/**
 * The arithmetic mean.
 *
 * @param {number[]} xs
 * @returns {number} NaN for an empty list
 */
export const mean = (xs) => xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : NaN;

/**
 * The sample standard deviation (divided by n - 1).
 *
 * @param {number[]} xs
 * @returns {number} NaN for fewer than two values
 */
export const stdev = (xs) => {
    if (xs.length < 2) {
        return NaN;
    }
    const m = mean(xs);
    return Math.sqrt(xs.reduce((s, x) => s + (x - m) * (x - m), 0) / (xs.length - 1));
};

/**
 * The standard error of the mean.
 *
 * @param {number[]} xs
 * @returns {number}
 */
export const standardError = (xs) => stdev(xs) / Math.sqrt(xs.length);

/**
 * The least squares line y = slope * x + intercept, with the standard errors of both and r².
 *
 * @param {number[]} xs
 * @param {number[]} ys
 * @returns {{slope: number, intercept: number, slopeError: number, interceptError: number, r2: number, n: number}|null}
 *     null for fewer than two points, lists of different length or all x equal
 */
export const linearFit = (xs, ys) => {
    const n = xs.length;
    if (n < 2 || ys.length !== n) {
        return null;
    }
    const mx = mean(xs);
    const my = mean(ys);
    let sxx = 0;
    let sxy = 0;
    let syy = 0;
    for (let i = 0; i < n; i++) {
        sxx += (xs[i] - mx) * (xs[i] - mx);
        sxy += (xs[i] - mx) * (ys[i] - my);
        syy += (ys[i] - my) * (ys[i] - my);
    }
    if (sxx === 0) {
        return null;
    }
    const slope = sxy / sxx;
    const intercept = my - slope * mx;
    let sse = 0;
    for (let i = 0; i < n; i++) {
        const r = ys[i] - (slope * xs[i] + intercept);
        sse += r * r;
    }
    const s2 = n > 2 ? sse / (n - 2) : 0;
    let sxsq = 0;
    for (const x of xs) {
        sxsq += x * x;
    }
    return {
        slope,
        intercept,
        slopeError: Math.sqrt(s2 / sxx),
        interceptError: Math.sqrt(s2 * sxsq / (n * sxx)),
        r2: syy === 0 ? 1 : 1 - sse / syy,
        n,
    };
};

/**
 * The least squares line through the origin, y = slope * x.
 *
 * @param {number[]} xs
 * @param {number[]} ys
 * @returns {{slope: number, slopeError: number, n: number}|null}
 */
export const originFit = (xs, ys) => {
    const n = xs.length;
    if (n < 1 || ys.length !== n) {
        return null;
    }
    let sxx = 0;
    let sxy = 0;
    for (let i = 0; i < n; i++) {
        sxx += xs[i] * xs[i];
        sxy += xs[i] * ys[i];
    }
    if (sxx === 0) {
        return null;
    }
    const slope = sxy / sxx;
    let sse = 0;
    for (let i = 0; i < n; i++) {
        const r = ys[i] - slope * xs[i];
        sse += r * r;
    }
    return {slope, slopeError: n > 1 ? Math.sqrt(sse / (n - 1) / sxx) : 0, n};
};
