# NEXORA Security Lab

NEXORA is a defensive web-security learning portal designed for local practice and authorized assessment.

## Stack
- Next.js 15 App Router
- React 19
- TypeScript (strict)
- No database or user secrets in the starter build

## Requirements
- Node.js 20.9+
- npm

## Run locally
```bash
npm install
npm run dev
```
Open http://localhost:3000.

## Quality checks
```bash
npm run lint
npm run typecheck
npm run build
```

## Security baseline
- Security headers: CSP, HSTS, frame protection, MIME sniffing protection, referrer policy, and restrictive browser permissions.
- API input validation with strict JSON content-type, same-origin checks, body-size limits, and bounded field lengths.
- No secrets, passwords, or personal data are collected by the demo.
- Error responses avoid stack traces and internal implementation details.
- The lab endpoint returns structured JSON and never renders submitted input as HTML.
- The app intentionally contains no intentionally vulnerable SQL, command execution, file upload, or authentication bypass exercises.

## Authorized Kali Linux checks
Only test the local instance you started or a system for which you have explicit permission.

Check response headers:
```bash
curl -I http://127.0.0.1:3000
```

Check the public health endpoint:
```bash
curl -i http://127.0.0.1:3000/api/health
```

Use OWASP ZAP in passive/baseline mode against your own local instance. Review findings, document evidence, and fix issues before retesting.

## Important production notes
This starter is a learning baseline, not a certification or guarantee of security. Before public deployment:
1. Configure HTTPS at the hosting provider.
2. Review CSP against the exact production build; remove unsafe-inline by implementing a nonce-based policy if compatible with the deployment.
3. Add an external rate-limit store (for example Redis) if public APIs are introduced.
4. Add authentication only when needed, with MFA, secure cookie/session settings, and server-side authorization.
5. Add automated dependency scanning and CI checks.
6. Review Supabase/database RLS before adding persistent user data.

Never test third-party systems without written authorization.
