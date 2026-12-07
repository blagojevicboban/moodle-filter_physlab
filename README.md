# PhysLab filter for Moodle (filter_physlab)

PhysLab turns an embedded exercise into a physics simulation or a virtual laboratory exercise in the browser. It follows
the Physics curriculum for the first and second grade of Serbian secondary schools (Prosvetni glasnik 12/2024):
mechanics, heat, electricity, electromagnetism, oscillations and waves, optics, the microworld and astronomy, with the
eight laboratory exercises of the curriculum.

PhysLab is a family of three plugins: `filter_physlab` (this one: the simulations), `tiny_physlab` (a TinyMCE button
that inserts exercises) and `qtype_physlab` (quiz questions graded on the server).

**Status: 0.1.0 alpha (phase 0).** The engine and the scenario format; no simulation module yet. An embedded exercise
shows its title, grade and topic and says that its module comes in a later version.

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
<div class="physlab-embed" data-physlab="1" data-config='{"schema":"physlab-v1","module":"oscillations","mode":"lab"}'></div>
<div class="physlab-embed" data-physlab="1" data-preset="lab-pendulum-g"></div>
```

## Development

```sh
node --import ./tests/register.mjs --test tests/unit/*.test.mjs
node --import ./tests/register.mjs tests/fixtures/make-vectors.mjs   # after a change to the engine
```

The second command writes the shared vectors again; copy them to `qtype_physlab/tests/fixtures` as well.

## License

GNU GPL v3 or later.
