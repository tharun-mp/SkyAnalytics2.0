# Project memory

## Product intent & audience

- Third-year CSE mini project: "Airlines Data Visualization Dashboard using Apache Sqoop".
- Interactive airline analytics dashboard with big data pipeline (Sqoop/Hadoop/Hive) and ML delay prediction.
- Audience: academic demonstration; must be functional, accurate, maintainable, easy to run locally.

## Brand personality & voice

- Professional, premium airline analytics tone; clear distinction between actual backend execution and demo mode (no false claims about Hadoop/Sqoop running).

## Visual design & UX direction

- Dark navy blue + white theme; modern sidebar navigation; attractive KPI cards; interactive charts; responsive layouts.
- Custom hash-based router at `src/router.ts` (not react-router); Sidebar imports it as `../router`.
- Recharts for visualizations; tooltip formatter params relaxed to `any` to satisfy strict `tsc`.
- Lucide React for icons; Tailwind for styling; `@/` path alias maps to `src/`.

## Decisions, constraints & rationale

- Stack: Vite + React + TypeScript + Tailwind + Lucide + Recharts.
- Data constants `AIRLINES` and `AIRPORTS` live in `src/types.ts` (not `dataset.ts`); `dataset.ts` exports `flights` and `AIRPORT_LOOKUP`.
- Synthetic dataset: 5,200 realistic flight records with required fields (Flight ID, Airline, Flight Number, Source/Destination Airport, Departure/Arrival Date/Time, Delays, Duration, Distance, Status, Cancellation Reason).
- 8 dashboard pages: Overview (8 KPIs + charts), Airline Performance, Flight Delay Analysis, Airport Analysis, Flight Status, Data Explorer (search/filter + CSV export), Machine Learning, Sqoop & Hive Pipeline.
- ML page: in-browser softmax classifier showing accuracy/precision/recall/F1, confusion matrix, feature importance, loss curve; accepts airline/source/dest/scheduled departure inputs.
- Sqoop & Hive page surfaces real backend artifacts: MySQL schema, 5 Sqoop scripts (import, selected columns, conditional, export, incremental), HDFS setup, Hive queries, Python ML modules; marks demo vs. real execution.
- Backend artifacts already on disk: SQL schema, shell scripts, Hive queries, Python modules, `requirements.txt`.
- Build + typecheck both pass after fixing router path, dataset constant imports, and recharts formatter types.

## Open questions & assumptions

- README.md not yet generated (prior session interrupted); pending installation/execution/testing docs.
- Python/Node/MySQL/Hadoop/Sqoop/Hive runtime integration is documented/demonstrated, not executed in this environment.