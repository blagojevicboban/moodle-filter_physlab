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
 * The shared vectors (tests/fixtures) still match the engine: qtype_physlab tests its PHP copy against them.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {noiseVectors, unitVectors, fitVectors, labVectors} from '../fixtures/make-vectors.mjs';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../fixtures');
const load = (name) => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
// Round trip through JSON, as the files were written.
const json = (data) => JSON.parse(JSON.stringify(data));

test('noise vectors are up to date', () => {
    assert.deepEqual(json(noiseVectors()), load('noise-vectors.json'));
});

test('unit vectors are up to date', () => {
    assert.deepEqual(json(unitVectors()), load('units-vectors.json'));
});

test('lab vectors are up to date', () => {
    assert.deepEqual(json(labVectors()), load('lab-vectors.json'));
});

test('fit vectors are up to date', () => {
    assert.deepEqual(json(fitVectors()), load('fit-vectors.json'));
});
