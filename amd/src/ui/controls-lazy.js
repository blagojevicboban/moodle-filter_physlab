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
 * UI controls, graph containers, PNG export, keyboard shortcuts and Mustache context for the PhysLab workspace.
 *
 * @module     filter_physlab/ui/controls-lazy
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
export const el = (tag, className = '', text = '') => {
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
 * A number as it is shown: a count (whole) without decimals, anything else with its significant figures.
 *
 * @param {number} value
 * @param {number} digits significant figures
 * @param {boolean} [whole] the quantity is a count, such as turns or paper clips
 * @returns {string}
 */
export const shownNumber = (value, digits, whole = false) => (whole && Number.isInteger(value) ? String(value)
    : formatNumber(value, digits));

/**
 * Size a canvas to its box and the pixel ratio of the screen.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {number} height CSS pixels
 * @returns {{ctx: CanvasRenderingContext2D, width: number, height: number}}
 */
export const fitCanvas = (canvas, height) => {
    const width = Math.max(canvas.parentElement.clientWidth, 200);
    const ratio = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    return {ctx, width, height};
};

/**
 * Build the template context for filter_physlab/workspace.
 *
 * @param {Object} run
 * @param {Function} str
 * @returns {Object}
 */
export const workspaceContext = (run, str) => {
    const preset = run.preset;
    const fallback = preset ? str(`preset_${preset.id}_title`) : str(`module_${run.module}`);
    const title = run.title || fallback;
    const dark = typeof document !== 'undefined' && document.documentElement.dataset.bsTheme === 'dark';
    let hints = run.hints;
    if (!hints.length && preset) {
        hints = Array.from({length: preset.hints || 0}, (_, i) => str(`preset_${preset.id}_hint${i + 1}`));
    }
    return {
        title,
        task: preset ? str(`preset_${preset.id}_task`) : '',
        dark,
        themelabel: str(dark ? 'themelight' : 'themedark'),
        printlabel: str('print'),
        fullscreenlabel: str('fullscreen'),
        readouts: run.sim.readouts.map((r) => ({id: r.id, label: str(`q_${r.id}`)})),
        hastable: Boolean(run.sim.table),
        hashints: hints.length > 0,
        hintslabel: str('hints'),
        hints,
    };
};

/**
 * Wire the header tools (theme, print, fullscreen) rendered by templates/workspace.mustache.
 *
 * @param {HTMLElement} frame
 * @param {Function} str
 * @param {{onTheme: Function, onResize: Function}} hooks
 * @returns {{isDark: Function, exitFullscreen: Function, cleanup: Function}}
 */
export const bindHeaderTools = (frame, str, hooks) => {
    let dark = frame.classList.contains('filter-physlab-dark');
    const themeBtn = frame.querySelector('[data-action="theme"]');
    const printBtn = frame.querySelector('[data-action="print"]');
    const fsBtn = frame.querySelector('[data-action="fullscreen"]');
    const syncTheme = () => {
        frame.classList.toggle('filter-physlab-dark', dark);
        if (themeBtn) {
            themeBtn.textContent = str(dark ? 'themelight' : 'themedark');
        }
    };
    if (themeBtn) {
        themeBtn.addEventListener('click', () => {
            dark = !dark;
            syncTheme();
            hooks.onTheme();
        });
    }
    if (printBtn) {
        printBtn.addEventListener('click', () => {
            if (typeof window.print === 'function') {
                window.print();
            }
        });
    }
    let full = false;
    const setFull = (on) => {
        full = on;
        frame.classList.toggle('filter-physlab-fullscreen', full);
        if (fsBtn) {
            fsBtn.textContent = str(full ? 'exitfullscreen' : 'fullscreen');
        }
        hooks.onResize();
    };
    if (fsBtn) {
        fsBtn.addEventListener('click', () => {
            if (!full && frame.requestFullscreen) {
                frame.requestFullscreen().then(() => {
                    setFull(true);
                    return null;
                }).catch(() => setFull(true));
            } else if (full && document.fullscreenElement === frame && document.exitFullscreen) {
                document.exitFullscreen().catch(() => null);
                setFull(false);
            } else {
                setFull(!full);
            }
        });
    }
    const onFullscreenChange = () => {
        if (!frame.isConnected) {
            document.removeEventListener('fullscreenchange', onFullscreenChange);
            return;
        }
        if (full && document.fullscreenElement !== frame) {
            setFull(false);
        }
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return {
        isDark: () => dark,
        exitFullscreen: () => full && setFull(false),
        cleanup: () => document.removeEventListener('fullscreenchange', onFullscreenChange),
    };
};

/**
 * The control of one parameter: a select, a checkbox, a text field or a slider with its value.
 *
 * @param {Object} def the parameter
 * @param {*} value its current value
 * @param {Function} str strings
 * @returns {{row: HTMLElement, input: HTMLElement, read: Function}} read() gives the value of the control
 */
export const paramControl = (def, value, str) => {
    const row = el('label', 'filter-physlab-control');
    row.appendChild(el('span', 'filter-physlab-control-label', str(`param_${def.id}`)));
    let input;
    let read = () => input.value;
    if (def.type === 'select') {
        input = document.createElement('select');
        input.className = 'custom-select form-select form-select-sm';
        def.options.forEach((o) => {
            const option = el('option', '', str(`opt_${def.id}_${o}`));
            option.value = o;
            input.appendChild(option);
        });
        input.value = value;
    } else if (def.type === 'check') {
        input = document.createElement('input');
        input.type = 'checkbox';
        input.checked = value;
        read = () => input.checked;
    } else if (def.type === 'text') {
        input = document.createElement('input');
        input.type = 'text';
        input.className = 'form-control form-control-sm';
        input.value = value;
        input.maxLength = 200;
    } else {
        input = document.createElement('input');
        input.type = 'range';
        input.min = def.min;
        input.max = def.max;
        input.step = def.step;
        input.value = value;
        const whole = Number.isInteger(def.step) && Number.isInteger(def.min);
        const shown = el('span', 'filter-physlab-control-value', `${shownNumber(value, 3, whole)} ${def.unit}`.trim());
        input.addEventListener('input', () => {
            shown.textContent = `${shownNumber(Number(input.value), 3, whole)} ${def.unit}`.trim();
        });
        row.appendChild(shown);
        read = () => Number(input.value);
    }
    row.appendChild(input);
    return {row, input, read};
};

/**
 * Export a canvas as a PNG image with a solid background matching the current theme.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {string} filename
 * @param {boolean} dark
 */
const downloadCanvasPng = (canvas, filename, dark) => {
    const out = document.createElement('canvas');
    out.width = canvas.width;
    out.height = canvas.height;
    const ctx = out.getContext('2d');
    ctx.fillStyle = dark ? '#0d1117' : '#ffffff';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(canvas, 0, 0);
    const link = document.createElement('a');
    link.href = out.toDataURL('image/png');
    link.download = `${filename}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
};

/**
 * Build the graph canvas boxes for a simulation.
 *
 * @param {Object[]} graphs
 * @param {Function} str
 * @param {{filename: string, isDark: Function, onHover: Function}} opts
 * @returns {{container: HTMLElement|null, canvases: {box: HTMLElement, canvas: HTMLCanvasElement, cursorX: number|null}[]}}
 */
export const buildGraphs = (graphs, str, opts = {filename: 'physlab', isDark: () => false, onHover: () => null}) => {
    const canvases = (graphs || []).map((g, idx) => {
        const box = el('div', 'filter-physlab-graph');
        const c = document.createElement('canvas');
        c.setAttribute('role', 'img');
        c.setAttribute('aria-label', `${g.y.map((y) => str(`q_${y}`)).join(', ')} (${str(`q_${g.x}`)})`);
        const item = {box, canvas: c, cursorX: null};
        const setCursor = (e) => {
            const rect = c.getBoundingClientRect();
            item.cursorX = e.clientX - rect.left;
            opts.onHover(idx);
        };
        c.addEventListener('pointermove', setCursor);
        c.addEventListener('pointerdown', setCursor);
        c.addEventListener('pointerleave', () => {
            item.cursorX = null;
            opts.onHover(idx);
        });
        box.appendChild(c);
        const tools = el('div', 'filter-physlab-graph-tools');
        const pngBtn = el('button', 'btn btn-outline-secondary btn-sm', str('exportpng'));
        pngBtn.type = 'button';
        pngBtn.addEventListener('click', () => {
            downloadCanvasPng(c, `${opts.filename}-graph-${idx + 1}`, opts.isDark());
        });
        tools.appendChild(pngBtn);
        box.appendChild(tools);
        return item;
    });
    if (!canvases.length) {
        return {container: null, canvases};
    }
    const container = el('div', 'filter-physlab-graphs');
    canvases.forEach((g) => container.appendChild(g.box));
    return {container, canvases};
};

/**
 * Bind keyboard shortcuts for the simulation workspace.
 *
 * @param {HTMLElement} frame
 * @param {{exitFullscreen: Function}} head
 * @param {{run: HTMLButtonElement|null, step: HTMLButtonElement|null, canReset: boolean, reset: Function}} controls
 */
export const bindShortcuts = (frame, head, controls) => {
    frame.addEventListener('keydown', (e) => {
        const tag = e.target && e.target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
            return;
        }
        if (e.key === 'Escape') {
            head.exitFullscreen();
        } else if (e.key === ' ' && controls.run && !controls.run.disabled) {
            e.preventDefault();
            controls.run.click();
        } else if (e.key === '.' && controls.step && !controls.step.disabled) {
            e.preventDefault();
            controls.step.click();
        } else if ((e.key === 'r' || e.key === 'R') && controls.canReset) {
            controls.reset();
        }
    });
};

/**
 * Observe a container for resizes, auto-disconnecting when the workspace leaves the DOM.
 *
 * @param {HTMLElement} frame
 * @param {HTMLElement} target
 * @param {Function} onResize
 * @param {Function} onDetach
 * @returns {Function} disconnect callback
 */
export const watchResize = (frame, target, onResize, onDetach) => {
    if (typeof ResizeObserver === 'undefined') {
        return () => null;
    }
    const observer = new ResizeObserver(() => {
        if (!frame.isConnected) {
            observer.disconnect();
            onDetach();
            return;
        }
        onResize();
    });
    observer.observe(target);
    return () => observer.disconnect();
};
