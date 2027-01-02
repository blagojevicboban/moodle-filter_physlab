# PhysLab filter for Moodle (filter_physlab)

**Website:** [PhysLab on CodeLab Edu](https://codelabedu.com/physics-lab-simulations-moodle) · [playground](https://codelabedu.com/play-physlab) · [free question packs](https://codelabedu.com/packs)

PhysLab turns an embedded exercise into a physics simulation or a virtual laboratory exercise in the browser. It follows
the Physics curriculum for the first and second grade of Serbian secondary schools (Prosvetni glasnik 12/2024):
mechanics, heat, electricity, electromagnetism, oscillations and waves, optics, the microworld and astronomy, with the
eight laboratory exercises of the curriculum.

PhysLab is a family of four plugins: `filter_physlab` (this one: the simulations), `tiny_physlab` (a TinyMCE button
that inserts exercises), `qtype_physlab` (quiz questions graded on the server) and `assignsubmission_physlab`
(assignment submissions with interactive lab reports).

**Status: 1.0.0 stable.** Grade 1: units and measurement, kinematics, dynamics, energy and gravitation,
fluids, heat and electrostatics, with live graphs, the predict-observe-explain step and the five laboratory exercises of
the first grade. Grade 2: electromagnetism, oscillations, waves and sound, optics (refraction, mirrors, lenses), photons and atoms,
radioactive decay and shielding, and astronomy (Kepler's laws, the Solar System in a model, Hubble's law), with all
three laboratory exercises II-1, II-2 and II-3, plus 4 curriculum project exercises across grades 1 and 2, dark mode,
fullscreen, Class view / Follow the teacher, and optional `local_labtutor` AI tutor integration.

An exercise has a scene, controls for its parameters, run, pause, step and reset with a speed, readouts, live graphs
(x-t, v-t, a-t, energies, T-Q) and, in the laboratory exercises, a table of measurements with mean, standard deviation
and standard error, or a graph of the measurements with a fitted line and its slope, that can be copied into a
spreadsheet. In a `poe` exercise the student chooses and locks a prediction
before the experiment can run; after it the right answer and the explanation are shown.

Ready exercises (`data-preset`):

| Module | Presets |
| --- | --- |
| `measure` | `units-convert`, `measure-ruler`, `measure-stopwatch`, `vector-add` |
| `kinematics` | `uniform-motion`, `accelerated-motion`, `braking`, `relative-velocity` |
| `dynamics` | `newton-second` (poe), `friction-horizontal`, `inclined-plane`, `forces-diagram`, `newton-third` (poe), `lift-weight`, `weightlessness` (poe) |
| `energy` | `energy-pendulum`, `loop-the-loop` (poe), `lever`, `inclined-plane-machine`, `lab-energy-pendulum` (exercise I-2) |
| `gravity` | `newton-tube` (poe), `projectile`, `gravitation`, `lab-reaction-time` (exercise I-1) |
| `fluids` | `atmospheric-pressure`, `buoyancy`, `archimedes` (poe), `capillarity` |
| `thermal` | `temperature-scales`, `thermal-expansion` (poe), `water-anomaly` (poe), `calorimeter`, `phase-changes`, `house-insulation`, `greenhouse-effect`, `first-law`, `heat-engine`, `project-led-lamp`, `project-house-insulation`, `lab-salt-freezing` (exercise I-3), `lab-mixing-water` (exercise I-4) |
| `electrostatics` | `coulomb-law`, `field-lines`, `potential-voltage`, `faraday-cage` (poe), `electroscope`, `lightning-rod`, `lab-ohm` (exercise I-5) |
| `magnetism` | `magnet-field`, `oersted`, `electromagnet`, `charged-particle`, `electric-motor`, `motor-commutator` (poe), `faraday-induction`, `induction-speed` (poe), `ac-generator`, `dc-generator`, `transformer`, `power-transmission`, `project-war-of-currents`, `lab-tangent-galvanometer` (exercise II-1) |
| `oscillations` | `spring-oscillator`, `spring-period` (poe), `pendulum-period` (poe), `resonance`, `lab-g-pendulum` (exercise II-2) |
| `waves` | `wave-types`, `sound-tone` (plays the tone with Web Audio), `doppler`, `noise-level` |
| `optics` | `refraction`, `total-reflection`, `plane-mirror`, `curved-mirror`, `thin-lens`, `magnifying-glass`, `lab-laser-divergence` (exercise II-3) |
| `quantum` | `photoelectric-effect`, `hydrogen-spectrum` |
| `nuclear` | `half-life`, `half-life-prediction` (poe), `radiation-shielding`, `alpha-paper`, `project-nuclear-safety` |
| `astro` | `kepler-laws`, `solar-system-model`, `hubble-law` |

Code:

- `amd/src/viewer.js`: finds the embeds and builds their workspaces; `amd/src/workspace.js`: the workspace;
  `amd/src/presets.js`: the presets and how a scenario is expanded into a simulation.
- `amd/src/modules/*.js`: the simulations of each module (pure functions: parameters, initial state, step, values,
  drawing), tested in Node.
- `amd/src/ui/draw.js`, `amd/src/ui/graph.js`: drawing the scene and the graphs on a canvas.
- `amd/src/schema.js`: the `physlab-v1` scenario format and its validation; the 15 modules by grade and topic.
- `amd/src/engine/integrator.js`: fixed-step Euler, fourth-order Runge-Kutta and velocity Verlet, so a simulation gives
  the same numbers on every computer.
- `amd/src/engine/units.js`: quantities as students type them (`72 km/h`, `9,81 m/s²`, `1,6·10^-19 C`,
  `4,2 kJ/(kg·K)`, `25 °C`), SI values, conversion and significant figures.
- `amd/src/engine/noise.js`: seeded measurement noise (mulberry32, FNV-1a seeds) and instrument readings.
- `amd/src/engine/fit.js`: mean, standard deviation, standard error and straight-line fits with their errors.
- `amd/src/engine/vector.js`: plane vectors.

`qtype_physlab` has PHP copies of the noise, units and fit code. Both sides are tested against the same vectors in
`tests/fixtures`, so the server can rebuild the measurements a student saw.

## Embedding

```html
<div class="physlab-embed" data-physlab="1" data-preset="inclined-plane"></div>
<div class="physlab-embed" data-physlab="1" data-config='{"schema":"physlab-v1","module":"dynamics","preset":"inclined-plane","params":{"angle":35,"mu":0.3},"seed":42}'></div>
<div class="physlab-embed" data-physlab="1" data-config='{"schema":"physlab-v1","module":"kinematics","sim":"cart","mode":"sandbox"}'></div>
```

`params` override the parameters of the preset (values out of range are clamped), `sim` chooses a simulation of the
module without a preset, and a fixed `seed` gives every student the same measurements.

## Development

```sh
node --import ./tests/register.mjs --test tests/unit/*.test.mjs
node --import ./tests/register.mjs tests/fixtures/make-vectors.mjs   # after a change to the engine
```

The second command writes the shared vectors again; copy them to `qtype_physlab/tests/fixtures` as well.

## Support the project

This plugin is free and open source, and every feature in it stays free. If it is useful in your teaching, you can support its development:

- [Sponsor on GitHub](https://github.com/sponsors/blagojevicboban)
- [Donate via PayPal](https://paypal.me/blagojevicboban)

A donation is voluntary. It does not unlock features or buy support. Bug reports and ideas are just as welcome in the issue tracker of this repository.

## License

GNU GPL v3 or later.
