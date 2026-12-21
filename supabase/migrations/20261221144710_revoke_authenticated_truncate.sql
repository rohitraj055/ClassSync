-- Remove effective TRUNCATE access for anon and authenticated from current
-- public tables and future public tables created by postgres.
-- Do not change supabase_admin defaults or service_role privileges.
DO $migration$
DECLARE
  table_record record;
  service_role_had_truncate boolean;
BEGIN
  IF current_user <> 'postgres' THEN
    RAISE EXCEPTION
      'Run this migration as postgres to update postgres-owned tables and default privileges';
  END IF;

  FOR table_record IN
    SELECT
      relation.oid AS table_oid,
      namespace.nspname AS schema_name,
      relation.relname AS table_name
    FROM pg_catalog.pg_class AS relation
    JOIN pg_catalog.pg_namespace AS namespace
      ON namespace.oid = relation.relnamespace
    WHERE namespace.nspname = 'public'
      AND relation.relkind IN ('r', 'p')
  LOOP
    service_role_had_truncate := pg_catalog.has_table_privilege(
      'service_role',
      table_record.table_oid::regclass,
      'TRUNCATE'
    );

    EXECUTE format(
      'REVOKE TRUNCATE ON TABLE %I.%I FROM anon, authenticated',
      table_record.schema_name,
      table_record.table_name
    );

    IF pg_catalog.has_table_privilege(
      'anon',
      table_record.table_oid::regclass,
      'TRUNCATE'
    ) THEN
      RAISE EXCEPTION
        'anon still has effective TRUNCATE on %.%',
        table_record.schema_name,
        table_record.table_name;
    END IF;

    IF pg_catalog.has_table_privilege(
      'authenticated',
      table_record.table_oid::regclass,
      'TRUNCATE'
    ) THEN
      RAISE EXCEPTION
        'authenticated still has effective TRUNCATE on %.%',
        table_record.schema_name,
        table_record.table_name;
    END IF;

    IF pg_catalog.has_table_privilege(
      'service_role',
      table_record.table_oid::regclass,
      'TRUNCATE'
    ) IS DISTINCT FROM service_role_had_truncate THEN
      RAISE EXCEPTION
        'service_role TRUNCATE privilege changed on %.%',
        table_record.schema_name,
        table_record.table_name;
    END IF;
  END LOOP;

  EXECUTE
    'ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public ' ||
    'REVOKE TRUNCATE ON TABLES FROM anon, authenticated';

  IF EXISTS (
    SELECT 1
    FROM pg_catalog.pg_default_acl AS defaults
    CROSS JOIN LATERAL pg_catalog.aclexplode(defaults.defaclacl) AS acl
    WHERE defaults.defaclrole = 'postgres'::regrole
      AND defaults.defaclobjtype = 'r'
      AND (
        defaults.defaclnamespace = 0
        OR defaults.defaclnamespace = 'public'::regnamespace
      )
      AND acl.privilege_type = 'TRUNCATE'
      AND CASE
        WHEN acl.grantee = 0 THEN true
        ELSE
          pg_catalog.pg_has_role(
            'anon'::regrole,
            acl.grantee,
            'USAGE'
          )
          OR pg_catalog.pg_has_role(
            'authenticated'::regrole,
            acl.grantee,
            'USAGE'
          )
      END
  ) THEN
    RAISE EXCEPTION
      'postgres default privileges still grant effective TRUNCATE to anon or authenticated';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_default_acl AS defaults
    CROSS JOIN LATERAL pg_catalog.aclexplode(defaults.defaclacl) AS acl
    WHERE defaults.defaclrole = 'postgres'::regrole
      AND defaults.defaclobjtype = 'r'
      AND (
        defaults.defaclnamespace = 0
        OR defaults.defaclnamespace = 'public'::regnamespace
      )
      AND acl.privilege_type = 'TRUNCATE'
      AND CASE
        WHEN acl.grantee = 0 THEN true
        ELSE pg_catalog.pg_has_role(
          'service_role'::regrole,
          acl.grantee,
          'USAGE'
        )
      END
  ) THEN
    RAISE EXCEPTION
      'service_role no longer has its existing effective postgres default TRUNCATE privilege';
  END IF;
END;
$migration$;
