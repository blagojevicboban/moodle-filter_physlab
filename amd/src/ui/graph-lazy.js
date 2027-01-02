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
 * Live line graphs (x-t, v-t, energy-t...) drawn on a canvas.
 *
 * @module     filter_physlab/ui/graph-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {COLORS, formatNumber} from './draw-lazy';

/** Colours of the series on light and dark backgrounds, in order. */
const SERIES_LIGHT = ['#1565c0', '#c62828', '#2e7d32', '#6a1b9a', '#ef6c00'];
const SERIES_DARK = ['#63b3ed', '#fc8181', '#68d391', '#b794f4', '#f6ad55'];

/**
 * About five round tick values covering [min, max].
 *
 * @param {number} min
 * @param {number} max
 * @returns {number[]}
 */
export const ticks = (min, max) => {
    if (!(max > min)) {
        return [min];
    }
    const raw = (max - min) / 5;
    const power = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 5, 10].map((m) => m * power).find((s) => s >= raw);
    const result = [];
    for (let v = Math.ceil(min / step) * step; v <= max + step * 1e-9; v += step) {
        result.push(Math.abs(v) < step * 1e-9 ? 0 : v);
    }
    return result;
};

/**
 * The range of the values, widened when it is empty and padded a little.
 *
 * @param {number[]} values
 * @param {boolean} withZero include 0
 * @returns {{min: number, max: number}}
 */
export const range = (values, withZero = true) => {
    let min = withZero ? 0 : Infinity;
    let max = withZero ? 0 : -Infinity;
    values.forEach((v) => {
        if (Number.isFinite(v)) {
            min = Math.min(min, v);
            max = Math.max(max, v);
        }
    });
    if (!Number.isFinite(min)) {
        return {min: 0, max: 1};
    }
    if (max - min < 1e-12 && min === 0) {
        return {min: 0, max: 1};
    }
    if (max - min < 1e-12) {
        const pad = Math.abs(max) > 0 ? Math.abs(max) * 0.5 : 1;
        return {min: min - pad, max: max + pad};
    }
    const pad = (max - min) * 0.08;
    return {min: min === 0 ? 0 : min - pad, max: max + pad};
};

/**
 * Find the point in a series closest in x to targetX.
 *
 * @param {number[][]} points
 * @param {number} targetX
 * @returns {number[]|null}
 */
export const nearestPoint = (points, targetX) => {
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < points.length; i++) {
        const [x, y] = points[i];
        if (!Number.isFinite(x) || !Number.isFinite(y)) {
            continue;
        }
        const d = Math.abs(x - targetX);
        if (d < bestDist) {
            bestDist = d;
            best = [x, y];
        }
    }
    return best;
};

/**
 * Draw an interactive crosshair and coordinate readout at cursorX.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {{left: number, right: number, top: number, bottom: number, width: number, height: number,
 *     xr: {min: number, max: number}, toX: Function, toY: Function}} layout
 * @param {{series: {label: string, points: number[][]}[], dark?: boolean, cursorX?: number}} graph
 * @param {string[]} palette
 */
const drawCursor = (ctx, layout, graph, palette) => {
    const cx = graph.cursorX;
    if (!Number.isFinite(cx) || cx < layout.left || cx > layout.width - layout.right) {
        return;
    }
    const plotW = layout.width - layout.left - layout.right;
    const xVal = layout.xr.min + (cx - layout.left) / plotW * (layout.xr.max - layout.xr.min);
    const hits = [];
    graph.series.forEach((series, i) => {
        const pt = nearestPoint(series.points, xVal);
        if (pt) {
            hits.push({label: series.label, x: pt[0], y: pt[1], color: palette[i % palette.length]});
        }
    });
    if (!hits.length) {
        return;
    }
    ctx.save();
    ctx.strokeStyle = COLORS.muted;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(cx, layout.top);
    ctx.lineTo(cx, layout.height - layout.bottom);
    ctx.stroke();
    ctx.setLineDash([]);

    hits.forEach((h) => {
        ctx.fillStyle = h.color;
        ctx.beginPath();
        ctx.arc(layout.toX(h.x), layout.toY(h.y), 4.5, 0, 2 * Math.PI);
        ctx.fill();
        ctx.strokeStyle = graph.dark ? '#0d1117' : '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
    });

    ctx.font = '11px sans-serif';
    const lines = [`x = ${formatNumber(hits[0].x, 3)}`, ...hits.map((h) => `${h.label}: ${formatNumber(h.y, 3)}`)];
    const pad = 6;
    const lineH = 14;
    const boxW = Math.max(...lines.map((l) => ctx.measureText(l).width)) + pad * 2;
    const boxH = lines.length * lineH + pad * 2 - 2;
    const bx = cx + 10 + boxW > layout.width - layout.right ? Math.max(layout.left + 2, cx - 10 - boxW) : cx + 10;
    const by = layout.top + 4;
    ctx.fillStyle = graph.dark ? 'rgba(22, 27, 34, 0.92)' : 'rgba(255, 255, 255, 0.94)';
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    ctx.fillRect(bx, by, boxW, boxH);
    ctx.strokeRect(bx, by, boxW, boxH);
    ctx.textAlign = 'left';
    lines.forEach((txt, idx) => {
        ctx.fillStyle = idx === 0 ? COLORS.ink : hits[idx - 1].color;
        ctx.fillText(txt, bx + pad, by + pad + 10 + idx * lineH);
    });
    ctx.restore();
};

