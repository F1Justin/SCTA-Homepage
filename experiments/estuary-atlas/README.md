# 海上学社图志

从 [index.html](index.html) 进入实验室。在本目录运行 `python3 -m http.server 4362 --bind 127.0.0.1`，浏览器打开 http://127.0.0.1:4362/ 。页面、底图、字体、名录、贴图与模型均在本地。活动原文、数据出处指向各自网站。

- [图志](index.html) 可从校区或实际活动场地进入档案。点击聚合展开，选择高校可同时查看该校收录的多个校址，点校区名看校园足迹。放大后可拖动地图；地图获得焦点后用方向键平移，加减键缩放。图版、学校、视域及已选场所可随 URL 恢复。
- [图版对读](compare.html) 提供七种同尺度制版。两幅图共享视域和指针位置。双击一处放大，拖动任一幅图，两侧同步追踪相同河段。[地表模型](geo/terrain.html) 可调视角与垂直比例。
- [点场](field.html) 比较纯放大与加入微小垂直位移的响应。[同图幅渲染](verification/renderers.html) 可对同一批点重放相同路径。
- [徽章雕塑室](sculpture/index.html) 可选珐琅、铜版、点珠三种工艺。珐琅另有可旋转的封闭浮雕，[GLB](sculpture/plates/alice.glb) 可独立使用。
- [制图札记](research.html)、[GIS 数据记录](geo/DATA.md)、[实体关系审计](registry/README.md) 和 [雕塑制作记录](sculpture/README.md) 包含来源、许可、版本、原始资料分歧与制版决定。

## 交互与版式决定

视觉探索分支取 7ea88010，主工作区与该工作树的 design-demos 文件逐一相同。A 的原色分割、B 的套印与索引、C 的整幅海报、D 的学院排字、E 的共用采样和 Lab 1 的控制面板均作为实际浏览器对照。两种阅读方式保留为独立入口：图志把校区放在档案旁；图版对读用同幅双图、共享视域来判断岸线、纹理和水系。在实际地图上直接切换图版时，已选校区和缩放保留。

第一轮实物把图版选择放在高校档案之后。390 像素宽触屏中需要穿过长活动列表才能换版。现将比较放到图下，窄屏换成两排缩略图。现场从水系蓝晒进入邯郸校区时，原图苏州河线宽被放大到接近黄浦江。各图版改为在 3× 进入同一位置详图，缩小时恢复原图版。近景撤去远景大字，增加真实校园面与避让的校名；6× 后按视域加载从 10 米原始分类重制的校区周边裁片，跨越精细覆盖边缘时渐变衔接。多校区学校选中时适配全部已收录校址。场地资料保留粒度和出处，同地块的不同活动集中在场地详情。远景重叠的会场可以展开。

原 Lab 的静态 SVG 由页面脚本运行时拼接，这里由 build.py 生成首份 HTML。首页带完整校名、社群、活动和校园面内点，独立底图可直接打开。详情里每场活动的会址来自该活动记录。真实社群名录与可定位场所的证据覆盖范围见 registry/README.md。

## 重建与验证

`python3 build.py` 从 registry/atlas.json、registry/footprints.json、geo/dots.json 及图版渲染生成首页、对读、场地总录和网版交互资源。已归档的缩略图可复用；更新缩略图需要 ImageMagick。原始素材到名录、制图和雕塑的独立步骤在各子目录。生产站点不引用这个目录。

verification/browser.cjs 用 playwright-core、Chrome 和 Playwright 对应的 FFmpeg 运行。启动预览后执行 `NODE_PATH=/path/to/node_modules node verification/browser.cjs`，可用 ATLAS_URL 指定其他预览地址。它实测聚合、校区和会场详情、刷新、七种图版、同步视域、搜索、手机触摸、减弱动态、无 JS、悬停收敛与快速移动。evidence/ 保存截图、录屏、机器可读采样。帧时间只说明采样设备和浏览器条件，未测实际功耗。手机覆盖来自 Chrome 触屏与 DPR 模拟。

verification/archive.py 使用 warcio，读取本地静态服务器，将展览资源保存为 evidence/estuary-atlas.warc.gz，其中 atlas.test 是重放用原始域名。使用 pywb 的 wb-manager 导入 WARC 后可独立离线回放。它是带显式资源清单的保存包，公共 Internet Archive 的抓取策略和收录状态由其服务决定。许可证与公开地图审核见 geo/DATA.md。
