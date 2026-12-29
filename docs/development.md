# Marketplace development

**English** · [简体中文](development.zh-CN.md)

Use Python 3.10+, Node.js 22, and pnpm 9.9. The checked-in dependency lock is based on Minted Directory Astro commit `f71c8ae3fcff741285107415701fb6d1390f55b6`; see [third-party notices](../THIRD_PARTY_NOTICES.md).

Run the complete local gate:

    python3 -m unittest discover -s tests
    python3 scripts/validate.py
    pnpm test:static-api
    pnpm build
    git diff --check

`pnpm build` and `pnpm dev` need no release fixture or snapshot. To test the built site run `pnpm exec playwright-core install chromium` (or set `CHROME_BIN` to a local executable) and `pnpm test:browser`. This test intercepts network requests.

Run `pnpm snapshot:offline && pnpm build:legacy` separately to test compatibility output in `.generated/legacy/`. Never deploy fixture output. The production legacy job uses the cached snapshot or runs `scripts/build_snapshot.py` without a fixture.

Edit only `catalogs/plugins.json`, then regenerate compatibility projections with `python3 scripts/generate_catalogs.py`. Generated snapshots, site output, packages, private keys, and credentials remain untracked. Host installers and plugin source stay in their owning repositories.
