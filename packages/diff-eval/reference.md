# Reference results

The benchmark run on 2026-11-30 against both Storybooks in this repo, at 1280 and 375, with `--seed 1 --cases 2`. Re-run it after changing an engine and compare: no row of the element engine should get worse.

| engine | mutation | cases | clean | miss | paired | false marks | moved-only marked | blank | coverage | spill p50 | fragments p50 | ms p50 | ms p95 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| elements | padding | 46 | 96% | 0% | 98% | 4% | 4% | 0% | 87% | 0.00 | 1 | 14 | 24 |
| elements | margin | 51 | 98% | 2% | 98% | 2% | 4% | 0% | 95% | 0.00 | 1 | 14 | 36 |
| elements | size | 38 | 92% | 0% | 100% | 8% | 8% | 0% | 82% | 0.00 | 1 | 15 | 63 |
| elements | font | 52 | 94% | 0% | 100% | 6% | 8% | 0% | 100% | 0.00 | 1 | 17 | 39 |
| elements | color | 44 | 100% | 0% | 100% | 0% | 0% | 0% | 100% | 0.00 | 1 | 14 | 21 |
| elements | background | 68 | 100% | 0% | 100% | 0% | 0% | 0% | 100% | 0.00 | 1 | 21 | 260 |
| elements | text | 50 | 96% | 0% | 98% | 4% | 6% | 0% | 98% | 0.00 | 1 | 15 | 27 |
| elements | insert | 49 | 80% | 0% | – | 20% | 24% | 0% | 98% | 0.00 | 1 | 16 | 104 |
| elements | remove | 51 | 92% | 0% | – | 8% | 6% | 0% | 100% | 0.00 | 1 | 16 | 160 |
| elements | nudge | 45 | 100% | 0% | 100% | 0% | 0% | 0% | 100% | 0.00 | 1 | 8 | 18 |
| elements | token | 4 | 100% | 0% | – | 0% | 0% | 0% | 100% | 0.00 | 2 | 10 | 17 |
| elements | all | 498 | 95% | 0% | 99% | 5% | 6% | 0% | 97% | 0.00 | 1 | 15 | 65 |
| smart | padding | 46 | 33% | 4% | 41% | 35% | 26% | 0% | 39% | 0.00 | 1 | 16 | 28 |
| smart | margin | 51 | 8% | 51% | 14% | 76% | 43% | 0% | 11% | 0.08 | 0 | 16 | 29 |
| smart | size | 38 | 11% | 11% | 24% | 45% | 47% | 0% | 42% | 0.03 | 1 | 16 | 32 |
| smart | font | 52 | 50% | 0% | 94% | 48% | 46% | 0% | 86% | 0.05 | 2 | 11 | 26 |
| smart | color | 44 | 100% | 0% | 100% | 0% | 0% | 0% | 100% | 0.00 | 2 | 12 | 17 |
| smart | background | 68 | 100% | 0% | 100% | 0% | 0% | 0% | 100% | 0.00 | 1 | 13 | 36 |
| smart | text | 50 | 34% | 0% | 42% | 32% | 26% | 0% | 71% | 0.05 | 1 | 19 | 28 |
| smart | insert | 49 | 33% | 0% | – | 67% | 67% | 0% | 90% | 0.21 | 1 | 18 | 48 |
| smart | remove | 51 | 33% | 0% | – | 67% | 39% | 0% | 93% | 0.00 | 1 | 13 | 41 |
| smart | nudge | 45 | 82% | 2% | 98% | 18% | 0% | 0% | 97% | 0.00 | 4 | 11 | 31 |
| smart | token | 4 | 100% | 0% | – | 0% | 0% | 0% | 100% | 0.00 | 9 | 10 | 14 |
| smart | all | 498 | 51% | 7% | 66% | 38% | 29% | 0% | 75% | 0.00 | 1 | 13 | 32 |
| exact | padding | 46 | 59% | 7% | 87% | 41% | 37% | 0% | 100% | 0.01 | 2 | 8 | 11 |
| exact | margin | 51 | 47% | 2% | 98% | 53% | 51% | 0% | 100% | 0.15 | 2 | 8 | 11 |
| exact | size | 38 | 39% | 13% | 71% | 61% | 61% | 0% | 100% | 0.56 | 1 | 9 | 20 |
| exact | font | 52 | 29% | 0% | 100% | 71% | 69% | 0% | 100% | 1.21 | 1 | 7 | 11 |
| exact | color | 44 | 100% | 0% | 100% | 0% | 0% | 0% | 100% | 0.00 | 2 | 8 | 12 |
| exact | background | 68 | 100% | 0% | 100% | 0% | 0% | 0% | 100% | 0.00 | 1 | 9 | 27 |
| exact | text | 50 | 46% | 0% | 66% | 54% | 38% | 0% | 100% | 0.21 | 1 | 9 | 11 |
| exact | insert | 49 | 6% | 0% | – | 94% | 73% | 0% | 100% | 0.87 | 2 | 8 | 14 |
| exact | remove | 51 | 0% | 0% | – | 100% | 65% | 0% | 100% | 1.96 | 2 | 7 | 18 |
| exact | nudge | 45 | 84% | 0% | 100% | 16% | 0% | 0% | 100% | 0.00 | 4 | 4 | 9 |
| exact | token | 4 | 100% | 0% | – | 0% | 0% | 0% | 100% | 0.00 | 9 | 6 | 9 |
| exact | all | 498 | 52% | 2% | 91% | 48% | 38% | 0% | 100% | 0.01 | 1 | 8 | 15 |

Times are in milliseconds, on a developer laptop with the local dev server running alongside.
