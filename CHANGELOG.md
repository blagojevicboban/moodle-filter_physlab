# Changelog

## Unreleased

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