/**
 * Draw a graph.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width CSS pixels
 * @param {number} height CSS pixels
 * @param {{xLabel: string, series: {label: string, points: number[][], dots?: boolean}[], xMax?: number, yZero?: boolean,
 *     dark?: boolean, cursorX?: number}} graph
 *     points are [x, y] pairs; a series with dots is drawn as points, the others as lines
 */
export const drawGraph = (ctx, width, height, graph) => {
    ctx.clearRect(0, 0, width, height);
    const left = 52;
    const right = 10;
    const top = 22;
    const bottom = 30;
    const xs = graph.series.flatMap((s) => s.points.map((p) => p[0]));
    const ys = graph.series.flatMap((s) => s.points.map((p) => p[1]));
    const xr = range(graph.xMax !== undefined ? xs.concat([graph.xMax]) : xs);
    const yr = range(ys, graph.yZero !== false);
    const toX = (x) => left + (x - xr.min) / (xr.max - xr.min) * (width - left - right);
    const toY = (y) => height - bottom - (y - yr.min) / (yr.max - yr.min) * (height - top - bottom);

    ctx.save();
    ctx.font = '11px sans-serif';
    ctx.lineWidth = 1;
    ctx.strokeStyle = COLORS.grid;
    ctx.fillStyle = COLORS.muted;
    ctx.textAlign = 'center';
    ticks(xr.min, xr.max).forEach((v) => {
        ctx.beginPath();
        ctx.moveTo(toX(v), top);
        ctx.lineTo(toX(v), height - bottom);
        ctx.stroke();
        ctx.fillText(formatNumber(v, 2), toX(v), height - bottom + 14);
    });
    ctx.textAlign = 'right';
    ticks(yr.min, yr.max).forEach((v) => {
        ctx.beginPath();
        ctx.moveTo(left, toY(v));
        ctx.lineTo(width - right, toY(v));
        ctx.stroke();
        ctx.fillText(formatNumber(v, 2), left - 4, toY(v) + 4);
    });
    // Axes through zero when zero is in range.
    ctx.strokeStyle = COLORS.ink;
    const y0 = yr.min <= 0 && yr.max >= 0 ? toY(0) : height - bottom;
    ctx.beginPath();
    ctx.moveTo(left, top);
    ctx.lineTo(left, height - bottom);
    ctx.moveTo(left, y0);
    ctx.lineTo(width - right, y0);
    ctx.stroke();
    ctx.fillStyle = COLORS.ink;
    ctx.textAlign = 'right';
    ctx.fillText(graph.xLabel, width - right, height - 4);

    const palette = graph.dark ? SERIES_DARK : SERIES_LIGHT;
    let legendX = left + 6;
    graph.series.forEach((series, i) => {
        const color = palette[i % palette.length];
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = 2;
        if (series.dots) {
            series.points.forEach(([x, y]) => {
                ctx.beginPath();
                ctx.arc(toX(x), toY(y), 3.5, 0, 2 * Math.PI);
                ctx.fill();
            });
        }
        ctx.beginPath();
        (series.dots ? [] : series.points).forEach(([x, y], j) => {
            if (j === 0) {
                ctx.moveTo(toX(x), toY(y));
            } else {
                ctx.lineTo(toX(x), toY(y));
            }
        });
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.textAlign = 'left';
        ctx.fillText(series.label, legendX, top - 8);
        legendX += ctx.measureText(series.label).width + 14;
    });
    ctx.restore();
    drawCursor(ctx, {left, right, top, bottom, width, height, xr, toX, toY}, graph, palette);
};
