# PhysLab — plan i predlozi

Ceo plan: `DOCS/physlab-plan.md` (program Fizike, *Prosvetni glasnik* 12/2024, I i II razred).
Jedna faza = jedan PR; merge i tag radi održavalac.

- [x] **P0** — osnova sva 3 plugina, CI, šema `physlab-v1`, engine (`integrator`, `units`, `noise`, `fit`, `vector`)
  sa Node testovima i PHP kopijom u `qtype_physlab` (zajednički vektori u `tests/fixtures`).
- [x] **P1** — I razred, mehanika: `measure`, `kinematics`, `dynamics`, `energy`, `gravity`, grafici uživo, korak
  „Predviđanje” (POE); 24 preseta + vežbe I‑1 (brzina reakcije) i I‑2 (održanje energije, klatno).
- [x] **P2** — I razred, toplota i elektricitet: `thermal`, `fluids`, `electrostatics`; 20 preseta + vežbe I‑3 (so i
  tačka mržnjenja), I‑4 (smeša tople i hladne vode), I‑5 (Omov zakon, sopstveni merači). Termodinamika (prvi zakon,
  toplotna mašina) u 0.7.0. Ostalo: ugradnja ElectroLab preseta (čeka odgovor na pitanje 1).
- [x] **P3** — `tiny_physlab`: modal sa filtrom razred → tema → preset, parametri i režim.
- [x] **P4** — `qtype_physlab`: `numeric` sa per-student parametrima, `lab_table`/`lab_result`, `graph_read`, `poe`.
- [x] **P5** — II razred: `magnetism`, `oscillations`, `waves` (0.5.0), `optics`, `quantum`, `nuclear`, `astro` (0.6.0); vežbe II‑1 – II‑3.
  `qtype_physlab` 0.4.0 bira nove POE vežbe i laboratorijske vežbe II‑1 – II‑3.
- [x] **P6** — `graph_draw` i `fbd` (qtype_physlab 0.5.0, režimi draw i fbd).
- [x] **P7** — prevodi (en, sr_lt, sr_cr u sva tri plugina), README, screenshotovi, demo kursevi (PHYSLAB-DEMO i -SR, 44 pitanja) i Marketplace (sva tri plugina).
  Ostalo: naziv kursa „Fizika I i II”, pitanja za ostale presete, playground na codelabedu.com.

## Otvorena pitanja za održavaoca

1. Da li `filter_physlab` sme opciono da ugrađuje ElectroLab presete za kola, ili da ima svoj mali simulator kola?
2. `graph_draw` i `fbd`: odmah u P4 ili posle II razreda (P6)?
3. POE objašnjenje: ručno ocenjivanje ili izbor ponuđenog objašnjenja?
