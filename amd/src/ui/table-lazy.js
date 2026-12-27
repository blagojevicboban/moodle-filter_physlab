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
 * Measurement table renderer and CSV/clipboard exporter for PhysLab laboratory exercises.
 *
 * @module     filter_physlab/ui/table-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {formatNumber} from './draw-lazy';

/**
 * Create an element.
 *
 * @param {string} tag
 * @param {string} [className]
 * @param {string} [text]
 * @returns {HTMLElement}
 */
const el = (tag, className = '', text = '') => {
    const node = document.createElement(tag);
    if (className) {
        node.className = className;
    }
    if (text) {
        node.textContent = text;
    }
    return node;
};

/**
 * Export table rows as a UTF-8 CSV download.
 *
 * @param {string} filename
 * @param {Object[]} columns
 * @param {Object[]} rows
 * @param {Function} str
 */
export const downloadCsv = (filename, columns, rows, str) => {
    const cell = (v) => `"${String(v).replace(/"/g, '""')}"`;
    const head = columns.map((c) => cell(`${str(`q_${c.id}`)}${c.unit ? ` (${c.unit})` : ''}`)).join(',');
    const body = rows.map((row) => columns.map((c) => cell(row[c.id])).join(','));
    const blob = new Blob(['\ufeff' + [head, ...body].join('\r\n')], {type: 'text/csv;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${filename}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
};

/**
 * Render the table of measurements with summary, copy, CSV export and row deletion.
 *
 * @param {HTMLElement} tableBox
 * @param {{columns: Object[], rows: Object[], summary: Function|null, p: Object, readonly: boolean,
 *     filename: string, shownNumber: Function, str: Function, onDeleteRow: Function, onClear: Function}} opts
 */
export const renderMeasurementTable = (tableBox, opts) => {
    const {columns, rows, summary: summaryFn, p, readonly, filename, shownNumber, str, onDeleteRow, onClear} = opts;
    const table = el('table', 'table table-sm filter-physlab-table');
    const headRow = el('tr');
    headRow.appendChild(el('th', '', str('rownumber')));
    columns.forEach((c) => headRow.appendChild(el('th', '', `${str(`q_${c.id}`)}${c.unit ? ` (${c.unit})` : ''}`)));
    if (!readonly) {
        headRow.appendChild(el('th', 'filter-physlab-row-action'));
    }
    table.appendChild(el('thead')).appendChild(headRow);
    const tbody = el('tbody');
    rows.forEach((row, i) => {
        const tr = el('tr');
        tr.appendChild(el('td', '', String(i + 1)));
        columns.forEach((c) => tr.appendChild(el('td', '', shownNumber(row[c.id], 4, c.whole))));
        if (!readonly) {
            const td = el('td', 'filter-physlab-row-action');
            const del = el('button', 'btn btn-link btn-sm p-0 text-danger', '×');
            del.type = 'button';
            del.setAttribute('aria-label', str('deleterow', i + 1));
            del.addEventListener('click', () => onDeleteRow(i));
            td.appendChild(del);
            tr.appendChild(td);
        }
        tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    const summary = el('p', 'filter-physlab-summary');
    if (rows.length > 1 && summaryFn) {
        summary.textContent = summaryFn(rows, p)
            .map((s) => `${str(`q_${s.id}`)} = ${formatNumber(s.value, 3)} ${s.unit}`.trim()).join('; ');
    }
    const actions = [el('h4', 'h6', str('table')), table, summary];
    const copy = el('button', 'btn btn-link btn-sm', str('copy'));
    copy.type = 'button';
    copy.addEventListener('click', () => {
        const lines = [columns.map((c) => `${str(`q_${c.id}`)} (${c.unit})`).join('\t')]
            .concat(rows.map((row) => columns.map((c) => String(row[c.id])).join('\t')));
        if (navigator.clipboard) {
            navigator.clipboard.writeText(lines.join('\n')).then(() => {
                copy.textContent = str('copied');
                return null;
            }).catch(() => null);
        }
    });
    actions.push(copy);
    const csv = el('button', 'btn btn-link btn-sm', str('exportcsv'));
    csv.type = 'button';
    csv.addEventListener('click', () => downloadCsv(filename, columns, rows, str));
    actions.push(csv);
    if (!readonly) {
        const clear = el('button', 'btn btn-link btn-sm', str('clear'));
        clear.type = 'button';
        clear.addEventListener('click', onClear);
        actions.push(clear);
    }
    tableBox.replaceChildren(...actions);
};
