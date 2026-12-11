# Social House Learning CRM

CRM application for Social House Learning, built with the Next.js App Router,
TypeScript, Tailwind CSS, and Supabase PostgreSQL. This repository contains CRM
functionality only and remains separate from HRM and the gateway.

## Public access model

The CRM has no sign-in screen or route protection. Its server-side Supabase
client uses only the public anon key. RLS grants anonymous read/write access to
CRM business records belonging to the single existing `Social House Learning`
organization.

Anyone who can reach the CRM can read, create, update, and delete leads,
contacts, companies, deals, tasks, follow-ups, and activities. This includes
customer contact details and deal values. Use this model only with the explicit
understanding that CRM business data is public.

The shared `public.organizations` and `public.profiles` tables are not granted
anonymous access. The public workspace resolver exposes only the organization
ID needed for RLS and the CRM reporting currency. Profile, role, and membership
management, including employee assignment fields, is unavailable without
authentication. CRM RLS remains enabled and scopes public access to the
organization named above; HRM tables and policies are not changed.

## Local setup

1. For deployed CRM access, no Supabase key or email verification is required
   from interns. Vercel contains the project's public Supabase configuration.
   Do not share or commit API keys.
2. Local developers who run the app themselves can copy `.env.example` to
   `.env.local` and obtain the public project values from an approved maintainer.
   Never put a service-role or private key in the frontend.
3. In the existing Supabase project, verify that
   `supabase/migrations/20261209000100_create_crm_schema.sql` has already been
   applied. If the CRM schema is not present, review and apply the base schema
   migration first. Do not rerun it on an existing CRM database.
4. Apply `supabase/migrations/20261209181000_enable_public_crm_access.sql` in
   the Supabase SQL Editor. It does not create organizations or profiles and
   does not expose the shared organization/profile tables.
5. Confirm exactly one organization named `Social House Learning` exists. The
   public resolver intentionally fails if there are zero or multiple matches.
6. Install and start the app:

   ```sh
   npm install
   npm run dev
   ```

   Open `http://localhost:3000` (or the port selected by Next.js). The legacy
   `/login` URL redirects to the dashboard.

## CRM modules

- Live dashboard metrics, pipeline, conversion analytics, and recent activities.
- Searchable, filterable, paginated CRUD for leads, contacts, companies, deals,
  tasks, follow-ups, and activities.
- Lead conversion to a contact and, when company information exists, an
  associated company and optional deal; conversion activity is recorded in the
  database transaction.
- Record detail views, activity histories, and company relationships.
- Date-filtered lead, deal, and task reports, plus CSV exports of actual
  filtered records.
- Public workspace settings for reporting currency; profile preferences and
  role management are unavailable without sign-in.
- Explicit configuration, loading, empty, and error states. The app creates no
  demo records or seed data.

## Gateway and Vercel

Set `NEXT_PUBLIC_BASE_PATH=/crm` at build time to serve the app behind the
gateway. Set `NEXT_PUBLIC_APP_ORIGIN` to the gateway's HTTPS origin for the
CRM/HRM switcher. These variables are not used for authentication redirects.
Configure `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in the
CRM Vercel project.

## Checks

```sh
npm run lint
npm run build
```
