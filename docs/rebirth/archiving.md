# 保存与离线重放

全站清单捕获和 Git 发行清单的现行命令见[发布与归档](../public-web/maintenance.md#保存一版)。

每次正式发布都保留对应的 Git 提交、可访问 URL 清单，以及带有实际 HTTP 响应的 WARC。原始活动稿、公告及图片留在内容库，保留作者原话、日期和已知来源。WARC 记录访客当时实际看到的出版物。站点继续更新后，两者都能单独核对。[美国国会图书馆 WARC 格式说明](https://www.loc.gov/preservation/digital/formats/fdd/fdd000236.shtml)

活动和成员资料应可从普通 HTML 链接逐级找到。原图使用同源的稳定地址，图片缩略版和筛选交互都保留原资料的入口。旧地址迁移时保留永久跳转，已经公开的章节书签继续落在相应章节。历史正文和日期由服务端给出，日期精度跟随来源。这些约束让不执行 JavaScript 的读者、搜索爬虫及网页档案共享一份可读内容。[美国国会图书馆](https://www.loc.gov/programs/web-archiving/for-site-owners/creating-preservable-websites/) · [欧盟网页档案](https://op.europa.eu/en/web/euwebarchive/guidelines) · [英国国家档案馆](https://www.nationalarchives.gov.uk/webarchive/archive-a-website/how-to-make-your-website-compliant/)

## 核查一次发布

从仓库根目录运行。示例把证据保存在工作树之外。使用 Python 3.13、带 WARC 支持的 GNU Wget 和 Chromium。已有 Chrome 可用 `--chrome` 指定其可执行文件。

```sh
site=https://www.scta.cc
out=../scta-release-evidence
tools=scripts/preservation
mkdir -p "$out"
python3 -m venv "$out/env"
py="$out/env/bin/python"
"$py" -m pip install -r "$tools/requirements.txt"
"$py" -m playwright install chromium
curl -fLsS https://schema.org/version/latest/schemaorg-current-https.jsonld -o "$out/schema.jsonld"
"$py" "$tools/crawl.py" --base "$site" --assets --previous "$tools/legacy-urls.txt" \
  --vocabulary "$out/schema.jsonld" --out "$out/http"
```

本地生产构建只需更换 `site`。脚本将绝对 canonical 和分享图按公开域名核查。它在同一次访问中收集 sitemap、初始 HTML、普通语言切换链接、文档标题、片段、JSON-LD 和媒体引用。随后读取所有声明的原件、srcset 候选、CSS 及字体、manifest 图标。媒体允许返回 HTTP 206 分段响应。历史兼容检查覆盖改版前的 134 个公开地址、旧海报、旧 sitemap 以及已有的首页和济悠樱 VI 章节书签。以后以刚发布的 `http/urls.txt` 为下一次迁移的 `--previous` 输入。

`http/crawl.json` 区分首页普通链接可达的文档、sitemap 文档及保留的 noindex 徽章作品。报告记录实际状态、跳转链和 Schema.org 词表的 SHA-256。地点缺失的历史活动保留已知事实，外部搜索展示资格取决于已核实字段。真实索引状态须读获授权的 Search Console 资源。[Google 语言版本](https://developers.google.com/search/docs/specialty/international/localized-versions) · [Google 规范 URL](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls) · [活动数据](https://developers.google.com/search/docs/appearance/structured-data/event) · [Schema.org 机器词表](https://schema.org/docs/developers.html) · [Search Console](https://search.google.com/search-console/about)

## 捕获一个可重放的样本

按每次发布另设输出目录。以下页面覆盖活动档案、带原公告的活动和两种外语资料。工具仅访问指定的公开页面和同源公共资源，使用空白浏览器上下文，不跟随外站购票、入群和问卷操作。面向公共档案的选页需审阅原文与媒体的公开范围。

```sh
"$py" "$tools/replay.py" --base "$site" --out "$out/capture" --require-link \
  --page / --page /activities --page '/activities/live-东方光华语-04' \
  --page /en/schools --page /en/schools/sbs \
  --page /ja/activities-library --page '/ja/activities-library/你比我猜'
"$py" "$tools/replay.py" --replay-only --out "$out/capture" --require-link
```

需要完整导出时，可用 `http/sitemap-urls.txt` 准备并审阅分批清单，再对每批执行 `replay.py --base "$site" --pages-file 清单 --out 新目录`。一行一个路径。GNU Wget 写出标准 `public.warc.gz` 和 `public.cdx`，其中含原始 HTML、CSS、字体、脚本和该批次实际引用的媒体。保留每批的 WARC、索引、`requests.txt`、`live.json`、截图及 `replay.json`。本地测试的 WARC 记录本地原点，正式归档使用规范生产域名。

Webrecorder 的 warcio 独立校验声明的摘要。脚本随后在禁用联网且阻止 Service Worker 的全新 Chromium 中，仅从 WARC 提供响应，分别用开启和关闭页面脚本的模式浏览整页。报告逐项比较主内容、链接顺序和网址、图片地址和实际尺寸、页面高度、首屏像素。还会真实点击样本间的普通链接。细小的像素和高度差保留在报告中。文档高度变化超过 4 CSS px 且超过原高度的 0.25%，或超过 0.5% 的首屏像素出现大于 8/255 的通道差值时，需复核排版。

## 用独立引擎交叉检查

Webrecorder pywb 可直接索引同一份 WARC 并生成带时间戳的重放 URL。在独立目录创建 collection，只绑定回环地址。以下命令使用单独的 Python 3.12 环境。[pywb 使用手册](https://github.com/webrecorder/pywb/blob/main/docs/manual/usage.rst)

```sh
python3.12 -m venv "$out/pywb-env"
"$out/pywb-env/bin/python" -m pip install pywb==2.11.1
mkdir "$out/replay-server"
printf 'framed_replay: false\nenable_auto_fetch: false\n' > "$out/replay-server/config.yaml"
(
  cd "$out/replay-server"
  ../pywb-env/bin/wb-manager init edition
  ../pywb-env/bin/wb-manager add edition ../capture/public.warc.gz
  ../pywb-env/bin/wayback -b 127.0.0.1 -p 8282
)
```

在另一终端，从相同仓库根目录运行实际浏览对照。

```sh
../scta-release-evidence/env/bin/python scripts/preservation/memento.py \
  --server http://127.0.0.1:8282 --collection edition --capture ../scta-release-evidence/capture
```

这一轮只允许浏览器访问回环回放服务，核对 Memento-Datetime、正文、原图、改写后的普通链接和截图。证据写入 `capture/pywb/memento.json`。生产发布后可把少量已审阅的公开 URL 提交 Save Page Now，记录可打开的时间戳重放地址，实际核对正文与公共图像。Internet Archive 按单页保存，服务回执和本地 WARC 各自记录。[Internet Archive 保存说明](https://help.archive.org/help/save-pages-in-the-wayback-machine/)
