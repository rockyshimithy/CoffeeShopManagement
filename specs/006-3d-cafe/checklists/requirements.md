# Specification Quality Checklist: M5 3D Cafe

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-12-09
**Feature**: [spec.md](../spec.md)
**Clarified**: 2026-12-09, five items folded in: the plaque exit, the yard and fixed dimensions, the 2.5 second intro ease, the richer fallback, and the deferred QR experiment.

## Content Quality

- [x] No implementation details beyond the documented exceptions in Notes
- [x] Focused on user value and business needs
- [x] Written for non-technical stakeholders
- [x] All mandatory sections completed

## Requirement Completeness

- [x] No [NEEDS CLARIFICATION] markers remain
- [x] Requirements are testable and unambiguous
- [x] Success criteria are measurable
- [x] Success criteria stay technology-agnostic except for the documented medium specific exceptions in Notes
- [x] All acceptance scenarios are defined
- [x] Edge cases are identified
- [x] Scope is clearly bounded
- [x] Dependencies and assumptions identified

## Feature Readiness

- [x] All functional requirements have clear acceptance criteria
- [x] User scenarios cover primary flows
- [x] Feature meets measurable outcomes defined in Success Criteria
- [x] Implementation details in the specification are limited to the documented exceptions

## Notes

- All 33 functional requirements trace to a recorded decision: the deployment and link rules to
  `docs/MACRO.md` decision 39, and the room layout, board, verification, and no-data rules to
  decision 40. The exit criterion is M5 as amended on 2026-12-09.
- Three requirements state a deliberate limit instead of a capability: FR-006 allows no product
  data at all, FR-015 forbids hover labels, hover highlights, and hover raycasts once touch input
  mode is entered, while the Plaque's gaze highlight and address label (FR-021) still run on a
  touch device, and FR-022 allows exactly one outbound link. Each is out of scope by decision, not
  by oversight.
- Documented exceptions, recorded rather than hidden: the spec names the medium (3D rendering,
  WebGL, JavaScript, Three.js) because the feature is that medium; FR-017 names
  `3d-cafe/src/services.js`, FR-021 names `config.js`, and FR-031 names the three source asserts;
  SC-002 names compressed JavaScript, SC-004 names `quickstart.md`, FR-030 names the four built
  files (`index.html`, `styles.css`, `config.js`, `app.js`), and SC-006 names
  `3d-cafe/dist/`, `populate_shop`, `walkthrough.md`, `index.html`, `styles.css`, and `config.js`.
  The build tooling itself stays a plan level concern.
- Refinement 2026-12-09, after the pass 4 analyze report: FR-005 and SC-003 define first party,
  SC-001 defines the test machine class and its recorded fields, FR-009 puts the trailer on the
  yard's far edge, FR-014 and FR-021 define secondary objects and name the Plaque, FR-004 and
  FR-010 hide the hint with the fallback, and FR-030 names all four built files.
- SC-006 measures the name and price clauses only. The stock clause in FR-006 has no string
  check, because a demo stock count is a small integer that cannot be told apart from a layout
  value. It holds by construction, since the scene reads no product data source.
- No [NEEDS CLARIFICATION] markers were used. The following items were settled in the Clarify
  phase and each has a safe default written into the spec: the exact placement of the
  Plaque, whether the board ever links out, the walkable area's dimensions, whether the
  introductory camera move exists at all, and the wording of the text fallback.
- The only external dependency is authored content, and it is already in hand: the five service
  names. Descriptions and icons are explicitly a later content change.
- Deliberate overlap, recorded: FR-005 states the no third-party request rule, FR-030 adds the
  four-file artifact shape and points back to FR-005, and SC-003 measures the same rule in the
  walkthrough. One rule, one artifact constraint, one measurement, so no consolidation is needed.
- Deliberate overlap, recorded: FR-021 states the one-link rule as the Plaque's capability and
  FR-022 states it again as the scene's prohibition. FR-022 is kept as the explicit limit that
  US4 and the built-output check cite, so the repetition is intentional and no consolidation is
  needed.
- Refinement 2026-12-09, after the pass 8 analyze report: US4 scenario 5 replaces "readable"
  with a font size floor of at least 16 CSS pixels at 320 px plus no horizontal scrolling,
  FR-018 names the close path as a click outside the panel whose target is the dialog element,
  and US3 scenario 4 records that the Services proxy activation is verified in US4 scenario 1.
- Refinement 2026-12-09, after the pass 9 analyze report: FR-033 states that the input which
  cancels the intro ease is honoured on the next frame and not swallowed, and US1 scenario 2
  covers both the intro ease and the `FREE` state; FR-018's outside-click path is stated once as
  a click whose target is the dialog element and whose point lies outside its border box, with
  that same phrase in T010, T032, contract section 6, quickstart step 7, and research.md R11,
  plus the `getBoundingClientRect()` bounds check that stops clicks on the dialog's own padding
  from closing it.
- Refinement 2026-12-09, after the pass 11 analyze report: FR-015's unqualified "highlight" is
  settled as the hover highlight only. The Plaque's gaze highlight and address label in FR-021 and
  US1 scenario 4 therefore run in touch input mode as well. The follow-up task and plan
  refinements carry the same reading into T018, T025, contract section 4, and contract section 5.
- Deliberate overlap, recorded: FR-004 and FR-010 both state that the control hint is hidden
  whenever the fallback is shown, FR-004 inside the fallback rule and FR-010 inside the hint's
  dismissal rule. Each requirement stays readable and testable on its own, so the repetition is
  intentional and no consolidation is needed.
