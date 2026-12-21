# Supabase migration reconciliation and security review

## Scope and evidence

This report distinguishes evidence found in the `classsync-dev` repository
from read-only live catalog findings supplied with the task. No live database
connection was made from this worktree and no SQL was executed.

### Repository evidence

The reconciliation inspected the repository at commit
`15bb58d85b5a21714a735c042c9311b60a33e6da`, including tracked files and
history. That tracked state had no Supabase project configuration, tracked
migrations, or database grant/policy definitions. The report and proposed
migration in this worktree are local deliverables and have not been applied.

### Supplied live database evidence

The following are the user's read-only catalog findings, not independently
queried by this worktree:

The supplied live-project context says six migrations have been applied:

1. `create_student_profiles`
2. `harden_signup_domain_function`
3. `classsync_rbac_foundation`
4. `add_date_of_birth_to_profiles`
5. `classsync_multibranch_academic_foundation`
6. `academic_resource_text_content`

The same context reports PostgreSQL 17, 12 public tables with RLS enabled, 7
private tables, 16 departments, 10 academic programmes, and 82 academic
semesters. All 12 public tables are owned by `postgres`.

- `authenticated` has an explicit `TRUNCATE` grant, granted by `postgres`, on
  11 public tables. `profiles` is the exception.
- `anon` has no effective `TRUNCATE` privilege on the existing public tables;
  `service_role` has effective `TRUNCATE` on all 12.
- No `PUBLIC` table-level grants or unexpected inherited membership path for
  `authenticated` were found.
- Defaults for tables created by `postgres` in `public` grant `TRUNCATE` to
  `anon`, `authenticated`, and `service_role`.
- Defaults for tables created by `supabase_admin` in `public` grant
  `TRUNCATE` to `anon`, `authenticated`, `postgres`, and `service_role`.
- The current SQL execution role is `postgres`, which is not a member of
  `supabase_admin`.

## Migration reconciliation

At the inspected base commit, there was no `supabase/` directory, Supabase
project configuration, tracked SQL migration, or schema/grant documentation.
`README.md` describes the application and authentication setup but has no
database migration history. Repository history contains no tracked
`supabase/` files. The only migration file in this worktree is the newly
prepared, unapplied security migration. The local Supabase CLI and `psql` are
also unavailable.

The repository therefore establishes that the migration sources were not
committed to the inspected branch/history. It does not establish why they were
omitted. They may have been applied outside this repository, but that cannot be
confirmed from the available evidence. The six historical migration bodies
cannot be recovered from filenames, application code, or the schema summary
without inventing SQL; none have been reconstructed.

Some current application-level column usage is visible in
`lib/profile.ts`, `lib/profile-data.ts`,
`app/profile/setup/actions.ts`, and `lib/dashboard-data.ts`. Together with the
schema contract supplied in the task and prior project context, this supports
application projections and relationship checks for profile, department,
programme, semester, batch, and section data. It does not recover the
historical `CREATE TABLE` statements, full column types/defaults, constraints,
indexes, triggers, grants, RLS policies, or function definitions.

### Information still needed

- Original SQL bodies and exact version timestamps for all six applied
  migrations.
- Full ACL inventory for privileges other than `TRUNCATE` (including
  `MAINTAIN`, `REFERENCES`, and `TRIGGER`) and exact table names associated
  with each supplied finding.
- Current definitions of public RLS policies and private-schema grants.
- Definitions, owners, `SECURITY DEFINER` settings, and `search_path` values
  for database functions, particularly
  `is_current_user_primary_owner()`.
- Exact policy predicates and target columns for academic resources and
  announcements.
- An authorized administrative path to review or change `supabase_admin`'s
  default privileges; the current `postgres` role cannot modify them.

Restore historical migrations only from an authoritative Supabase migration
history, backup, or trusted project artifact. Do not treat a newly written
hardening migration as a substitute for missing historical migrations.

## Security review findings

The repository security review found no confirmed application vulnerability
within the inspected source. The relevant limits are:

- The student route validates authenticated claims before querying the
  student's profile (`lib/student-session.ts`); profile loading is by the
  authenticated subject ID (`lib/profile-data.ts`).
- Profile updates filter by the authenticated user ID and validate the
  selected academic relationships before saving
  (`app/profile/setup/actions.ts`).
- The admin route uses `is_current_user_primary_owner()` before granting the
  primary-owner dashboard (`app/admin/page.tsx`). Its database definition and
  grants are absent locally, so its internal authorization and
  `SECURITY DEFINER` safety cannot be evaluated from this checkout.
- Dashboard content queries use the session-bound Supabase client and depend
  on RLS for row access (`lib/dashboard-data.ts`). The code cannot establish
  whether existing policies correctly target programmes, semesters, batches,
  sections, resource visibility, or announcements.
- No pre-existing local SQL policy, private-schema grant, function, or
  `search_path` definitions were found. The supplied table-grant findings are
  detailed above; policy definitions, owner-function execution grants, and
  leaked-password protection were not independently checked by this worktree.

The reported `SECURITY DEFINER` owner-function execution finding is not
addressed by this migration. It is intentionally left unchanged pending a
separate review of its implementation and callers. The leaked-password
protection setting is an Auth configuration concern and is outside this SQL
migration.

## Proposed unapplied privilege migration

File: `supabase/migrations/20261221144710_revoke_authenticated_truncate.sql`

The migration requires `current_user` to be `postgres`, then:

