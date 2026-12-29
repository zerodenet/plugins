# 市场自动化

[English](automation.md) · **简体中文**

## 自动登记

`marketplace.yml` 使用默认分支代码处理首次登记和资料更新。发布者 Issue 创建、编辑或重新打开后自动校验、登记；推送/手动校准会重试未关闭的提交。不存在 `status:accepted` 批准门槛或权限审核。

自动化检查公开固定发行清单、提交者来源控制权、标签/源码身份、资产位置、大小和摘要，支持正式版、RC 与 Dev。原样复制 `listing`，原子提交唯一登记和两个宿主投影，标记 `status:registered`、关闭 Issue，并显式触发发布，避免 `GITHUB_TOKEN` 提交抑制后续 push 工作流。错误/不可用资料标记 `status:needs-info`。协作者仍可用 `status:closed` 关闭无效提交；普通自动标签不会递归触发登记。

提交前检查 Issue 正文/作者/类型及 main 未发生变化。迁移仓库自动核实对新旧来源的控制权。不执行安装包。来源控制校验用于防止冒用身份，不审核插件用途、权限或运行行为。


跨仓协作者权限接口不可用时，可通过发布者默认分支上绑定具体 Issue 的公开授权证明来源控制权，详见[源码控制权](source-control.zh-CN.md)。权限查询返回 403 不再被直接认定为提交者无权操作。

## 发布

`publish-marketplace.yml` 由 main 相关变更或手动运行触发，已移除定时任务。Astro 只用登记表构建搜索、详情页和宿主目录。打开详情时，浏览器直接查询对应仓库的公开 GitHub Releases。新版宿主从 `/api/catalogs/{host}.json` 发现插件，自行查询登记的发行源。

登记表和采集代码未变时，旧宿主任务复用最近的缓存。缓存缺失、输入变化或手动勾选 `refresh_legacy` 时重新生成兼容数据。上游临时故障时，仅相同且未撤回的身份可沿用上次可用发行。两套 Pages 在网站构建完成后合入兼容文件。兼容任务失败时停止部署，避免整站替换删除旧接口。

Cloudflare Direct Upload 使用 `CLOUDFLARE_ACCOUNT_ID`、`CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_PLUGINS_PROJECT`（默认 `zero-plugins`）。生产域名为 `plugins.zerodenet.org`，GitHub Pages 保留 `/plugins/` 备用路径。新版宿主通过 `/api/catalogs/{host}.json` 发现插件，直接到登记的发布者仓库查询版本。旧版仍可使用 `/api/plugins/{host}/{channel}.json` 或 `/api/plugins.json`。凭据只存在于 CI，访客请求不逐个访问来源仓库。显式撤回优先于陈旧缓存。
