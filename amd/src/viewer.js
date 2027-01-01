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
 * Thin entry point for PhysLab: loads the viewer bundle only when a PhysLab embed is present on the page.
 *
 * @module     filter_physlab/viewer
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/**
 * Show every embedded exercise of the page that is not shown yet.
 *
 * @param {Object|null} [work] class view / follow the teacher capabilities for this page
 * @param {Object|null} [tutor] Lab Tutor config (local_labtutor), null when off
 */
export const init = (work = null, tutor = null) => {
    if (!document.querySelector('[data-physlab]:not([data-physlab-ready])')) {
        return;
    }
    import('filter_physlab/viewer-lazy').then((mod) => {
        mod.init(work, tutor);
        return null;
    }).catch(() => null);
};