1. Revokes only `TRUNCATE` from `anon` and `authenticated` on every current
   ordinary or partitioned table in `public`.
2. Checks that neither role has effective `TRUNCATE` on each table after the
   revoke. It snapshots and compares `service_role`'s effective
   `TRUNCATE` state per table.
3. Revokes `TRUNCATE` from `anon` and `authenticated` in the
   `postgres`-owned, `public`-schema table defaults.
4. Checks that no effective default `TRUNCATE` for `anon` or `authenticated`
   remains in either the global or `public` defaults for tables created by
   `postgres`. It also checks that `service_role` retains its existing
   effective `postgres` default `TRUNCATE`.

All work and postcondition checks are in one `DO` statement. Any failed
precondition or postcondition raises an exception and rolls back that
statement. `supabase_admin` defaults are not touched: the supplied execution
role is not a member of `supabase_admin`, so attempting to change those
defaults would be unauthorized. Consequently, tables created by
`supabase_admin` may still grant `TRUNCATE` to `anon` and `authenticated`;
this migration does **not** close all future `TRUNCATE` exposure.

The migration does not alter `SELECT`, `INSERT`, `UPDATE`, `DELETE`,
`MAINTAIN`, `REFERENCES`, or `TRIGGER`; any RLS policy, schema usage, role
membership, or non-`TRUNCATE` service-role privilege. Revokes use the default
restrict behavior, not `CASCADE`.

### Before/after privilege matrix

| Scope | Before (supplied live catalog findings) | After this migration (required postconditions) |
|---|---|---|
| Current public base/partitioned tables: `anon` | No effective `TRUNCATE` on the existing 12 tables. | No effective `TRUNCATE`; checked for each current table. |
| Current public base/partitioned tables: `authenticated` | Explicit `TRUNCATE` from `postgres` on 11 of 12 tables; `profiles` is the exception; no `PUBLIC` grant or unexpected inherited path. | No effective `TRUNCATE`; checked for each current table and migration aborts if still effective. |
| Current public base/partitioned tables: `service_role` | Effective `TRUNCATE` on all 12 tables. | Per-table effective `TRUNCATE` state is compared before and after the revoke. |
| Other current table privileges and RLS | Exact ACL details are not included in the supplied findings; all 12 public tables have RLS enabled. | Unchanged: SQL revokes only `TRUNCATE`; no policy or RLS statements. |
| `postgres` defaults for future public tables | `TRUNCATE` granted to `anon`, `authenticated`, and `service_role`. | `anon` and `authenticated` must have no effective default `TRUNCATE`; `service_role` must retain it. Global defaults are checked as well. |
| `supabase_admin` defaults for future public tables | `TRUNCATE` granted to `anon`, `authenticated`, `postgres`, and `service_role`. | Unchanged; remains a future exposure until an authorized administrator addresses it. |
| `MAINTAIN`, `REFERENCES`, `TRIGGER`, and other unrequested privileges | Not fully inventoried in the supplied findings. | Unchanged and outside this migration. |

## RLS regression test plan

Run these checks in a disposable/staging Supabase project after capturing its
pre-change ACL and policy inventory. Do not use production for test mutations.
Before any production application, review the `supabase_admin` limitation and
obtain an authorized plan for future tables created by that role.

1. As `anon` and `authenticated`, verify
   `has_table_privilege(role, table, 'TRUNCATE')` is false for every public
   base/partitioned table after migration; test that remaining effective
   grants through `PUBLIC` or membership cause a safe migration failure.
2. Verify `pg_default_acl`/effective default privileges for tables created by
   `postgres` in `public` no longer grant `TRUNCATE` to `anon` or
   `authenticated`, including any global defaults or inherited grant paths.
3. Compare `service_role`'s effective `TRUNCATE` on each existing table before
   and after; verify its effective `postgres` default `TRUNCATE` remains.
4. Compare before/after `SELECT`, `INSERT`, `UPDATE`, `DELETE`, `MAINTAIN`,
   `REFERENCES`, and `TRIGGER` ACL results; expect no change.
5. Compare `pg_policies` definitions and `relrowsecurity`/
   `relforcerowsecurity` for all public tables; expect no change.
6. Exercise profile self-read/update and cross-user denial with two test
   identities; verify the existing primary-owner check still works.
7. Exercise programme/semester/batch/section-filtered offerings and timetable,
   resource visibility, and department-/programme-/campus-targeted
   announcements under representative student identities.
8. Verify private schema usage remains denied to `anon` and `authenticated`,
   and `service_role` behavior remains unchanged.
9. Separately inspect `supabase_admin` defaults using an authorized
   administrative role. Do not assume the `postgres` migration execution role
   can change them.

## Potential application compatibility

No application code in this repository uses `TRUNCATE`; reads and profile
updates use the authenticated Supabase session. Removing these grants should
not affect those flows, and the migration leaves their RLS policies intact.
Any external administrative script that intentionally truncates public
tables as `anon` or `authenticated` would stop working. The migration does not
change `service_role` grants.

The `supabase_admin` default remains a known gap: future tables created by
that role may still grant `TRUNCATE` to `anon` and `authenticated`. Do not
describe the security issue as fully closed until an authorized administrator
has reviewed and addressed that default. If a revoke or postcondition fails,
inspect the specific ACL path; do not broaden revokes to `PUBLIC` or change
unrelated privileges.

## Application status

The migration is prepared locally and is unapplied. No live database SQL was
executed; no live grants, default privileges, migration history, schema,
policy, or records were changed.
