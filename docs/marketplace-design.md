# Unified marketplace architecture

**English** · [简体中文](marketplace-design.zh-CN.md)


Current contract (2026-09-28): the marketplace only registers and discovers plugins. Technical validation automatically records listings without maintainer approval. Capability/UI declarations are descriptive; hosts own user confirmation and authorization. The historical label-review workflow below is superseded.

Users discover one plugin product. Products explicitly declare one or more host targets; the market never guesses a host from IP, Referer, or User-Agent.

| Layer | Owner | Durable content |
| --- | --- | --- |
| Product registration | Central marketplace | Product ID, verbatim publisher metadata, repository, trusted publisher, release source, host/package identities, descriptive declarations, withdrawal |
| Release manifest | Publisher repository | Version/channel, source commit, target packages, host/platform compatibility, size, digest, signature, release notes |
| Legacy export | Compatibility job | Last collected releases, filtered installation lists and source status |
| Installation lifecycle | Each host | Final download, signature/policy verification, authorization, install, upgrade, rollback, disable, uninstall, audit |

Astro builds search, product pages and host directories from the registry alone. Opening a product queries its public GitHub Releases from the browser. New hosts use `/api/catalogs/{host}.json` and resolve releases directly from the registered source. The browser displays up to 20 releases, including prereleases, and caches results per repository for five minutes in the current tab. Refresh bypasses that cache. If the request fails, the listing and GitHub link remain available. Downloads link to publisher assets. Only hosts validate compatibility and signatures.

The separate legacy export preserves `/marketplace-snapshot.json`, `/api/plugins.json` and the six `/api/plugins/{host}/{channel}.json` files. Installation lists omit packages requiring host methods or API/UI bridge versions beyond v1.

The site follows Minted Directory Astro's static JSON directory approach. Ever Works informed product cards, detail hierarchy, and publisher/target presentation; the visual system uses conventional white, light-gray, and charcoal foundations, a subdued blue for primary actions, and restrained green and amber for stable and prerelease states. It follows the system light or dark preference. Detail pages expose the developer, documentation, security, support, and release links and label downloads as publisher attachments. The first release only reserves the ratings/reviews position and shows no fabricated score; accounts, review writes, favorites, payments, and an administration backend remain outside scope.

Publisher-supplied names, descriptions, categories, and links are always rendered verbatim. `surfaces` and `capabilities` are host-protocol keys rather than product copy; detail pages may display descriptions from a host-maintained standard dictionary, but must retain each raw key and must not infer unknown meanings. The dictionary must never contain product IDs or product-specific overrides.

Legacy schema-v2 host catalogs are deterministic projections during migration. They are never edited as a second source. They can be removed only after supported ZBoard and ZNet Sink versions use the unified static API and the documented compatibility window ends.
