# Feature Specification: M7 Split Frontend Auth: Bearer Tokens and CORS

**Feature directory**: `007-staff-token-auth` (feature directory convention, not the git branch)

**Created**: 2026-12-15

**Status**: Draft

**Input**: User description: "First slice of the management platform frontend milestone from docs/MACRO.md: bearer token authentication and an explicit CORS allowlist from decision 41, so the split frontends can call the JSON API across origins."

## Clarifications

### Session 2026-12-15

- Q: When an account's password is changed, should its existing refresh tokens stop working? → A: Revoke every refresh token family and immediately cut off other devices by invalidating old access tokens on the next request; a self-service password change returns a fresh access and refresh token pair for that caller, and an admin password change returns no tokens for the target account.
- Q: When two refresh requests use the same refresh token at the same moment, should the second one count as reuse and revoke the whole token family? → A: Yes, the second use counts as reuse and revokes the whole family, including the losing request's pair. The management frontend coordinates one shared refresh across its browser tabs so two tabs do not trigger the rule.
- Q: Should this slice add rate limiting to the sign-in and token renewal endpoints? → A: Yes. Add basic per-client-IP throttling to sign in and renewal with configurable limits.
- Q: Are 15 minutes for the access token lifetime and 30 days for the refresh token's absolute lifetime the defaults you want? → A: Yes. Keep 15 minutes access and 30 days absolute refresh, no idle lifetime.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A staff member signs in and calls the API with an access token (Priority: P1)

A staff member enters their email and password and receives an access token for the next short window, a refresh token, and their profile. They call protected staff API endpoints by sending the access token in the `Authorization` header, and every role and store rule still decides what they may see and change.

**Why this priority**: Without this, no separate frontend can call the staff API at all. It is the reason the slice exists.

**Independent Test**: Sign in as a manager of one store, read a protected endpoint with the returned access token, and confirm the profile and store-scoped data come back. Repeat with no token, a wrong token, and an expired token, and confirm each request is refused as unauthenticated.

**Acceptance Scenarios**:

1. **Given** an active staff member with a valid email and password, **When** they sign in, **Then** the response carries an access token, a refresh token, and their profile.
2. **Given** a staff member holding a valid access token, **When** they call a protected endpoint with it in the `Authorization` header, **Then** the request is handled as that person, and the same role and store rules apply as before.
3. **Given** a request with no token, a malformed token, an expired access token, or a token that does not verify, **When** it reaches a protected endpoint, **Then** it is refused as unauthenticated and no data is returned.
4. **Given** a wrong password or an unknown email, **When** sign in is attempted, **Then** the refusal message is identical in both cases.
5. **Given** a deactivated account holding an access token that has not expired, **When** it calls any protected endpoint, **Then** the request is refused on that next request.
6. **Given** a role or store assignment change on a signed-in account, **When** its next request arrives with a valid access token, **Then** the new role and stores decide the result.
7. **Given** any request, **When** tokens are issued, sent, or refused, **Then** no token appears in a URL, query string, server log, or error body; tokens appear only in sign-in, renewal, and self-service password change responses, in the `refresh_token` field of renewal and sign out request bodies, and in the `Authorization` request header.
8. **Given** a client IP exceeds the configured sign-in attempt limit, **When** it sends another sign in request, **Then** the request is refused as throttled and no token or account data is returned.
9. **Given** an account that was deactivated and then reactivated, **When** it presents an access token or refresh token issued before the deactivation, **Then** both are refused, because deactivation revoked the families and invalidated the old tokens.

---

### User Story 2 - A signed-in person renews without signing in again (Priority: P2)

Before the short access token expires, the frontend presents the refresh token and gets a new access token and a new refresh token. The presented refresh token is spent, and reusing a spent refresh token is treated as theft: the whole chain of refresh tokens from that credential event stops working.

**Why this priority**: A short access token would otherwise force a sign in every few minutes. Rotation and reuse detection are the controls that make a long-lived refresh token acceptable.

**Independent Test**: Sign in, renew once, confirm a new pair comes back, then present the old refresh token and confirm refusal. Present the newest refresh token and confirm it is also refused because the chain was revoked.

**Acceptance Scenarios**:

1. **Given** a valid refresh token, **When** renewal is requested, **Then** a new access token and a new refresh token are returned, and the presented refresh token can no longer be used.
2. **Given** a spent refresh token, **When** it is presented again, **Then** the request is refused as unauthenticated and the whole token family from that credential event is revoked, including the newest refresh token.
3. **Given** a refresh token at or beyond the configured absolute lifetime, **When** renewal is requested, **Then** it is refused as unauthenticated and no token is issued, even if the token was never spent.
4. **Given** a renewal before the absolute lifetime, **When** it succeeds, **Then** the absolute lifetime does not move: the new refresh token still expires at the family's original deadline.
5. **Given** a deactivated account, **When** renewal is presented, **Then** it is refused and no token is issued.
6. **Given** two renewal requests present the same valid refresh token at the same time, **When** both complete, **Then** the second use counts as reuse and revokes the whole family, including the token pair issued to the first request.
7. **Given** a client IP exceeds the configured renewal attempt limit, **When** it sends another renewal request, **Then** the request is refused as throttled and no token is issued.

