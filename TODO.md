# PhysLab — plan i predlozi

Ceo plan: `docs/physlab-plan/physlab-plan.md` (program Fizike, *Prosvetni glasnik* 12/2024, I i II razred) i `docs/moodle-physlab/PLAN-01-analiza-i-unapredjenja.md`.

- [x] **P0** — osnova sva 3 plugina, CI, šema `physlab-v1`, engine (`integrator`, `units`, `noise`, `fit`, `vector`)
  sa Node testovima i PHP kopijom u `qtype_physlab` (zajednički vektori u `tests/fixtures`).
- [x] **P1** — I razred, mehanika: `measure`, `kinematics`, `dynamics`, `energy`, `gravity`, grafici uživo, korak
  „Predviđanje” (POE); 24 preseta + vežbe I‑1 (brzina reakcije) i I‑2 (održanje energije, klatno).
- [x] **P2** — I razred, toplota i elektricitet: `thermal`, `fluids`, `electrostatics`; 20 preseta + vežbe I‑3 (so i
  tačka mržnjenja), I‑4 (smeša tople i hladne vode), I‑5 (Omov zakon, sopstveni merači). Termodinamika (prvi zakon,
  toplotna mašina) u 0.7.0.
- [x] **P3** — `tiny_physlab`: modal sa filtrom razred → tema → preset, parametri i režim.
- [x] **P4** — `qtype_physlab`: `numeric` sa per-student parametrima, `lab_table`/`lab_result`, `graph_read`, `poe`.
- [x] **P5** — II razred: `magnetism`, `oscillations`, `waves` (0.5.0), `optics`, `quantum`, `nuclear`, `astro` (0.6.0); vežbe II‑1 – II‑3.
  `qtype_physlab` 0.4.0 bira nove POE vežbe i laboratorijske vežbe II‑1 – II‑3.
- [x] **P6** — `graph_draw` i `fbd` (qtype_physlab 0.5.0, režimi draw i fbd).
- [x] **P7** — prevodi (en, sr_lt, sr_cr u sva 4 plugina), README, screenshotovi, demo kursevi (PHYSLAB-DEMO i -SR, 44 pitanja) i Marketplace.
- [x] **P8 (`0.9.0`)** — pravi per-module lazy loading, `data-readonly`, pun ekran, tamna tema (CSS + canvas), brisanje pojedinačnog reda i CSV izvoz, deduplikacija `js_call_amd`, mobilni CSS i tastaturne prečice.
