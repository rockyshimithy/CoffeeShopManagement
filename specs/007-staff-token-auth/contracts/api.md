# API Contract: M7 Split Frontend Auth

All routes live under `/api/` unless stated otherwise. The JSON API accepts a bearer access
token in the `Authorization` header and does not authenticate session cookies. Django admin
under `/admin/` keeps Django session sign in. Public shop routes under `/api/public/` remain
anonymous.

## Common rules

- Access credential: `Authorization: Bearer <access_token>`.
- Bearer tokens are opaque strings to clients. Their internal format is not a client contract.
- Token responses contain `token_type: "Bearer"` and `expires_in` in seconds for the access
  token. Refresh token lifetime is the 30 day absolute family deadline and is not sent on every
  response.
- A missing, malformed, expired, revoked, or invalid access token is answered as 401
  unauthenticated. The response includes a `WWW-Authenticate: Bearer` challenge.
- A token never appears in a URL, query string, response error body, or server log.
- A failed renewal uses one generic 401 body for unknown, spent, revoked, expired, and
  deactivated-account cases: `{"detail": "Invalid refresh token."}`.
- Throttled sign in and renewal answer 429 and do not issue tokens or account data.
- Identifiers are 24 character ObjectId hex strings, as elsewhere in the API.

## Routes

### `POST /api/auth/login/`

Request:

```json
{
  "email": "ana@example.com",
  "password": "secret"
}
```

Success 200: the existing account profile fields plus the token fields.

```json
{
  "id": "65f1c0a2b3d4e5f6a7b8c9d0",
  "email": "ana@example.com",
  "role": "MANAGER",
  "store_ids": ["65f1c0a2b3d4e5f6a7b8c9d1"],
  "is_active": true,
  "first_name": "Ana",
  "last_name": "",
  "date_joined": "2026-11-24T10:00:00Z",
  "access_token": "<opaque access token>",
  "refresh_token": "<opaque refresh token>",
  "token_type": "Bearer",
  "expires_in": 900
}
```

No session cookie is created. A missing field is 400. An unknown email, wrong password, or
deactivated account is 401 with `{"detail": "Invalid email or password."}`. This route is rate
limited per client IP.

### `POST /api/auth/refresh/`

Request:

```json
{
  "refresh_token": "<opaque refresh token>"
}
```

Success 200:

```json
{
  "access_token": "<new opaque access token>",
  "refresh_token": "<new opaque refresh token>",
  "token_type": "Bearer",
  "expires_in": 900
}
```

The presented refresh token is spent. The new refresh token has the same absolute family
deadline as the credential event that created the family: the original sign in or the
self-service password change. A second use of a spent token revokes the entire family,
including any pair issued to the first request, and answers 401. Two simultaneous renewals
with the same token: the second is treated as reuse and revokes the family. Missing
`refresh_token` is 400. This route is rate limited per client IP.

### `POST /api/auth/logout/`

Request:

```json
{
  "refresh_token": "<opaque refresh token>"
}
```

Success 204 with no body. When the token matches a family, that entire family is revoked, so no
later renewal with any member succeeds. An unknown or already revoked token still answers 204
so the endpoint is idempotent and does not reveal whether the token existed. A missing
`refresh_token` field is 400. No access token is required to call this route, so a person
whose access token has expired can still sign out.

### `GET /api/auth/me/`

Requires a valid bearer access token. Answers 200 with the account profile. No token pair is
returned on a read.

### `PATCH /api/auth/me/`

Requires a valid bearer access token. The writable profile fields stay the same. When the
request includes a new valid `password`, the response is the updated profile plus a fresh
`access_token`, `refresh_token`, `token_type`, and `expires_in`, and all previous families for
the account are revoked in the same transaction. The old access token is refused on its next
request. When no password is sent, the response is the profile without token fields. A weak
password is 400 and changes nothing.

### `PATCH /api/accounts/<id>/`

Requires the existing account change permission. When the actor is the target account and
changes its own password, the response has the updated account plus the same fresh token
fields as `PATCH /api/auth/me/`. When an admin or manager changes another account's password,
all of that target's families are revoked and its old access tokens are refused on the next
request, but no token pair is returned for the target.

### Protected staff routes

Every existing staff route under `/api/` uses the bearer access token. Missing, invalid, or
expired tokens are 401. Valid tokens resolve the live user and keep every existing role and
store scoped refusal unchanged, including forbidden responses for out-of-scope records.

## CORS

- Configured origins come from `CORS_ALLOWED_ORIGINS`, one explicit `scheme://host[:port]`
  value per entry. A wildcard is never allowed. Entries with a trailing slash, path, query, or
  fragment are ignored.
- A request from a listed origin receives `Access-Control-Allow-Origin` with that exact
  origin. A preflight from a listed origin receives allowed methods and headers including
  `Authorization` and `Content-Type`.
- An unlisted origin receives no allow-origin permission.
- No response sends `Access-Control-Allow-Credentials`, and cookies are not used for any
  cross-origin API call.
- CORS never substitutes for authentication: a listed origin without a valid token still gets
  401 on protected routes.

## Throttling

- Sign in defaults to 10 requests per minute per client IP.
- Renewal defaults to 30 requests per minute per client IP.
- Rates are configured in settings from the environment and can change without a code change.
- Over-limit requests answer 429 with a throttled detail and no token pair or account data.
  One client IP being throttled does not affect another client IP.
