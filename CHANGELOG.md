# Changelog

## 1.1.0 (2027010200), 2027-01-02

- Six new Grade 2 simulations and presets (94 exercises in total): X-ray tube (Duane-Hunt law), laser and stimulated emission, mass defect and nuclear binding energy, prism dispersion of white light, human eye and corrective lenses, and Hertzsprung-Russell diagram.
- Interactive crosshair and coordinate readout tooltip on all live and laboratory graphs.
- Print worksheet layout (`@media print` + Print button) and PNG export for every graph.
- Clean teardown of `fullscreenchange` listeners and `ResizeObserver` when a workspace leaves the DOM.
- Behat smoke test for embedded exercises.

## 1.0.0 (2027010100), 2027-01-01

- Optional Lab Tutor: with the plugin `local_labtutor` installed and switched on, a tutor character beside an exercise gives three levels of hints, never the solution. Without that plugin nothing changes.
- Graduated from beta to `MATURITY_STABLE` (1.0.0).

## 0.9.1 - 2026-12-28

- Fixed: Class view now lists the students who have not started.
- Fixed: in a course with separate groups the teacher gets the newest copies of their own groups, also when other groups have many copies.

## 0.9.0 - 2026-12-27

- Faster pages: a page without PhysLab loads only a tiny entry point, and an exercise loads only its own physics module instead of all 15.
- Class view: the teacher sees the measurements and predictions of the students in a course. Follow the teacher: the teacher broadcasts the exercise and the students can follow it. New tables filter_physlab_work and filter_physlab_live, three capabilities, a cleanup task, and the Privacy API for both tables.
- Dark theme for the interface, the scenes and the graphs, and a fullscreen button.
- Table of measurements: delete one row, export as CSV; the attribute data-readonly="1" locks the table and the prediction.
- Three project exercises: house insulation, the war of the currents, nuclear safety. 88 exercises in all.
- Layout for narrow screens, keyboard shortcuts (Space, dot, R, Esc) and labels of the canvases for screen readers.
- Maturity: beta.

## 0.8.1 - 2026-12-20

- Faster pages on the whole site: the internal modules are no longer part of the JavaScript that Moodle loads on every page (first.js). They are loaded only on pages that use the plugin.

## 0.8.0

- 0.8.0, project exercise `project-led-lamp` (thermal module, simulation `lamps`): four lamps that give the same light (incandescent, halogen, compact fluorescent, LED), their power, efficacy, electricity per year, number of lamps bought and total cost over the years, with bars to compare; hours per day, price of electricity and years can be changed. 85 presets in all.

## 0.7.0

- 0.7.0, thermodynamics: the exercise `first-law` (one mole of monatomic gas through an isothermal, isobaric, isochoric or adiabatic process, with the p-V graph and the readouts of the heat Q, the work W and the change of internal energy; Q = ΔU + W holds in every process) and the exercise `heat-engine` (a heat engine between two reservoirs, the Carnot limit and the losses to friction), 84 presets in all.

## 0.6.0

- 0.6.0, phase 5b, grade 2 optics, the microworld and astronomy: the modules `optics` (refraction with total
  reflection, plane and curved mirrors and thin lenses with ray diagrams, and laboratory exercise II-3, the divergence
  of a laser beam: each seed hides its own angle from 0.8 to 1.4 mrad, the slope of the spot diameter against the
  distance gives it), `quantum` (the photoelectric effect with four metals, the levels of the hydrogen atom with the
  line in the visible spectrum), `nuclear` (decay of 200 nuclei with the half-life, a predict-observe-explain exercise,
  shielding of alpha, beta and gamma radiation by paper, aluminium and lead) and `astro` (an elliptical orbit with the
  area swept in equal times, the Solar System in a model of any size of the Sun, Hubble's law with the red shift) with
  16 presets (82 in all). The test vectors of the laboratory exercises (`lab-vectors.json`) include II-3.

## 0.5.0

- 0.5.0, phase 5a, grade 2 electromagnetism, oscillations and waves: the modules `magnetism` (the field of a magnet, a
  wire and a coil shown by compasses with Oersted's experiment, the electromagnet, a charged particle in a magnetic
  field, the electric motor with and without a commutator, Faraday's law with a magnet through a coil, the generator of
  alternating and direct current, the transformer, transmission of power over a line), `oscillations` (a body on a
  spring with its energy, the pendulum, forced oscillations and resonance) and `waves` (transverse and longitudinal
  waves, a tone generator played with Web Audio, the Doppler effect, the level of noise in decibels) with 22 presets
  (66 in all), among them laboratory exercises II-1 (the horizontal field of the Earth with a tangent galvanometer;
  each seed hides its own field from 19 to 24 µT) and II-2 (g from the period of a pendulum, T² against L). Sliders of
  whole steps, and readouts and columns marked `whole`, show whole numbers (5 turns, not 5.00).

- 0.4.0, for qtype_physlab: an embed by preset may carry `data-seed` (the attempt's seed of the noise and the hidden
  values), `data-rows` (saved measurements), `data-prediction` (a locked prediction) and `data-explain="0"` (no
  explanation after a poe exercise). The workspace sends the bubbling events `physlab:table`, `physlab:prediction` and
  `physlab:observed`. Test vectors of the five laboratory exercises (`lab-vectors.json`) for the PHP checks.

- 0.3.1: numbers in readouts, sliders, tables and graph axes use the decimal separator of the language (6,08 in
  Serbian); exponents without a plus sign (2.5·10^6). A thrown ball has height 0 when it lands, not 3.55·10^-15 m.

- Phase 2, grade 1 heat and electricity: the modules `fluids` (barometer, buoyancy, capillarity), `thermal` (temperature
  scales, the ring and the ball, the anomaly of water, the calorimeter, melting and boiling, insulating a house, the
  greenhouse effect) and `electrostatics` (Coulomb's law, field lines and equipotentials, voltage between plates, the
  Faraday cage, the electroscope, the lightning rod) with 20 presets, among them the laboratory exercises I-3 (salt and
  the freezing point), I-4 (mixing hot and cold water) and I-5 (an unknown resistance from Ohm's law, with its own
  meters, without ElectroLab). Graphs of the table of measurements with a fitted line (`from: 'table'`, `fit`), graphs
  whose axis does not start at zero, units of graphs from the columns of the table.
- Phase 1, grade 1 mechanics: the modules `measure`, `kinematics`, `dynamics`, `energy` and `gravity` with 24 presets,
  among them the laboratory exercises I-1 (reaction time) and I-2 (conservation of energy with a pendulum). The
  workspace: scene, parameters, run, pause, step, reset and speed, readouts, live graphs, a table of measurements with
  mean, standard deviation and standard error, hints, and the predict-observe-explain step. The scenario field `sim`.
- Phase 0: the plugin skeleton, CI, the `physlab-v1` scenario format with its validation, and the engine: fixed-step
  integrators (Euler, RK4, velocity Verlet), quantities with units, seeded measurement noise, straight-line fits and
  plane vectors. Shared test vectors for the PHP copy in qtype_physlab. English and Serbian (Latin and Cyrillic) strings.
