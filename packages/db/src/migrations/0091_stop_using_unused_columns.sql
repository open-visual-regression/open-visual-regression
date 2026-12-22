-- Changes nothing. The schema no longer has "account"."issuer", "diffs"."matched_variant_id" and
-- "git_integrations"."encrypted_token", but the previous release still reads them. Drop them in a later release.
SELECT 1;
