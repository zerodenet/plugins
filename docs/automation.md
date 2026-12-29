# Marketplace automation

**English** · [简体中文](automation.zh-CN.md)

## Automatic registration

`marketplace.yml` runs default-branch code for first registration and record updates. Opened, edited or reopened publisher Issues are checked and registered automatically. Push/manual reconciliation retries open submissions. There is no `status:accepted` decision gate or permission review.

Automation checks the public immutable release listing, submitter repository control, tag/source identity, asset location, size and digest. Stable, RC and Dev are supported. It copies `listing` verbatim, commits the authoritative registry and both host projections atomically, marks `status:registered`, closes the Issue and explicitly dispatches publication. This avoids `GITHUB_TOKEN` suppression of subsequent push workflows. Incorrect/unavailable records receive `status:needs-info`. Human collaborators can use `status:closed` to close invalid submissions; ordinary automation labels do not recursively trigger registration.

The Issue body/author/type and `main` must remain unchanged before commit. Repository transfers require automatically verified control of both sources. Packages are never executed. Source control validation is an identity check, not a plugin purpose, permission or runtime audit.


Source ownership can also be proved by an exact Issue authorization on the publisher default branch when cross-repository collaborator APIs are unavailable. See [source control](source-control.md); a permission-query 403 is not classified as proof that the submitter lacks rights.

## Publication

`publish-marketplace.yml` runs on relevant main changes or manual dispatch. There is no schedule. Astro builds search, product pages and host directories from the registry alone. Opening a product queries its public GitHub Releases from the browser. New hosts use `/api/catalogs/{host}.json` and resolve releases directly from the registered source.

The legacy job reuses the last cached snapshot when the registry and collector inputs match. A cache miss, changed inputs or manual dispatch with `refresh_legacy=true` rebuilds compatibility data. Temporary upstream failures can reuse a previous release only for the same active identity. Both Pages deployments overlay the legacy files after the site builds. A failed legacy job blocks deployment to avoid deleting existing endpoints.

Cloudflare Direct Upload uses `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_PLUGINS_PROJECT` (default `zero-plugins`). The production domain is `plugins.zerodenet.org`; GitHub Pages retains `/plugins/` as fallback. New hosts use `/api/catalogs/{host}.json` for discovery and fetch release metadata directly from the admitted publisher. Legacy clients can still query `/api/plugins/{host}/{channel}.json` or `/api/plugins.json`. Credentials stay in CI; browser requests do not fan out to publisher repositories. Explicit withdrawals win over stale fallback.
