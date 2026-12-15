-- Row-level tenant isolation for the application role.
-- The table owner (migration role) bypasses these policies.

GRANT USAGE ON SCHEMA public TO noco_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO noco_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO noco_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO noco_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO noco_app;

DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'Market','Category','MarketCategory','AdProduct','Issue','Advertiser','Placement',
    'Occupancy','PlacementCategory','Payment','Creative','TrackingLink','TrackingEvent',
    'User','MagicLink','Lead','WaitlistEntry','EmailMessage',
    'Onboarding','BrandProfile','CreativeRevision','SocialPackage',
    'CategoryConflict','CategoryRequest','CategoryRenewal'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', table_name);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', table_name);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I USING ("tenantId" = current_setting(''app.tenant_id'', true)) WITH CHECK ("tenantId" = current_setting(''app.tenant_id'', true))',
      table_name
    );
  END LOOP;
END $$;

ALTER TABLE "Tenant" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Tenant" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "Tenant";
CREATE POLICY tenant_isolation ON "Tenant"
  USING (id = current_setting('app.tenant_id', true))
  WITH CHECK (id = current_setting('app.tenant_id', true));

CREATE OR REPLACE FUNCTION list_directory()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(jsonb_agg(tenant_row ORDER BY tenant_row->>'name'), '[]'::jsonb)
  FROM (
    SELECT jsonb_build_object(
      'id', t.id,
      'slug', t.slug,
      'name', t.name,
      'legalName', t."legalName",
      'hubDomain', t."hubDomain",
      'tagline', t.tagline,
      'description', t.description,
      'regionLabel', t."regionLabel",
      'primaryColor', t."primaryColor",
      'deepColor', t."deepColor",
      'accentColor', t."accentColor",
      'paperColor', t."paperColor",
      'inkColor', t."inkColor",
      'mutedColor', t."mutedColor",
      'italicColor', t."italicColor",
      'statColor', t."statColor",
      'contactEmail', t."contactEmail",
      'contactPhone', t."contactPhone",
      'ownerEmail', t."ownerEmail",
      'depositCents', t."depositCents",
      'breakEvenSlots', t."breakEvenSlots",
      'markets', COALESCE((
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', m.id,
            'slug', m.slug,
            'name', m.name,
            'domain', m.domain,
            'status', m.status,
            'themeKey', m."themeKey",
            'tagline', m.tagline,
            'description', m.description,
            'city', m.city,
            'state', m.state,
            'primaryColor', m."primaryColor",
            'deepColor', m."deepColor",
            'accentColor', m."accentColor",
            'paperColor', m."paperColor",
            'inkColor', m."inkColor",
            'mutedColor', m."mutedColor",
            'italicColor', m."italicColor",
            'statColor', m."statColor",
            'zips', m.zips,
            'householdCount', m."householdCount",
            'sortOrder', m."sortOrder"
          )
          ORDER BY m."sortOrder"
        )
        FROM "Market" m
        WHERE m."tenantId" = t.id
      ), '[]'::jsonb)
    ) AS tenant_row
    FROM "Tenant" t
  ) tenants;
$$;

REVOKE ALL ON FUNCTION list_directory() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION list_directory() TO noco_app;
