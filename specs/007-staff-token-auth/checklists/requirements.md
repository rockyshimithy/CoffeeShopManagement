# Specification Quality Checklist: M7 Split Frontend Auth

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-12-15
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

- The feature is the first slice of the management platform frontend milestone named in
  `docs/MACRO.md` section 6, and every requirement traces to decision 41. The slice boundary,
  backend token auth and CORS only, was confirmed by the Kyaor on 2026-12-15.
- Documented exceptions, recorded rather than hidden: the spec names the `Authorization`
  header, CORS, `*`, Django admin session cookies, the 15 minute access lifetime, and the
  30 day absolute refresh lifetime because each is a stated behavior of decision 41 or a
  default the plan may confirm. It names no token format, library, storage engine, or
  endpoint path, so the plan keeps those choices.
- Scope boundary recorded in Assumptions and Out of Scope: client token storage, the staff
  screens, the management deploy, product images, browser test tooling, and shop customer
  accounts are not in this feature. The shop keeps its anonymous same-origin reads and joins
  the same allowlist when it deploys separately.
- No [NEEDS CLARIFICATION] markers were needed. The defaults that are not fixed by decision 41
  are recorded as assumptions instead of open markers: the two token lifetimes and the exact
  origin list contents per deployment. The plan may adjust the lifetimes with a recorded
  reason.
- Deliberate overlap, recorded: FR-004 and FR-005 state bearer authentication and its refusal
  cases, and US1 and several edge cases measure the same rule. FR-012 and US2 scenario 2 state
  reuse revocation from the requirement and journey sides. FR-021 and US4 scenario 5 both keep
  CORS from acting as authorization. That repetition is intentional and needs no consolidation.
