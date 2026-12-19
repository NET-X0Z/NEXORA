# NEXORA MOTION — ChatGPT Integration

## Current status

The editor currently supports a portable project file: `.nexora.json` (schema version 3).
Use **Ekspor proyek** in NEXORA MOTION to download the project, then provide that file to ChatGPT for editing or generation. Import the returned compatible project with **Impor proyek**.

This is a file-based handoff, not a live ChatGPT connection.

## Why a backend is required for live integration

The current website is deployed as a static GitHub Pages export. It cannot safely:
- keep an OpenAI API key secret,
- receive authenticated ChatGPT Action requests,
- store projects for later retrieval, or
- run server-side project generation.

Never put an OpenAI API key in browser JavaScript, a public GitHub repository, or a `.env` file committed to Git.

## Target live workflow

1. A private backend is deployed on a server platform (for example Vercel).
2. The backend validates a project request and stores the project in a database or object store.
3. A ChatGPT Custom GPT Action sends a structured scene/timeline specification to that backend.
4. The backend returns a short-lived project ID and a one-time import URL or project JSON.
5. NEXORA MOTION imports the project and renders it locally in the browser.

## Required production components

- Server-side authentication for the ChatGPT Action (never expose secrets to the browser).
- Project schema validation, size limits, rate limits, and ownership checks.
- Persistent storage (for example Supabase) and expiring project download tokens.
- A documented OpenAPI Action schema using the final deployed backend URL.
- Integration tests for invalid payloads, oversized media, expired tokens, and cross-user access.

## Important limitations

The current editor is still an early browser-based editor. It now has image/video/audio imports, canvas video preview, audio preview, WebM recording with audio tracks where supported, keyframe interpolation presets, editable transform keyframes, layer ordering/duplication, geometry controls, blur and blend modes. It still does not provide professional MP4/H.264 export, a complete audio/video compositing engine, masking/mattes, a full effects stack, waveform editing, or a true Bézier Graph Editor. Do not advertise feature parity until these are implemented and tested. These must be implemented and tested before claiming feature parity with Alight Motion.

## Project file format

The exported JSON includes:
- `format: "NEXORA-MOTION"`
- `version: 3`
- project name, duration, frame rate, canvas dimensions
- layers and their keyframes

ChatGPT-generated project JSON must preserve this format and the layer/keyframe fields expected by the editor.

## Current editor capabilities (implementation notes)

- The canvas renderer evaluates transform keyframes deterministically using linear, ease-in, ease-out, ease-in-out, and hold interpolation.
- Image assets are decoded and cached; video assets are decoded into a browser video element and drawn to the canvas at the playhead.
- Audio assets are previewed in sync with the project playhead and are included in WebM capture through Web Audio when the browser permits it.
- Blend modes use Canvas 2D compositing; blur is a canvas filter.
- Media is embedded as data URLs in project JSON. Large projects can exceed browser storage quotas; use exported project files for backup.
- MP4/H.264 export, masks, keyframe graph editing, waveform editing, and robust media relinking remain outstanding.
