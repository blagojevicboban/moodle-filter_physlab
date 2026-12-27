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
 * Canvas helpers of the simulations: a view from world metres to pixels, arrows, bodies and labels.
 *
 * @module     filter_physlab/ui/draw-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** Colours of the scenes on a light background. */
const LIGHT_COLORS = {
    ink: '#1f2933',
    muted: '#7b8794',
    grid: '#e4e7eb',
    ground: '#8d6e63',
    body: '#3f72af',
    body2: '#e07a1f',
    velocity: '#2e7d32',
    acceleration: '#c62828',
    force: '#6a1b9a',
    weight: '#c62828',
    normal: '#1565c0',
    friction: '#ef6c00',
    applied: '#2e7d32',
    kinetic: '#2e7d32',
    potential: '#1565c0',
    total: '#1f2933',
    water: '#bbdefb',
    sky: '#f5f9ff',
};

/** Colours of the scenes on a dark background. */
const DARK_COLORS = {
    ink: '#e6edf3',
    muted: '#9aa5b1',
    grid: '#2d3748',
    ground: '#a1887f',
    body: '#63b3ed',
    body2: '#f6ad55',
    velocity: '#68d391',
    acceleration: '#fc8181',
    force: '#b794f4',
    weight: '#fc8181',
    normal: '#63b3ed',
    friction: '#f6ad55',
    applied: '#68d391',
    kinetic: '#68d391',
    potential: '#63b3ed',
    total: '#e6edf3',
    water: '#1e3a5f',
    sky: '#161b22',
};

/** Active colours of the scenes (updated by applyTheme). */
export const COLORS = {...LIGHT_COLORS};

/**
 * Switch the active canvas palette between light and dark themes.
 *
 * @param {boolean} isDark
 */
export const applyTheme = (isDark) => {
    Object.assign(COLORS, isDark ? DARK_COLORS : LIGHT_COLORS);
};

/**
 * A view that maps a box of the world (metres, y up) onto the canvas, keeping the aspect ratio.
 *
 * @param {number} width canvas width in CSS pixels
 * @param {number} height canvas height in CSS pixels
 * @param {{xmin: number, xmax: number, ymin: number, ymax: number}} box
 * @param {number} [margin] pixels kept free on every side
 * @returns {{X: Function, Y: Function, S: Function, width: number, height: number, box: Object}}
 */
export const makeView = (width, height, box, margin = 16) => {
    const scale = Math.min((width - 2 * margin) / (box.xmax - box.xmin), (height - 2 * margin) / (box.ymax - box.ymin));
    const ox = (width - scale * (box.xmax - box.xmin)) / 2;
    const oy = (height - scale * (box.ymax - box.ymin)) / 2;
    return {
        X: (x) => ox + (x - box.xmin) * scale,
        Y: (y) => height - oy - (y - box.ymin) * scale,
        S: (length) => length * scale,
        width,
        height,
        box,
    };
};

/**
 * An arrow from (x0, y0) to (x1, y1) in pixels, with an optional label at its head.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x0
 * @param {number} y0
 * @param {number} x1
 * @param {number} y1
 * @param {string} color
 * @param {string} [label]
 */
export const arrow = (ctx, x0, y0, x1, y1, color, label = '') => {
    const length = Math.hypot(x1 - x0, y1 - y0);
    if (length < 1) {
        return;
    }
    const head = Math.min(10, length / 2);
    const angle = Math.atan2(y1 - y0, x1 - x0);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1 - head * 0.8 * Math.cos(angle), y1 - head * 0.8 * Math.sin(angle));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - head * Math.cos(angle - 0.4), y1 - head * Math.sin(angle - 0.4));
    ctx.lineTo(x1 - head * Math.cos(angle + 0.4), y1 - head * Math.sin(angle + 0.4));
    ctx.closePath();
    ctx.fill();
    if (label) {
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x1 + 12 * Math.cos(angle), y1 + 12 * Math.sin(angle));
    }
    ctx.restore();
};

/**
 * Text in pixels.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} value
 * @param {number} x
 * @param {number} y
 * @param {{color?: string, align?: string, size?: number, bold?: boolean, baseline?: string}} [style]
 */
export const label = (ctx, value, x, y, style = {}) => {
    ctx.save();
    ctx.fillStyle = style.color || COLORS.ink;
    ctx.font = `${style.bold ? 'bold ' : ''}${style.size || 13}px sans-serif`;
    ctx.textAlign = style.align || 'left';
    ctx.textBaseline = style.baseline || 'alphabetic';
    ctx.fillText(value, x, y);
    ctx.restore();
};

/**
 * A filled circle in pixels.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {string} color
 */
export const disc = (ctx, x, y, r, color) => {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(r, 1), 0, 2 * Math.PI);
    ctx.fill();
    ctx.restore();
};

/**
 * A line in pixels.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number[]} points x0, y0, x1, y1, ...
 * @param {string} color
 * @param {number} [width]
 * @param {number[]} [dash]
 */
export const line = (ctx, points, color, width = 2, dash = []) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) {
        ctx.lineTo(points[i], points[i + 1]);
    }
    ctx.stroke();
    ctx.restore();
};

/**
 * A rectangle rotated about its bottom centre, in pixels: a block on a slope.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x bottom centre
 * @param {number} y bottom centre
 * @param {number} w
 * @param {number} h
 * @param {number} angle radians, counter-clockwise on the screen
 * @param {string} color
 * @param {string} [text]
 */
export const block = (ctx, x, y, w, h, angle, color, text = '') => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-angle);
    ctx.fillStyle = color;
    ctx.fillRect(-w / 2, -h, w, h);
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1;
    ctx.strokeRect(-w / 2, -h, w, h);
    if (text) {
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, 0, -h / 2, w - 4);
    }
    ctx.restore();
};

/**
 * The ground: a line with hatching below it, in world coordinates.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {Object} view
 * @param {number} y height of the ground
 */
export const ground = (ctx, view, y = 0) => {
    const py = view.Y(y);
    line(ctx, [0, py, view.width, py], COLORS.ground, 2);
    ctx.save();
    ctx.strokeStyle = COLORS.ground;
    ctx.lineWidth = 1;
    for (let x = 0; x < view.width; x += 12) {
        ctx.beginPath();
        ctx.moveTo(x, py);
        ctx.lineTo(x - 8, py + 8);
        ctx.stroke();
    }
    ctx.restore();
};

/** @type {string} Decimal separator of the language of the page. */
let decimalSeparator = '.';

/**
 * Set the decimal separator used by formatNumber (the viewer sets it from the language, "," in Serbian).
 *
 * @param {string} separator
 */
export const setDecimalSeparator = (separator) => {
    decimalSeparator = typeof separator === 'string' && separator.length === 1 ? separator : '.';
};

/**
 * Format a number for a readout: a fixed number of significant figures without exponent noise, with the decimal
 * separator of the language.
 *
 * @param {number} value
 * @param {number} [digits] significant figures
 * @returns {string}
 */
export const formatNumber = (value, digits = 3) => {
    if (!Number.isFinite(value)) {
        return '–';
    }
    if (value === 0) {
        return '0';
    }
    const magnitude = Math.floor(Math.log10(Math.abs(value)));
    let text;
    if (magnitude >= 6 || magnitude <= -4) {
        text = value.toExponential(digits - 1).replace('e+', 'e').replace('e', '·10^');
    } else {
        text = value.toFixed(Math.min(Math.max(0, digits - 1 - magnitude), 6));
    }
    return decimalSeparator === '.' ? text : text.replace('.', decimalSeparator);
};