---

### User Story 3 - A staff member signs out and the session can no longer renew (Priority: P2)

A staff member signs out, and the refresh token for that sign in is revoked. A later renewal with it is refused, so the session ends without waiting for the absolute lifetime.

**Why this priority**: Without sign out revocation, a copied refresh token would keep working for the full lifetime. It closes the obvious exit of the token scheme.

**Independent Test**: Sign in, sign out with the refresh token, then request renewal with it and confirm refusal.

**Acceptance Scenarios**:

1. **Given** a valid refresh token, **When** sign out is requested with it, **Then** it is revoked and a later renewal with it is refused as unauthenticated.
2. **Given** a token family with a newer refresh token, **When** sign out is requested for any refresh token in the family, **Then** the whole family is revoked and no member can renew.
3. **Given** an access token issued before sign out, **When** it is used, **Then** it remains valid only until its short lifetime ends; sign out never extends it.
4. **Given** the same already revoked refresh token presented again to sign out, **When** the request completes, **Then** no token is reactivated and no other account is affected.

---

### User Story 4 - Split frontends call the API from configured origins (Priority: P2)

The management frontend runs on its own origin and calls the API with the token in the `Authorization` header. The API allows only the origins in its deployment allowlist and never allows cookies or other credentials across origins. The future shop frontend can be added to the same allowlist without a code change.

**Why this priority**: A browser blocks a cross-origin call and its preflight unless the API answers with the right CORS headers. This is what lets the frontends live on separate deploys.

**Independent Test**: Send a preflight and a real request with a listed origin and confirm the allow-origin response allows the `Authorization` header. Repeat with an unlisted origin and confirm no allow-origin permission is returned. Confirm no response sends an allow-credentials header.

**Acceptance Scenarios**:

1. **Given** an origin in the configured allowlist, **When** the browser sends a preflight for a request with the `Authorization` header and JSON content type, **Then** the response permits that origin and those request headers.
2. **Given** an origin in the configured allowlist, **When** the browser sends a request with an access token, **Then** the response permits that origin to read it.
3. **Given** an origin not in the allowlist, **When** a request arrives from it, **Then** the response carries no allow-origin permission and the browser cannot read it.
4. **Given** any cross-origin response, **When** its headers are read, **Then** credentials are not allowed and no allow-credentials header is present.
5. **Given** a request from a listed origin with no token or an invalid token, **When** it reaches a protected endpoint, **Then** it is refused as unauthenticated. CORS is never treated as authorization.
6. **Given** the deployment configuration lists the management origin and later the shop origin, **When** the frontends call the API, **Then** both work with no code change and no wildcard origin.
7. **Given** the production configuration, **When** the origin allowlist is read, **Then** it is an explicit list and never `*`.

---

### User Story 5 - Django admin keeps its own session sign in (Priority: P3)

A platform admin opens Django admin and signs in with a session cookie as before. The staff JSON API does not accept that session cookie; it accepts only bearer access tokens. The anonymous public shop endpoints stay anonymous.

**Why this priority**: The admin is the emergency tool and must not break. It is separable from the frontend auth slice and otherwise changes nothing in the shop.

**Independent Test**: Sign in to Django admin through its own form and open a model page. Then send the resulting session cookie to a protected staff API endpoint with no token and confirm it is refused. Call a public shop endpoint with no token and confirm it still answers.

**Acceptance Scenarios**:

1. **Given** an admin account, **When** it signs in to Django admin, **Then** session sign in works as before.
2. **Given** a valid Django admin session cookie and no bearer token, **When** a protected staff API endpoint is called, **Then** the request is refused as unauthenticated.
3. **Given** a public shop endpoint, **When** it is called with no token, **Then** it answers as before and remains anonymous.

---

### Edge Cases

