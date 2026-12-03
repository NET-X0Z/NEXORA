# NEXORA Security Lab

NEXORA is a defensive web-security learning portal published as a static website on GitHub Pages.

## Stack
- Next.js 15 App Router with static export
- React 19
- TypeScript (strict)
- GitHub Actions deployment
- No database, backend API, or user secrets

## Run locally
Requirements: Node.js 20.9+ and npm.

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

The production build exports static files into the `out/` directory. GitHub Actions adds the repository base path during deployment.

## GitHub Pages deployment
1. Open repository Settings → Pages.
2. Under Build and deployment, select **GitHub Actions** as the source.
3. Merge the reviewed `nexora-rebuild` branch into `main`.
4. A deployment workflow publishes the `out/` directory from `main`.

Expected project URL: https://net-x0z.github.io/NEXORA/

## Security notes
- The input validation demonstration runs entirely in the browser. It does not send or store the entered text.
- This repository intentionally has no server API, authentication, database, file upload, or command execution.
- The Content Security Policy is delivered through a meta element. Meta-delivered CSP does not support every directive; in particular it cannot replace HTTP response headers such as HSTS or X-Frame-Options.
- GitHub Pages does not provide a configurable application server or custom response-header configuration.
- This starter is a learning baseline, not a certification or guarantee of security.

## Authorized Kali Linux checks
Only inspect the public NEXORA website or a local copy that you own or are explicitly authorized to test. Keep checks non-destructive and within the agreed scope. See [docs/KALI_TESTING.md](docs/KALI_TESTING.md).
