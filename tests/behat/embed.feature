@filter @filter_physlab
Feature: Render embedded PhysLab exercises on a page
  As a teacher
  In order to provide interactive physics simulations inside course content
  I need the PhysLab filter to turn embedded blocks into live workspaces

  Background:
    Given the following "courses" exist:
      | fullname | shortname |
      | Course 1 | C1        |
    And the following "activities" exist:
      | activity | name        | course | idnumber | content                                                                            |
      | page     | Motion lab  | C1     | page1    | <div class="physlab-embed" data-physlab="1" data-preset="uniform-motion"></div>    |
    And the "physlab" filter is "on"

  @javascript
  Scenario: A PhysLab preset renders on a page
    When I am on the "page1" "page activity" page logged in as admin
    Then ".filter-physlab-workspace" "css_element" should exist
    And ".filter-physlab-stage canvas" "css_element" should exist