- An access token signed for one account is presented after that account is deactivated. The next request is refused.
- An access token is presented at or after its short lifetime ends, even if it is otherwise intact. The request is refused as unauthenticated and the client must renew.
- A refresh token is presented at or after its absolute lifetime ends. Renewal is refused and no access token is issued.
- A refresh token is spent once, then presented again, then the newest token in the family is presented. Both fail because the reuse revoked the family.
- Two renewal requests race with the same refresh token. The second use counts as reuse and revokes the whole family, so the winning pair is also refused on its next use and the person signs in again.
- A malformed, truncated, or altered token is presented as an access token or refresh token. It is refused as unauthenticated, and the refusal does not say which part failed.
- Sign out is requested with a token from a different sign in. Only that token's family is revoked, and the caller's other sessions are not affected.
- An unlisted origin sends a preflight that names `Authorization`. No allow-origin permission is returned, and no error body reveals a token or account.
- A listed origin sends credentials such as a cookie. The API does not allow cross-origin credentials, and the request is still authenticated only by a bearer token if one is present.
- No origin allowlist is configured outside local development. No cross-origin request is permitted.
- The origin allowlist contains a trailing slash or path. It is not treated as an origin match; only exact scheme, host, and port matches count.
- A user with a role or store list changed mid-session keeps the old token. The changed access rules apply on the very next request.
- An account changes its own password while signed in. Every old refresh token family and every old access token is refused, and the response carries a new pair that works immediately.
- An admin changes another account's password. That account's old refresh tokens and access tokens are refused on the next request, and the admin receives no token for that account.
- A client IP sends sign-in requests beyond the configured limit. Further attempts are refused as throttled, no token or account data is returned, and the response does not say whether the account exists.
- A client IP sends renewal requests beyond the configured limit. Further attempts are refused as throttled and no token is issued.
- One client IP is throttled while another client IP signs in or renews normally. The second client IP is unaffected.

## Requirements *(mandatory)*

### Functional Requirements

**Sign in and bearer authentication**

- **FR-001**: The system MUST sign in an active account with a valid email and password and return an access token, a refresh token, and the account profile.
- **FR-002**: The system MUST refuse an unknown email and a wrong password with the same message, without revealing which failed.
- **FR-003**: The system MUST refuse sign in and renewal for a deactivated account and issue no token.
- **FR-004**: Protected JSON API endpoints MUST authenticate requests with a bearer access token sent in the `Authorization` header.
- **FR-005**: A protected request with no token, a malformed or invalid token, or an expired access token MUST be refused as unauthenticated, with no data returned.
- **FR-006**: Session cookie authentication MUST NOT authenticate any JSON API endpoint (Django admin keeps sessions, see FR-024).
- **FR-007**: A request authenticated by an access token MUST resolve the actor's current role, store assignments, and active state on every request. A deactivation, role change, or store change MUST apply to the next request with an existing token.
- **FR-007A**: A credential change, meaning a password change or a deactivation, MUST revoke every refresh token family for the account and MUST invalidate every access token issued before it on its next request, so other devices are cut off immediately; a later reactivation MUST NOT restore earlier credentials.
- **FR-007B**: When an account changes its own password, the change response MUST return a fresh access token and refresh token pair so the caller stays signed in, starting a new token family. When an admin changes the password of another account, no token pair MUST be returned for that account, and the target must sign in again.
- **FR-008**: Every existing role rule, store-scoped filter, and forbidden response MUST hold unchanged under bearer authentication, including catalog reads and store-owned records.
- **FR-009**: Tokens MUST travel only in sign-in, renewal, and self-service password change response bodies, in the `refresh_token` field of renewal and sign out request bodies, and in the `Authorization` request header. A "self-service password change" here covers both the profile route and the self-targeted account route, where the actor changes their own password. A token MUST NOT appear in a URL, query string, server log, or error response body.

**Token lifetimes and renewal**

- **FR-010**: An access token MUST expire at a configured short lifetime. A request at or after that deadline MUST be refused. The default lifetime is 15 minutes.
- **FR-011**: A refresh token MUST be accepted once for renewal. A successful renewal MUST return a new access token and a new refresh token, and the presented refresh token MUST become unusable.
- **FR-012**: Reuse of an already spent refresh token MUST be refused as unauthenticated and MUST revoke the whole token family from that credential event, including the newest refresh token.
- **FR-013**: A token family MUST carry an absolute lifetime set when the family is created, with a default of 30 days; a family created by a self-service password change gets its own fresh 30 day deadline. Renewal MUST NOT extend that family's absolute lifetime, and renewal at or after that deadline MUST be refused.
- **FR-014**: Two simultaneous renewal requests with the same valid refresh token MUST be treated as reuse: the whole token family MUST be revoked, including any pair issued to the first request, so no pair from the race remains usable.
- **FR-015**: Sign out with a valid refresh token MUST revoke that token and its whole token family, so no later renewal can succeed.
- **FR-016**: A failed renewal MUST NOT reveal whether the token was unknown, spent, revoked, expired, or belonged to a deactivated account.

**CORS allowlist**

