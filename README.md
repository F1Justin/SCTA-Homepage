# 上海高校东方联合会主页 - 东方Project

这是上海高校东方联合会（上海高校东方Project同好会联盟）的官方网站，旨在展示联合会的介绍、活动、成员社团等信息。

## 网站内容

- 联合会介绍与宗旨
- 东方Project相关活动展示
- 各高校东方Project社团展示
- 联系与加入方式

## 特点

- 响应式设计，适配各种屏幕尺寸
- 现代化的用户界面，美观简洁
- 流畅的页面过渡和交互动效
- 活动展示和详情页面
- 成员社团展示

## 技术栈

- Next.js - React框架
- TypeScript - 类型安全的JavaScript
- Tailwind CSS - 实用优先的CSS框架
- Framer Motion - 动画库

## 关于东方Project

东方Project（东方プロジェクト）是由日本同人游戏社团"上海アリス幻樂団"（Shanghai Alice Fantasy Factory，上海爱丽丝幻乐团）的ZUN独立制作的一系列弹幕射击游戏。自1996年第一作发布以来，已有数十部作品，拥有庞大的世界观和丰富的角色，在全球范围内拥有众多爱好者，衍生出大量的同人作品，包括音乐、漫画、小说、动画等。

## 开发

使用 Node.js 24，和 CI 环境保持一致。

1. 克隆仓库
```bash
git clone https://github.com/scta-sh/scta-homepage.git
cd scta-homepage
```

2. 安装依赖
```bash
npm install
```

3. 启动开发服务器
```bash
npm run dev
```

5. 在浏览器中打开 [http://localhost:3000](http://localhost:3000)

字典改动可运行 `npm run check:i18n`，检查三语键名、ICU 参数和复数分支。

## 构建与部署

1. 构建生产版本
```bash
npm run build
```

2. 本地预览生产版本
```bash
npm run start
```

该项目可以轻松部署到Vercel平台。

## 项目结构

```
scta-homepage/
├── content/         # 内容数据 (Markdown)
│   ├── activities/  # 活动内容
│   └── blueprints/  # 活动方案内容
├── public/          # 静态资源
│   ├── content/     # 内容相关图片
│   ├── Logos/       # 联合会Logo
│   └── School-Logos/ # 学校Logo
├── src/
│   ├── app/         # Next.js应用页面
│   ├── components/  # 可复用组件
│   ├── data/        # 数据文件
│   ├── lib/         # 内容读取层
│   └── styles/      # 全局样式
├── package.json
└── README.md
```

## 内容管理

活动和方案内容以 Markdown 文件存储在 `content/` 目录中。编辑内容后 push 到 GitHub，Vercel 会自动构建部署。

本地活动海报以 `/content/activities/…` 引用。生产构建重新读取图片尺寸、EXIF 方向和内容哈希，无需手工维护图片清单。外部海报可提供正数 `imageWidth` 和 `imageHeight`。未提供尺寸时先保留 3:4 版位，本地文件缺失或无法读取时显示文字封面。活动日期优先使用带时区的 ISO 8601，例如 `2026-06-14T13:00+08:00`，前端统一按上海时间展示。

活动公告保存在 `content/activity-announcements/<活动 slug>.json`。详情页按发布时间展示这份记录，其中 `title` 和 `body` 保存公告标题和正文，`links` 与 `images` 可补充原文链接和本地配图。活动的最新日期、地点与报名入口集中维护在活动 Markdown 中。

[移动端设计](docs/mobile-design.md) · [工程升级与验收](docs/internal-upgrade.md)

## 许可

© 2026 上海高校东方联合会. 保留所有权利. 
