# Specification Quality Checklist: M7 Management Platform Frontend

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-12-16
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] No implementation details beyond the documented exceptions in Notes
- [x] Focused on user value and business needs
- [x] Written for non-technical stakeholders
- [x] All mandatory sections completed

## Requirement Completeness

- [x] No [NEEDS CLARIFICATION] markers remain
- [x] Requirements are testable and unambiguous
- [x] Success criteria are measurable
- [x] Success criteria stay technology-agnostic except for the documented exceptions in Notes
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

- This is the first management frontend feature of the M7 milestone named in `docs/MACRO.md`
  section 6. The 007 feature was the backend auth slice only, so this feature owns the staff
  screens, the shared palette application, and the management deploy.
- Documented exceptions, recorded rather than hidden: the spec names bearer tokens, the
  `Authorization` header, browser local storage for the refresh token, in-memory access token,
  the Content Security Policy with its meta fallback, CSS variables, the canonical token file,
  the configured API origin, decision 41's text only rendering rules, and the automated
  browser test suite as a development and CI dependency. Each is fixed by decision 41, 43, or
  45, by the M7 exit criteria, or by the 2026-12-16 clarification answers. The spec names no
  frontend framework, build tool, hosting provider, JavaScript library, or source file layout,
  so the plan keeps those choices.
- Scope boundary recorded in Assumptions and Out of Scope: this feature covers the staff
  screens (profile and password, accounts, stores, employees, shifts, stock and history, waste
  report, activity feed, and staff order list), the shared palette and canonical token file,
  and the management static deploy. It does not cover M6 polish, shop or 3D palette changes,
  backend auth changes, product management screens, or shop customer accounts.
- No [NEEDS CLARIFICATION] markers were needed at specify time. The `/speckit.clarify`
  session on 2026-12-16 recorded cross-tab sign-out, host-neutral deploy scope, and an automated
  browser test suite for client-side rules. Defaults not fixed by the macro decisions are
  recorded as assumptions instead: the hosting provider stays open, the browser test tooling is
  a development and CI dependency only, and the frontend is a static site with no server
  rendering.
- The palette is referenced by decision 45 without repeating raw colour values in this spec,
  because decision 45 keeps raw values inside the canonical token file only.
- Refinement 2026-12-16, after the rerun 3 analyze report: I2 uses "stock row" and "product
  filters"; A3 points FR-007 and the connection edge case at contract section 3 and the 007
  backend `TOKEN_ACCESS_LIFETIME_SECONDS` setting; D1 narrows FR-010 to refusal handling; D2
  merges FR-044 into FR-043 and renumbers the remaining requirements; D3 narrows FR-013 to
  error handling and leaves FR-015 as the text safety rule; I3 uses "colour" for prose and
  leaves identifiers verbatim.
- Refinement 2026-12-17, after the 2026-12-17 rerun 3 analyze report: I1 narrows FR-005 to a
  401 renewal failure and records 429, 5xx, and network renewal failures as keep-session cases
  with manual `Retry`; I4 changes US8 scenario 5 to "rebuilt, then reloaded"; I5 records the
  fixed `img-src 'self'` deviation from decision 41 in FR-044; U1 exempts `transparent` and
  `currentColor` from the raw colour rule in SC-009; I6 uses sign-in and sign-out prose in the
  contract and task text. Checklist items remain complete.
- Follow-up refinement 2026-12-17: C1 adds the decimal and UTC offset browser case to T036 with
  FR-018; D1 shortens the repeated FR-017 task prose to "per FR-017"; I7 makes the CI scaffold
  non-blocking until T044 and uses "blocking CI job"; I8 keeps the T008 task ID gap for stable
  IDs.
- Refinement 2026-12-17, after the 2026-12-17 rerun 4 analyze report: I1 removes 429 from the
  fixed message and `Retry` clause of FR-005, keeps the API `detail` for 429, and limits fixed
  messages and `Retry` to 5xx and network failures in FR-005, T021, and T022; A1 names the exact
  contract section 3 texts in FR-005 and uses the API `detail` wording in FR-009, US1 scenario
  8, and SC-011; A2 rewrites SC-010 around `MANAGEMENT_API_ORIGIN` and the API's
  `CORS_ALLOWED_ORIGINS` entry. Checklist items remain complete.
- Refinement 2026-12-17, after the 2026-12-17 rerun 5 analyze report: I1 points research R6
  and R11, contract section 5.1, and data-model state transition 3 at the API `detail` for 429
  and names the 5xx fixed message with manual `Retry`; D1 shortens SC-013 to reference FR-046;
  D2 shortens SC-004 to a browser-suite outcome that references FR-016; I2 adds "no manual
  `Retry` control" for 429 to FR-005, FR-009, contract section 3 item 6, and the error table;
  I3 removes SC-007 from T041's tags because T020 covers it. Checklist items remain complete.
