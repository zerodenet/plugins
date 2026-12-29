# Unified marketplace implementation plan

**English** · [简体中文](marketplace-implementation-plan.zh-CN.md)


Current contract (2026-09-28): the marketplace only registers and discovers plugins. Technical validation automatically records listings without maintainer approval. Capability/UI declarations are descriptive; hosts own user confirmation and authorization. The historical label-review workflow below is superseded.

Status: in progress. Use Astro and a pinned Minted Directory Astro baseline, with information hierarchy informed by Ever Works. Existing host catalogs remain generated compatibility projections until migration acceptance.

## Scope and contracts

Astro builds search, product pages and host directories from the registry alone. Opening a product queries its public GitHub Releases from the browser. New hosts use `/api/catalogs/{host}.json` and resolve releases directly from the registered source.

The separate legacy export preserves `/marketplace-snapshot.json`, `/api/plugins.json` and the six `/api/plugins/{host}/{channel}.json` files. Installation lists omit packages requiring host methods or API/UI bridge versions beyond v1.

Cloudflare Pages serves the root path and GitHub Pages serves the repository path. Both deployments combine the independent outputs after the website build.

## Stages

1. P0: isolate dirty trees, inventory live identities/releases/consumers, and pin upstream commits and licenses.
2. P1: version product, release and snapshot schemas; enforce identity, host, capability, key and transition boundaries; update admission review.
3. P2: generate manifests from real signed packages and cover single/multi-target and tampering fixtures without executing submitted code.
4. P3: query publisher releases on demand and test legacy export filtering, recovery and withdrawals separately.
5. P4: build search, host/category filters, cards, submitted publisher records and links, release history, exact registered surface/capability keys with host-standard descriptions, a reserved ratings/reviews position, and an on-site submission flow. Maintain public usage, publishing, security, data, and responsibility guidance only at `docs.zerodenet.org/marketplace/`, with clear links from the marketplace instead of a duplicate documentation copy. Render product fields verbatim without translations, rewrites, or inferred links, keep host-protocol descriptions separate and retain every raw key, keep GitHub for final identity confirmation and audit history, and never expose an install action without a validated artifact.
6. P5: verify direct host resolution, local compatibility checks, signatures and upgrades alongside legacy fallback.
7. P6: check both Pages base paths, publisher outages, legacy endpoint preservation and rollback.

See [implementation status](marketplace-implementation-status.md) for actual evidence and remaining release gates.
