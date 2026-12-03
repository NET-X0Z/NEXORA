# Kali Linux — authorized checks for the static site

NEXORA is hosted as a static website on GitHub Pages. It has no backend API, database, login, or server-side validation endpoint.

## 1. Check the published site

After GitHub Pages deployment is complete, open the project URL from the repository's Settings → Pages.

## 2. Inspect public response headers

Use this only for the NEXORA site you own:

```bash
curl -sSI https://net-x0z.github.io/NEXORA/
```

Review the headers returned by GitHub Pages. Some protections are controlled by the hosting provider and cannot be set from this repository.

## 3. Understand the browser validation demo

Open the Security Lab page and submit ordinary sample text. The demo applies a 500-character limit in the browser. It does not send the input to an API and does not store it.

## 4. Scope

Do not scan public IPs, other people's devices, school networks, or services you do not own. Only perform non-destructive checks against this NEXORA project or another target for which you have explicit permission.
