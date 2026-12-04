# SCTA 动态品牌主视觉实验室（`experiments/constellation-lab`）

在完整保留 `experiments/estuary-atlas` 精确地理图志数据工程的基础上，本实验室聚焦**世界一流水准的 WebGL2 动态品牌主视觉与真实超图（Hypergraph）文化叙事**：

- **零依赖原生 WebGL2 + 自定义 GLSL 着色器**（`webgl-constellation-engine.js`）：
  - 抗锯齿体积 SDF 点云 + 三维透视衰减 + 球面背向菲涅尔景深衰减；
  - GPU 顶点着色器内的**紧支撑 $C^1$ smoothstep 局部指针微浮放大**（作用半径约 2.6–3 倍点距，告别大面积糊斑与刚体晃动）；
  - 借鉴 Stripe Globe 工程原理的**三维三次 Bézier 丝带弧线着色器**（按端点间距决定拱高，流光彗星头生长 → 场地弹幕涟漪驻留 → 尾迹消散）；
- **100% 真实 SCTA 超图数据驱动**（直接编译自 `experiments/estuary-atlas/registry/atlas.json` 的 33 所高校、59 处核实校址、36 场真实活动与海报）：每条弧线均对应真实跨校联合活动（如松江六校《东方雪华祭》、徐汇六校《东序佳荟幻录 01》、临港五校《湖光幻想祭》、金山四校《東方虹柒錄》、全市八校汇聚《东方明珠宴》）。
- **三套实质不同的三维空间作品**（全部支持深空观测 / 象牙石材双底切换、自由拖拽旋转、点击任意高校触发历史联动弧线）：
  1. **A · 悬浮河口浮雕（Floating Estuary Relief）**
  2. **B · 学社星图（Collegiate Constellation）**
  3. **C · 学院天球仪（Collegiate Armillary Sphere）**
