# Kali Linux — authorized local checks

This guide is limited to the NEXORA instance you run yourself.

## 1. Start NEXORA

On the device hosting the project:

```bash
npm install
npm run dev
```

Keep the server bound to localhost for initial checks. Open http://127.0.0.1:3000.

## 2. Inspect response headers

```bash
curl -sSI http://127.0.0.1:3000
```

Review Content-Security-Policy, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy, and Cache-Control.

## 3. Check the health endpoint

```bash
curl -i http://127.0.0.1:3000/api/health
```

Expected response: HTTP 200 with a small JSON status object.

## 4. Check the validation endpoint

Send a normal JSON value to the local endpoint. It should return structured JSON and must not render the value as HTML.

```bash
curl -i -X POST http://127.0.0.1:3000/api/lab/validate \
  -H 'Content-Type: application/json' \
  -H 'Origin: http://127.0.0.1:3000' \
  --data '{"value":"hello from my local lab"}'
```

Try a request with a missing or incorrect Origin header and confirm it is rejected.

## 5. Scope

Do not scan public IPs, other people's devices, school networks, or services you do not own. Keep all checks on 127.0.0.1 or another explicitly authorized lab target.
