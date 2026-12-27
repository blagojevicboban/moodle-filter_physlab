<?php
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
 * Privacy provider tests for filter_physlab.
 *
 * @package    filter_physlab
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

namespace filter_physlab;

use core_privacy\local\metadata\collection;
use filter_physlab\privacy\provider;

/**
 * Tests for the filter_physlab privacy provider.
 *
 * @package    filter_physlab
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \filter_physlab\privacy\provider
 */
final class privacy_provider_test extends \advanced_testcase {
    /**
     * The provider declares metadata for filter_physlab_work and filter_physlab_live.
     */
    public function test_get_metadata(): void {
        $collection = new collection('filter_physlab');
        $collection = provider::get_metadata($collection);
        $items = $collection->get_collection();
        $this->assertCount(2, $items);
        $names = array_map(static fn($i) => $i->get_name(), $items);
        $this->assertContains('filter_physlab_work', $names);
        $this->assertContains('filter_physlab_live', $names);
    }
}
