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
 * The workspace of an exercise: wires the Mustache shell (templates/workspace.mustache) with the simulation engine,
 * controls, run/pause/step/reset, readouts, live graphs, measurement table and predict-observe-explain step.
 *
 * The simulation advances with its own fixed time step; the animation only decides how many steps to take per frame,
 * so the numbers do not depend on the computer.
 *
 * @module     filter_physlab/workspace-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {createRng} from './engine/noise-lazy';
import {linearFit, originFit} from './engine/fit-lazy';
import {paramValues} from './modules/common-lazy';
import {makeView, applyTheme} from './ui/draw-lazy';
import {drawGraph} from './ui/graph-lazy';
import {buildPoeBox, renderPoeResult} from './ui/poe-lazy';
import {renderMeasurementTable} from './ui/table-lazy';
import {el, shownNumber, fitCanvas, workspaceContext, bindHeaderTools, paramControl, buildGraphs,
    bindShortcuts, watchResize} from './ui/controls-lazy';

export {shownNumber, workspaceContext};

/** Strings of the workspace itself. */
export const UI_KEYS = ['run', 'pause', 'step', 'reset', 'speed', 'table', 'copy', 'copied', 'clear', 'hints',
    'lockprediction', 'runtoobserve', 'yourprediction', 'rightanswer', 'explanation', 'rownumber', 'fitline',
    'deleterow', 'exitfullscreen', 'exportcsv', 'exportpng', 'fullscreen', 'print', 'themedark', 'themelight'];

/** Speeds of the animation. */
const SPEEDS = [0.1, 0.25, 0.5, 1, 2];

/** Simulated seconds between two points of a graph. */
const SAMPLE = 0.02;

/**
 * The columns of the table of a simulation for some parameters.
 *
 * @param {Object} sim
 * @param {Object} p
 * @returns {Object[]}
 */
const tableColumns = (sim, p) => {
    if (!sim.table) {
        return [];
    }
    return typeof sim.table.columns === 'function' ? sim.table.columns(p) : sim.table.columns;
};

/**
 * Every language string an exercise needs, so they can be fetched in one request.
 *
 * @param {{sim: Object, preset: Object|null, simId: string}} run
 * @returns {string[]}
 */
export const stringKeys = (run) => {
    const {sim, preset} = run;
    const keys = new Set(UI_KEYS);
    sim.params.forEach((def) => {
        keys.add(`param_${def.id}`);
        (def.options || []).forEach((o) => keys.add(`opt_${def.id}_${o}`));
    });
    sim.readouts.forEach((r) => keys.add(`q_${r.id}`));
    (sim.graphs || []).forEach((g) => {
        keys.add(`q_${g.x}`);
        g.y.forEach((y) => keys.add(`q_${y}`));
    });
    (sim.actions || []).forEach((a) => keys.add(`action_${a.id}`));
    (sim.statuses || []).forEach((s) => keys.add(s));
    if (sim.table) {
        const p = paramValues(sim.params, run.params || {});
        tableColumns(sim, p).forEach((c) => keys.add(`q_${c.id}`));
        (sim.table.summaryIds || []).forEach((id) => keys.add(`q_${id}`));
    }
    if (preset) {
        ['title', 'task'].forEach((k) => keys.add(`preset_${preset.id}_${k}`));
        for (let i = 1; i <= (preset.hints || 0); i++) {
            keys.add(`preset_${preset.id}_hint${i}`);
        }
        if (preset.poe) {
            keys.add(`preset_${preset.id}_poe`);
            keys.add(`preset_${preset.id}_explain`);
            for (let i = 1; i <= preset.poe.options; i++) {
                keys.add(`preset_${preset.id}_poe${i}`);
            }
        }
    } else {
        keys.add(`module_${run.module}`);
    }
    return [...keys];
};

/**
 * The unit of a quantity of a simulation, from its readouts or its units table.
 *
 * @param {Object} sim
 * @param {string} id
 * @param {Object} p
 * @returns {string}
 */
const unitOf = (sim, id, p) => {
    const readout = sim.readouts.find((r) => r.id === id);
    const column = tableColumns(sim, p).find((c) => c.id === id);
    let unit = (sim.units || {})[id] || '';
    if (readout) {
        unit = readout.unit;
    } else if (column) {
        unit = column.unit;
    }
    return typeof unit === 'function' ? unit(p) : unit;
};

