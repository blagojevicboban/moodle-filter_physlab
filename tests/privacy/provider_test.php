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

namespace filter_physlab\privacy;

use context_course;
use core_privacy\local\metadata\collection;
use core_privacy\local\request\approved_contextlist;
use core_privacy\local\request\approved_userlist;
use core_privacy\local\request\userlist;
use core_privacy\local\request\writer;
use core_privacy\tests\provider_testcase;

/**
 * Privacy API tests for filter_physlab.
 *
 * @package    filter_physlab
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \filter_physlab\privacy\provider
 */
final class provider_test extends provider_testcase {
    /**
     * Metadata declares both filter_physlab_work and filter_physlab_live tables.
     */
    public function test_get_metadata(): void {
        $collection = new collection('filter_physlab');
        $result = provider::get_metadata($collection);
        $names = array_map(fn($item) => $item->get_name(), $result->get_collection());
        $this->assertSame(['filter_physlab_work', 'filter_physlab_live'], $names);
    }

    /**
     * Context lookup, export and deletion cover both work copies and live broadcasts.
     */
    public function test_export_and_delete_user_data(): void {
        global $DB;
        $this->resetAfterTest();

        $course = $this->getDataGenerator()->create_course();
        $context = context_course::instance($course->id);
        $student = $this->getDataGenerator()->create_user();
        $other = $this->getDataGenerator()->create_user();

        $DB->insert_record('filter_physlab_work', (object) [
            'contextid' => $context->id,
            'workkey' => 'ex1',
            'userid' => $student->id,
            'state' => '{"schema":"physlab-v1"}',
            'timemodified' => time(),
        ]);
        $DB->insert_record('filter_physlab_work', (object) [
            'contextid' => $context->id,
            'workkey' => 'ex1',
            'userid' => $other->id,
            'state' => '{"schema":"physlab-v1"}',
            'timemodified' => time(),
        ]);
        $DB->insert_record('filter_physlab_live', (object) [
            'contextid' => $context->id,
            'workkey' => 'ex1',
            'userid' => $student->id,
            'state' => '{"schema":"physlab-v1"}',
            'extra' => '',
            'seq' => 1,
            'followminute' => 0,
            'followcount' => 0,
            'followers' => 0,
            'timemodified' => time(),
        ]);

        $contextlist = provider::get_contexts_for_userid($student->id);
        $this->assertEquals([$context->id], $contextlist->get_contextids());

        $userlist = new userlist($context, 'filter_physlab');
        provider::get_users_in_context($userlist);
        $this->assertEqualsCanonicalizing([$student->id, $other->id], $userlist->get_userids());

        $approved = new approved_contextlist($student, 'filter_physlab', [$context->id]);
        provider::export_user_data($approved);
        $exported = writer::with_context($context)->get_data([get_string('privacy:path', 'filter_physlab')]);
        $this->assertCount(1, $exported->copies);

        provider::delete_data_for_user($approved);
        $this->assertSame(0, $DB->count_records('filter_physlab_work', ['userid' => $student->id]));
        $this->assertSame(0, $DB->count_records('filter_physlab_live', ['userid' => $student->id]));
        $this->assertSame(1, $DB->count_records('filter_physlab_work', ['userid' => $other->id]));

        $approvedusers = new approved_userlist($context, 'filter_physlab', [$other->id]);
        provider::delete_data_for_users($approvedusers);
        $this->assertSame(0, $DB->count_records('filter_physlab_work', ['contextid' => $context->id]));
    }

    /**
     * Deleting all data in a context removes records from both tables.
     */
    public function test_delete_data_for_all_users_in_context(): void {
        global $DB;
        $this->resetAfterTest();

        $course = $this->getDataGenerator()->create_course();
        $context = context_course::instance($course->id);
        $user = $this->getDataGenerator()->create_user();

        $DB->insert_record('filter_physlab_work', (object) [
            'contextid' => $context->id,
            'workkey' => 'ex2',
            'userid' => $user->id,
            'state' => '{"schema":"physlab-v1"}',
            'timemodified' => time(),
        ]);
        provider::delete_data_for_all_users_in_context($context);
        $this->assertSame(0, $DB->count_records('filter_physlab_work', ['contextid' => $context->id]));
    }
}
