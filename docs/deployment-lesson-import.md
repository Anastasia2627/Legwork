# Private deployment import (Cloudflare)
Use this only from the existing authorized Cloudflare deployment account. No admin password, new account, public upload endpoint or paid video in Git is required.

The package is a private JSON map of Worker secret bindings, not a public asset. The manifest specifies the production/staging environment, course slug, draft-only mode, chunk count and SHA-256 integrity hash. Each base64 chunk is at most 4,500 characters. Upload using the existing Wrangler login:

```sh
npx wrangler secret bulk /absolute/path/legwork-cloudflare-import.private.json --name legwork-school
```

First ensure the Worker includes this commit. Then visit the existing /health URL to initialize the Durable Object. Cloudflare Observability logs show only created, filled and skipped counts. A matching published, free, ambiguous or already-filled lesson is skipped; no existing content is overwritten and no new lesson is published. An exact matching empty unpublished non-free lesson is filled without changing its price, order or other metadata. Missing titles become new unpublished drafts at the end of the course. Review duplicates or renamed legacy entries and final catalog pricing before publishing. A malformed package or database error commits no lesson changes. The digest is recorded atomically to prevent repeat imports. Failure never blocks normal boot.

After verifying the result, remove only the temporary LEGWORK_LESSON_IMPORT_MANIFEST and LEGWORK_LESSON_IMPORT_01 ... chunk secrets (bulk JSON with null values is supported). Do not touch ADMIN_PASSWORD, SESSION_SECRET or other existing settings. Keep the original source in private storage. Never commit either private JSON file. The deployed site does not expose a secret upload or import HTTP endpoint.
