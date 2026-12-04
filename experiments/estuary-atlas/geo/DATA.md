# 图版数据、制版与公开使用

七张图版的中心是 121.54°E、31.23°N。图幅跨江苏、上海与浙江，西界 120.346670°E，南界 30.495306°N，东界 122.733330°E，北界 31.964694°N。它提供看校区、河口和城市关系的区域语境。校区轮廓、成员归属和场地记录由上层名录引入。

## 同一幅图使用的地理框架

原始经纬度统一为 WGS 84（EPSG:4326，代码中先经度后纬度）。使用局部等距圆柱投影，以中心纬线作为标准纬线。1000 × 720 图幅上，`x = 500 + (lon − 121.54) × 490 × cos(31.23°)`，`y = 360 − (lat − 31.23) × 490`。中心东西、南北方向一个图幅单位均约 227 米。边界纬线的经向长度与中心近似相同，纬线方向的比例因子随纬度约有 ±0.8% 的变化。该框架没有行政区闭合轮廓、假想地块或学校连线。

| 数据与获取结果 | 覆盖、精度、时间和选用依据 | 权利与归档 |
| --- | --- | --- |
| ESA WorldCover 2021 v200，N30E120，93,443,932 字节 | 3° × 3°，36,000²，名义 10 m，11 类。年度 Sentinel-1/2 分类，可分辨都市建成区、农田和水面。全球总体准确率 76.7%，上海局部精度须另行实测。 | CC BY 4.0。当前图幅双倍采样的原始类别号归档于 source/cover.png。 [数据、验证与署名](https://esa-worldcover.org/en/data-access) |
| OSM / Geofabrik Shanghai 2026-12-03 PBF，约 25 MiB | 按有名称的河道中心线提取 13 段黄浦江、吴淞江／苏州河。河宽由分类像素决定；窄河中心线用细墨补绘。社区采集精度随对象而异。 | © OpenStreetMap contributors，ODbL 1.0。独立河线数据库 source/waterways.json 保留 way ID、版本和坐标，按同一许可提供。 [Geofabrik](https://download.geofabrik.de/asia/china/shanghai.html) · [版权与许可](https://www.openstreetmap.org/copyright) |
| Natural Earth 1:10m Land 5.1.1，下载约 3.1 MiB | 全球 1:1,000 万地图，10m 代表制图比例尺。与 WorldCover 按同一画幅栅格化，陆地分别占 52.65% 与 50.32%，6.405% 像元的水陆判断不同。含年份差、海岸概化和内陆水体表示差异。此数值不是位置误差。 | 公有领域。evidence/ne-vs-worldcover.png 红色表示仅 NE 为陆地，赭色表示仅 WorldCover 为陆地。 [Natural Earth Land](https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-land/) · [条款](https://www.naturalearthdata.com/about/terms-of-use/) |
| Sentinel-2，2021 年度中值真彩色合成，以及 2026-10-31 单景 | 合成图由 Terrascope WMS 按本图幅输出 1000 × 720 JPEG，212,625 字节，区域比较纹理用。远海存在空白瓦片，所以照相版以分类水面作青色留版。另取 51RUQ 单景缩略图；整景云量 0.049%，覆盖范围小于全图。 | 按 Copernicus 免费开放条款和 WorldCover 署名。source/sentinel-2021.jpg、evidence/S2B_51RUQ_20261031.jpg 可离线查看。 [合成方法](https://esa-worldcover.org/en/data-access) · [Sentinel-2](https://dataspace.copernicus.eu/data-collections/copernicus-sentinel-missions/sentinel-2) |
| Landsat Collection 2 Level-2 | USGS STAC 返回 2026-10-28 Landsat 9 场景 118/039，云量 30.99%。地表反射率多光谱 30 m，适合长时段变迁或独立复核。已保存场景标识、范围及红波段地址；预览地址返回 USGS 登录页。 | USGS 免费开放档案；未把登录页或未取得的波段标为影像成果。 [数据入口](https://www.usgs.gov/landsat-missions/landsat-data-access) · [已取场景元数据](source/scenes.json) |
| Copernicus GLO-90 DSM，六块 1° × 1° COG，合计约 20 MiB | TanDEM-X 主要获取于 2011–2015，WGS 84 水平、EGM2008 垂直基准。90 m 表面高程含建筑、植被。双线性重采样、抗混叠降采样到 250 × 180，0.5 米量化，90,000 字节。后者是编码步长。 | GLO-90 full/free/open 专用许可。source/dsm.json 列出每片 SHA-256。 [产品与许可](https://doi.org/10.5270/ESA-c5d3d65) |
| GSHHG 2.3.7，2017，全球多分辨率 shp 包 149,157,845 字节 | 实际下载 shp 包，取 h 级陆地、湖面、湖中岛三层绘制。与 WorldCover 的像素分类差占 6.091%，见 evidence/gshhg-vs-worldcover.png。WVS 海岸与 WDBII 等历史资料组成分层多边形。分辨率等级变化有利于制图比较，三角洲围垦和狭窄河道的更新时效弱于本地 OSM 和新影像。 | LGPL。 [版本、原始数据、许可](https://www.soest.hawaii.edu/wessel/gshhs/index.html) |
| 官方上海与长三角标准地图 | 实取 2020 文章附载的完整《上海市地图》图版，1280 × 1692 JPEG，约 326 KiB，与实验图核对三岛、杭州湾与市域尺度；原图下载地址与 SHA-256 在 acquire.py。上海市规划资源局另提供各区标准图示例；可用于地名、范围、图例和正式制作路线核对。官方标准图按图载年份和审图号使用。 | 按发布机关的地图使用说明。实验没有复制其底图再修改颜色或借用审图号。 [上海市规划资源局标准地图示例](https://ghzyj.sh.gov.cn/hyxw/20200903/70db3852bc30427188b42060879d4c76.html) |

## 从分类像素到印版

prepare.py 用同一个浮点边界从原始瓦片取窗，按类别众数重采样为 2000 × 1440，约 113 米/格。海面外侧有值为 0 的产品无数据区。用 Natural Earth 的陆地作交叉检查，在本图 1000 × 720 方格上，0 落入 NE 陆地的格数为零。当前裁片将 80（水体）和 0 都处理为留水的区域；这一约定仅在当前外海掩膜核验过。城市中心、水田、滩涂和海岛围垦有时间及分类误差。

plates.py 将水面掩膜做约 0.78 个图幅单位的高斯平滑，以 marching squares 绘出 0.51 等值岸线，独立轮廓以约 0.48 单位容差简化。共享的像素底色始终保留岛屿与河道的水陆关系。独立线的简化没有对跨要素拓扑做全局保证；本实验不导出行政区或权属面。忽略极小组件后的离岸距离等线用于刻版水纹。河线按保拓扑 Douglas–Peucker 在经纬度内简化，0.00013° 量级，约十余米。河口三岛、黄浦江汇入口和苏州河汇入口可同时从照相版、河网蓝晒、地表类别复核。

铜版以水纹和低对比地表网纹给校区标记留出空间；蓝晒用水面正形显示江南河网；裁纸的边缘高度由水陆掩膜产生，是工艺浮雕。真地表起伏单列为可旋转 WebGL 模型，1 倍垂直尺度下三角洲近乎平面；模型允许调整夸张度来查看起伏，避免在主图挪动经纬锚点。网版用错行 6 单位点距及局部建成区、农田、森林占比确定直径；横断印刷每五行采两行真实分类；夜版明部对应建成区分类；照相版保留 Sentinel-2 的地表纹理。近景 detail.svg 用双倍分辨率分类，适用于校区与城区关系阅读，不能据此辨认单体建筑。各版均以相同水系和范围出图。

## 正式发布路径

当前实验在本地保留，尚无此专题地图的审图批准文件。境内向社会公开登载时，登载者应依《地图管理条例》第十五、十六条办理相应审核。上海另有《上海市地图管理办法》，公益图使用和审核范围有具体条件。该图表现跨省地理、校区与不同缩放，不能仅据「艺术实验」或「无行政界」直接判定豁免。拟公开版本应整理精确画幅、图层、标签、所有可切换样式与缩放状态，由登载者向上海市规划资源部门核实管辖和申报材料，按审核通过的内容及审图号展示；如切换使用官方标准图，优先直接使用完整原图、原图审图号和出处。裁切、缩放、改色、叠加专题信息时按实际改动和当地具体规则确认审核路径。数据许可解决授权使用问题，审图是另一个环节。 [国务院条例](https://xzfg.moj.gov.cn/front/law/detail?LawID=421&Query=) · [上海市规章](https://www.shanghai.gov.cn/xxzfgzwj/20210713/0fbc6abe525e458eaa4cf8b921cc0767.html) · [上海审核事项](https://zwdt.sh.gov.cn/govPortals/power/powerDetail.do?stId=00011510600Y&stItemRegion=SH00SH&zr=0) · [标准地图编辑说明](https://ghzyj.sh.gov.cn/hyxw/20230222/c97d40c87fc84a0f8cd414a6bf2b8fb9.html)

### 署名

© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. 地表分类根据当前画幅重采样、简化、着色。Zanaga et al. (2022), ESA WorldCover 10 m 2021 v200. [DOI](https://doi.org/10.5281/zenodo.7254221) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

水系 © OpenStreetMap contributors. Extracted using Geofabrik. [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) · [OpenStreetMap copyright](https://www.openstreetmap.org/copyright)

Produced using Copernicus WorldDEM™-90 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.

### 复现

Python 3.12，rasterio 1.5.2、NumPy 2.5.5、Pillow 13.0.0、SciPy 1.18.1、Shapely 2.2.0、contourpy 1.4.0。到本目录执行 `python plates.py` 即可从归档裁片离线再制全部平面图版。显示时使用任意本地 HTTP 静态服务器；独立 SVG 的内嵌图像不依赖瓦片请求。

重新处理原始数据使用 `python acquire.py /path/to/cache` 获取原件，随后执行 `python prepare.py /path/to/cache/worldcover.tif`、`python waterways.py /path/to/cache/shanghai.osm.pbf`（需要 pyosmium）、`python compare.py /path/to/cache/ne-land.zip /path/to/cache/gshhg.zip`（需要 pyshp）、`python terrain.py /path/to/cache/dsm` 和 `python plates.py`。缓存中的遥感原件供核验，实验目录只保留足以重新制版的裁片。地形页初始文档有海报图，交互加载本地 int16 高程、JPEG 纹理和着色器，视角静止后无动画循环。

### 校园近景

展示到 6× 时可按当前视域叠加 `tiles.json`。59 个有坐标的校园代表点占据 28 个 32 × 32 图幅单位的共享网格，合计约 1.2 MiB。每格 768² 像素，约 9.45 米/像素。源影像是分类图，图上有水面、城市建成区和植被；楼栋与校区边界来自其他层，不能用这里的分类斑块推断校产权属。落点相同格的学校复用一张 WebP。各格从 WorldCover 原始 GeoTIFF 按固定的 WGS 84 网格就近取样，四周读取 4 个像素的额外边缘用于平滑着色，再裁到相同的像素边界。相邻的高分辨率格保留完全不透明的共享边；仅在镶嵌外缘留 2.2 图幅单位的透明渐变，过渡到区域底图。近景与 detail.svg 使用相同颜料。运行 `python tiles.py /path/to/cache/worldcover.tif` 可随已核实校区清单再生成。evidence/campus-tiles.jpg 左为杨浦多个校区所在格，右为临港大学城所在格。
