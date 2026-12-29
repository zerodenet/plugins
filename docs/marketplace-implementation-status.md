# Unified marketplace implementation status

**English** · [简体中文](marketplace-implementation-status.zh-CN.md)


Current contract (2026-09-28): the marketplace only registers and discovers plugins. Technical validation automatically records listings without maintainer approval. Capability/UI declarations are descriptive; hosts own user confirmation and authorization. The historical label-review workflow below is superseded.

This page records implementation evidence for the marketplace plan. A branch commit or push does not claim merge, deployment, or production installation acceptance.

## Migration baseline

Astro builds search, product pages and host directories from the registry alone. Opening a product queries its public GitHub Releases from the browser. New hosts use `/api/catalogs/{host}.json` and resolve releases directly from the registered source. The separate legacy export preserves `/marketplace-snapshot.json`, `/api/plugins.json` and the six `/api/plugins/{host}/{channel}.json` files. Installation lists omit packages requiring host methods or API/UI bridge versions beyond v1.

Minted Directory Astro is pinned at `f71c8ae3fcff741285107415701fb6d1390f55b6` under MIT. Ever Works at `7d99ece8f06a99988721b83a9dbb878d7bfad7b8` informed information hierarchy only; no AGPL source was copied. See `THIRD_PARTY_NOTICES.md`.

## Progress

- [x] P0 baseline, dirty-tree isolation, live release inventory, consumer paths, upstream commits and licenses.
- [x] P1 unified registration/release contracts, transition checks, generated host projections, and admission automation.
- [x] P2 artifact-derived manifest tooling, templates, positive and negative tests, with no package execution in central CI.
- [x] P3 browser release queries, independent legacy export, compatibility filters and withdrawal handling.
- [x] P4 registry search, publisher details, release links, descriptive permission keys and submission flow.
- [ ] P5 consumer code and focused tests are complete; deployed API plus real signed install/upgrade/data-preservation E2E remains.
- [ ] P6 deployment to both Pages targets and production rollback checks.

GitHub Pages serves the fallback path. Cloudflare Pages uses the `zero-plugins` project by default. See [automation](automation.md) for deployment and manual legacy refresh.
