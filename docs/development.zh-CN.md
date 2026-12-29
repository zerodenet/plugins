# 市场开发

[English](development.md) · **简体中文**

使用 Python 3.10+、Node.js 22 与 pnpm 9.9。锁定依赖以 Minted Directory Astro 提交 `f71c8ae3fcff741285107415701fb6d1390f55b6` 为基线；许可见[第三方说明](../THIRD_PARTY_NOTICES.md)。

完整本地检查：

    python3 -m unittest discover -s tests
    python3 scripts/validate.py
    pnpm test:static-api
    pnpm build
    git diff --check

`pnpm build` 和 `pnpm dev` 无需发行样本或快照。构建后运行 `pnpm exec playwright-core install chromium` 或用 `CHROME_BIN` 指定本机浏览器，再执行 `pnpm test:browser`。测试拦截外部请求。

单独执行 `pnpm snapshot:offline && pnpm build:legacy` 在 `.generated/legacy/` 验证旧接口。禁止部署测试样本产物。生产兼容任务复用缓存或运行不带样本的 `scripts/build_snapshot.py`。

只编辑 `catalogs/plugins.json`，再运行 `python3 scripts/generate_catalogs.py` 更新兼容投影。快照、站点输出、安装包、私钥和凭据都不入库；宿主安装器与插件源码继续留在各自仓库。
