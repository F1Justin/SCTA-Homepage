# 公开搜索与引用

2026 年 12 月 8 日在同一台 Mac、匿名会话和单一出口采样。首屏以可辨认的普通网页结果为准。结果页随地点、语言、设备、账号和时间变化。“未见”表示采到的普通结果卡片未匹配 SCTA 的可辨认网址。验证页及无法识别结果的页面记录为无有效样本。索引、曝光和引荐分别以平台后台数据核验。

| 平台 | 查询 / 有效结果页 | SCTA 的公开观察 |
| --- | ---: | --- |
| Google | 12 / 0 | 返回验证页。独立网页检索另返回官网介绍、活动档案与东方明珠宴 2026 |
| Bing | 6 / 6 | “同济大学 东方社团 东方济悠樱”命中济悠樱 VI 中文页与第二届日文页，位于第 3 和第 4 张普通结果卡片。其他五组未匹配 |
| 百度 | 6 / 6 | 已读取结果卡片。部分出站 URL 为中转链接，在可辨认范围内未匹配 |
| 搜狗 | 3 / 1 | 全名查询可读，未匹配。近期活动和同济两组无可识别卡片 |
| 360 搜索 | 3 / 3 | 全名、近期、明珠宴三组可读，未匹配 |
| Yahoo! JAPAN | 2 / 2 | 全名命中日文方案库、首页和历史活动。宽泛社团查询优先返回方案库，实际访问任务更适合日语社团目录 |
| DuckDuckGo | 3 / 0 | 三组均返回验证页 |

复测分别输入上海高校东方联合会、上高联 SCTA、上海近期东方Project例会、同济大学 东方社团 东方济悠樱、复旦大学 东方社团 东方光华语、上海 东方明珠宴 2026、东方南堂界遇 V 上海交通大学、上海东方 QQ 群 高校、Shanghai Collegiate Touhou Association、Touhou events in Shanghai、上海高校東方連合会、上海の大学 東方Project サークル。记录落地链接、语言和摘要。裸缩写 SCTA 可作为消歧对照。[SCTA 机构介绍](https://www.scta.cc/about) · [活动档案](https://www.scta.cc/activities) · [东方明珠宴 2026](https://www.scta.cc/activities/mingzhuyan-2026)

THBWiki 的公开 QQ 名录列出 SCTA 与部分高校活动圈。可用它复核已有引用，联系方式以 SCTA 审阅后的站内公开资料为准。日本的 univorient Archives 收录国外大学东方社团，单列高校社团、临时联办和联盟。若两边维护方同意，可提供日语机构和高校目录的规范链接。 [THBWiki 东方相关 QQ 群组列表](https://thwiki.cc/wiki/东方相关QQ群组列表) · [univorient Archives](https://www.univorient.jp/)

## 生成式搜索

Google AI Mode 与 AI Overviews 的问题入口显示网络验证，Copilot 跳转登录，ChatGPT Search 与 Perplexity 显示安全验证。未取得这些界面的实际回答。可复测两个问题，一是 SCTA 是什么、2026 年 12 月 12 日东方雪华祭在何处举办，二是哪些高校社团组织上海的东方 Project 活动。记录回答原文、实际引用页面和事实对应关系，尤其检查松江六校合办、活动日期精度、校内群与游客群。

Google 将可抓取、可索引页面与可用摘要作为生成式搜索基础。Bing AI Performance 提供支持场景下的跨回答引用汇总。OpenAI 区分 OAI-SearchBot、用户触发的 ChatGPT-User 与训练用途的 GPTBot。Perplexity 单列索引和用户触发请求。15 个匿名 User-Agent 对同一正式英语活动页均取得 HTTP 200、服务器端正文和分享元数据。模拟字符串覆盖服务网关行为，真实爬虫来源与引用资格需另外核实。[Google AI 搜索指南](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide) · [Bing Webmaster Guidelines](https://www.bing.com/webmasters/help/webmaster-guidelines-30fba23a) · [Bing AI Performance](https://www.bing.com/webmasters/help/ai-performance-9f8e7d6c) · [OpenAI 爬虫](https://developers.openai.com/api/docs/bots) · [Perplexity 爬虫](https://docs.perplexity.ai/docs/resources/perplexity-crawlers)

现行 robots 允许公开站面抓取，徽章和过滤页用 HTML robots 表达索引政策。模型训练用途沿用现行规则，新的允许或限制由站点管理方决定。标准 HTML、三语实体数据和日历分别服务阅读、引用与日历导入。新增 Markdown 副本、llms.txt 和 llms-full.txt 缺少此站已验证的独有消费端，也会增加更新时间漂移。Atom 和 JSON Feed 可服务逐条公告订阅。接入专业馆藏时，可由已有数据映射 Dublin Core。[RFC 9309](https://www.rfc-editor.org/rfc/rfc9309) · [llms.txt 提案](https://llmstxt.org/) · [Atom](https://www.rfc-editor.org/rfc/rfc4287) · [JSON Feed](https://www.jsonfeed.org/version/1.1/) · [DCMI Metadata Terms](https://www.dublincore.org/specifications/dublin-core/dcmi-terms/)

## 管理员核对

| 平台 | 授权后的核验 |
| --- | --- |
| Google Search Console | 验证 scta.cc DNS 域资源，提交规范 sitemap。抽查三语首页、活动、学校 URL Inspection，记录 Google 选择的 canonical 和上次抓取时间 |
| Bing / Copilot | 验证站点，提交 sitemap。打开抓取、搜索效果和 AI Performance。启用 IndexNow 后仅提交新增、重大更新或已删除的规范 URL |
| 百度 | 验证 www.scta.cc，查看普通收录、配额和抓取诊断。以后台实际可见入口为准 |
| 搜狗、360 | 核对站点认证、sitemap 或普通收录，复测中文品牌导航 |
| Vercel | Web Analytics 在项目及团队上下文均返回 404。Speed Insights 没有本轮可读取的站点报告。取得真实数据后按移动与桌面查看 p75 和地区分布 |

首次发布后可按同一查询和设备在 7 天、28 天复查。索引和引用须等平台完成后续抓取。 [Google Search Console](https://search.google.com/search-console/about) · [Bing Webmaster Tools](https://www.bing.com/webmasters/about) · [IndexNow](https://www.indexnow.org/documentation) · [百度搜索资源平台](https://ziyuan.baidu.com/) · [搜狗站长指南](https://help.sogou.com/guide.html) · [360 站长平台](https://zhanzhang.so.com/) · [Yahoo! JAPAN 搜索帮助](https://support.yahoo-net.jp/PccSearch/s/)

## 分享

生产的 Discord、Telegram 和 X 风格请求均返回绝对预览图、语言与标题。候选版为活动生成带 VIS 底色的 1200 × 630 JPEG，完整保留海报画幅。高校生成 512 × 512 校徽预览，站点默认保留既有品牌图。真实卡片受应用裁切、安全策略与缓存影响。QQ、微信、Bilibili、LINE、邮件及系统分享卡需要在相应消费端验证，本轮记录为未实测。[Open Graph](https://ogp.me/) · [Google 图片发现](https://developers.google.com/search/docs/appearance/google-images)
