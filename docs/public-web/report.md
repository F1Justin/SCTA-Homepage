# SCTA 公共网站基础设施复审

候选分支 `codex/scta-public-infrastructure` 从正式站所用的 `1a8267a21fd1` 切出，保留已有改版和探索记录。生产别名在采集前后指向同一个 READY 部署。以下候选结果来自 Node 22 本地生产构建。 [改动前基线](baseline.md) · [公开搜索调查](discovery.md) · [发布与归档手册](maintenance.md)

## URL、语言与内容

| 检查 | 正式站基线 | 候选构建 |
| --- | ---: | ---: |
| 可经普通链接抵达的规范页面 | 219 | 219 |
| 历史 URL 正常到达 | 131/131 | 131/131 |
| 直接真实 404 抽样 | 12/12 | 12/12 |
| sitemap 页面上的错误 | 3 | 0 |
| 首页失效的三语历史书签 | 6 | 0 |
| HTTP 检查通过的同域资源 | 256 | 333 |
| 具备活动事实和三语标题的场次 | 35 | 35 |
| 每语种可独立导入的日历场次 | — | 35 |

抓取用 Schema.org 30.1 的 3,256 个词项校验 JSON-LD 类型和属性，检查动态入口的 canonical、sitemap 双向 hreflang、普通可达性、标题、摘要、图片和原始链接。搜索、年份和分类状态保留正常导航及分享链接，带筛选的地址使用 `noindex, follow`。保留 12 个三语徽章作品页面的索引政策。可公开访问的 Vercel 默认域新增对规范域的永久重定向，局部 HTML 语言随原文标记。浏览器测试实测了三语入口、关脚本后的学校和活动查找、活动原图以及筛选后刷新。

