# Workflow

The spec-kit phases this project runs, in order, with the owner and the evidence each phase
leaves behind. `.specify/memory/constitution.md` Principle 3 states the rules; this file states
the procedure.

## Phase order

| # | Phase | Command | Owner | Entry condition | Exit evidence |
|---|---|---|---|---|---|
| 1 | Constitution | `/speckit.constitution` | builder | one amendment per change | version bump and Sync Impact Report |
| 2 | Specify | `/speckit.specify` | builder | milestone slice chosen from `MACRO.md` section 6 | `spec.md`, `checklists/requirements.md` |
| 3 | Clarify | `/speckit.clarify` | builder | `spec.md` written | answers folded into `spec.md` |
| 4 | Plan | `/speckit.plan` | builder | `spec.md` settled | `plan.md`, `research.md`, `data-model.md`, `contracts/` |
| 5 | Checklist | `/speckit.checklist` | builder writes items, Kyaor marks them | `plan.md` written | `checklists/*.md` |
| 6 | Tasks | `/speckit.tasks` | builder | plan and data model complete | `tasks.md` with file names and dependencies |
| 7 | Analyze | `/speckit.analyze` | **reviewer** | `tasks.md` complete, no code written for this feature | report; CRITICAL and HIGH findings fixed |
| 8 | Implement | `/speckit.implement` | builder | analyze report clean | code, tests, ticked boxes, observed results recorded |
| 9 | Converge | `/speckit.converge` | **reviewer** | implement finished on the current `tasks.md` | Converged report saved, or appended tasks for another pass |

The review loop is 7 then 6 then 8 when analyze finds gaps, and 9 then 8 then 9 until converge
reports Converged. `analyze` reads artifacts only, never code. `converge` reads code against
`spec.md`, `plan.md`, `tasks.md`, and the constitution.

## The two model roles

The builder model writes the feature. The reviewer model judges it, and it must be a different
model in a fresh session. A review that inherits the builder's conversation inherits the
builder's assumptions, so it does not count as a review.

`analyze` and `converge` are safe for another model to run: both are read only apart from
converge appending tasks to `tasks.md` and, on a converged run, writing the dated report named
under `## Where the evidence lands`.

### Suggested models

Roles, so this section survives a plan change:

- **Builder**: a high volume, mid intelligence model with a large monthly allowance. The work is
  long and mechanical: 30 to 40 tasks, many tool calls, lots of file reads.
- **Reviewer**: the highest intelligence model the plan allows, in a different family from the
  builder, because a different family fails differently and catches what the builder's blind
  spots hide. Review is few calls and deep reading, so volume matters less than reasoning and
  context.

## Handoff checklist

Run this before every switch between the roles:

1. Every box in `tasks.md` that belongs to the finished phase is ticked, and any unticked box has
   a written reason next to it.
2. The working tree is clean or committed by the Kyaor, so the reviewer reads a fixed snapshot.
3. The reviewer session starts fresh, on the reviewer model, in the project root.
4. The reviewer gets the feature directory, the code, and the constitution. Nothing else, and no
   summary of what the builder believes it did.
5. The report is saved and committed.
6. The builder fixes the findings, then the same review command runs again, until it reports
   clean or Converged.

## Where the evidence lands

- `analyze`: save the report as `specs/NNN-slug/reviews/analyze-YYYY-MM-DD.md`. The command
  writes nothing itself, so the file is the only record.
- `converge`: appends tasks to `specs/NNN-slug/tasks.md` under a Convergence section on a
  `tasks_appended` run. On a `converged` run it MUST always write
  `specs/NNN-slug/reviews/converge-YYYY-MM-DD.md`, with a `-rerunN` suffix if that path already
  exists, and leaves `tasks.md` unchanged. These are its only writes.
- `implement`: tick the box in `tasks.md` and record what was observed, the way `T039` in
  `specs/005-shop/tasks.md` records the quickstart run.

A feature is done when `converge` reports Converged, the suite passes, and CI is green.
