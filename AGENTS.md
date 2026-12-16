# Agent Instructions

This repository is a modular monolith for a small coffee shop chain: Python 3.12, Django 6.1, MongoDB 8.0, `uv`, and the spec-kit workflow in `.specify/`.

## Read first

- `docs/WORKFLOW.md`: the phase order, the two review gates, and which model owns which phase.
- `docs/MACRO.md`: cross milestone decisions. Do not contradict a numbered decision.
- `docs/GLOSSARY.md`: one meaning per word.
- `.specify/memory/constitution.md`: the principles and invariants no code may violate.

## Hard rules

1. No production code without a complete `tasks.md` for that feature.
2. Work one phase at a time, in the order listed in `docs/WORKFLOW.md`.
3. `/speckit.analyze` runs after `tasks` and before code. `/speckit.converge` runs after `implement`, and repeats after each fix pass until it reports Converged.
4. Both review phases run on a model other than the one that built the feature, in a fresh session, with the repository as the only shared context.
5. Never commit or push. The Kyaor reviews and commits.
6. A context never imports another context's models. Reads and writes cross through the owning context's `services.py`.
7. Every time `/speckit.converge` reports Converged, write a converge report to `specs/NNN-slug/reviews/converge-YYYY-MM-DD.md` (add a `-rerunN` suffix if that path exists; never overwrite). The converge prompt and `docs/WORKFLOW.md` require the same report.

## Verify before claiming done

```bash
docker compose up -d mongo
uv run pytest
uv run ruff check .
uv run ruff format --check .
```

Checkout needs a replica set, so a standalone `mongod` will fail the order tests.
