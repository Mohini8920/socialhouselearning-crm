# Social House Learning CRM

CRM application for Social House Learning, built with the Next.js App Router,
TypeScript, Tailwind CSS, Supabase Auth, and Supabase PostgreSQL. This
repository contains CRM functionality only.

## Current implementation

- Supabase Google OAuth sign-in/sign-out and protected CRM routes. Workspace
  access requires organization membership provisioned by an administrator.
- A live dashboard for leads, contacts, companies, deals, tasks, pending
  follow-ups, won revenue/value, lead conversion, pipeline, and actual recent
  activities.
- Searchable, filterable, paginated CRUD for leads, contacts, companies, deals,
  tasks, follow-ups, and activities, with related-record selection, validation,
  destructive-action confirmation, and row-level access enforcement.
- Lead conversion to a contact and, when company information exists, an
  associated company. Conversion can also create a deal and records the actual
  conversion activity in one database transaction.
- Record detail views, lead/contact/deal activity histories, and company
  contact/deal relationships.
- Date-filtered lead, deal, and task reports, plus authenticated CSV exports
  of actual filtered CRM records.
- Organization preferences, profile/date-format settings, role assignment for
  admins, and a live database-connection status.
- Tenant-scoped CRM schema, indexes, database functions, and row-level security
  in `supabase/migrations/20261209000100_create_crm_schema.sql`.
- Explicit configuration, loading, empty, and error states. The migration
  creates no organizations, demo users, seed data, or sample business records.

## Local setup

1. Use the existing Supabase project. Copy `.env.example` to `.env.local` only
   if the local file does not already exist.
2. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to
   values from the same project. Never put a service-role key in the frontend
   or `.env.example`.
3. Before applying any migration, inspect the existing project's migration
   history and schema. Do not rerun the CRM migration if its tables already
   exist.
4. Configure Google OAuth:
   - In Supabase **Authentication → Sign In / Providers**, enable Google and
     enter the OAuth client ID and client secret from Google Cloud. Keep the
     client secret in Supabase only; it is not an application environment
     variable.
   - In Google Cloud, add the Supabase project's OAuth callback URL shown by
     Supabase (normally `https://<project-ref>.supabase.co/auth/v1/callback`)
     to the OAuth client's authorized redirect URIs.
   - In Supabase **Authentication → URL Configuration**, add the CRM callback
     to the redirect URL allow list: `http://localhost:4000/auth/callback` for
     local development, plus the deployed CRM callback URL. Include the
     configured base path, such as `/crm/auth/callback`, when deploying behind
     the gateway.
5. Sign in once with Google using the person who will own CRM administration.
   The database trigger creates their profile, but does not assign organization
   membership or admin privileges.
6. In the Supabase SQL editor, run this one-time bootstrap after replacing the
   email with that admin's Google email. It reuses the named organization if
   exactly one exists, creates it otherwise, and refuses ambiguous or
   conflicting membership:

   ```sql
   do $$
   declare
     admin_user_id uuid;
     target_organization_id uuid;
     organization_count integer;
   begin
     select id into strict admin_user_id
     from auth.users
     where lower(email) = lower('replace-with-admin-google-email');

     select count(*) into organization_count
     from public.organizations
     where name = 'Social House Learning';

     if organization_count > 1 then
       raise exception 'Multiple Social House Learning organizations exist; resolve this manually.';
     elsif organization_count = 1 then
       select id into target_organization_id
       from public.organizations
       where name = 'Social House Learning';
     else
       insert into public.organizations (name)
       values ('Social House Learning')
       returning id into target_organization_id;
     end if;

     update public.profiles
     set organization_id = target_organization_id, role = 'admin'
     where id = admin_user_id
       and (
         organization_id is null
         or organization_id = target_organization_id
       );

     if not found then
       raise exception 'The account already belongs to a different organization; no membership was changed.';
     end if;
   end;
   $$;
   ```

   Keep initial organization and admin provisioning restricted to a trusted
   project administrator. Never run this bootstrap for an intern account.
7. Review and apply `supabase/migrations/20261209000200_add_crm_member_by_email.sql`
   in the existing project. Do not rerun the original schema migration.
8. Start the development server with `npm run dev`.

### Adding interns

After an organization admin has been provisioned and the member-helper
migration has been applied, interns can join without passwords or manual UUID
lookup:

1. Each intern signs in once with their Google account.
2. The organization admin opens **Settings → Roles & permissions** and enters
   the same Google email under **Add as Member**.
3. The app assigns the existing account the `member` role. It does not send an
   email invitation, move accounts from another organization, or grant admin
   permissions.

The helper is defined in
`supabase/migrations/20261209000200_add_crm_member_by_email.sql`. Review and
apply this migration in the existing Supabase project before using the form;
do not rerun the original schema migration.

Without valid Supabase configuration, the application shows setup instructions
instead of fabricated CRM data. When authenticated but not provisioned into an
organization, the user must be assigned to one before CRM data is accessible.

## Gateway deployment

Set `NEXT_PUBLIC_BASE_PATH=/crm` at build time to serve this Next.js app behind
the gateway at `/crm`. Next.js routing and its `Link` components handle the
configured base path; do not hardcode a local development hostname. Set
`NEXT_PUBLIC_APP_ORIGIN` to the Gateway's canonical HTTPS origin so OAuth and
protected-route redirects remain on the unified domain. The common CRM/HRM
switcher appears in the sidebar when this base path is enabled.

## Checks

```sh
npm run lint
npm run build
```