/**
 * The series of a graph: samples of the run drawn as lines, or rows of the table drawn as points with a fitted line.
 *
 * @param {{x: string, y: string[], from?: string, fit?: string}} g fit is 'linear' or 'origin'
 * @param {Object[]} samples
 * @param {Object[]} rows
 * @param {Function} axis the label of a quantity
 * @param {Function} str strings
 * @returns {{label: string, points: number[][], dots?: boolean}[]}
 */
const graphSeries = (g, samples, rows, axis, str) => {
    if (g.from !== 'table') {
        return g.y.map((y) => ({label: axis(y), points: samples.map((sample) => [sample[g.x], sample[y]])}));
    }
    const series = [];
    g.y.forEach((y) => {
        const points = rows.map((row) => [row[g.x], row[y]]).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b));
        series.push({label: axis(y), points, dots: true});
        const xs = points.map(([a]) => a);
        const ys = points.map(([, b]) => b);
        const fitters = {origin: originFit, linear: linearFit};
        const fit = fitters[g.fit] ? fitters[g.fit](xs, ys) : null;
        if (fit && points.length > 1) {
            const intercept = fit.intercept || 0;
            const lo = Math.min(0, ...xs);
            const hi = Math.max(...xs);
            series.push({label: str('fitline'), points: [[lo, intercept + fit.slope * lo], [hi, intercept + fit.slope * hi]]});
        }
    });
    return series;
};

/**
 * Tell the page about the exercise: a bubbling event physlab:<type> on the embed (qtype_physlab listens).
 *
 * @param {HTMLElement} element the embed
 * @param {string} type table, prediction or observed
 * @param {Object} detail
 */
const notify = (element, type, detail) => {
    element.dispatchEvent(new CustomEvent(`physlab:${type}`, {bubbles: true, detail}));
};

/**
 * Rows of measurements saved with the embed (data-rows, JSON): only rows whose columns are all numbers, none without
 * columns (an exercise without a table).
 *
 * @param {HTMLElement} element the embed
 * @param {Object[]} columns the columns of the table
 * @returns {Object[]}
 */
export const savedRows = (element, columns) => {
    let data = null;
    try {
        data = JSON.parse(element.dataset.rows || '[]');
    } catch (e) {
        return [];
    }
    if (!Array.isArray(data) || !columns.length) {
        return [];
    }
    return data.filter((row) => row && typeof row === 'object'
        && columns.every((c) => typeof row[c.id] === 'number' && Number.isFinite(row[c.id])))
        .slice(0, 200).map((row) => Object.fromEntries(columns.map((c) => [c.id, row[c.id]])));
};

/**
 * The rows the table starts with: those saved with the embed, none for an exercise without a table.
 *
 * @param {HTMLElement} element the embed
 * @param {Object} sim the simulation
 * @param {Object} p the values of the parameters
 * @returns {Object[]}
 */
const initialRows = (element, sim, p) => (sim.table ? savedRows(element, tableColumns(sim, p)) : []);

/**
 * The prediction saved with the embed (data-prediction), if it is one of the options of the poe step.
 *
 * @param {HTMLElement} element the embed
 * @param {Object|null} poe the poe step of the preset
 * @returns {number|null} 1 .. number of options
 */
export const savedPrediction = (element, poe) => {
    const saved = Number(element.dataset.prediction);
    return poe && Number.isInteger(saved) && saved >= 1 && saved <= poe.options ? saved : null;
};

/**
 * Build the simulation action buttons (run/pause, step, reset, speed, and custom actions).
 *
 * @param {HTMLElement} host
 * @param {Object} opts
 * @returns {{runButton: HTMLButtonElement|null, stepButton: HTMLButtonElement|null}}
 */