新的数据投影保持组织、活动、系列、实际高校与会场的稳定标识，活动标记区分“相关学校”与可核实的主办方。英文机构名以正式站标志和页眉的 **Association** 统一，旧版 **Alliance** 留作别名。历史海报与现行出版页分别保存。对于民俗幻想乡，其活动日期已证实，具体会场缺少证据，三个语言页均保留这一语义。搜索富媒体资格和实际索引另由平台核实。 [Google canonical](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls) · [本地化版本](https://developers.google.com/search/docs/specialty/international/localized-versions) · [Sitemap](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)

## 体验、性能与安全

首页和活动档案的 gzip HTML 分别由 **113,296 → 31,872 B**、**109,053 → 26,826 B**。单一同源 VIS 矢量复用了 74 条原有路径及顺序。浅色、深色下实测页眉和页脚标志尺寸不变，截图通道平均差小于 0.05/255。海报保持原画幅，候选重点详情截图实测到 320 CSS px。

Chromium、Firefox 和 WebKit 走通无脚本阅读、校徽弹窗键盘焦点、原图灯箱、年份筛选及刷新、无 WebGL 回退。Chromium 另外实测 GPU 上下文丢失及恢复、离屏停止绘制、手动暂停和恢复。对 11 种页面情形各跑浅色和深色 axe，修复了语言切换的可见名称、活动和公告链接及学校分组的深色对比度，复验通过。Chrome 的 4 倍 CPU 降速与 1.6/0.75 Mbps、150 ms 网络限速属于实验室样本，详见随附运行证据。INP、LCP、CLS 的真实用户 p75 尚无后台数据。 [Web Vitals](https://web.dev/articles/vitals) · [WCAG 2.2](https://www.w3.org/TR/WCAG22/) · [Web Baseline](https://developer.mozilla.org/en-US/docs/Glossary/Baseline/Compatibility)

同台 Mac 的每组取 3 次冷浏览器采样中位数。旧提交的本地基线使用 Node 26，候选使用 Node 22。传输量以浏览器瀑布记录为准。

| 本地路线 | LCP，秒 | CLS | 传输，kB |
| --- | ---: | ---: | ---: |
| 390 px 首页 | 0.85 → 0.78 | 0 → 0.022 | 1383 → 931 |
| 1440 px 首页 | 0.84 → 0.79 | 0 → 0 | 1383 → 1186 |
| 390 px 活动档案 | 1.64 → 1.50 | 0 → 0 | 795 → 399 |
| 1440 px 活动档案 | 1.66 → 1.51 | 0 → 0 | 795 → 705 |

滚至离屏后，700 ms 内的点场绘制调用中位数由 42 次降至 0。弱网探针的首页列表切换在旧版发生超时，候选观察耗时约 0.69–0.72 秒。该数据包含自动化定位和等待。公开生产活动档案的移动、桌面 LCP 分别为 3.41 秒和 3.17 秒，发布后需在同一网络位置复测。

当前实测设备为 macOS，Playwright 覆盖三个渲染引擎及窄视口触控配置。Android 控制通道连接被拒绝。Windows、真实 iOS/Android、社交应用内置 WebView、系统读屏、外部地区的延迟和实际分享卡显示需要对应环境补验。生产的匿名请求来自香港边缘样本。

服务器安全策略限制基础 URL、插件、嵌套和表单提交。正式域的 HTTPS 与 HSTS 由 Vercel 提供。历史 Markdown 只保留已使用的阅读标签、可核实的来源链接和同源或 HTTPS 图像，保留海报、公告和书签。折叠的外站票务预览延后到用户主动展开。WebGL 资源在离屏、隐藏和上下文中断时停止绘制，卸载时释放显存对象。生产提交的依赖审计原有六项告警来自开发依赖，候选版生产及完整依赖审计均为零。ESLint 使用与 Next 15 自带规则兼容的 Flat Config，后续框架升级时可一起评估支持期。 [Next.js 15 ESLint](https://nextjs.org/docs/15/app/api-reference/config/eslint) · [Page Visibility](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API)

## 数字保存

正式站本地 WARC 覆盖 219 个 sitemap 页面以及清单内的同域资源，共 **467 个 HTTP 200 响应**，所有载荷均通过 warcio 摘要。独立 pywb 的五个跨语言页面和五条重写链接均通过，并核验了 Memento-Datetime。浏览器增强回放的一组临港海报像素差异留在原始报告，正文、链接、图像 URL 和图像尺寸一致。生产源代码、WARC 与清单由 `edition.json` 绑定。

候选全量 WARC 共 **538 个 HTTP 200 响应**，包括全部三语文档、公开媒体、点场二进制、字体、脚本与替代数据。最后一轮在图片解码和绘制稳定后比对六页的增强与无脚本画面，12 组通过原有像素阈值，六次普通链接离线导航成功。pywb 独立复验了同六页的正文、图像、重写链接及 Memento 时间戳。

Wayback 公共时间戳可取回中文首页、活动档案、英语与日语首页的历史正文，四份快照各自属于当时的版本。正式域中文首页观察到 2026-12-02 13:34 UTC，活动页为 2026-12-07 15:18 UTC。英语与日语抽查的是更早快照。本次公共 Internet Archive 活动只读取已有存档。[中文首页 Memento](https://web.archive.org/web/20261202133406/https://www.scta.cc/) · [活动页 Memento](https://web.archive.org/web/20261207151846/https://www.scta.cc/activities) · [英文首页 Memento](https://web.archive.org/web/20260716133107/https://www.scta.cc/en) · [日文首页 Memento](https://web.archive.org/web/20260226141344/https://www.scta.cc/ja)

## 发布边界

候选构建及验收证据保存在本地。GitHub Actions 的工作流定义已加入全站 HTTP、内容检查、浏览器和 WARC 回放。新工作流尚无 GitHub 服务端运行记录。需要站点管理者确认的外部步骤包括分支保护、Vercel 生产部署、搜索后台验证与提交、IndexNow 密钥、公开归档许可和模型训练抓取规则。实际搜索与引用效果待平台重新抓取。
