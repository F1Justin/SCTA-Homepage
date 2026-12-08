# 上海高校东方联合会

[官网](https://www.scta.cc/) · [English](https://www.scta.cc/en) · [日本語](https://www.scta.cc/ja)

SCTA 连接上海高校的东方Project同好。网站收录活动原稿、社团、演出海报、历次公告和可复用的活动方案。活动资料按原有地址长期保留。

## 开发与发布

使用 Node.js 22 或 24。Vercel 的生产运行时当前为 Node.js 22。生产流程从 GitHub 主分支触发 Vercel 构建。预览与生产使用相同的静态内容和服务器端检索。

~~~sh
npm ci
npm run dev
~~~

~~~sh
npm run check:i18n
npm run check:content
npm run lint
npm run build
npm run start
~~~

开发服务器默认监听 localhost:3000。生产构建自动根据已签入原件生成公开缩图。无需内容 API 密钥。变更先推至工作分支、打开 PR，检查部署预览、CI 和来源，再合并主分支。发布后直接打开正式站的首页、活动信息、学校目录、三语错误页及一条公告，并核对 sitemap 与旧 URL 清单。回退可使用已知正常的 Vercel 部署，随后在 Git 中回退对应变更。

## 在哪里维护

| 内容 | 路径 |
| --- | --- |
| 活动、方案与三语版本 | `content/activities`、`content/blueprints` |
| 逐场公告、关联与可核实的最新会场 | `content/activity-announcements`、`content/event-facts.json` |
| 社团与公开联系方式 | `content/schools` |
| 图片原件与海报缩图 | `public/content`、`public/prints` |
| 页面、版式、界面译文 | `src/app/[locale]`、`src/styles/editorial.css`、`src/i18n/editorial.ts`、`messages` |

[设计与选案](docs/rebirth/design.md) · [史料与翻译录入](docs/rebirth/content.md) · [全站验收](docs/rebirth/verification.md) · [公共网站维护与发布](docs/public-web/maintenance.md) · [网页归档与离线回放](docs/rebirth/archiving.md)

© 上海高校东方联合会。海报、插画和历史材料的署名与出处随原件保留。
