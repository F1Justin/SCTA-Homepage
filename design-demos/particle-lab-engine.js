/**
 * SCTA Geographic & Digital Sculpture Particle Field Engine (Lab 1)
 *
 * - Real surveyed Shanghai 16-district & Yangtze Delta GeoJSON cartography
 * - Exact WGS-84 cosine-corrected projection (zero distortion)
 * - Continuous Gaussian influence field w_i = exp(-||p_i - m||^2 / (2 * sigma^2))
 *   coupled with per-particle 2nd-order damped spring-mass physics (zero rigid wobble!)
 * - Two pure modes:
 *   1. 'geo'      : Real Shanghai & Yangtze Delta Cultural GIS (3 scales: Delta / Shanghai / 8 Campus Hubs)
 *   2. 'sculpture': Frameless, ringless monumental SCTA Alice 3-primary-color particle sculpture
 */
(function () {
  const GEO = window.SHANGHAI_GEO;
  const SCTA = window.SCTA_DATA;

  // Color palette (Haipai architectural limestone + SCTA three primaries)
  const COL_SH_LAND = [36, 31, 40];      // Solid warm charcoal-slate for Shanghai mainland & Chongming
  const COL_SH_EDGE = [22, 18, 26];      // Deep ink accent on real Shanghai coastlines
  const COL_NEIGHBOR = [108, 100, 106];  // Subtle stone-gray for Jiangsu & Zhejiang context
  const COL_WATER = [68, 146, 204];      // Luminous Yangtze Sky Blue for Huangpu River, Lakes & Sea
  const COL_SEA = [86, 160, 211];        // Airier sky blue for Yangtze Estuary & Hangzhou Bay
  const COL_CRIMSON = [153, 0, 51];      // #990033
  const COL_GOLD = [255, 179, 16];       // #FFB310
  const COL_SKY = [86, 160, 211];        // #56A0D3

  // Cosine-corrected equirectangular projection centered on Shanghai
  const REF_LAT = 31.18;
  const COS_LAT = Math.cos((REF_LAT * Math.PI) / 180);

  // Geographic raster bounds covering Yangtze Delta
  const BBOX = {
    lonMin: 119.85,
    lonMax: 122.42,
    latMin: 29.92,
    latMax: 32.02,
  };

  // Pre-rasterize REAL GeoJSON onto a high-res offscreen classification map for instant O(1) sampling
  // Pixel code: 0 = Sea/Estuary, 1 = Neighbor Land (JS/ZJ), 2 = Shanghai Land, 3 = Shanghai Coast/District Edge, 4 = Huangpu/Suzhou/Lakes
  function buildGeoClassifier() {
    const rw = 640;
    const aspectGeo = ((BBOX.latMax - BBOX.latMin) / ((BBOX.lonMax - BBOX.lonMin) * COS_LAT));
    const rh = Math.round(rw * aspectGeo);

    const off = document.createElement('canvas');
    off.width = rw;
    off.height = rh;
    const octx = off.getContext('2d', { willReadFrequently: true });

    function toPix(lon, lat) {
      const x = ((lon - BBOX.lonMin) / (BBOX.lonMax - BBOX.lonMin)) * rw;
      const y = ((BBOX.latMax - lat) / (BBOX.latMax - BBOX.latMin)) * rh;
      return [x, y];
    }

    function drawRings(rings, fillStyle, strokeStyle, lineWidth) {
      octx.beginPath();
      for (const ring of rings) {
        for (let i = 0; i < ring.length; i++) {
          const [x, y] = toPix(ring[i][0], ring[i][1]);
          if (i === 0) octx.moveTo(x, y);
          else octx.lineTo(x, y);
        }
        octx.closePath();
      }
      if (fillStyle) {
        octx.fillStyle = fillStyle;
        octx.fill();
      }
      if (strokeStyle) {
        octx.strokeStyle = strokeStyle;
        octx.lineWidth = lineWidth || 1.5;
        octx.stroke();
      }
    }

    // Background = 0 (Sea: pure black #000000)
    octx.fillStyle = '#000000';
    octx.fillRect(0, 0, rw, rh);

    // 1. Neighbor provinces (Jiangsu & Zhejiang) -> R=60
    for (const nb of GEO.neighbors) {
      drawRings(nb.rings, 'rgb(60, 0, 0)', null);
    }

    // 2. Taihu Lake carved back as water -> B=220
    drawRings([GEO.lakes.taihu], 'rgb(0, 0, 220)', null);

    // 3. Shanghai 16 districts -> G=160 fill + G=255 crisp boundary edge
    for (const dist of GEO.districts) {
      drawRings(dist.rings, 'rgb(0, 160, 0)', 'rgb(0, 255, 0)', 1.8);
    }

    // 4. Dianshan Lake & Dishui Lake -> B=255
    drawRings([GEO.lakes.dianshan], 'rgb(0, 0, 255)', null);
    drawRings([GEO.lakes.dishui], 'rgb(0, 0, 255)', null);

    // 5. Huangpu River (iconic S-bend!) & Suzhou Creek -> B=255
    function drawPolyline(pts, width) {
      octx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const [x, y] = toPix(pts[i][0], pts[i][1]);
        if (i === 0) octx.moveTo(x, y);
        else octx.lineTo(x, y);
      }
      octx.strokeStyle = 'rgb(0, 0, 255)';
      octx.lineWidth = width;
      octx.lineCap = 'round';
      octx.lineJoin = 'round';
      octx.stroke();
    }
    drawPolyline(GEO.huangpu, 4.6);
    drawPolyline(GEO.suzhouCreek, 2.4);

    const imgData = octx.getImageData(0, 0, rw, rh).data;

    return {
      classify(lon, lat) {
        if (lon < BBOX.lonMin || lon > BBOX.lonMax || lat < BBOX.latMin || lat > BBOX.latMax) return 0;
        const px = Math.min(rw - 1, Math.max(0, Math.floor(((lon - BBOX.lonMin) / (BBOX.lonMax - BBOX.lonMin)) * rw)));
        const py = Math.min(rh - 1, Math.max(0, Math.floor(((BBOX.latMax - lat) / (BBOX.latMax - BBOX.latMin)) * rh)));
        const idx = (py * rw + px) * 4;
        const r = imgData[idx], g = imgData[idx + 1], b = imgData[idx + 2];
        if (b > 180) return 4; // Huangpu River / Suzhou Creek / Lakes
        if (g > 210) return 3; // Shanghai Coast / District boundary
        if (g > 100) return 2; // Shanghai Mainland / Chongming
        if (r > 30) return 1;  // Jiangsu / Zhejiang neighbor land
        return 0;              // Yangtze Estuary / East China Sea / Hangzhou Bay
      },
    };
  }

  // Haversine distance in km for real inter-campus spatial relations
  function haversineKm(lon1, lat1, lon2, lat2) {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  // Enrich the 30 campuses with real school names, logos, groups, and linked SCTA activities
  function buildRichCampuses() {
    const schoolById = new Map(SCTA.schools.map(s => [s.id, s]));
    const upcomingSlugs = new Map([
      ['shmtu', 'lingang-th03'],
      ['sjtu', '第五届东方南堂界遇'],
      ['dhu', '东方雪华祭'],
    ]);

    return GEO.campuses.map(c => {
      const s = schoolById.get(c.id) || { id: c.id, name: c.id, logo: '', groups: [] };
      const linkedEvents = SCTA.activities.filter(a => a.schoolIds && a.schoolIds.includes(c.id));
      const activeEventSlug = upcomingSlugs.get(c.id) || null;
      return {
        ...c,
        name: s.name,
        logo: s.logo,
        groups: s.groups || [],
        events: linkedEvents,
        activeEventSlug,
      };
    });
  }

  // Camera presets in real [lon, lat, lonSpan]
  const VIEWS = {
    delta:    { lon: 121.22, lat: 31.02, span: 2.38, label: '长三角格局' },
    shanghai: { lon: 121.46, lat: 31.20, span: 1.24, label: '上海全市' },
  };

  async function createLabEngine(canvas, callbacks = {}) {
    const ctx = canvas.getContext('2d');
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const classifier = buildGeoClassifier();
    const campuses = buildRichCampuses();

    // Tunable physics & visual parameters
    const params = {
      dotSpacing: 11,        // px grid spacing (lower = denser)
      sigma: 105,            // Gaussian influence radius (px)
      followStrength: 0.24,  // Magnetic follow amplitude
      liftScale: 0.90,       // Crisp discrete enlargement at Gaussian peak (no clumping)
      stiffness: 0.11,       // Spring stiffness k
      damping: 0.78,         // Velocity damping
      coastAlpha: 0.30,      // Surveyed coastline hairline opacity
      showWater: true,
    };

    let mode = 'geo'; // 'geo' | 'sculpture'
    let activeScale = 'shanghai'; // 'delta' | 'shanghai' | hubId
    let activeHubId = null;
    let selectedCampusId = null;
    let hoveredCampusId = null;

    // Smooth camera state for Geo mode
    const cam = {
      lon: VIEWS.shanghai.lon,
      lat: VIEWS.shanghai.lat,
      span: VIEWS.shanghai.span,
      tLon: VIEWS.shanghai.lon,
      tLat: VIEWS.shanghai.lat,
      tSpan: VIEWS.shanghai.span,
    };

    let W = 900, H = 680, dpr = 1;
    let geoParticles = [];
    let aliceParticles = [];
    let aliceImageCache = null;

    // Pointer state for Gaussian magnetic wave field
    const pointer = {
      x: -9999,
      y: -9999,
      vx: 0,
      vy: 0,
      active: false,
    };

    // Geo <-> Screen projection (exact cosine-corrected!)
    function geoToScreen(lon, lat) {
      const pxPerDegLon = Math.min(W, H) / cam.span;
      const pxPerDegLat = pxPerDegLon / COS_LAT;
      return {
        x: W * 0.5 + (lon - cam.lon) * pxPerDegLon,
        y: H * 0.5 - (lat - cam.lat) * pxPerDegLat,
      };
    }

    function screenToGeo(sx, sy) {
      const pxPerDegLon = Math.min(W, H) / cam.span;
      const pxPerDegLat = pxPerDegLon / COS_LAT;
      return {
        lon: cam.lon + (sx - W * 0.5) / pxPerDegLon,
        lat: cam.lat - (sy - H * 0.5) / pxPerDegLat,
      };
    }

    // Rebuild screen-space geo particle grid from real surveyed classifier
    function rebuildGeoParticles() {
      const step = params.dotSpacing;
      const pts = [];
      const pad = step * 1.5;
      const pxPerDegLon = Math.min(W, H) / cam.tSpan;
      const pxPerDegLat = pxPerDegLon / COS_LAT;

      for (let sy = pad; sy < H - pad; sy += step) {
        for (let sx = pad; sx < W - pad; sx += step) {
          const lon = cam.tLon + (sx - W * 0.5) / pxPerDegLon;
          const lat = cam.tLat - (sy - H * 0.5) / pxPerDegLat;
          const cls = classifier.classify(lon, lat);

          // Radial soft breathing fade near viewport outer edge
          const nx = (sx - W * 0.5) / (W * 0.5);
          const ny = (sy - H * 0.5) / (H * 0.5);
          const edgeR = Math.hypot(nx * 0.92, ny * 0.95);
          const edgeFade = Math.max(0, 1 - Math.max(0, edgeR - 0.78) / 0.30);
          if (edgeFade <= 0.03) continue;

          // Keep sea dots sparser (every 2nd lattice beat) so Shanghai land silhouette POPS immediately!
          const gx = Math.round(sx / step);
          const gy = Math.round(sy / step);
          if (cls === 0 && ((gx + gy) % 2 !== 0)) continue;

          let rgb, alpha, radius;
          if (cls === 4) {
            // Huangpu River iconic S-bend, Suzhou Creek, Dishui Lake, Dianshan Lake, Taihu!
            if (!params.showWater) continue;
            rgb = COL_WATER;
            alpha = 0.82 * edgeFade;
            radius = step * 0.25;
          } else if (cls === 3) {
            // Surveyed Shanghai coastline & district contour
            rgb = COL_SH_EDGE;
            alpha = 0.72 * edgeFade;
            radius = step * 0.24;
          } else if (cls === 2) {
            // Shanghai mainland & Chongming/Changxing/Hengsha islands — unmistakable solid presence!
            const dUrban = Math.hypot((lon - 121.47) * COS_LAT, lat - 31.23);
            const urbanBoost = Math.max(0, 1 - dUrban / 0.32) * 0.22;
            rgb = COL_SH_LAND;
            alpha = (0.44 + urbanBoost) * edgeFade;
            radius = step * (0.20 + urbanBoost * 0.22);
          } else if (cls === 1) {
            // Neighboring Jiangsu & Zhejiang land (subtle context)
            rgb = COL_NEIGHBOR;
            alpha = 0.20 * edgeFade;
            radius = step * 0.15;
          } else {
            // Yangtze Estuary, East China Sea, Hangzhou Bay
            if (!params.showWater) continue;
            rgb = COL_SEA;
            alpha = 0.24 * edgeFade;
            radius = step * 0.14;
          }

          pts.push({
            lon, lat, cls,
            rgb, alpha, radius,
            // Spring-mass dynamic displacement state
            dx: 0, dy: 0, dz: 0,
            vx: 0, vy: 0, vz: 0,
          });
        }
      }
      geoParticles = pts;
    }

    // Build Frameless, Ringless Monumental SCTA Alice Particle Sculpture
    async function rebuildAliceParticles() {
      if (!aliceImageCache) {
        aliceImageCache = await new Promise((resolve, reject) => {
          const im = new Image();
          im.crossOrigin = 'anonymous';
          im.onload = () => resolve(im);
          im.onerror = reject;
          im.src = '/Logos/%E4%B8%8A%E6%B5%B7.png';
        });
      }
      const img = aliceImageCache;
      const off = document.createElement('canvas');
      off.width = W;
      off.height = H;
      const octx = off.getContext('2d', { willReadFrequently: true });

      const maxH = H * 0.80;
      const maxW = W * 0.72;
      const scale = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      const ox = (W - dw) * 0.5;
      const oy = (H - dh) * 0.5;
      octx.drawImage(img, ox, oy, dw, dh);
      const data = octx.getImageData(0, 0, W, H).data;

      const step = Math.max(8, params.dotSpacing * 0.92);
      const pts = [];
      for (let y = Math.floor(oy); y < oy + dh; y += step) {
        for (let x = Math.floor(ox); x < ox + dw; x += step) {
          const ix = Math.round(x), iy = Math.round(y);
          if (ix < 0 || ix >= W || iy < 0 || iy >= H) continue;
          const i = (iy * W + ix) * 4;
          const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
          if (a < 50) continue;
          if (r > 232 && g > 228 && b > 220) continue; // open white breathing interior

          let rgb = null, alpha = 0.76, radius = step * 0.28;
          if (r > g * 1.45 && r > b * 1.25 && g < 115) {
            rgb = COL_CRIMSON;
            alpha = 0.84;
            radius = step * 0.30;
          } else if (r > 185 && g > 125 && b < 115) {
            rgb = COL_GOLD;
            alpha = 0.88;
            radius = step * 0.29;
          } else if (b > r * 1.15 && b > 120) {
            rgb = COL_SKY;
            alpha = 0.84;
            radius = step * 0.28;
          } else {
            continue;
          }

          pts.push({
            x0: x, y0: y,
            rgb, alpha, radius,
            dx: 0, dy: 0, dz: 0,
            vx: 0, vy: 0, vz: 0,
          });
        }
      }
      aliceParticles = pts;
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      W = Math.max(360, Math.round(rect.width || 900));
      H = Math.max(420, Math.round(rect.height || 660));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      rebuildGeoParticles();
      rebuildAliceParticles();
    }
    resize();
    window.addEventListener('resize', resize);

    // Public navigation API
    function setMode(next) {
      mode = next;
      if (callbacks.onStateChange) callbacks.onStateChange(getState());
    }

    function focusScale(scaleKey) {
      mode = 'geo';
      activeScale = scaleKey;
      if (VIEWS[scaleKey]) {
        activeHubId = null;
        cam.tLon = VIEWS[scaleKey].lon;
        cam.tLat = VIEWS[scaleKey].lat;
        cam.tSpan = VIEWS[scaleKey].span;
      } else {
        const hub = GEO.hubs.find(h => h.id === scaleKey);
        if (hub) {
          activeHubId = hub.id;
          cam.tLon = hub.lon;
          cam.tLat = hub.lat;
          cam.tSpan = 1.24 / (hub.zoom || 2.5);
        }
      }
      // Rebuild lattice cleanly for the target scale
      rebuildGeoParticles();
      if (callbacks.onStateChange) callbacks.onStateChange(getState());
    }

    function selectCampus(id, zoomIn = true) {
      selectedCampusId = id;
      const c = campuses.find(x => x.id === id);
      if (c && zoomIn) {
        mode = 'geo';
        activeHubId = c.hub;
        activeScale = c.hub;
        cam.tLon = c.lon;
        cam.tLat = c.lat;
        cam.tSpan = 0.44;
        rebuildGeoParticles();
      }
      if (callbacks.onSelectCampus) callbacks.onSelectCampus(c || null);
      if (callbacks.onStateChange) callbacks.onStateChange(getState());
    }

    function updateParam(key, val) {
      params[key] = val;
      if (key === 'dotSpacing' || key === 'showWater') {
        rebuildGeoParticles();
        rebuildAliceParticles();
      }
    }

    function getState() {
      return { mode, activeScale, activeHubId, selectedCampusId, hoveredCampusId, params };
    }

    // Pointer interaction: Gaussian magnetic wave + campus hit testing
    let screenCampuses = [];
    canvas.addEventListener('pointermove', (e) => {
      const rect = canvas.getBoundingClientRect();
      const nx = e.clientX - rect.left;
      const ny = e.clientY - rect.top;
      if (pointer.active) {
        pointer.vx = Math.max(-35, Math.min(35, nx - pointer.x));
        pointer.vy = Math.max(-35, Math.min(35, ny - pointer.y));
      }
      pointer.x = nx;
      pointer.y = ny;
      pointer.active = true;

      if (mode === 'geo') {
        let best = null, bestD = 22;
        for (const sc of screenCampuses) {
          const d = Math.hypot(sc.x - nx, sc.y - ny);
          if (d < bestD) { bestD = d; best = sc.campus; }
        }
        const nextHover = best ? best.id : null;
        if (nextHover !== hoveredCampusId) {
          hoveredCampusId = nextHover;
          canvas.style.cursor = best ? 'pointer' : 'crosshair';
          if (callbacks.onHoverCampus) callbacks.onHoverCampus(best || null);
        }
      } else {
        canvas.style.cursor = 'crosshair';
      }
    });

    canvas.addEventListener('pointerleave', () => {
      pointer.active = false;
      pointer.vx = 0;
      pointer.vy = 0;
      hoveredCampusId = null;
      if (callbacks.onHoverCampus) callbacks.onHoverCampus(null);
    });

    canvas.addEventListener('click', () => {
      if (mode === 'geo' && hoveredCampusId) {
        selectCampus(hoveredCampusId, false);
      }
    });

    // Draw surveyed vector coastline & Huangpu River hairline under particles for crisp legibility
    function drawSurveyedUnderlay() {
      if (params.coastAlpha <= 0.01) return;
      ctx.save();

      // Delicate lat/lon cartographic graticule lines
      ctx.strokeStyle = 'rgba(26, 22, 29, 0.075)';
      ctx.lineWidth = 0.75;
      const stepDeg = cam.span > 1.6 ? 0.5 : 0.25;
      const lonStart = Math.floor(BBOX.lonMin / stepDeg) * stepDeg;
      const latStart = Math.floor(BBOX.latMin / stepDeg) * stepDeg;
      for (let lon = lonStart; lon <= BBOX.lonMax; lon += stepDeg) {
        const a = geoToScreen(lon, BBOX.latMin);
        const b = geoToScreen(lon, BBOX.latMax);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      for (let lat = latStart; lat <= BBOX.latMax; lat += stepDeg) {
        const a = geoToScreen(BBOX.lonMin, lat);
        const b = geoToScreen(BBOX.lonMax, lat);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }

      // Real Shanghai 16-district outlines (super clean surveyed lines!)
      ctx.strokeStyle = `rgba(26, 22, 29, ${params.coastAlpha})`;
      ctx.lineWidth = cam.span < 0.7 ? 1.1 : 0.85;
      for (const dist of GEO.districts) {
        for (const ring of dist.rings) {
          ctx.beginPath();
          for (let i = 0; i < ring.length; i++) {
            const p = geoToScreen(ring[i][0], ring[i][1]);
            if (i === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          }
          ctx.closePath();
          ctx.stroke();
        }
      }

      // Real Huangpu River & Suzhou Creek luminous sky-blue spine
      if (params.showWater) {
        ctx.strokeStyle = 'rgba(68, 146, 204, 0.42)';
        ctx.lineWidth = cam.span < 0.7 ? 3.2 : 2.1;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        GEO.huangpu.forEach((pt, i) => {
          const p = geoToScreen(pt[0], pt[1]);
          if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();

        ctx.lineWidth = cam.span < 0.7 ? 1.7 : 1.1;
        ctx.strokeStyle = 'rgba(68, 146, 204, 0.30)';
        ctx.beginPath();
        GEO.suzhouCreek.forEach((pt, i) => {
          const p = geoToScreen(pt[0], pt[1]);
          if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();
      }

      // Crisp Garamond macro geographic landmarks
      const landmarks = [
        { text: '崇明岛 · Chongming', lon: 121.48, lat: 31.66, water: false },
        { text: '长江口 · Yangtze Estuary', lon: 121.92, lat: 31.64, water: true },
        { text: '黄浦江 · Huangpu', lon: 121.525, lat: 31.14, water: true },
        { text: '杭州湾 · Hangzhou Bay', lon: 121.42, lat: 30.56, water: true },
        { text: '滴水湖 · Dishui', lon: 121.96, lat: 30.90, water: true },
        { text: '淀山湖', lon: 120.95, lat: 31.13, water: true },
      ];
      if (cam.span > 1.7) {
        landmarks.push({ text: '太湖 · Taihu', lon: 120.22, lat: 31.22, water: true });
      }
      ctx.font = 'italic 600 13.5px "EB Garamond", "Songti SC", Georgia, serif';
      for (const lm of landmarks) {
        const p = geoToScreen(lm.lon, lm.lat);
        if (p.x < 12 || p.x > W - 90 || p.y < 18 || p.y > H - 18) continue;
        ctx.fillStyle = lm.water ? 'rgba(38, 102, 152, 0.72)' : 'rgba(36, 31, 40, 0.62)';
        ctx.fillText(lm.text, p.x, p.y);
      }
      ctx.restore();
    }

    // Step Gaussian Influence Field + 2nd-Order Damped Spring Physics for any particle
    function stepGaussianSpring(p, baseX, baseY, sigma2) {
      let tx = 0, ty = 0, tz = 0, w = 0;
      if (pointer.active && !reducedMotion) {
        const dxm = pointer.x - baseX;
        const dym = pointer.y - baseY;
        const d2 = dxm * dxm + dym * dym;
        if (d2 < sigma2 * 9) {
          w = Math.exp(-d2 / (2 * sigma2));
          // Local magnetic follow + subtle directional wave drag + vertical dome lift!
          tx = dxm * w * params.followStrength + pointer.vx * w * 0.35;
          ty = dym * w * params.followStrength + pointer.vy * w * 0.35;
          tz = w;
        }
      }
      // Spring-mass update: F = k * (target - cur)
      const k = params.stiffness;
      const damp = params.damping;
      p.vx = (p.vx + (tx - p.dx) * k) * damp;
      p.vy = (p.vy + (ty - p.dy) * k) * damp;
      p.vz = (p.vz + (tz - p.dz) * (k * 1.25)) * damp;

      p.dx += p.vx;
      p.dy += p.vy;
      p.dz += p.vz;
    }

    // Draw the 30 Real University Nodes, Spatial Hub Links & Active Event Crimson Pins
    function drawCampusesOverlay(now) {
      screenCampuses = [];
      const pulse = (Math.sin(now * 0.0032) + 1) * 0.5;
      const focusCampus = campuses.find(c => c.id === (hoveredCampusId || selectedCampusId));

      ctx.save();

      // 1. If a campus or hub is active, draw real spatial proximity links (km distances!)
      if (focusCampus) {
        const peers = campuses
          .filter(c => c.id !== focusCampus.id)
          .map(c => ({ c, km: haversineKm(focusCampus.lon, focusCampus.lat, c.lon, c.lat) }))
          .sort((a, b) => a.km - b.km)
          .slice(0, 4);

        const p0 = geoToScreen(focusCampus.lon, focusCampus.lat);
        for (const { c, km } of peers) {
          const p1 = geoToScreen(c.lon, c.lat);
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.strokeStyle = 'rgba(153, 0, 51, 0.38)';
          ctx.lineWidth = 1.2;
          ctx.setLineDash([4, 4]);
          ctx.stroke();
          ctx.setLineDash([]);

          // Distance tag along midpoint
          const mx = (p0.x + p1.x) * 0.5;
          const my = (p0.y + p1.y) * 0.5;
          ctx.font = '600 12px "EB Garamond", monospace';
          ctx.fillStyle = 'rgba(153, 0, 51, 0.85)';
          ctx.fillText(`${km.toFixed(1)} km`, mx + 4, my - 3);
        }
      } else if (activeHubId) {
        // Connect campuses within selected hub
        const hubSchools = campuses.filter(c => c.hub === activeHubId);
        ctx.strokeStyle = 'rgba(153, 0, 51, 0.25)';
        ctx.lineWidth = 1.1;
        for (let i = 0; i < hubSchools.length; i++) {
          for (let j = i + 1; j < hubSchools.length; j++) {
            const a = geoToScreen(hubSchools[i].lon, hubSchools[i].lat);
            const b = geoToScreen(hubSchools[j].lon, hubSchools[j].lat);
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
        }
      }

      // 2. Draw all 30 anchored university nodes
      for (const c of campuses) {
        const p = geoToScreen(c.lon, c.lat);
        if (p.x < -20 || p.x > W + 20 || p.y < -20 || p.y > H + 20) continue;
        screenCampuses.push({ x: p.x, y: p.y, campus: c });

        const isSel = c.id === selectedCampusId;
        const isHov = c.id === hoveredCampusId;
        const isHubMatch = activeHubId && c.hub === activeHubId;
        const isUpcoming = Boolean(c.activeEventSlug);
        const dim = activeHubId && !isHubMatch && !isSel && !isHov;

        if (isUpcoming || isSel || isHov) {
          // Breathing halo ring
          const rHalo = (isSel || isHov ? 14 : 9) + pulse * 5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rHalo, 0, Math.PI * 2);
          ctx.strokeStyle = isUpcoming
            ? `rgba(153, 0, 51, ${(0.5 - pulse * 0.25).toFixed(2)})`
            : `rgba(255, 179, 16, ${(0.65 - pulse * 0.25).toFixed(2)})`;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        // Crisp node dot (Crimson = Upcoming Host / Selected, Gold = Member Campus)
        const nodeR = isSel || isHov ? 7.2 : isUpcoming ? 6.0 : isHubMatch ? 5.2 : 4.2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, nodeR, 0, Math.PI * 2);
        ctx.fillStyle = isUpcoming || isSel
          ? `rgba(153, 0, 51, ${dim ? 0.35 : 0.96})`
          : `rgba(255, 179, 16, ${dim ? 0.3 : 0.96})`;
        ctx.fill();
        ctx.strokeStyle = dim ? 'rgba(26, 22, 29, 0.25)' : '#1A161D';
        ctx.lineWidth = isSel || isHov ? 2.0 : 1.3;
        ctx.stroke();

        // Always show clean readable label when hovered, selected, or zoomed into a hub!
        const showLabel = isSel || isHov || (cam.span < 0.65 && isHubMatch);
        if (showLabel) {
          const shortName = c.name.length > 10 ? c.name.slice(0, 8) + '…' : c.name;
          ctx.font = `${isSel || isHov ? '700 14px' : '600 13px'} "PingFang SC", "Noto Sans SC", sans-serif`;
          const tw = ctx.measureText(shortName).width;
          const bx = Math.min(W - tw - 16, Math.max(10, p.x + 11));
          const by = p.y - 8;
          ctx.fillStyle = isSel ? '#1A161D' : 'rgba(252, 251, 247, 0.96)';
          ctx.fillRect(bx - 6, by - 14, tw + 12, 22);
          ctx.strokeStyle = isSel || isUpcoming ? '#990033' : 'rgba(26, 22, 29, 0.35)';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(bx - 6, by - 14, tw + 12, 22);
          ctx.fillStyle = isSel ? '#FCFBF7' : '#1A161D';
          ctx.fillText(shortName, bx, by + 1);
        }
      }

      ctx.restore();
    }

    // Main 60fps render loop
    function render(now) {
      ctx.clearRect(0, 0, W, H);
      pointer.vx *= 0.84;
      pointer.vy *= 0.84;

      // Smooth camera glide in Geo mode
      cam.lon += (cam.tLon - cam.lon) * 0.12;
      cam.lat += (cam.tLat - cam.lat) * 0.12;
      cam.span += (cam.tSpan - cam.span) * 0.12;

      const sigma2 = params.sigma * params.sigma;

      if (mode === 'geo') {
        drawSurveyedUnderlay();

        for (let i = 0; i < geoParticles.length; i++) {
          const p = geoParticles[i];
          const base = geoToScreen(p.lon, p.lat);
          if (base.x < -30 || base.x > W + 30 || base.y < -30 || base.y > H + 30) continue;

          stepGaussianSpring(p, base.x, base.y, sigma2);
          const x = base.x + p.dx;
          const y = base.y + p.dy - p.dz * 5.5; // local topographic elevation lift!
          const r = p.radius * (1 + p.dz * params.liftScale);
          const a = Math.min(0.98, p.alpha + p.dz * 0.45);

          // Soft shadow directly under elevated particles
          if (p.dz > 0.12) {
            ctx.fillStyle = `rgba(26, 22, 29, ${(p.dz * 0.14).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(base.x + p.dx * 0.5, base.y + p.dy * 0.5 + 3, r * 0.9, 0, Math.PI * 2);
            ctx.fill();
          }

          // Subtle warm-gold/crimson energy tint right at the crest of the Gaussian dome
          let cr = p.rgb[0], cg = p.rgb[1], cb = p.rgb[2];
          if (p.dz > 0.08 && p.cls >= 2 && p.cls !== 4) {
            cr = Math.min(255, cr + p.dz * 115);
            cg = Math.max(0, cg - p.dz * 18);
            cb = Math.min(255, cb + p.dz * 14);
          }

          ctx.fillStyle = `rgba(${cr | 0}, ${cg | 0}, ${cb | 0}, ${a.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }

        drawCampusesOverlay(now);
      } else {
        // MODE 2: Frameless, Ringless Monumental SCTA Alice Digital Sculpture
        for (let i = 0; i < aliceParticles.length; i++) {
          const p = aliceParticles[i];
          stepGaussianSpring(p, p.x0, p.y0, sigma2);

          // Gentle subtle organic breath
          const breath = reducedMotion ? 0 : Math.sin(now * 0.0014 + (p.x0 + p.y0) * 0.012) * 0.65;
          const x = p.x0 + p.dx;
          const y = p.y0 + p.dy - p.dz * 7.0 + breath;
          const r = p.radius * (1 + p.dz * (params.liftScale * 0.95));
          const a = Math.min(1, p.alpha + p.dz * 0.25);

          if (p.dz > 0.12) {
            ctx.fillStyle = `rgba(26, 22, 29, ${(p.dz * 0.15).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(p.x0 + p.dx * 0.5, p.y0 + p.dy * 0.5 + 4, r * 0.85, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.fillStyle = `rgba(${p.rgb[0]}, ${p.rgb[1]}, ${p.rgb[2]}, ${a.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      requestAnimationFrame(render);
    }

    requestAnimationFrame(render);

    // Also generate a clean static SVG map string for progressive-enhancement / Internet Archive proof
    function buildStaticArchiveSVG() {
      const sw = 800, sh = 740;
      const v = VIEWS.shanghai;
      const pxLon = Math.min(sw, sh) / v.span;
      const pxLat = pxLon / COS_LAT;
      const p = (lon, lat) => `${(sw * 0.5 + (lon - v.lon) * pxLon).toFixed(1)},${(sh * 0.5 - (lat - v.lat) * pxLat).toFixed(1)}`;
      const distPaths = GEO.districts.flatMap(d =>
        d.rings.map(r => `<polygon points="${r.map(pt => p(pt[0], pt[1])).join(' ')}" fill="#E6E1D5" stroke="#1A161D" stroke-width="0.8"/>`)
      ).join('');
      const river = `<polyline points="${GEO.huangpu.map(pt => p(pt[0], pt[1])).join(' ')}" fill="none" stroke="#56A0D3" stroke-width="3.2" stroke-linecap="round"/>`;
      const pins = campuses.map(c => {
        const [cx, cy] = p(c.lon, c.lat).split(',');
        const fill = c.activeEventSlug ? '#990033' : '#FFB310';
        return `<circle cx="${cx}" cy="${cy}" r="${c.activeEventSlug ? 5.5 : 3.8}" fill="${fill}" stroke="#1A161D" stroke-width="1"><title>${c.name}</title></circle>`;
      }).join('');
      return `<svg viewBox="0 0 ${sw} ${sh}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="上海三十高校东方同好静态矢量地图">${distPaths}${river}${pins}</svg>`;
    }

    return {
      setMode,
      focusScale,
      selectCampus,
      updateParam,
      getState,
      campuses,
      hubs: GEO.hubs,
      haversineKm,
      buildStaticArchiveSVG,
    };
  }

  window.SCTAParticleLab = { createLabEngine };
})();
