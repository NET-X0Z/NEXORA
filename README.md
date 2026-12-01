# NEXORA — AI Digital Civilization

NEXORA is a multi-tenant workspace for digital organizations, AI agents, task coordination, and controlled automation. The 3D Universe is intentionally deferred until after the MVP.

## Stack
- Next.js App Router + TypeScript
- Supabase Auth, PostgreSQL, RLS, and Storage integration scaffold
- Multi-provider AI architecture; mock provider first
- GitHub Actions CI

## Local development
1. Use Node.js 22 or newer.
2. Copy `.env.example` to `.env.local`.
3. Set a dedicated Supabase project URL and publishable key.
4. Run `npm install`, then `npm run dev`.

## Database setup
Review and apply `supabase/migrations/202612010001_initial_platform.sql` to a dedicated NEXORA Supabase project. Do not apply it to another application's database. It enables RLS on exposed tables and scopes tenant-owned records by organization membership.

## Secrets
Never commit Supabase secret/service-role keys or AI provider credentials. Provider secrets must remain server-side.

## Current implementation
Includes responsive landing page, signup/login screens, session-aware dashboard, Supabase SSR clients, initial multi-tenant schema, and CI checks. AI execution is not enabled yet; mock-first execution, provider adapters, quotas, approval gates, and full organization management remain follow-up implementation work. No paid provider is activated automatically.
