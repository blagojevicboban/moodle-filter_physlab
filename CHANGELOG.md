# Changelog

## Unreleased

- Phase 1, grade 1 mechanics: the modules `measure`, `kinematics`, `dynamics`, `energy` and `gravity` with 24 presets,
  among them the laboratory exercises I-1 (reaction time) and I-2 (conservation of energy with a pendulum). The
  workspace: scene, parameters, run, pause, step, reset and speed, readouts, live graphs, a table of measurements with
  mean, standard deviation and standard error, hints, and the predict-observe-explain step. The scenario field `sim`.
- Phase 0: the plugin skeleton, CI, the `physlab-v1` scenario format with its validation, and the engine: fixed-step
  integrators (Euler, RK4, velocity Verlet), quantities with units, seeded measurement noise, straight-line fits and
  plane vectors. Shared test vectors for the PHP copy in qtype_physlab. English and Serbian (Latin and Cyrillic) strings.
