ALTER TABLE "Tenant" ADD COLUMN "ownerEmail" TEXT NOT NULL DEFAULT '';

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
