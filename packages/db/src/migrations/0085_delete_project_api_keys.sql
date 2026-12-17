DELETE FROM "apikey" WHERE "metadata"::jsonb ->> 'projectId' IS NOT NULL;
