# 发布与归档

## 内容更新

1. 将现行公开活动原文放在 `content/activities`，在 `en` 和 `ja` 中使用相同文件名。既有 slug 与书签是档案标识。调整标题时保留 slug，专名和部分原文沿用其来源语种。
2. 在 `content/event-facts.json` 录入有出处的时间、地点和关系。缺少小时证据时使用日粒度，明确时刻写 `+08:00`。原定与改期时间分字段。海报能核实的题名放在 `posterNames`，并关联海报出处。重大编辑修订日放在 `publicationDates`，sitemap 采用已知修订与可见公告中较晚的一条。
3. 学校公开群的角色直接写在 `content/schools/directory.json`，使用 `campus` 或 `event`。局部翻译回退中文原文。联合四校保留同一目录入口。活动关联高校用于互链，主办方另按证据列入。
4. 若有已核实的摆位，更新 `content/estuary-geometry.json`。缺少摆位的活动照常进入档案、搜索和日历。正常构建运行 `generate:public`，用同一日期、海报长宽及 `prominence` 规则生成海报布局、派生图和公开点场。地图空间弧线与主办方事实各从对应来源读取。

组织、活动、系列、学校和已核实的地点使用稳定标识，活动三语共用同一 Event ID。档案页链接 `events.json` 和 `events.ics`，发布范围跟随 sitemap 内的活动。导出包含查证后的日期、地点、题名、主办方和关系，排除联系账号、购票动作与历史正文。日历覆盖全部公开场次，三语共用 UID，带时区的时刻转成 UTC，全天场次保持日期精度。起止精度不同时，结束日期在 JSON-LD 和活动页保留。 [JSON-LD 1.1](https://www.w3.org/TR/json-ld11/) · [Schema.org Event](https://schema.org/Event) · [RFC 5545](https://www.rfc-editor.org/rfc/rfc5545)

民俗幻想乡原海报证实了届期和英文题名，场地和小时仍未知。东方雪华祭原海报补录了异体题名及会场附近地标。站内可保存地点到校园级，搜索富媒体功能的地点、语言和地区要求需另行检查。 [Google 活动展示规范](https://developers.google.com/search/docs/appearance/structured-data/event)

## 验收与发布

Vercel 生产项目使用 Node 22.x，CI 使用同一主版本构建站点。PR 应通过 **Dependency checks** 和 **Public web checks**。把两项检查设为必需需要仓库权限方核对分支保护。部署仍由 Vercel Git 集成负责，正式合并由发布权限方确认目标和提交。 [Vercel Git 集成](https://vercel.com/docs/git) · [Deployment Checks](https://vercel.com/docs/deployment-checks)

~~~sh
npm ci --no-audit
npm audit --omit=dev --audit-level=low
npm audit --audit-level=low
npm run check:i18n
npm run check:content
npm run lint
npm run build
npm run typecheck
npm run check:invariants
npm exec -- playwright install chromium firefox webkit
npm run test:web
~~~

启动生产构建后另开终端复现 HTTP 及全站抓取，CI 会保存检查产物。

~~~sh
npm run start -- --hostname localhost --port 3184
~~~

~~~sh
mkdir -p /tmp/scta-release-check
python3 -m venv /tmp/scta-release-check/env
/tmp/scta-release-check/env/bin/pip install -r scripts/preservation/requirements.txt
curl -fLsS https://schema.org/version/30.1/schemaorg-current-https.jsonld -o /tmp/scta-release-check/schema.jsonld
/tmp/scta-release-check/env/bin/python scripts/preservation/crawl.py --base http://localhost:3184 \
  --previous scripts/preservation/legacy-urls.txt --vocabulary /tmp/scta-release-check/schema.jsonld \
  --assets --out /tmp/scta-release-check/http
/tmp/scta-release-check/env/bin/python scripts/public-web/check-http.py http://localhost:3184
~~~

发布后抽查正式域跳转、三语首页、日期和地点、学校名录、原图、分享卡以及上次部署的历史 URL。需要回退时由发布权限方恢复到已验证的部署，并在 Git 记录对应变更。

## 保存一版

在匿名 HTTPS 正式域生成 HTTP 与资源清单。选择 `archiveEligible` 资源的本地 WARC，浏览器只打开指定三语样本。公开保存另由管理方审阅授权。归档内可读取页面及原件。外部票务预览只有展开后才发请求，离线读者仍能在页面找到原操作入口。

~~~sh
python scripts/preservation/replay.py --base https://www.scta.cc --out /path/to/capture \
  --http-inventory /path/to/http --require-link \
  --page / --page /activities --page /activities/jiyouying-vi --page /en --page /ja
python scripts/preservation/replay.py --replay-only --out /path/to/capture --require-link
python scripts/preservation/edition.py --capture /path/to/capture \
  --http-inventory /path/to/http --commit DEPLOYED_GIT_SHA
~~~

`edition.json` 将精确 Git 提交、源码压缩包、WARC、CDX、HTTP 清单和验证报告绑定到一起。源码包仅放在本地发行保全目录。pywb 可独立读取 WARC，步骤见[原归档手册](../rebirth/archiving.md)。 [WARC 格式](https://www.loc.gov/preservation/digital/formats/fdd/fdd000236.shtml) · [Memento](https://www.rfc-editor.org/rfc/rfc7089)