- **FR-017**: The API MUST read a single explicit list of allowed frontend origins from deployment configuration. A wildcard origin MUST never be accepted, including in local development.
- **FR-018**: A request from a listed origin MUST receive allow-origin permission, and a preflight from it MUST permit the methods and request headers the API uses, including `Authorization` and JSON content type.
- **FR-019**: A request from an unlisted origin MUST receive no allow-origin permission.
- **FR-020**: Cross-origin credentials MUST NOT be allowed. No response MAY send an allow-credentials header, and cookies MUST NOT be required for any cross-origin API call.
- **FR-021**: CORS MUST never substitute for authentication or authorization. A listed origin with no valid access token MUST still be refused at every protected endpoint.
- **FR-022**: The allowlist MUST accept the management frontend origin and, when it deploys, the shop frontend origin, by configuration alone with no code change.
- **FR-023**: Origin matching MUST compare exact scheme, host, and port. A value with a trailing slash or a path MUST NOT match.

**Unchanged surfaces**

- **FR-024**: Django admin MUST keep its session sign in and MUST remain reachable with a session cookie.
- **FR-025**: Every public shop endpoint MUST remain anonymous and unaffected by this feature.

**Rate limiting**

- **FR-026**: Sign in MUST be rate limited per client IP address with a configurable limit, defaulting to 10 requests per minute. A request over the limit MUST be refused as throttled and MUST NOT issue tokens or reveal whether the account exists.
- **FR-027**: Token renewal MUST be rate limited per client IP address with a configurable limit, defaulting to 30 requests per minute. A request over the limit MUST be refused as throttled and MUST NOT issue tokens.

### Key Entities

- **Account**: An existing person who can sign in, with a role, active flag, and store assignments. This feature changes how a signed-in request proves identity, not who may do what.
- **Access token**: A short-lived credential presented in the `Authorization` header. It identifies one account for a short window; the account's current access state still decides every request.
- **Refresh token**: A single-use credential that obtains a new access and refresh token pair. It belongs to one token family and one absolute deadline.
- **Token family**: The chain of refresh tokens issued from one credential event: a sign in or a self-service password change. Revoking the family invalidates every refresh token in it so no renewal can succeed.
- **Allowed origin**: One frontend origin listed in deployment configuration and permitted to read cross-origin responses. It is never a wildcard.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A staff member signs in and completes a protected API call with the returned access token in under 1 minute from entering credentials.
- **SC-002**: Every protected JSON API endpoint refuses a missing, invalid, or expired access token, and accepts a valid one with the same authorization results as before. Authorization regressions under bearer auth must be zero.
- **SC-003**: Presenting a spent refresh token, whether later or in a simultaneous second request, revokes its whole family: the spent token and the newest token in that family are both refused on the next attempt.
- **SC-004**: No refresh token is accepted at or after its absolute lifetime, and a renewal before that deadline never moves the deadline.
- **SC-005**: Every listed origin receives allow-origin permission and every unlisted origin receives none; zero responses include an allow-credentials header.
- **SC-006**: Across the test suite, zero tokens appear in server logs, URLs, or response bodies other than sign-in, renewal, and self-service password change responses.
- **SC-007**: Django admin sign in still works, the session cookie is refused by every protected JSON API endpoint, and every public shop endpoint still answers with no token.
- **SC-008**: A client IP that exceeds the configured sign-in or renewal limit is refused with no token issued, another client IP is unaffected, and both limits can be changed in configuration without a code change.

## Assumptions

- Token lifetimes are 15 minutes for an access token and 30 days for a refresh token's absolute lifetime, both configurable in deployment settings. There is no idle lifetime rule.
- Default rate limits are 10 sign-in requests per minute per client IP and 30 renewal requests per minute per client IP, both configurable in deployment settings.
- Client-side token storage from decision 41, with the access token in memory and the refresh token in browser local storage, belongs to the management frontend feature that consumes these tokens. This feature provides the server side behavior it relies on.
- The management frontend is expected to coordinate refresh across its browser tabs so only one renewal request runs at a time. This is a consumer-facing assumption for the frontend feature, not a requirement enforced by this server-side feature; the server-side race behavior is defined by FR-014. Two tabs sharing one refresh token and renewing at once trigger the reuse rule and revoke the family.
- Decision 41 covers the shop's future customer accounts with the same mechanism. No second auth backend is built; the shop frontend origin joins the same CORS allowlist when the shop deploys separately.
- The shop's current server-rendered pages and anonymous public reads need no token and no CORS, and stay as they are.
- Existing account, role, and store-scope rules from the foundation spec remain in force. This feature does not change the permission matrix.

## Out of Scope

- Staff screen user interfaces, the management frontend deploy, and its build tooling.
- Product image upload and storage from decision 44.
- Browser test tooling deferred by decision 40.
- Shop customer accounts, shop sign-in screens, and moving the shop to its own static deploy.
- A second authentication backend or per-frontend token system.