const buildButtons = (host, opts) => {
    const {sim, dynamic, readonly, str, onToggleRun, onStep, onReset, onSpeed, onAction} = opts;
    const buttons = el('div', 'filter-physlab-buttons');
    const addBtn = (key, handler) => {
        const b = el('button', 'btn btn-secondary btn-sm', str(key));
        b.type = 'button';
        b.addEventListener('click', handler);
        buttons.appendChild(b);
        return b;
    };
    let runButton = null;
    let stepButton = null;
    if (dynamic && !sim.realtime) {
        runButton = addBtn('run', onToggleRun);
        runButton.classList.replace('btn-secondary', 'btn-primary');
        stepButton = addBtn('step', onStep);
        addBtn('reset', onReset);
        const speedBox = el('label', 'filter-physlab-speed', `${str('speed')} `);
        const speedSelect = document.createElement('select');
        speedSelect.className = 'custom-select form-select form-select-sm';
        SPEEDS.forEach((s) => {
            const option = el('option', '', `×${s}`);
            option.value = String(s);
            speedSelect.appendChild(option);
        });
        speedSelect.value = '1';
        speedSelect.addEventListener('change', () => onSpeed(Number(speedSelect.value)));
        speedBox.appendChild(speedSelect);
        buttons.appendChild(speedBox);
    }
    (sim.actions || []).forEach((action) => {
        if (!readonly) {
            addBtn(`action_${action.id}`, () => onAction(action));
        }
    });
    if (buttons.childNodes.length) {
        host.replaceChildren(buttons);
    }
    return {runButton, stepButton};
};

/**
 * Bind the workspace of an exercise inside an element whose Mustache shell has been rendered.
 *
 * @param {HTMLElement} element the embed
 * @param {Object} run the expanded scenario (presets.expand)
 * @param {Object} config the scenario
 * @param {Function} str the language string of a key, str(key, param)
 * @returns {{root: HTMLElement, getState: Function, setState: Function, onChange: Function, destroy: Function}}
 */
