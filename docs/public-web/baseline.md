# 正式站基线

2026 年 12 月 8 日，Vercel 的 `www.scta.cc` 生产别名指向 Git `main` 提交 `1a8267a21fd191df7982ec654c20c0d862e03330`，部署 `READY`，项目运行时设为 Node 22.x。HTTPS 裸域返回 308 至 `www`，正式域返回 HSTS。GitHub Actions 的同一提交在 npm 审计步骤失败，三语检查与构建随之跳过。[GitHub Actions 运行记录](https://github.com/F1Justin/SCTA-Homepage/actions/runs/47971029717)

| 匿名 HTTP/HTML 核对 | 生产基线 | 路由修复后本地生产构建 |
| --- | ---: | ---: |
| sitemap 中的规范页面，三语合计 | 219 | 219 |
| 可由首页普通链接走到的 sitemap 页面 | 219 | 219 |
| 抓取文档（含跳转、存量 noindex） | 233 | 233 |
| 历史 URL 能到达原页或正式替代页 | 131/131 | 131/131 |
| 合成不存在路径，直接返回 404 | 12/12 | 12/12 |
| 含错误的规范页面 | 3 | 0 |
| 首页历史书签失效 | 6 | 0 |
| 地点证据缺失，提示共用的三个语言页 | 3 | 3 |

生产站的 231 份直接返回 200 的 HTML 引用了 256 个同域资源，媒体以 Range 请求检查，全部收到 200 或 206。校验涵盖 HTML 初始内容、canonical、双向 hreflang、站内普通链接和片段、分享图及资源 MIME。候选版另用 Schema.org 官方机器词表核验属性和类型；此项检查范围为词项、站点图谱和页面事实的一致性。 [Schema.org 词表](https://schema.org/version/latest/schemaorg-current-https.jsonld)

三个页面错误来自同一场活动「东方雪华祭」的三语参与按钮，浏览器找不到 `#section-1`。首页还丢失了历版 `#hero` 与 `#contact`。原链接和现行 `#join` 一并可用。学校、方案库和活动档案的过滤参数返回 `noindex, follow`，带常规跟踪参数的请求保留清洁 canonical。作为公开作品的徽章页沿用 `noindex, nofollow`，继续排除在 sitemap 外。

[设计不变量](../design-invariants.md) · [最初的文化档案架构](../rebirth/design.md) · [公共抓取与历史 URL 流程](../rebirth/archiving.md)
