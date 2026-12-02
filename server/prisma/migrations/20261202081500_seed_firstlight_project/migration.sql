-- Seed Firstlight project, default Slack channel mappings, and platform directory links idempotently
INSERT INTO "projects" ("id", "slug", "name", "description", "isActive", "createdAt", "updatedAt")
VALUES (
  gen_random_uuid()::text,
  'firstlight',
  'Firstlight',
  'Ambient Zen personal browser startpage for the Prism Hub ecosystem',
  true,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
)
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "channel_mappings" ("id", "project_id", "event_type", "channel_id", "created_at", "updated_at")
SELECT
  gen_random_uuid()::text,
  p."id",
  v."event_type",
  v."channel_id",
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "projects" p
CROSS JOIN (
  VALUES
    ('deploy', 'C0CGL8EHU9E'),
    ('ci', 'C0CGL8EBFT2'),
    ('git', 'C0CFRUJUCSE')
) AS v("event_type", "channel_id")
WHERE p."slug" = 'firstlight'
ON CONFLICT ("project_id", "event_type") DO UPDATE
SET "channel_id" = EXCLUDED."channel_id",
    "updated_at" = CURRENT_TIMESTAMP;

INSERT INTO "platform_links" ("id", "slug", "title", "category", "url", "secondary_url", "secondary_label", "description", "account_note", "environment", "sort_order", "is_active", "created_at", "updated_at")
VALUES
  (
    gen_random_uuid()::text,
    'firstlight-prod',
    'Firstlight',
    'apps',
    'https://firstlight-client.vercel.app',
    'https://firstlight-server.vercel.app/api/docs',
    'Swagger Docs',
    'Ambient Zen personal browser startpage with Circadian themes and HorizonLightField FX.',
    'Local: 7100 / 7101 • Health: /api/v1/health',
    'PRODUCTION',
    40,
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
  ),
  (
    gen_random_uuid()::text,
    'github-firstlight',
    'GitHub — Firstlight',
    'source',
    'https://github.com/thanhba0505/firstlight',
    'https://github.com/thanhba0505/firstlight/releases',
    'Releases',
    'Firstlight repository, CI workflows, and production release tags.',
    'Nhánh chính: develop -> main (qua release)',
    'ALL',
    45,
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
  )
ON CONFLICT ("slug") DO NOTHING;
