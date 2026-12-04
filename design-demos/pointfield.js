/**
 * SCTA Unified 3D Discrete Point-Field Engine
 * Connects three visual eras with one single generative grammar:
 * 19th-Century Copperplate Cartography × Modernist Dot Grid × 21st-Century 3D Point Cloud
 *
 * Smoothly morphs ~2,200 translucent discrete points in 3D space between:
 *  - 'map'    : Yangtze River Delta & Greater Shanghai coastline + 30 Campus Nodes + Active Event Pins
 *  - 'emblem' : Sparse, airy, translucent 3-primary-color SCTA Alice & Grimoire emblem + Garamond seal ring
 *  - 'sphere' : Translucent 3D orthographic globe arc centered on 31°14'N 121°28'E (Mandate of Heaven)
 */
(function () {
  // Accurate simplified geographic polygons [lon, lat] for the Yangtze River Delta (120.1°E–122.3°E, 30.2°N–32.2°N)
  const LAND_POLYGONS = [
    // Main Jiangsu–Shanghai–Zhejiang continent (west of East China Sea & Hangzhou Bay)
    [
      [119.6, 32.6], [121.85, 32.6], [121.95, 32.12], [121.82, 31.82],
      [121.62, 31.68], [121.35, 31.78], [121.05, 31.92], [120.75, 32.02],
      // Yangtze river mouth turns south-east toward Shanghai south bank
      [120.62, 31.88], [120.92, 31.72], [121.18, 31.56], [121.38, 31.44],
      [121.52, 31.38], [121.68, 31.32], [121.82, 31.22], [121.93, 31.02],
      // Nanhui / Lingang Dishui Lake Cape
      [121.96, 30.88], [121.84, 30.82], [121.62, 30.79], [121.36, 30.71],
      // Jinshan → Jiaxing north shore of Hangzhou Bay
      [121.12, 30.61], [120.88, 30.48], [120.66, 30.34], [120.46, 30.25],
      // South shore of Hangzhou Bay (Shaoxing / Ningbo)
      [120.72, 30.14], [121.12, 30.22], [121.56, 30.18], [121.88, 30.02],
      [121.95, 29.6], [119.6, 29.6],
    ],
    // Chongming Island (崇明岛)
    [
      [121.16, 31.75], [121.34, 31.74], [121.56, 31.67], [121.78, 31.59],
      [121.94, 31.51], [121.92, 31.46], [121.74, 31.50], [121.52, 31.58],
      [121.28, 31.66], [121.14, 31.72],
    ],
    // Changxing Island (长兴岛)
    [
      [121.60, 31.44], [121.75, 31.39], [121.82, 31.36], [121.74, 31.34], [121.62, 31.39],
    ],
    // Hengsha Island (横沙岛)
    [
      [121.80, 31.37], [121.89, 31.36], [121.88, 31.30], [121.80, 31.32],
    ],
    // Zhoushan Main Island hint (舟山)
    [
      [121.96, 30.12], [122.24, 30.06], [122.28, 29.96], [122.02, 29.98],
    ],
  ];

  // Water cutouts inside landmass (Taihu Lake & Dianshan Lake)
  const LAKE_POLYGONS = [
    // Taihu Lake (太湖)
    [
      [120.02, 31.46], [120.28, 31.48], [120.48, 31.34], [120.52, 31.12],
      [120.32, 30.94], [120.04, 30.96], [119.92, 31.18],
    ],
    // Dianshan Lake (淀山湖)
    [
      [120.91, 31.15], [120.99, 31.16], [121.01, 31.08], [120.93, 31.06],
    ],
  ];

  // Huangpu River polyline (黄浦江)
  const HUANGPU_RIVER = [
    [121.51, 31.39], [121.53, 31.31], [121.51, 31.26], [121.49, 31.23],
    [121.49, 31.18], [121.46, 31.13], [121.46, 31.07], [121.44, 31.01],
    [121.35, 30.99], [121.22, 31.00], [121.06, 31.04],
  ];

  // Real Shanghai Collegiate Touhou Campus Coordinates (30 campuses across Shanghai's university hubs)
  const CAMPUS_NODES = [
    { id: 'fudan', name: '复旦大学', en: 'Fudan · Wujiaochang', lon: 121.503, lat: 31.298, hub: '杨浦' },
    { id: 'tongji', name: '同济大学', en: 'Tongji · Siping', lon: 121.501, lat: 31.283, hub: '杨浦' },
    { id: 'sufe', name: '上海财经大学', en: 'SUFE · Wudong', lon: 121.498, lat: 31.309, hub: '杨浦' },
    { id: 'usst', name: '上海理工大学', en: 'USST · Jungong', lon: 121.554, lat: 31.292, hub: '杨浦' },
    { id: 'sisu-hk', name: '上海外国语大学', en: 'SISU · Hongkou', lon: 121.483, lat: 31.275, hub: '虹口' },
    { id: 'sjtu-xh', name: '上海交大徐汇 / 老图书馆', en: 'SJTU · Xuhui', lon: 121.433, lat: 31.201, hub: '徐汇' },
    { id: 'ecupl-cn', name: '华政长宁 / 圣约翰旧址', en: 'St. John’s · Changning', lon: 121.416, lat: 31.229, hub: '长宁' },
    { id: 'ecnu-pt', name: '华东师范大学', en: 'ECNU · Zhongbei', lon: 121.406, lat: 31.228, hub: '普陀' },
    { id: 'ecust-xh', name: '华东理工大学', en: 'ECUST · Xuhui', lon: 121.425, lat: 31.143, hub: '徐汇' },
    { id: 'shnu', name: '上海师范大学', en: 'SHNU · Xuhui', lon: 121.417, lat: 31.163, hub: '徐汇' },
    { id: 'shu', name: '上海大学', en: 'SHU · Baoshan', lon: 121.393, lat: 31.316, hub: '宝山' },
    { id: 'sjtu', name: '上海交通大学闵行校区', en: 'SJTU · Minhang', lon: 121.437, lat: 31.025, hub: '闵行', eventSlug: '第五届东方南堂界遇', eventLabel: '12.06 东方南堂界遇 V' },
    { id: 'ecnu-mh', name: '华东师大闵行校区', en: 'ECNU · Minhang', lon: 121.454, lat: 31.031, hub: '闵行' },
    { id: 'dhu', name: '松江大学城（东华 / 工程大 / 外贸 / 华政 / 上外）', en: 'Songjiang University Town', lon: 121.215, lat: 31.054, hub: '松江', eventSlug: '东方雪华祭', eventLabel: '12.12 东方雪华祭' },
    { id: 'sues-engineering', name: '上海工程技术大学', en: 'SUES · Songjiang', lon: 121.206, lat: 31.058, hub: '松江' },
    { id: 'suibe', name: '上海对外经贸大学', en: 'SUIBE · Songjiang', lon: 121.224, lat: 31.050, hub: '松江' },
    { id: 'shupl', name: '上海政法学院', en: 'SHUPL · Sheshan', lon: 121.186, lat: 31.106, hub: '青浦' },
    { id: 'shanghaitech', name: '上海科技大学', en: 'ShanghaiTech · Zhangjiang', lon: 121.594, lat: 31.179, hub: '浦东' },
    { id: 'sanda', name: '上海杉达学院', en: 'Sanda · Caolu', lon: 121.656, lat: 31.268, hub: '浦东' },
    { id: 'shcc', name: '上海海关学院', en: 'SHCC · Pudong', lon: 121.576, lat: 31.189, hub: '浦东' },
    { id: 'sumhs', name: '上海健康医学院', en: 'SUMHS · Pudong', lon: 121.599, lat: 31.114, hub: '浦东' },
    { id: 'ecust-fx', name: '奉贤大学城（华理 / 上师大 / 上应大）', en: 'Fengxian Campus Hub', lon: 121.512, lat: 30.835, hub: '奉贤' },
    { id: 'shmtu', name: '上海海事大学临港校区', en: 'SHMTU · Lingang', lon: 121.908, lat: 30.875, hub: '临港', eventSlug: 'lingang-th03', eventLabel: '12.05 临港东方例会 03' },
    { id: 'shou', name: '上海海洋大学', en: 'SHOU · Lingang', lon: 121.894, lat: 30.886, hub: '临港' },
    { id: 'sdju', name: '上海电机学院', en: 'SDJU · Lingang', lon: 121.898, lat: 30.903, hub: '临港' },
    { id: 'gench', name: '上海建桥学院', en: 'Gench · Lingang', lon: 121.883, lat: 30.896, hub: '临港' },
    { id: 'jinshan', name: '金山四校联合（电子信息 / 城建 / 中侨 / 立达）', en: 'Jinshan · Four Circles', lon: 121.335, lat: 30.768, hub: '金山' },
    { id: 'xianda', name: '上外贤达学院', en: 'Xianda · Chongming', lon: 121.825, lat: 31.505, hub: '崇明' },
  ];

  // Copperplate cartographic labels
  const GEO_LABELS = [
    { text: 'Yangtze Estuary', lon: 121.86, lat: 31.66, italic: true, size: 12 },
    { text: 'Chongming', lon: 121.48, lat: 31.63, italic: true, size: 10.5 },
    { text: 'Hangzhou Bay', lon: 121.46, lat: 30.46, italic: true, size: 12 },
    { text: 'Wujiaochang', lon: 121.51, lat: 31.34, italic: false, size: 9.5 },
    { text: 'Xuhui · Bund', lon: 121.42, lat: 31.22, italic: false, size: 9.5 },
    { text: 'Minhang', lon: 121.41, lat: 30.97, italic: false, size: 9.5 },
    { text: 'Songjiang', lon: 121.14, lat: 31.08, italic: false, size: 9.5 },
    { text: 'Lingang', lon: 121.96, lat: 30.92, italic: false, size: 9.5 },
  ];

  function pointInPoly(x, y, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], yi = poly[i][1];
      const xj = poly[j][0], yj = poly[j][1];
      const intersect = ((yi > y) !== (yj > y)) && (x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function isLand(lon, lat) {
    for (const lake of LAKE_POLYGONS) {
      if (pointInPoly(lon, lat, lake)) return false;
    }
    for (const poly of LAND_POLYGONS) {
      if (pointInPoly(lon, lat, poly)) return true;
    }
    return false;
  }

  function distToPolyline(lon, lat, pts) {
    let minD = 999;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      const dx = bx - ax, dy = by - ay;
      const t = Math.max(0, Math.min(1, ((lon - ax) * dx + (lat - ay) * dy) / (dx * dx + dy * dy + 1e-9)));
      const d = Math.hypot(lon - (ax + t * dx), lat - (ay + t * dy));
      if (d < minD) minD = d;
    }
    return minD;
  }

  // Geographic projection (centered on Shanghai 31.18°N, 121.42°E) → normalized [-1, 1] 3D coordinates
  const LON0 = 121.38;
  const LAT0 = 31.14;
  const LON_SPAN = 1.18;
  const LAT_SPAN = 0.98;

  function geoToMap3D(lon, lat) {
    const x = ((lon - LON0) / LON_SPAN) * 1.12;
    const y = -((lat - LAT0) / LAT_SPAN) * 1.02;
    // Gentle subtle earth curvature z
    const r2 = x * x + y * y;
    const z = -r2 * 0.14;
    return { x, y, z };
  }

  function geoToSphere3D(lon, lat) {
    // Grand 3D orthographic hemisphere wrapping the Yangtze Delta generously across the entire sphere!
    const dLon = ((lon - LON0) / LON_SPAN) * 1.18; // ~[-1.18, +1.18] radians (~68° across hemisphere)
    const dLat = ((lat - LAT0) / LAT_SPAN) * 0.96;
    const R = 1.08;
    const cosLat = Math.cos(dLat);
    const x = R * cosLat * Math.sin(dLon);
    const y = -R * Math.sin(dLat);
    const z = R * cosLat * Math.cos(dLon) - R * 0.35;
    return { x, y, z };
  }

  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeInOutCubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function hexToRgb(h) {
    const n = parseInt(h.replace('#', ''), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  const RGB_SKY = hexToRgb('#56A0D3');
  const RGB_RED = hexToRgb('#990033');
  const RGB_GOLD = hexToRgb('#FFB310');
  const RGB_INK = hexToRgb('#2A242D');
  const RGB_LAND = hexToRgb('#5A5259');

  /**
   * Sample sparse translucent points from the real SCTA Alice PNG (/Logos/上海.png)
   */
  async function sampleEmblemPoints(targetCount) {
    const img = await new Promise((resolve, reject) => {
      const im = new Image();
      im.crossOrigin = 'anonymous';
      im.onload = () => resolve(im);
      im.onerror = reject;
      im.src = '/Logos/%E4%B8%8A%E6%B5%B7.png';
    });

    const sw = 180;
    const sh = Math.round(sw * (img.naturalHeight / img.naturalWidth));
    const off = document.createElement('canvas');
    off.width = sw;
    off.height = sh;
    const octx = off.getContext('2d');
    octx.drawImage(img, 0, 0, sw, sh);
    const data = octx.getImageData(0, 0, sw, sh).data;

    const raw = [];
    // Sparse regular modernist grid sampling (step = 3px on 180px grid → airy & crisp!)
    const step = 3;
    for (let y = 1; y < sh - 1; y += step) {
      for (let x = 1; x < sw - 1; x += step) {
        const i = (y * sw + x) * 4;
        const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
        if (a < 60) continue;
        // Skip pure white interior so Alice breathes as an ethereal translucent line/dot relief
        if (r > 232 && g > 228 && b > 220) continue;

        let rgb = RGB_INK;
        let alpha = 0.56;
        let radius = 1.95;
        let zLayer = 0;

        if (r > g * 1.45 && r > b * 1.25 && g < 110) {
          rgb = RGB_RED;
          alpha = 0.62;
          radius = 2.05;
          zLayer = 0.08; // Crimson mortarboard & grimoire slightly forward
        } else if (r > 185 && g > 125 && b < 115) {
          rgb = RGB_GOLD;
          alpha = 0.68;
          radius = 2.0;
          zLayer = 0.02;
        } else if (b > r * 1.15 && b > 120) {
          rgb = RGB_SKY;
          alpha = 0.64;
          radius = 1.95;
          zLayer = -0.04;
        } else {
          continue;
        }

        const nx = ((x / sw) - 0.5) * 1.12;
        const ny = ((y / sh) - 0.5) * 1.44;
        const dist = Math.hypot(nx, ny * 0.85);
        // Gentle edge dissolve for airy stone-relief quality
        const edgeFade = Math.max(0.28, 1 - Math.max(0, dist - 0.52) * 0.7);
        raw.push({
          x: nx,
          y: ny,
          z: zLayer + Math.sin(nx * 4.5 + ny * 3.2) * 0.045,
          rgb,
          alpha: alpha * edgeFade,
          radius,
        });
      }
    }

    // Add sparse ambient halo dust points around the emblem so excess map particles dissolve gracefully
    const pts = [];
    for (let i = 0; i < targetCount; i++) {
      if (i < raw.length) {
        pts.push(raw[i]);
      } else {
        // Soft orbital dust outside the emblem circle
        const ang = (i * 2.399963) % (Math.PI * 2);
        const rad = 0.82 + ((i * 0.618034) % 1) * 0.42;
        const tone = i % 3 === 0 ? RGB_SKY : i % 3 === 1 ? RGB_GOLD : RGB_RED;
        pts.push({
          x: Math.cos(ang) * rad,
          y: Math.sin(ang) * rad,
          z: -0.18 + ((i % 7) - 3) * 0.03,
          rgb: tone,
          alpha: 0.10 + ((i % 5) * 0.02),
          radius: 1.1,
        });
      }
    }
    return pts;
  }

  /**
   * Sample the Yangtze River Delta regular dot-matrix map (~2,100 airy points)
   */
  function buildMapPoints() {
    const pts = [];
    const cols = 52;
    const rows = 44;
    for (let r = 0; r < rows; r++) {
      const lat = LAT0 + LAT_SPAN - (r / (rows - 1)) * (LAT_SPAN * 2);
      for (let c = 0; c < cols; c++) {
        const lon = LON0 - LON_SPAN + (c / (cols - 1)) * (LON_SPAN * 2);
        const m = geoToMap3D(lon, lat);
        const rad = Math.hypot(m.x * 0.92, m.y * 0.96);
        if (rad > 1.18) continue;

        // Smooth circular fade so the point cloud dissolves into marble without hard borders
        const vignette = Math.max(0, 1 - Math.pow(rad / 1.18, 2.2));
        if (vignette < 0.04) continue;

        const land = isLand(lon, lat);
        const dRiver = distToPolyline(lon, lat, HUANGPU_RIVER);
        // Check coastline edge for crisp shoreline highlight
        const dStep = 0.032;
        const coast =
          land !== isLand(lon + dStep, lat) ||
          land !== isLand(lon - dStep, lat) ||
          land !== isLand(lon, lat + dStep) ||
          land !== isLand(lon, lat - dStep);

        let rgb, alpha, radius;
        if (dRiver < 0.028) {
          // Huangpu River luminous sky-blue ribbon
          rgb = RGB_SKY;
          alpha = 0.52 * vignette;
          radius = 1.7;
        } else if (coast) {
          // Crisp coastline contour points
          rgb = RGB_INK;
          alpha = 0.36 * vignette;
          radius = 1.65;
        } else if (land) {
          // Subtle warm-stone land grid; slightly clearer around Shanghai urban core
          const dCore = Math.hypot(lon - 121.47, lat - 31.23);
          const coreBoost = Math.max(0, 1 - dCore / 0.48) * 0.14;
          rgb = RGB_LAND;
          alpha = (0.14 + coreBoost) * vignette;
          radius = 1.25 + coreBoost * 1.4;
        } else {
          // Airy, sparse Yangtze Estuary & East China Sea sky-blue dot field!
          rgb = RGB_SKY;
          alpha = 0.30 * vignette;
          radius = 1.45;
        }

        const s = geoToSphere3D(lon, lat);
        pts.push({
          lon, lat,
          map: m,
          sphere: s,
          rgb, alpha, radius,
        });
      }
    }
    return pts;
  }

  /**
   * Main Controller
   */
  async function createPointField(canvas, options = {}) {
    const ctx = canvas.getContext('2d');
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const mapPts = buildMapPoints();
    const emblemPts = await sampleEmblemPoints(mapPts.length);

    // Build unified particle array
    const particles = mapPts.map((mp, i) => {
      const ep = emblemPts[i];
      return {
        map: mp.map,
        sphere: mp.sphere,
        emblem: { x: ep.x, y: ep.y, z: ep.z },
        mapStyle: { rgb: mp.rgb, alpha: mp.alpha, radius: mp.radius },
        emblemStyle: { rgb: ep.rgb, alpha: ep.alpha, radius: ep.radius },
        // Current interpolated state
        x: mp.map.x, y: mp.map.y, z: mp.map.z,
        r: mp.rgb[0], g: mp.rgb[1], b: mp.rgb[2],
        a: mp.alpha, rad: mp.radius,
        seed: (i * 0.173) % (Math.PI * 2),
      };
    });

    let currentMode = options.initialMode || 'map';
    let fromMode = currentMode;
    let toMode = currentMode;
    let morphProgress = 1;
    let morphStart = performance.now();
    const MORPH_MS = 1050;

    let rotX = 0.24; // gentle 3D tilt (radians)
    let rotY = -0.14;
    let targetRotX = 0.24;
    let targetRotY = -0.14;
    let highlightedEventSlug = null;
    let hoveredCampus = null;
    let scrollParallax = 0;

    // 3D Projection helper
    let W = 680, H = 620, dpr = 1;
    function resize() {
      const rect = canvas.getBoundingClientRect();
      W = Math.max(320, rect.width || 680);
      H = Math.max(360, rect.height || 620);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);

    function project(x, y, z, rx, ry) {
      // Rotate around Y then X
      const cy = Math.cos(ry), sy = Math.sin(ry);
      const x1 = x * cy + z * sy;
      const z1 = -x * sy + z * cy;
      const cx = Math.cos(rx), sx = Math.sin(rx);
      const y2 = y * cx - z1 * sx;
      const z2 = y * sx + z1 * cx;

      const fov = 3.2;
      const scale = fov / (fov - z2);
      const unit = Math.min(W, H) * 0.44;
      return {
        sx: W * 0.5 + x1 * unit * scale,
        sy: H * 0.5 + y2 * unit * scale + scrollParallax,
        scale,
        z: z2,
      };
    }

    function setMode(nextMode) {
      if (nextMode === toMode) return;
      fromMode = toMode;
      toMode = nextMode;
      currentMode = nextMode;
      morphProgress = reducedMotion ? 1 : 0;
      morphStart = performance.now();
      if (nextMode === 'emblem') {
        targetRotX = 0.04;
        targetRotY = 0.0;
      } else if (nextMode === 'sphere') {
        targetRotX = 0.18;
        targetRotY = -0.22;
      } else {
        targetRotX = 0.24;
        targetRotY = -0.14;
      }
      if (options.onModeChange) options.onModeChange(nextMode);
    }

    function setHighlightEvent(slug) {
      highlightedEventSlug = slug;
      if (slug && toMode === 'emblem') setMode('map');
      const node = CAMPUS_NODES.find(n => n.eventSlug === slug);
      if (node && toMode !== 'emblem') {
        const p = geoToMap3D(node.lon, node.lat);
        targetRotY = -p.x * 0.16;
        targetRotX = 0.22 - p.y * 0.12;
      }
    }

    // Pointer interaction for subtle 3D spatial feel + campus pin hit-testing
    let screenCampuses = [];
    canvas.addEventListener('pointermove', (e) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const nx = (mx / rect.width - 0.5) * 2;
      const ny = (my / rect.height - 0.5) * 2;

      if (!reducedMotion) {
        if (toMode === 'emblem') {
          targetRotY = nx * 0.18;
          targetRotX = -ny * 0.12;
        } else {
          targetRotY = -0.14 + nx * 0.18;
          targetRotX = 0.24 - ny * 0.12;
        }
      }

      // Check proximity to campus nodes when in map/sphere mode
      let closest = null;
      let bestD = 20;
      if (toMode !== 'emblem') {
        for (const sc of screenCampuses) {
          const d = Math.hypot(sc.sx - mx, sc.sy - my);
          if (d < bestD) { bestD = d; closest = sc.node; }
        }
      }
      hoveredCampus = closest;
      canvas.style.cursor = closest ? 'pointer' : 'default';
      if (options.onHoverCampus) options.onHoverCampus(closest);
    });

    canvas.addEventListener('pointerleave', () => {
      hoveredCampus = null;
      if (options.onHoverCampus) options.onHoverCampus(null);
      if (toMode === 'emblem') { targetRotX = 0.04; targetRotY = 0; }
      else if (toMode === 'sphere') { targetRotX = 0.18; targetRotY = -0.22; }
      else { targetRotX = 0.24; targetRotY = -0.14; }
    });

    canvas.addEventListener('click', () => {
      if (hoveredCampus && hoveredCampus.eventSlug && options.onClickEvent) {
        options.onClickEvent(hoveredCampus.eventSlug);
      }
    });

    // Subtle scroll-linked parallax (zero scroll-jacking!)
    window.addEventListener('scroll', () => {
      if (reducedMotion) return;
      scrollParallax = Math.min(48, window.scrollY * 0.06);
    }, { passive: true });

    function getTargetPos(p, mode) {
      if (mode === 'emblem') return p.emblem;
      if (mode === 'sphere') return p.sphere;
      return p.map;
    }
    function getTargetStyle(p, mode) {
      return mode === 'emblem' ? p.emblemStyle : p.mapStyle;
    }

    // Draw 19th-Century Copperplate Meridian Graticule
    function drawCopperplateGrid(now, mapVis, isSphere, rx, ry) {
      if (mapVis <= 0.02) return;
      ctx.save();
      ctx.strokeStyle = `rgba(42, 36, 45, ${0.11 * mapVis})`;
      ctx.lineWidth = 0.75;

      const projFn = isSphere ? geoToSphere3D : geoToMap3D;
      const lats = [30.5, 31.0, 31.5, 32.0];
      const lons = [120.5, 121.0, 121.5, 122.0];

      // Parallels (Latitude arcs)
      for (const lat of lats) {
        ctx.beginPath();
        let started = false;
        for (let lon = 120.25; lon <= 122.5; lon += 0.08) {
          const g = projFn(lon, lat);
          if (Math.hypot(g.x, g.y) > 1.15) continue;
          const s = project(g.x, g.y, g.z, rx, ry);
          if (!started) { ctx.moveTo(s.sx, s.sy); started = true; }
          else ctx.lineTo(s.sx, s.sy);
        }
        ctx.stroke();
      }

      // Meridians (Longitude arcs)
      for (const lon of lons) {
        ctx.beginPath();
        let started = false;
        for (let lat = 30.2; lat <= 32.15; lat += 0.07) {
          const g = projFn(lon, lat);
          if (Math.hypot(g.x, g.y) > 1.15) continue;
          const s = project(g.x, g.y, g.z, rx, ry);
          if (!started) { ctx.moveTo(s.sx, s.sy); started = true; }
          else ctx.lineTo(s.sx, s.sy);
        }
        ctx.stroke();
      }

      // Delicate outer compass astrolabe ring
      ctx.strokeStyle = `rgba(42, 36, 45, ${0.14 * mapVis})`;
      ctx.setLineDash([2, 6]);
      ctx.beginPath();
      for (let i = 0; i <= 96; i++) {
        const a = (i / 96) * Math.PI * 2;
        const s = project(Math.cos(a) * 1.14, Math.sin(a) * 1.06, -0.18, rx, ry);
        if (i === 0) ctx.moveTo(s.sx, s.sy);
        else ctx.lineTo(s.sx, s.sy);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Garamond geographic annotations (show macro labels in Sphere mode to avoid crowding)
      for (const lbl of GEO_LABELS) {
        if (isSphere && !lbl.italic && lbl.text !== 'Lingang' && lbl.text !== 'Xuhui · Bund') continue;
        const g = projFn(lbl.lon, lbl.lat);
        const s = project(g.x, g.y, g.z + 0.01, rx, ry);
        ctx.font = `${lbl.italic ? 'italic ' : ''}500 ${lbl.size}px "EB Garamond", "Hoefler Text", Baskerville, Georgia, serif`;
        ctx.fillStyle = lbl.italic
          ? `rgba(45, 92, 130, ${0.65 * mapVis})`
          : `rgba(42, 36, 45, ${0.56 * mapVis})`;
        ctx.fillText(lbl.text, s.sx + 5, s.sy);
      }

      // Coordinate inscription positioned cleanly at top-left of graticule (never collides with bottom pill)
      ctx.font = 'italic 500 12px "EB Garamond", Baskerville, Georgia, serif';
      ctx.fillStyle = `rgba(153, 0, 51, ${0.72 * mapVis})`;
      ctx.fillText('31°14′ N, 121°28′ E  ·  Shanghai Alice Promised Land', 14, 22);
      ctx.restore();
    }

    // Draw 30 Golden Campus Nodes & Crimson Active Map Pins
    function drawCampusPins(now, mapVis, isSphere, rx, ry) {
      if (mapVis <= 0.05) { screenCampuses = []; return; }
      const projFn = isSphere ? geoToSphere3D : geoToMap3D;
      const pulse = (Math.sin(now * 0.0028) + 1) * 0.5;
      screenCampuses = [];

      // Subtle geodesic arcs connecting central Shanghai hub to active event campuses
      const hubPos = projFn(121.47, 31.23);
      const hubS = project(hubPos.x, hubPos.y, hubPos.z + 0.02, rx, ry);

      ctx.save();
      for (const node of CAMPUS_NODES) {
        const g = projFn(node.lon, node.lat);
        const s = project(g.x, g.y, g.z + 0.025, rx, ry);
        screenCampuses.push({ sx: s.sx, sy: s.sy, node });

        const isActiveEvent = Boolean(node.eventSlug);
        const isHighlighted = (highlightedEventSlug && node.eventSlug === highlightedEventSlug) || hoveredCampus === node;

        if (isActiveEvent) {
          // Delicate crimson geodesic arc from city heart to campus event
          ctx.beginPath();
          const midX = (hubS.sx + s.sx) / 2;
          const midY = (hubS.sy + s.sy) / 2 - 22;
          ctx.moveTo(hubS.sx, hubS.sy);
          ctx.quadraticCurveTo(midX, midY, s.sx, s.sy);
          ctx.strokeStyle = isHighlighted
            ? `rgba(153, 0, 51, ${0.72 * mapVis})`
            : `rgba(153, 0, 51, ${0.24 * mapVis})`;
          ctx.lineWidth = isHighlighted ? 1.5 : 0.9;
          ctx.stroke();

          // Concentric pulse halo
          const haloR = (isHighlighted ? 13 : 8) + pulse * 6;
          ctx.beginPath();
          ctx.arc(s.sx, s.sy, haloR, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(153, 0, 51, ${(isHighlighted ? 0.55 : 0.30) * (1 - pulse * 0.5) * mapVis})`;
          ctx.lineWidth = 1.1;
          ctx.stroke();

          // Architectural Crimson Map Pin (needle + gleaming crimson head!)
          ctx.beginPath();
          ctx.moveTo(s.sx, s.sy);
          ctx.lineTo(s.sx, s.sy - (isHighlighted ? 16 : 12));
          ctx.strokeStyle = `rgba(20, 17, 24, ${0.82 * mapVis})`;
          ctx.lineWidth = 1.25;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(s.sx, s.sy - (isHighlighted ? 17 : 13), isHighlighted ? 5.2 : 3.9, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(153, 0, 51, ${0.95 * mapVis})`;
          ctx.fill();
          ctx.strokeStyle = `rgba(255, 253, 248, ${0.9 * mapVis})`;
          ctx.lineWidth = 1.2;
          ctx.stroke();

          // Label for highlighted or active pin
          if (isHighlighted) {
            ctx.font = '600 12px "PingFang SC", "Songti SC", sans-serif';
            const txt = node.eventLabel || node.name;
            const tw = ctx.measureText(txt).width;
            const bx = Math.min(W - tw - 20, Math.max(12, s.sx + 10));
            const by = s.sy - 24;
            ctx.fillStyle = `rgba(252, 251, 247, ${0.95 * mapVis})`;
            ctx.fillRect(bx - 6, by - 13, tw + 12, 20);
            ctx.strokeStyle = `rgba(153, 0, 51, ${0.55 * mapVis})`;
            ctx.lineWidth = 1;
            ctx.strokeRect(bx - 6, by - 13, tw + 12, 20);
            ctx.fillStyle = `rgba(20, 17, 24, ${0.95 * mapVis})`;
            ctx.fillText(txt, bx, by + 1);
          }
        } else {
          // Golden Campus Node (#FFB310)
          ctx.beginPath();
          ctx.arc(s.sx, s.sy, isHighlighted ? 4.4 : 2.6, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 179, 16, ${(isHighlighted ? 0.98 : 0.85) * mapVis})`;
          ctx.fill();
          ctx.strokeStyle = `rgba(20, 17, 24, ${(isHighlighted ? 0.85 : 0.35) * mapVis})`;
          ctx.lineWidth = 0.8;
          ctx.stroke();

          if (isHighlighted) {
            ctx.font = '600 11.5px "PingFang SC", sans-serif';
            const tw = ctx.measureText(node.name).width;
            const bx = Math.min(W - tw - 18, Math.max(10, s.sx + 8));
            const by = s.sy - 10;
            ctx.fillStyle = 'rgba(252, 251, 247, 0.94)';
            ctx.fillRect(bx - 5, by - 12, tw + 10, 18);
            ctx.strokeStyle = 'rgba(20, 17, 24, 0.25)';
            ctx.strokeRect(bx - 5, by - 12, tw + 10, 18);
            ctx.fillStyle = '#141118';
            ctx.fillText(node.name, bx, by + 1);
          }
        }
      }
      ctx.restore();
    }

    // Draw razor-sharp Garamond Circular Ring in Emblem Mode (clear engraved letters framing sparse dots!)
    function drawEmblemGaramondRing(now, embVis, rx, ry) {
      if (embVis <= 0.04) return;
      ctx.save();
      const center = project(0, 0, 0, rx, ry);
      const R = Math.min(W, H) * 0.405;
      const slowRot = reducedMotion ? 0 : now * 0.00009;

      // Delicate double copperplate hairlines (extremely thin, architectural)
      ctx.strokeStyle = `rgba(153, 0, 51, ${0.26 * embVis})`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(center.sx, center.sy, R + 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(center.sx, center.sy, R - 13, 0, Math.PI * 2);
      ctx.stroke();

      // Engraved Garamond letters along the circular arc
      const inscription = 'SHANGHAI COLLEGIATE TOUHOU ASSOCIATION  ·  EST. MMXXIII  ·  31°14′N 121°28′E  ·  ';
      ctx.font = '500 11.5px "EB Garamond", "Hoefler Text", Baskerville, Georgia, serif';
      ctx.fillStyle = `rgba(153, 0, 51, ${0.76 * embVis})`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const stepAngle = (Math.PI * 2) / inscription.length;
      for (let i = 0; i < inscription.length; i++) {
        const ang = slowRot + i * stepAngle - Math.PI / 2;
        const x = center.sx + Math.cos(ang) * R;
        const y = center.sy + Math.sin(ang) * R;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang + Math.PI / 2);
        ctx.fillText(inscription[i], 0, 0);
        ctx.restore();
      }
      ctx.restore();
    }

    function render(now) {
      ctx.clearRect(0, 0, W, H);

      // Smooth morph progress
      if (morphProgress < 1) {
        morphProgress = Math.min(1, (now - morphStart) / MORPH_MS);
      }
      const t = easeInOutCubic(morphProgress);

      // Gentle ambient breathing
      const breatheX = reducedMotion ? 0 : Math.sin(now * 0.00045) * 0.03;
      const breatheY = reducedMotion ? 0 : Math.cos(now * 0.00038) * 0.04;
      rotX += (targetRotX + breatheX - rotX) * 0.06;
      rotY += (targetRotY + breatheY - rotY) * 0.06;

      // Visibility weights for overlays
      const mapWeightFrom = fromMode === 'emblem' ? 0 : 1;
      const mapWeightTo = toMode === 'emblem' ? 0 : 1;
      const mapVis = lerp(mapWeightFrom, mapWeightTo, t);
      const embVis = 1 - mapVis;
      const isSphere = toMode === 'sphere' && (fromMode === 'sphere' || t > 0.5);

      // 1. Copperplate graticule behind particles
      drawCopperplateGrid(now, mapVis, isSphere, rotX, rotY);

      // 2. Interpolate & render all ~2,200 discrete points
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const pA = getTargetPos(p, fromMode);
        const pB = getTargetPos(p, toMode);
        const sA = getTargetStyle(p, fromMode);
        const sB = getTargetStyle(p, toMode);

        // Subtle 3D spiral dispersion mid-transition so the morph feels spatial & luminous
        const wave = Math.sin(t * Math.PI);
        const zBurst = wave * Math.sin(p.seed * 3.1) * 0.24;
        const drift = reducedMotion ? 0 : Math.sin(now * 0.0009 + p.seed) * 0.004;

        p.x = lerp(pA.x, pB.x, t) + drift;
        p.y = lerp(pA.y, pB.y, t);
        p.z = lerp(pA.z, pB.z, t) + zBurst;

        p.r = lerp(sA.rgb[0], sB.rgb[0], t);
        p.g = lerp(sA.rgb[1], sB.rgb[1], t);
        p.b = lerp(sA.rgb[2], sB.rgb[2], t);
        p.a = lerp(sA.alpha, sB.alpha, t);
        p.rad = lerp(sA.radius, sB.radius, t);

        const proj = project(p.x, p.y, p.z, rotX, rotY);
        const dotR = Math.max(0.7, p.rad * proj.scale);

        ctx.fillStyle = `rgba(${p.r | 0}, ${p.g | 0}, ${p.b | 0}, ${p.a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(proj.sx, proj.sy, dotR, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Foreground overlays: Campus pins (Map/Sphere) or Garamond seal ring (Emblem)
      drawCampusPins(now, mapVis, isSphere, rotX, rotY);
      drawEmblemGaramondRing(now, embVis, rotX, rotY);

      if (!reducedMotion) {
        requestAnimationFrame(render);
      }
    }

    requestAnimationFrame(render);

    return {
      setMode,
      setHighlightEvent,
      getMode: () => currentMode,
      campuses: CAMPUS_NODES,
    };
  }

  window.SCTAPointField = { createPointField, CAMPUS_NODES };
})();
