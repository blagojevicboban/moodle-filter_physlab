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
 * Tests of the ready exercises: every preset runs, and every string it needs is in all three languages.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {PRESETS, MODULE_SIMS, expand, expandAsync, loadAllModules, presetById} from '../../amd/src/presets-lazy.js';
import {stringKeys} from '../../amd/src/workspace-lazy.js';
import {validate, MODULES} from '../../amd/src/schema-lazy.js';
import {paramValues} from '../../amd/src/modules/common-lazy.js';
import {createRng} from '../../amd/src/engine/noise-lazy.js';
import {makeView} from '../../amd/src/ui/draw-lazy.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');

/**
 * The string keys of a language file.
 *
 * @param {string} lang
 * @returns {Set<string>}
 */
const langKeys = (lang) => {
    const source = fs.readFileSync(path.join(root, `lang/${lang}/filter_physlab.php`), 'utf8');
    return new Set([...source.matchAll(/^\$string\['([^']+)'\]/gm)].map((m) => m[1]));
};

/** A canvas context that accepts every call. */
const fakeCtx = () => new Proxy({}, {get: (target, key) => (key in target ? target[key] : () => undefined),
    set: (target, key, value) => {
        target[key] = value;
        return true;
    }});

test('presets are unique, valid and cover every simulation', async() => {
    await loadAllModules();
    assert.ok(PRESETS.length >= 20);
    assert.equal(new Set(PRESETS.map((p) => p.id)).size, PRESETS.length);
    const used = new Set(PRESETS.map((p) => `${p.module}/${p.sim}`));
    Object.entries(MODULE_SIMS).forEach(([module, sims]) => {
        assert.ok(MODULES.includes(module));
        Object.keys(sims).forEach((sim) => assert.ok(used.has(`${module}/${sim}`), `${module}/${sim} has no preset`));
    });
    PRESETS.forEach((preset) => {
        const config = {schema: 'physlab-v1', module: preset.module, preset: preset.id, mode: preset.mode};
        assert.deepEqual(validate(config), {ok: true, errors: []}, preset.id);
        const run = expand(config);
        assert.ok(run, preset.id);
        const ids = run.sim.params.map((d) => d.id);
        Object.keys(preset.params || {}).forEach((k) => assert.ok(ids.includes(k), `${preset.id}: ${k}`));
        if (preset.poe) {
            assert.equal(preset.mode, 'poe');
            assert.ok(preset.poe.answer >= 1 && preset.poe.answer <= preset.poe.options);
            assert.equal(typeof run.sim.step, 'function', `${preset.id}: a poe exercise needs a run`);
        }
    });
});

test('every preset initialises, runs and draws without errors', () => {
    PRESETS.forEach((preset) => {
        const run = expand({schema: 'physlab-v1', module: preset.module, preset: preset.id});
        const {sim} = run;
        const p = paramValues(sim.params, run.params);
        const rng = createRng(1);
        let s = sim.init(p, rng);
        for (let i = 0; i < 500 && sim.step && !(sim.done && sim.done(s, p)); i++) {
            s = sim.step(s, p, sim.dt || 0.002, i * 0.002);
        }
        (sim.actions || []).forEach((a) => {
            s = a.run(s, p, rng, 0).state;
        });
        const values = sim.values(s, p);
        sim.readouts.forEach((r) => assert.equal(typeof values[r.id], 'number', `${preset.id}: ${r.id}`));
        (sim.graphs || []).forEach((g) => [g.x, ...g.y].forEach((id) => {
            if (g.from === 'table') {
                // Graphs of measurements plot the columns of the table.
                assert.ok(sim.table.columns.some((c) => c.id === id), `${preset.id}: table graph ${id}`);
            } else {
                assert.equal(typeof values[id], 'number', `${preset.id}: graph ${id}`);
            }
        }));
        const view = makeView(600, 300, sim.world(p));
        assert.doesNotThrow(() => sim.draw(fakeCtx(), view, s, p, values), preset.id);
    });
});

test('expand: preset settings under the scenario, unknown and foreign presets refused', async() => {
    const run = await expandAsync({schema: 'physlab-v1', module: 'kinematics', preset: 'braking', params: {v0: 10}});
    assert.deepEqual(run.params, {v0: 10, a: -4, stop: true});
    assert.equal(run.mode, 'sandbox');
    assert.equal(await expandAsync({schema: 'physlab-v1', module: 'energy', preset: 'braking'}), null);
    assert.equal(await expandAsync({schema: 'physlab-v1', module: 'kinematics', preset: 'nothing'}), null);
    assert.equal(await expandAsync({schema: 'physlab-v1', module: 'kinematics', sim: 'nothing'}), null);
    assert.equal(await expandAsync({schema: 'physlab-v1', module: 'nothing'}), null);
    assert.equal((await expandAsync({schema: 'physlab-v1', module: 'dynamics'})).simId, 'slope');
    assert.equal(presetById('lab-reaction-time').mode, 'lab');
});

test('every string an exercise needs is in en, sr_lt and sr_cr', () => {
    const langs = ['en', 'sr_lt', 'sr_cr'].map((l) => [l, langKeys(l)]);
    const needed = new Set();
    PRESETS.forEach((preset) => {
        stringKeys(expand({schema: 'physlab-v1', module: preset.module, preset: preset.id})).forEach((k) => needed.add(k));
    });
    Object.entries(MODULE_SIMS).forEach(([module, sims]) => Object.keys(sims).forEach((sim) => {
        stringKeys(expand({schema: 'physlab-v1', module, sim})).forEach((k) => needed.add(k));
    }));
    langs.forEach(([lang, keys]) => {
        const missing = [...needed].filter((k) => !keys.has(k));
        assert.deepEqual(missing, [], `missing in ${lang}`);
    });
    // The three files have the same keys.
    assert.deepEqual([...langs[1][1]].sort(), [...langs[0][1]].sort());
    assert.deepEqual([...langs[2][1]].sort(), [...langs[0][1]].sort());
});
