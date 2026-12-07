# 基线与复查

2026 年 12 月 2 日改版前，生产 sitemap 含 120 个三语地址，中文首页仅能通过普通 HTML 链接抵达其中 40 个。三语另有 12 个公开且 noindex 的徽章页面。第一版工程候选的 216 个 sitemap 地址都可由首页到达，134 个旧地址均有 200 最终页面。工程候选现作为重新探索艺术指导的比较基线。

浏览器走查包括 Chromium 与 WebKit、320–1440 CSS 像素视口、键盘、深色、增加文字大小、关闭脚本、拦截图像与后退导航。自动规则不能判断作品图像内部的美术文字。真实浏览证据与各轮发现按构建及域名保存。

慢网实验使用 390 × 844、4 倍 CPU 降速、150 ms RTT、1.6 Mbit/s 下载，每页五次冷启动。第一版工程候选的首页、时间索引和临港活动 p75 LCP 分别为 1.996、0.760、1.976 秒，三页 CLS 为 0。原生公告互动 Event Timing p75 为 40 ms。站点保留生产 Speed Insights，公开 PageSpeed 接口当次返回 429。已登录的 Google Search Console 没有 scta.cc 资源权限。真实用户分位数、真实索引数量须另取有权限的服务数据。

[WCAG 2.2](https://www.w3.org/TR/WCAG22/) · [Core Web Vitals 衡量方式](https://web.dev/articles/vitals) · [保存与复测](archiving.md)
