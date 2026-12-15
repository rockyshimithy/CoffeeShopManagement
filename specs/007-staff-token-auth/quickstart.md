# Quickstart: M7 Split Frontend Auth

A runnable proof that the auth slice works end to end. Run every command from the repository
root. This guide validates `contracts/api.md`; field rules live there.

## Prerequisites

- Docker and Docker Compose
- `uv` installed
- Port 8000 free for the API, port 27017 free for MongoDB
- A running replica set, because this project uses the Compose MongoDB

## 1. Start MongoDB and apply the migration

```bash
docker compose up -d mongo
uv run python src/manage.py migrate
```

Expected: `identity` applies `0004_tokens_and_token_version`, which adds `token_version` and
the two token collections. No other app reports new work.

## 2. Create an admin and start the server with a listed origin

```bash
make admin EMAIL=owner@example.com PASSWORD=change-me-now
CORS_ALLOWED_ORIGINS=http://localhost:5173 make run-dev
```

In another terminal, continue with the API calls below.

## 3. Sign in and read the profile

```bash
LOGIN=$(curl -sS -X POST http://127.0.0.1:8000/api/auth/login/ \
  -H 'Content-Type: application/json' \
  -d '{"email":"owner@example.com","password":"change-me-now"}')
ACCESS=$(printf '%s' "$LOGIN" | python3 -c 'import json,sys; print(json.load(sys.stdin)["access_token"])')
REFRESH=$(printf '%s' "$LOGIN" | python3 -c 'import json,sys; print(json.load(sys.stdin)["refresh_token"])')
curl -sS http://127.0.0.1:8000/api/auth/me/ -H "Authorization: Bearer $ACCESS"
```

Expected: login JSON has the profile plus `access_token`, `refresh_token`, `token_type:
"Bearer"`, and `expires_in: 900`. No `sessionid` cookie is set. The `/auth/me/` call answers 200
with the profile. Calling `/auth/me/` without the header answers 401.

## 4. Rotate the refresh token and prove reuse detection

```bash
RENEW=$(curl -sS -X POST http://127.0.0.1:8000/api/auth/refresh/ \
  -H 'Content-Type: application/json' \
  -d "{\"refresh_token\":\"$REFRESH\"}")
ACCESS2=$(printf '%s' "$RENEW" | python3 -c 'import json,sys; print(json.load(sys.stdin)["access_token"])')
REFRESH2=$(printf '%s' "$RENEW" | python3 -c 'import json,sys; print(json.load(sys.stdin)["refresh_token"])')
curl -sS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8000/api/auth/me/ \
  -H "Authorization: Bearer $ACCESS2"
curl -sS -o /dev/null -w '%{http_code}\n' -X POST http://127.0.0.1:8000/api/auth/refresh/ \
  -H 'Content-Type: application/json' -d "{\"refresh_token\":\"$REFRESH\"}"
curl -sS -o /dev/null -w '%{http_code}\n' -X POST http://127.0.0.1:8000/api/auth/refresh/ \
  -H 'Content-Type: application/json' -d "{\"refresh_token\":\"$REFRESH2\"}"
```

Expected: the new access token answers 200, reusing the spent `$REFRESH` answers 401, and the
newest `$REFRESH2` also answers 401 because reuse revoked the whole family.

## 5. Sign out revokes renewal

Sign in again to get a fresh pair and keep its refresh token:

```bash
LOGIN_NEW=$(curl -sS -X POST http://127.0.0.1:8000/api/auth/login/ \
  -H 'Content-Type: application/json' \
  -d '{"email":"owner@example.com","password":"change-me-now"}')
REFRESH_NEW=$(printf '%s' "$LOGIN_NEW" | python3 -c 'import json,sys; print(json.load(sys.stdin)["refresh_token"])')
curl -sS -o /dev/null -w '%{http_code}\n' -X POST http://127.0.0.1:8000/api/auth/logout/ \
  -H 'Content-Type: application/json' -d "{\"refresh_token\":\"$REFRESH_NEW\"}"
curl -sS -o /dev/null -w '%{http_code}\n' -X POST http://127.0.0.1:8000/api/auth/refresh/ \
  -H 'Content-Type: application/json' -d "{\"refresh_token\":\"$REFRESH_NEW\"}"
```

Expected: logout is 204 and the later renewal is 401.

## 6. Password change keeps the caller and cuts off the old tokens

Sign in again to get a fresh pair and bind both tokens:

```bash
LOGIN_CHANGE=$(curl -sS -X POST http://127.0.0.1:8000/api/auth/login/ \
  -H 'Content-Type: application/json' \
  -d '{"email":"owner@example.com","password":"change-me-now"}')
ACCESS=$(printf '%s' "$LOGIN_CHANGE" | python3 -c 'import json,sys; print(json.load(sys.stdin)["access_token"])')
REFRESH=$(printf '%s' "$LOGIN_CHANGE" | python3 -c 'import json,sys; print(json.load(sys.stdin)["refresh_token"])')
```

Then change the password and confirm the fresh pair works while the old tokens fail:

```bash
CHANGED=$(curl -sS -X PATCH http://127.0.0.1:8000/api/auth/me/ \
  -H "Authorization: Bearer $ACCESS" \
  -H 'Content-Type: application/json' \
  -d '{"password":"a-brand-new-password-456"}')
ACCESS_CHANGED=$(printf '%s' "$CHANGED" | python3 -c 'import json,sys; print(json.load(sys.stdin)["access_token"])')
curl -sS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8000/api/auth/me/ \
  -H "Authorization: Bearer $ACCESS_CHANGED"
curl -sS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8000/api/auth/me/ \
  -H "Authorization: Bearer $ACCESS"
curl -sS -o /dev/null -w '%{http_code}\n' -X POST http://127.0.0.1:8000/api/auth/refresh/ \
  -H 'Content-Type: application/json' -d "{\"refresh_token\":\"$REFRESH\"}"
```

Expected: the PATCH response has a new token pair, the new access token answers 200
immediately, the old access token answers 401, and the old refresh token answers 401.

## 7. Check CORS

```bash
curl -sS -i -X OPTIONS http://127.0.0.1:8000/api/auth/me/ \
  -H 'Origin: http://localhost:5173' \
  -H 'Access-Control-Request-Method: GET' \
  -H 'Access-Control-Request-Headers: authorization'
curl -sS -i -X OPTIONS http://127.0.0.1:8000/api/auth/me/ \
  -H 'Origin: http://evil.example' \
  -H 'Access-Control-Request-Method: GET' \
  -H 'Access-Control-Request-Headers: authorization'
```

Expected: the listed origin gets `Access-Control-Allow-Origin: http://localhost:5173` and
allowed headers including `Authorization`, with no `Access-Control-Allow-Credentials`.
The unlisted origin gets no allow-origin header. A listed origin with no bearer token still
gets 401 from a protected route.

## 8. Check throttling

Restart the server with a small limit so the proof is quick:

```bash
AUTH_LOGIN_THROTTLE_RATE=2/min make run-dev
```

In another terminal, send three bad logins for the same email from the same IP. The third
answers 429 and returns no token or account data. The limit is configurable; returning to the
default requires only an environment change and restart.

## 9. Automated verification

```bash
uv run pytest
uv run ruff check .
uv run ruff format --check .
```

Expected: the full suite passes, including the updated `tests/test_auth.py` and the new token
lifecycle, throttling, and CORS tests. The existing tests from before this feature still pass
under the bearer token fixture.