export const mount = (element, run, config, str) => {
    const {sim, preset} = run;
    const seed = Number.isInteger(config.seed) ? config.seed : Math.floor(Math.random() * 4294967296);
    let rng = createRng(seed);
    let p = paramValues(sim.params, run.params);
    let state = sim.init(p, rng);
    let samples = [];
    const presetId = preset ? preset.id : null;
    let rows = initialRows(element, sim, p);
    let running = false;
    let speed = 1;
    let lastFrame = 0;
    let nextSample = 0;
    const dynamic = typeof sim.step === 'function';
    const readonly = element.dataset.readonly === '1';
    const poe = run.mode === 'poe' && preset && preset.poe ? preset.poe : null;
    let prediction = null;

    const frame = element.querySelector('.filter-physlab-workspace');
    const head = bindHeaderTools(frame, str, {
        onTheme: () => render(),
        onResize: () => render(),
    });

    const poeBox = poe ? buildPoeBox(poe, preset, readonly, str, lockPrediction) : null;
    if (poeBox) {
        frame.querySelector('[data-region="poe"]').replaceChildren(poeBox);
    }

    /**
     * Lock a prediction: the options are disabled and the experiment can run.
     *
     * @param {number} choice 1 .. number of options
     */
    function lockPrediction(choice) {
        prediction = choice;
        poeBox.querySelectorAll('input').forEach((input) => {
            input.checked = Number(input.value) === choice;
            input.disabled = true;
        });
        poeBox.querySelector('button').disabled = true;
        poeBox.appendChild(el('div', 'filter-physlab-poe-note', str('runtoobserve')));
        notify(element, 'prediction', {preset: preset.id, prediction: choice});
        updateButtons();
    }

    /**
     * Forget the prediction, so that the student can choose again.
     */
    function unlockPrediction() {
        prediction = null;
        poeBox.querySelectorAll('input').forEach((input) => {
            input.checked = false;
            input.disabled = readonly;
        });
        poeBox.querySelector('button').disabled = readonly;
        poeBox.querySelectorAll('.filter-physlab-poe-note, .filter-physlab-poe-result').forEach((node) => node.remove());
        updateButtons();
    }

    const stageBox = frame.querySelector('.filter-physlab-stage');
    const canvas = stageBox.querySelector('canvas');
    const controlsHost = frame.querySelector('[data-region="controls"]');
    const controls = el('div', 'filter-physlab-controls');
    const changeListeners = [];
    const emitChange = () => changeListeners.forEach((fn) => fn());
    const controlMap = {};
    sim.params.forEach((def) => {
        const control = paramControl(def, p[def.id], str);
        controlMap[def.id] = {def, input: control.input, row: control.row};
        control.input.addEventListener(def.type === 'text' || def.type === 'range' ? 'input' : 'change', () => {
            p = paramValues(sim.params, {...p, [def.id]: control.read()});
            reset();
            emitChange();
        });
        controls.appendChild(control.row);
    });
    if (sim.params.length) {
        controlsHost.replaceChildren(controls);
    }

    const {runButton, stepButton} = buildButtons(frame.querySelector('[data-region="buttons"]'), {
        sim,
        dynamic,
        readonly,
        str,
        onToggleRun: () => {
            if (running) {
                running = false;
                updateButtons();
            } else {
                if (sim.done && sim.done(state, p)) {
                    reset();
                }
                running = true;
                lastFrame = 0;
                updateButtons();
                window.requestAnimationFrame(tick);
            }
        },
        onStep: () => {
            running = false;
            advance(1 / 30);
            render();
            updateButtons();
        },
        onReset: reset,
        onSpeed: (val) => {
            speed = val;
        },
        onAction: (action) => {
            const result = action.run(state, p, rng, performance.now() / 1000);
            state = result.state;
            if (result.row) {
                rows.push(result.row);
                notify(element, 'table', {preset: presetId, rows: rows.map((row) => ({...row}))});
                renderTable();
            }
            render();
        },
    });

    const status = frame.querySelector('.filter-physlab-status');
    const readoutValues = {};
    sim.readouts.forEach((r) => {
        readoutValues[r.id] = frame.querySelector(`[data-readout="${r.id}"]`);
    });

    const {container: graphsContainer, canvases: graphCanvases} = buildGraphs(sim.graphs, str, {
        filename: presetId || run.module,
        isDark: head.isDark,
        onHover: (idx) => renderGraph(idx),
    });
    if (graphsContainer) {
        frame.querySelector('[data-region="graphs"]').replaceChildren(graphsContainer);
    }

    const tableBox = frame.querySelector('.filter-physlab-tablebox');
    bindShortcuts(frame, head, {run: runButton, step: stepButton, canReset: dynamic && !sim.realtime, reset});

    /**
     * The current values, and a graph point when it is due.
     *
     * @returns {Object}
     */
    function currentValues() {
        return sim.values(state, p);
    }

    /**
     * Advance the simulation by some simulated seconds.
     *
     * @param {number} seconds
     */
    function advance(seconds) {
        const dt = sim.dt || 0.002;
        const steps = Math.min(Math.round(seconds / dt), 200000);
        const now = performance.now() / 1000;
        for (let i = 0; i < steps; i++) {
            if (sim.done && sim.done(state, p)) {
                running = false;
                break;
            }
            state = sim.step(state, p, dt, now);
            if (state.t >= nextSample) {
                samples.push(currentValues());
                nextSample = state.t + SAMPLE;
            }
        }
        if (sim.done && sim.done(state, p)) {
            running = false;
            samples.push(currentValues());
            observed();
        }
    }

    /**
     * After the experiment of a poe exercise: compare with the prediction and explain.
     */
    function observed() {
        if (!poe || prediction === null || poeBox.querySelector('.filter-physlab-poe-result')) {
            return;
        }
        renderPoeResult(poeBox, poe, preset, prediction, element.dataset.explain !== '0', str);
        notify(element, 'observed', {preset: preset.id, prediction});
    }

    /**
     * Animation frame: advance by the elapsed time times the speed (realtime tools always at speed 1).
     *
     * @param {number} timestamp
     */
    function tick(timestamp) {
        if (!running || !element.isConnected) {
            running = false;
            return;
        }
        const elapsed = lastFrame ? Math.min((timestamp - lastFrame) / 1000, 0.1) : 0;
        lastFrame = timestamp;
        if (sim.realtime) {
            state = sim.step(state, p, elapsed, performance.now() / 1000);
        } else {
            advance(elapsed * speed);
        }
        render();
        updateButtons();
        if (running || sim.realtime) {
            running = true;
            window.requestAnimationFrame(tick);
        }
    }

    /**
     * Back to the first state with the current parameters.
     */
    function reset() {
        running = false;
        rng = createRng(seed);
        state = sim.init(p, rng);
        samples = dynamic ? [currentValues()] : [];
        nextSample = SAMPLE;
        render();
        updateButtons();
        if (sim.realtime) {
            running = true;
            window.requestAnimationFrame(tick);
        }
    }

    /**
     * Enable the buttons for the state of the run and the prediction.
     */
    function updateButtons() {
        if (!runButton) {
            return;
        }
        const blocked = poe !== null && prediction === null;
        runButton.disabled = blocked;
        stepButton.disabled = blocked;
        runButton.textContent = str(running ? 'pause' : 'run');
    }

    /**
     * Draw one graph canvas (used both by render() and interactive crosshair hover).
     *
     * @param {number} i
     */
    function renderGraph(i) {
        const g = (sim.graphs || [])[i];
        if (!g) {
            return;
        }
        const dark = head.isDark();
        applyTheme(dark);
        const target = fitCanvas(graphCanvases[i].canvas, 170);
        const axis = (id) => `${str(`q_${id}`)}${unitOf(sim, id, p) ? ` (${unitOf(sim, id, p)})` : ''}`;
        drawGraph(target.ctx, target.width, target.height, {
            xLabel: axis(g.x),
            xMax: g.x === 't' ? sim.xMax : undefined,
            yZero: g.zero !== false,
            dark,
            cursorX: graphCanvases[i].cursorX,
            series: graphSeries(g, samples, rows, axis, str),
        });
    }

    /**
     * Draw the scene, the readouts, the status and the graphs.
     */
    function render() {
        const dark = head.isDark();
        applyTheme(dark);
        const values = currentValues();
        if (poe && !poeBox.querySelector('.filter-physlab-poe-result')) {
            (sim.secret || []).forEach((id) => {
                values[id] = NaN;
            });
        }
        const sceneHeight = stageBox.clientWidth > 0 && stageBox.clientWidth < 460 ? 220 : 300;
        const scene = fitCanvas(canvas, sceneHeight);
        scene.ctx.clearRect(0, 0, scene.width, scene.height);
        const view = makeView(scene.width, scene.height, sim.world(p));
        sim.draw(scene.ctx, view, state, p, values);
        sim.readouts.forEach((r) => {
            readoutValues[r.id].textContent = `${shownNumber(values[r.id], 3, r.whole)} ${unitOf(sim, r.id, p)}`.trim();
        });
        const key = sim.status ? sim.status(state, p) : null;
        status.textContent = key ? str(key) : '';
        (sim.graphs || []).forEach((g, i) => renderGraph(i));
    }

    /**
     * Draw the table of measurements with its summary.
     */
    function renderTable() {
        renderMeasurementTable(tableBox, {
            columns: tableColumns(sim, p),
            rows,
            summary: sim.table.summary || null,
            p,
            readonly,
            filename: presetId || run.module,
            shownNumber,
            str,
            onDeleteRow: (idx) => {
                rows.splice(idx, 1);
                notify(element, 'table', {preset: presetId, rows: rows.map((r) => ({...r}))});
                renderTable();
                render();
            },
            onClear: () => {
                rows = [];
                notify(element, 'table', {preset: presetId, rows: []});
                renderTable();
                render();
            },
        });
    }

    if (tableBox) {
        renderTable();
    }
    reset();
    const saved = savedPrediction(element, poe);
    if (saved !== null) {
        lockPrediction(saved);
    }
    const stopResize = watchResize(frame, stageBox, render, () => {
        running = false;
        head.cleanup();
    });
    const destroy = () => {
        running = false;
        head.cleanup();
        stopResize();
    };

    const getState = () => JSON.stringify({module: run.module, sim: run.simId, preset: presetId, params: p, rows, prediction});
    const setState = (json) => {
        try {
            const data = JSON.parse(json);
            if (data && data.params) {
                p = paramValues(sim.params, data.params);
                Object.values(controlMap).forEach(({def, input, row}) => {
                    if (def.type === 'check') {
                        input.checked = Boolean(p[def.id]);
                    } else {
                        input.value = String(p[def.id]);
                        const v = row.querySelector('.filter-physlab-control-value');
                        if (v) {
                            const whole = Number.isInteger(def.step) && Number.isInteger(def.min);
                            v.textContent = `${shownNumber(p[def.id], 3, whole)} ${def.unit || ''}`.trim();
                        }
                    }
                });
            }
            if (data && Array.isArray(data.rows)) {
                rows = data.rows.slice(0, 200);
                if (tableBox) {
                    renderTable();
                }
            }
            if (data && poe && data.prediction !== prediction) {
                unlockPrediction();
                if (Number.isInteger(data.prediction) && data.prediction >= 1 && data.prediction <= poe.options) {
                    lockPrediction(data.prediction);
                }
            }
            reset();
        } catch {
            // Ignore malformed state payloads.
        }
    };
    const onChange = (fn) => {
        changeListeners.push(fn);
        element.addEventListener('physlab:table', fn);
        element.addEventListener('physlab:prediction', fn);
    };
    return {root: frame, getState, setState, onChange, destroy};
};
