-- Remove retired wonderlab and git-pulse ecosystem data
DELETE FROM "cron_jobs" WHERE "service_slug" IN ('wonderlab', 'git-pulse');
DELETE FROM "cron_folders" WHERE "service_slug" IN ('wonderlab', 'git-pulse');
DELETE FROM "service_connections" WHERE "slug" IN ('wonderlab', 'git-pulse');
DELETE FROM "projects" WHERE "slug" IN ('wonderlab', 'git-pulse');

DELETE FROM "platform_links"
WHERE "slug" IN (
  'wonderlab-prod',
  'git-pulse-prod',
  'github-wonderlab',
  'github-git-pulse',
  'github-oauth-settings',
  'groq-console',
  'google-ai-studio',
  'parabol-standup'
);

UPDATE "platform_links"
SET "description" = 'Hosting & serverless runtime for Central Gateway and Firstlight deployments.',
    "account_note" = 'Deploy Hooks & Env Vars cho Central Gateway, Firstlight',
    "updated_at" = CURRENT_TIMESTAMP
WHERE "slug" = 'vercel-dashboard';

UPDATE "platform_links"
SET "account_note" = 'Databases: central_gateway, firstlight',
    "updated_at" = CURRENT_TIMESTAMP
WHERE "slug" = 'neon-console';

UPDATE "platform_links"
SET "account_note" = 'Submodules: central-gateway, firstlight',
    "updated_at" = CURRENT_TIMESTAMP
WHERE "slug" = 'github-prism-hub';

UPDATE "platform_links"
SET "account_note" = 'GOOGLE_CLIENT_ID trong Central Gateway',
    "updated_at" = CURRENT_TIMESTAMP
WHERE "slug" = 'google-cloud-oauth';
