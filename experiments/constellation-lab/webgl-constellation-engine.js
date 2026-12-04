/**
 * SCTA WebGL2 Dynamic Graphic Art Engine (Constellation Lab)
 *
 * Pure zero-dependency WebGL2 + custom GLSL shaders delivering:
 *  - Volumetric antialiased SDF point cloud with true 3D depth attenuation & Fresnel depth fade
 *  - Tight compact-support smoothstep pointer response (no wide smudge, no rigid wobble)
 *  - Stripe-inspired 3D Cubic Bézier ribbon arcs with progressive comet growth & tail dissolve
 *  - Real SCTA Hypergraph event choreography (multi-campus arcs converging onto real venues)
 *  - Three fundamentally distinct 3D spatial worlds:
 *      A. 'relief'        : Floating Estuary Relief (tilted 3D Yangtze Delta point terrain + arcs)
 *      B. 'constellation' : Collegiate Constellation (geographically-constrained 3D star clusters)
 *      C. 'armillary'     : Collegiate Armillary Sphere (3D Fibonacci dotted globe + brass rings)
 */
(function () {
  const HG = window.SCTA_HYPERGRAPH;
  const GEO = window.SHANGHAI_GEO;

  // =========================================================================
  // Minimal 4x4 Matrix & Vec3 Math
  // =========================================================================
  function mat4Perspective(fovy, aspect, near, far) {
    const f = 1.0 / Math.tan(fovy * 0.5);
    const nf = 1.0 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0,
    ]);
  }
  function mat4LookAt(eye, center, up) {
    let zx = eye[0] - center[0], zy = eye[1] - center[1], zz = eye[2] - center[2];
    let len = Math.hypot(zx, zy, zz) || 1;
    zx /= len; zy /= len; zz /= len;
    let xx = up[1] * zz - up[2] * zy;
    let xy = up[2] * zx - up[0] * zz;
    let xz = up[0] * zy - up[1] * zx;
    len = Math.hypot(xx, xy, xz) || 1;
    xx /= len; xy /= len; xz /= len;
    const yx = zy * xz - zz * xy;
    const yy = zz * xx - zx * xz;
    const yz = zx * xy - zy * xx;
    return new Float32Array([
      xx, yx, zx, 0,
      xy, yy, zy, 0,
      xz, yz, zz, 0,
      -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
      -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
      -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
      1,
    ]);
  }
  function mat4Mul(a, b) {
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        out[c * 4 + r] =
          a[0 * 4 + r] * b[c * 4 + 0] +
          a[1 * 4 + r] * b[c * 4 + 1] +
          a[2 * 4 + r] * b[c * 4 + 2] +
          a[3 * 4 + r] * b[c * 4 + 3];
      }
    }
    return out;
  }
  function projectPoint(mvp, p, w, h) {
    const x = p[0], y = p[1], z = p[2];
    const cx = mvp[0] * x + mvp[4] * y + mvp[8] * z + mvp[12];
    const cy = mvp[1] * x + mvp[5] * y + mvp[9] * z + mvp[13];
    const cz = mvp[2] * x + mvp[6] * y + mvp[10] * z + mvp[14];
    const cw = mvp[3] * x + mvp[7] * y + mvp[11] * z + mvp[15];
    if (cw <= 0.001) return null;
    const ndx = cx / cw, ndy = cy / cw, ndz = cz / cw;
    return {
      sx: (ndx * 0.5 + 0.5) * w,
      sy: (0.5 - ndy * 0.5) * h,
      depth: ndz,
      w: cw,
    };
  }
  function mat4Invert(m) {
    const inv = new Float32Array(16);
    inv[0] = m[5]*m[10]*m[15] - m[5]*m[11]*m[14] - m[9]*m[6]*m[15] + m[9]*m[7]*m[14] + m[13]*m[6]*m[11] - m[13]*m[7]*m[10];
    inv[4] = -m[4]*m[10]*m[15] + m[4]*m[11]*m[14] + m[8]*m[6]*m[15] - m[8]*m[7]*m[14] - m[12]*m[6]*m[11] + m[12]*m[7]*m[10];
    inv[8] = m[4]*m[9]*m[15] - m[4]*m[11]*m[13] - m[8]*m[5]*m[15] + m[8]*m[7]*m[13] + m[12]*m[5]*m[11] - m[12]*m[7]*m[9];
    inv[12] = -m[4]*m[9]*m[14] + m[4]*m[10]*m[13] + m[8]*m[5]*m[14] - m[8]*m[6]*m[13] - m[12]*m[5]*m[10] + m[12]*m[6]*m[9];
    inv[1] = -m[1]*m[10]*m[15] + m[1]*m[11]*m[14] + m[9]*m[2]*m[15] - m[9]*m[3]*m[14] - m[13]*m[2]*m[11] + m[13]*m[3]*m[10];
    inv[5] = m[0]*m[10]*m[15] - m[0]*m[11]*m[14] - m[8]*m[2]*m[15] + m[8]*m[3]*m[14] + m[12]*m[2]*m[11] - m[12]*m[3]*m[10];
    inv[9] = -m[0]*m[9]*m[15] + m[0]*m[11]*m[13] + m[8]*m[1]*m[15] - m[8]*m[3]*m[13] - m[12]*m[1]*m[11] + m[12]*m[3]*m[9];
    inv[13] = m[0]*m[9]*m[14] - m[0]*m[10]*m[13] - m[8]*m[1]*m[14] + m[8]*m[2]*m[13] + m[12]*m[1]*m[10] - m[12]*m[2]*m[9];
    inv[2] = m[1]*m[6]*m[15] - m[1]*m[7]*m[14] - m[5]*m[2]*m[15] + m[5]*m[3]*m[14] + m[13]*m[2]*m[7] - m[13]*m[3]*m[6];
    inv[6] = -m[0]*m[6]*m[15] + m[0]*m[7]*m[14] + m[4]*m[2]*m[15] - m[4]*m[3]*m[14] - m[12]*m[2]*m[7] + m[12]*m[3]*m[6];
    inv[10] = m[0]*m[5]*m[15] - m[0]*m[7]*m[13] - m[4]*m[1]*m[15] + m[4]*m[3]*m[13] + m[12]*m[1]*m[7] - m[12]*m[3]*m[5];
    inv[14] = -m[0]*m[5]*m[14] + m[0]*m[6]*m[13] + m[4]*m[1]*m[14] - m[4]*m[2]*m[13] - m[12]*m[1]*m[6] + m[12]*m[2]*m[5];
    inv[3] = -m[1]*m[6]*m[11] + m[1]*m[7]*m[10] + m[5]*m[2]*m[11] - m[5]*m[3]*m[10] - m[9]*m[2]*m[7] + m[9]*m[3]*m[6];
    inv[7] = m[0]*m[6]*m[11] - m[0]*m[7]*m[10] - m[4]*m[2]*m[11] + m[4]*m[3]*m[10] + m[8]*m[2]*m[7] - m[8]*m[3]*m[6];
    inv[11] = -m[0]*m[5]*m[11] + m[0]*m[7]*m[9] + m[4]*m[1]*m[11] - m[4]*m[3]*m[9] - m[8]*m[1]*m[7] + m[8]*m[3]*m[5];
    inv[15] = m[0]*m[5]*m[10] - m[0]*m[6]*m[9] - m[4]*m[1]*m[10] + m[4]*m[2]*m[9] + m[8]*m[1]*m[6] - m[8]*m[2]*m[5];
    let det = m[0]*inv[0] + m[1]*inv[4] + m[2]*inv[8] + m[3]*inv[12];
    if (!det) return null;
    det = 1.0 / det;
    for (let i = 0; i < 16; i++) inv[i] *= det;
    return inv;
  }
  function unprojectRay(invMvp, ndx, ndy) {
    function mul4(x, y, z) {
      const rw = invMvp[3]*x + invMvp[7]*y + invMvp[11]*z + invMvp[15];
      return [
        (invMvp[0]*x + invMvp[4]*y + invMvp[8]*z + invMvp[12]) / rw,
        (invMvp[1]*x + invMvp[5]*y + invMvp[9]*z + invMvp[13]) / rw,
        (invMvp[2]*x + invMvp[6]*y + invMvp[10]*z + invMvp[14]) / rw,
      ];
    }
    const pNear = mul4(ndx, ndy, -1);
    const pFar = mul4(ndx, ndy, 1);
    let dx = pFar[0] - pNear[0], dy = pFar[1] - pNear[1], dz = pFar[2] - pNear[2];
    const l = Math.hypot(dx, dy, dz) || 1;
    return { o: pNear, d: [dx / l, dy / l, dz / l] };
  }

  // =========================================================================
  // Real Generalized Shanghai Classifier (instant offscreen raster)
  // =========================================================================
  function buildEstuarySampler() {
    const rw = 384, rh = 384;
    const off = document.createElement('canvas');
    off.width = rw; off.height = rh;
    const octx = off.getContext('2d', { willReadFrequently: true });
    const LON0 = 121.44, LAT0 = 31.16, COS_LAT = Math.cos(31.16 * Math.PI / 180);

    function toPix(lon, lat) {
      const nx = ((lon - LON0) * COS_LAT) / 0.56;
      const ny = (lat - LAT0) / 0.54;
      // Map [-1.6, 1.6] -> [0, rw]
      return [(nx / 3.2 + 0.5) * rw, (0.5 - ny / 3.2) * rh];
    }
    function drawRings(rings, fill, stroke, lw) {
      octx.beginPath();
      for (const r of rings) {
        for (let i = 0; i < r.length; i++) {
          const [x, y] = toPix(r[i][0], r[i][1]);
          if (i === 0) octx.moveTo(x, y); else octx.lineTo(x, y);
        }
        octx.closePath();
      }
      if (fill) { octx.fillStyle = fill; octx.fill(); }
      if (stroke) { octx.strokeStyle = stroke; octx.lineWidth = lw; octx.stroke(); }
    }
    octx.fillStyle = '#000';
    octx.fillRect(0, 0, rw, rh);
    for (const nb of GEO.neighbors) drawRings(nb.rings, 'rgb(70,0,0)', null);
    drawRings([GEO.lakes.taihu], 'rgb(0,0,220)', null);
    for (const d of GEO.districts) drawRings(d.rings, 'rgb(0,170,0)', 'rgb(0,255,0)', 1.6);
    drawRings([GEO.lakes.dianshan], 'rgb(0,0,255)', null);
    drawRings([GEO.lakes.dishui], 'rgb(0,0,255)', null);
    octx.beginPath();
    GEO.huangpu.forEach((pt, i) => {
      const [x, y] = toPix(pt[0], pt[1]);
      if (i === 0) octx.moveTo(x, y); else octx.lineTo(x, y);
    });
    octx.strokeStyle = 'rgb(0,0,255)';
    octx.lineWidth = 3.8;
    octx.lineCap = 'round';
    octx.stroke();

    const data = octx.getImageData(0, 0, rw, rh).data;
    return function sample(nx, ny) {
      const px = Math.floor((nx / 3.2 + 0.5) * rw);
      const py = Math.floor((0.5 - ny / 3.2) * rh);
      if (px < 0 || px >= rw || py < 0 || py >= rh) return 0;
      const idx = (py * rw + px) * 4;
      const r = data[idx], g = data[idx + 1], b = data[idx + 2];
      if (b > 170) return 4; // Huangpu / lakes
      if (g > 215) return 3; // SH coast
      if (g > 100) return 2; // SH land & Chongming
      if (r > 35) return 1;  // Neighbor delta
      return 0;              // Sea / estuary
    };
  }

  // =========================================================================
  // WebGL2 GLSL Shaders
  // =========================================================================
  const DOT_VS = `#version 300 es
    precision highp float;
    layout(location = 0) in vec3 aPos;
    layout(location = 1) in vec3 aNormal;
    layout(location = 2) in vec3 aColor;
    layout(location = 3) in float aSize;
    layout(location = 4) in float aAlpha;
    layout(location = 5) in float aSeed;

    uniform mat4 uMVP;
    uniform vec3 uCamPos;
    uniform float uTime;
    uniform float uDpr;
    uniform vec3 uPointer;
    uniform float uPointerActive;
    uniform float uPointerRadius;
    uniform float uLiftAmp;
    uniform float uIsSphere;
    uniform float uDark;

    out vec3 vColor;
    out float vAlpha;
    out float vGlow;

    void main() {
      vec3 pos = aPos;
      // Subtle ambient breathing wave (ultra-gentle, zero jitter)
      float breath = sin(uTime * 0.9 + aSeed * 6.2831) * 0.004;
      pos += aNormal * breath;

      // Tight compact-support C1 smoothstep pointer interaction (localized jewel swell!)
      float w = 0.0;
      if (uPointerActive > 0.5) {
        float dist = length(pos - uPointer) / max(0.05, uPointerRadius);
        float t = clamp(1.0 - dist, 0.0, 1.0);
        w = t * t * (3.0 - 2.0 * t);
      }

      // Elevate gently along local surface normal
      pos += aNormal * (w * uLiftAmp);

      // Sphere back-hemisphere atmospheric depth attenuation for rich 3D volume
      float depthFade = 1.0;
      if (uIsSphere > 0.5) {
        vec3 toCam = normalize(uCamPos - pos);
        float ndv = dot(normalize(aNormal), toCam);
        depthFade = smoothstep(-0.35, 0.42, ndv) * 0.85 + 0.15;
      }

      vec4 clip = uMVP * vec4(pos, 1.0);
      gl_Position = clip;

      float distCam = max(0.8, length(uCamPos - pos));
      float perspScale = 2.85 / distCam;
      gl_PointSize = clamp(aSize * (1.0 + 1.15 * w) * perspScale * uDpr, 1.2, 42.0);

      // Warm golden/crimson luminous core when lifted by pointer
      vec3 hoverTint = uDark > 0.5 ? vec3(1.0, 0.78, 0.25) : vec3(0.65, 0.02, 0.22);
      vColor = mix(aColor, hoverTint, w * 0.52);
      vAlpha = clamp((aAlpha + w * 0.42) * depthFade, 0.0, 1.0);
      vGlow = w;
    }
  `;

  const DOT_FS = `#version 300 es
    precision highp float;
    in vec3 vColor;
    in float vAlpha;
    in float vGlow;
    out vec4 fragColor;

    void main() {
      vec2 uv = gl_PointCoord - vec2(0.5);
      float r = length(uv);
      if (r > 0.5) discard;
      // Crisp antialiased SDF circle + subtle glowing center halo
      float edge = 1.0 - smoothstep(0.36, 0.50, r);
      float core = 1.0 - smoothstep(0.0, 0.34, r);
      vec3 col = vColor + vec3(0.18) * core * vGlow;
      fragColor = vec4(col, vAlpha * edge);
    }
  `;

  // Stripe-grade 3D Cubic Bézier Ribbon Arc Shader (progressive growth head -> linger -> tail dissolve)
  const ARC_VS = `#version 300 es
    precision highp float;
    layout(location = 0) in vec3 aPos;
    layout(location = 1) in vec3 aNext;
    layout(location = 2) in float aSide;
    layout(location = 3) in float aT;
    layout(location = 4) in float aWidth;
    layout(location = 5) in vec3 aColorA;
    layout(location = 6) in vec3 aColorB;

    uniform mat4 uMVP;
    uniform vec2 uViewport;
    uniform float uDpr;

    out float vT;
    out float vSide;
    out vec3 vColor;

    void main() {
      vec4 c0 = uMVP * vec4(aPos, 1.0);
      vec4 c1 = uMVP * vec4(aNext, 1.0);
      vec2 s0 = (c0.xy / c0.w) * uViewport * 0.5;
      vec2 s1 = (c1.xy / c1.w) * uViewport * 0.5;
      vec2 dir = s1 - s0;
      float dl = length(dir);
      dir = dl > 0.0001 ? dir / dl : vec2(1.0, 0.0);
      vec2 perp = vec2(-dir.y, dir.x);
      // Taper slightly at start & end for calligraphic elegance
      float taper = 0.65 + 0.55 * sin(aT * 3.1415926);
      vec2 offsetPx = perp * (aSide * aWidth * taper * uDpr);
      vec2 offsetClip = (offsetPx / (uViewport * 0.5)) * c0.w;
      gl_Position = vec4(c0.xy + offsetClip, c0.z, c0.w);

      vT = aT;
      vSide = aSide;
      vColor = mix(aColorA, aColorB, aT);
    }
  `;

  const ARC_FS = `#version 300 es
    precision highp float;
    in float vT;
    in float vSide;
    in vec3 vColor;

    uniform float uHead;
    uniform float uTail;
    uniform float uOpacity;
    uniform float uDark;

    out vec4 fragColor;

    void main() {
      if (vT > uHead || vT < uTail) discard;
      // Soft antialiased ribbon width
      float edge = 1.0 - smoothstep(0.35, 1.0, abs(vSide));
      // Smooth tail fade + luminous Stripe comet tip right behind uHead
      float tailFade = smoothstep(uTail, min(uHead, uTail + 0.22), vT);
      float headDist = uHead - vT;
      float comet = exp(-headDist * 14.0) * step(uHead, 0.995);
      vec3 tipCol = uDark > 0.5 ? vec3(1.0, 0.96, 0.82) : vec3(1.0, 0.85, 0.35);
      vec3 col = mix(vColor, tipCol, comet * 0.85);
      float a = edge * tailFade * uOpacity * (0.85 + comet * 0.65);
      fragColor = vec4(col, clamp(a, 0.0, 1.0));
    }
  `;

  // Thin 3D Line Shader (Armillary Brass Rings, Constellation Filaments, Arrival Ripples)
  const LINE_VS = `#version 300 es
    precision highp float;
    layout(location = 0) in vec3 aPos;
    layout(location = 1) in vec4 aColor;
    uniform mat4 uMVP;
    out vec4 vColor;
    void main() {
      gl_Position = uMVP * vec4(aPos, 1.0);
      vColor = aColor;
    }
  `;
  const LINE_FS = `#version 300 es
    precision highp float;
    in vec4 vColor;
    out vec4 fragColor;
    void main() { fragColor = vColor; }
  `;

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error('Shader error:', gl.getShaderInfoLog(sh));
    }
    return sh;
  }
  function createProgram(gl, vs, fs) {
    const p = gl.createProgram();
    gl.attachShader(p, compileShader(gl, gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compileShader(gl, gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      console.error('Link error:', gl.getProgramInfoLog(p));
    }
    return p;
  }

  // SCTA Primary Colors in normalized [0..1] RGB
  const C_CRIMSON_LIGHT = [0.60, 0.00, 0.20];
  const C_CRIMSON_DARK  = [0.95, 0.22, 0.42];
  const C_GOLD_LIGHT    = [0.92, 0.62, 0.02];
  const C_GOLD_DARK     = [1.00, 0.76, 0.18];
  const C_SKY_LIGHT     = [0.22, 0.56, 0.80];
  const C_SKY_DARK      = [0.38, 0.74, 0.98];

  // =========================================================================
  // 3D Geometry Builders for Each Distinct Artwork
  // =========================================================================

  // Map normalized Shanghai (gx, gy) onto Armillary Sphere front dome (lat/lon centered on +Z)
  function geoToSpherePos(gx, gy, R = 1.0) {
    const lon = gx * 0.72; // radians
    const lat = gy * 0.62;
    const cl = Math.cos(lat);
    return [R * cl * Math.sin(lon), R * Math.sin(lat), R * cl * Math.cos(lon)];
  }

  function buildWorldData(artwork, isDark, estuarySample) {
    const positions = [], normals = [], colors = [], sizes = [], alphas = [], seeds = [];
    const schoolPos = new Map();
    const lines = []; // [x,y,z, r,g,b,a,  x2,y2,z2, r,g,b,a]

    function pushDot(x, y, z, nx, ny, nz, col, sz, al, sd) {
      positions.push(x, y, z);
      normals.push(nx, ny, nz);
      colors.push(col[0], col[1], col[2]);
      sizes.push(sz);
      alphas.push(al);
      seeds.push(sd);
    }

    if (artwork === 'relief') {
      // ARTWORK A: Floating Tilted 3D Estuary Relief (~6,500 volumetric elevation particles)
      const cols = 92, rows = 80;
      const spanX = 2.65, spanY = 2.35;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const u = (c / (cols - 1) - 0.5) * 2;
          const v = (r / (rows - 1) - 0.5) * 2;
          const gx = u * 1.48;
          const gy = v * 1.32;
          const rad = Math.hypot(u * 0.92, v * 0.96);
          if (rad > 1.04) continue;
          const vig = Math.max(0, 1 - Math.pow(rad / 1.04, 2.6));
          const cls = estuarySample(gx, gy);

          // Sparse sea lattice so Shanghai land silhouette pops cleanly!
          if (cls === 0 && ((c + r) % 2 !== 0)) continue;

          const x = u * spanX * 0.5;
          const y = v * spanY * 0.5;
          let z = 0, col, sz, al;

          if (cls === 4) {
            // Recessed luminous Huangpu River S-bend & Lakes
            z = -0.025;
            col = isDark ? C_SKY_DARK : C_SKY_LIGHT;
            sz = 3.2; al = 0.88 * vig;
          } else if (cls === 3) {
            // Crisp Shanghai coastline rim
            z = 0.032;
            col = isDark ? [0.86, 0.84, 0.80] : [0.12, 0.10, 0.14];
            sz = 3.1; al = 0.76 * vig;
          } else if (cls === 2) {
            // Raised Shanghai peninsula & Chongming ridge
            const urban = Math.max(0, 1 - Math.hypot(gx - 0.04, gy - 0.12) / 0.52);
            z = 0.02 + urban * 0.055 + Math.sin(gx * 5 + gy * 4) * 0.008;
            col = isDark ? [0.68, 0.66, 0.72] : [0.22, 0.19, 0.24];
            sz = 2.4 + urban * 0.9; al = (0.45 + urban * 0.25) * vig;
          } else if (cls === 1) {
            // Neighbor Jiangsu/Zhejiang lower shelf
            z = 0.005;
            col = isDark ? [0.38, 0.40, 0.48] : [0.46, 0.43, 0.45];
            sz = 1.9; al = 0.22 * vig;
          } else {
            // Yangtze Estuary & Hangzhou Bay depressed sea plane
            z = -0.045;
            col = isDark ? [0.22, 0.46, 0.70] : [0.34, 0.63, 0.83];
            sz = 1.75; al = 0.24 * vig;
          }
          pushDot(x, y, z, 0, 0, 1, col, sz, al, (c * 13 + r * 31) % 97 / 97);
        }
      }
      // Subtle horizon framing meridians beneath relief
      const gridCol = isDark ? [0.55, 0.62, 0.76, 0.10] : [0.16, 0.13, 0.18, 0.08];
      for (let g = -1.2; g <= 1.21; g += 0.4) {
        lines.push(g, -1.15, -0.05, ...gridCol, g, 1.15, -0.05, ...gridCol);
        lines.push(-1.3, g * 0.9, -0.05, ...gridCol, 1.3, g * 0.9, -0.05, ...gridCol);
      }
      // Map all 33 schools onto the relief surface
      for (const s of HG.schools) {
        const x = (s.gx / 1.48) * spanX * 0.5;
        const y = (s.gy / 1.32) * spanY * 0.5;
        schoolPos.set(s.id, [x, y, 0.075]);
      }
    } else if (artwork === 'constellation') {
      // ARTWORK B: Collegiate Constellation (3D Geographically-Constrained Star-Cluster Network)
      // 1. Ghostly recessed estuary coastline veil at z = -0.32 (poetic memory of Shanghai)
      const cols = 64, rows = 56;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const u = (c / (cols - 1) - 0.5) * 2;
          const v = (r / (rows - 1) - 0.5) * 2;
          const cls = estuarySample(u * 1.45, v * 1.3);
          if (cls < 2) continue;
          const col = cls === 4
            ? (isDark ? C_SKY_DARK : C_SKY_LIGHT)
            : (isDark ? [0.46, 0.52, 0.66] : [0.36, 0.34, 0.38]);
          const al = cls === 3 ? 0.34 : cls === 4 ? 0.42 : 0.15;
          pushDot(u * 1.38, v * 1.18, -0.30, 0, 0, 1, col, cls === 3 ? 2.2 : 1.7, al, (c + r) * 0.07);
        }
      }

      // 2. Ambient 3D celestial dust cloud around the 8 campus star clusters
      for (const s of HG.schools) {
        const sx = s.tx * 0.98;
        const sy = s.ty * 0.88;
        const sz = s.tz * 1.35;
        schoolPos.set(s.id, [sx, sy, sz]);

        const hubColor = s.hub === 'wujiaochang' || s.hub === 'xuhui' || s.hub === 'outer'
          ? (isDark ? C_CRIMSON_DARK : C_CRIMSON_LIGHT)
          : (s.hub === 'songjiang' || s.hub === 'lingang')
            ? (isDark ? C_SKY_DARK : C_SKY_LIGHT)
            : (isDark ? C_GOLD_DARK : C_GOLD_LIGHT);

        // Local star cluster nebula halo (26 discrete particles orbiting each university!)
        for (let k = 0; k < 28; k++) {
          const a1 = k * 2.39996 + s.tx * 5.0;
          const a2 = Math.sin(k * 1.31 + s.ty * 4.0) * 0.9;
          const dist = 0.035 + Math.pow((k + 1) / 28, 0.85) * 0.19;
          const dx = Math.cos(a1) * Math.cos(a2) * dist;
          const dy = Math.sin(a1) * Math.cos(a2) * dist;
          const dz = Math.sin(a2) * dist * 0.7;
          pushDot(sx + dx, sy + dy, sz + dz, 0, 0, 1, hubColor, 1.6 + (1 - k / 28) * 1.6, 0.20 + (1 - k / 28) * 0.36, k * 0.13);
        }
      }

      // 3. Distant background celestial coordinate stardust
      for (let i = 0; i < 420; i++) {
        const ang = i * 2.399963;
        const r = Math.sqrt(i / 420) * 1.65;
        const z = -0.52 + ((i * 0.37) % 1) * 0.88;
        const col = isDark ? [0.65, 0.72, 0.88] : [0.35, 0.32, 0.38];
        pushDot(Math.cos(ang) * r, Math.sin(ang) * r * 0.82, z, 0, 0, 1, col, 1.4 + (i % 3) * 0.45, 0.14 + (i % 4) * 0.04, i * 0.09);
      }

      // 4. Gossamer constellation filaments linking schools in the same hub + astronomical rings
      const filCol = isDark ? [0.65, 0.75, 0.95, 0.16] : [0.20, 0.16, 0.22, 0.14];
      for (let i = 0; i < HG.schools.length; i++) {
        for (let j = i + 1; j < HG.schools.length; j++) {
          const a = HG.schools[i], b = HG.schools[j];
          if (a.hub !== b.hub) continue;
          const pa = schoolPos.get(a.id), pb = schoolPos.get(b.id);
          if (Math.hypot(pa[0] - pb[0], pa[1] - pb[1]) < 0.48) {
            lines.push(pa[0], pa[1], pa[2], ...filCol, pb[0], pb[1], pb[2], ...filCol);
          }
        }
      }
      // Faint classical celestial horizon circle
      const ringCol = isDark ? [1.0, 0.78, 0.25, 0.16] : [0.60, 0.00, 0.20, 0.14];
      for (let i = 0; i < 96; i++) {
        const a0 = (i / 96) * Math.PI * 2, a1 = ((i + 1) / 96) * Math.PI * 2;
        lines.push(Math.cos(a0) * 1.32, Math.sin(a0) * 1.12, -0.28, ...ringCol, Math.cos(a1) * 1.32, Math.sin(a1) * 1.12, -0.28, ...ringCol);
      }
    } else {
      // ARTWORK C: Collegiate Armillary Sphere (Stripe-grade 3D Fibonacci Dotted Sphere + Brass Armillary Rings)
      const N = 5200;
      const R = 1.02;
      const goldenAngle = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < N; i++) {
        const y = 1 - (i / (N - 1)) * 2;
        const rad = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = goldenAngle * i;
        const x = Math.cos(theta) * rad;
        const z = Math.sin(theta) * rad;

        // Check if on front dome (z > 0.2) to project real Shanghai / Yangtze Estuary silhouette onto the sphere!
        let cls = 0;
        if (z > 0.25) {
          const lon = Math.atan2(x, z);
          const lat = Math.asin(Math.max(-1, Math.min(1, y)));
          const gx = lon / 0.72;
          const gy = lat / 0.62;
          if (Math.abs(gx) < 1.45 && Math.abs(gy) < 1.35) {
            cls = estuarySample(gx, gy);
          }
        }

        let col, sz, al;
        if (cls === 4) {
          col = isDark ? C_SKY_DARK : C_SKY_LIGHT;
          sz = 3.3; al = 0.92;
        } else if (cls === 3 || cls === 2) {
          col = isDark ? [0.95, 0.90, 0.80] : [0.16, 0.13, 0.18];
          sz = cls === 3 ? 3.2 : 2.75; al = cls === 3 ? 0.86 : 0.66;
        } else if (cls === 1) {
          col = isDark ? [0.56, 0.60, 0.72] : [0.44, 0.40, 0.44];
          sz = 2.0; al = 0.34;
        } else {
          col = isDark ? [0.34, 0.48, 0.68] : [0.34, 0.56, 0.74];
          sz = 1.65; al = 0.26;
        }
        pushDot(x * R, y * R, z * R, x, y, z, col, sz, al, (i * 0.618) % 1);
      }

      // 3 Classical Tilted Brass-Gold & Crimson Armillary Rings orbiting the sphere
      function addRing(radius, tiltX, tiltY, rgba) {
        const segs = 128;
        const cx = Math.cos(tiltX), sx = Math.sin(tiltX);
        const cy = Math.cos(tiltY), sy = Math.sin(tiltY);
        function pt(ang) {
          let px = Math.cos(ang) * radius, py = Math.sin(ang) * radius, pz = 0;
          const py1 = py * cx - pz * sx, pz1 = py * sx + pz * cx;
          const px2 = px * cy + pz1 * sy, pz2 = -px * sy + pz1 * cy;
          return [px2, py1, pz2];
        }
        for (let i = 0; i < segs; i++) {
          const p0 = pt((i / segs) * Math.PI * 2);
          const p1 = pt(((i + 1) / segs) * Math.PI * 2);
          lines.push(p0[0], p0[1], p0[2], ...rgba, p1[0], p1[1], p1[2], ...rgba);
        }
      }
      addRing(1.16, 1.18, 0.15, isDark ? [1.0, 0.76, 0.22, 0.36] : [0.76, 0.52, 0.04, 0.42]); // Ecliptic Brass
      addRing(1.22, 0.36, 0.78, isDark ? [0.95, 0.24, 0.44, 0.30] : [0.60, 0.00, 0.20, 0.34]); // Meridian Crimson
      addRing(1.12, 1.57, 0.0,  isDark ? [0.40, 0.74, 0.98, 0.22] : [0.24, 0.56, 0.80, 0.26]); // Equatorial Sky

      for (const s of HG.schools) {
        schoolPos.set(s.id, geoToSpherePos(s.tx * 0.88, s.ty * 0.88, R * 1.012));
      }
    }

    return {
      count: positions.length / 3,
      positions: new Float32Array(positions),
      normals: new Float32Array(normals),
      colors: new Float32Array(colors),
      sizes: new Float32Array(sizes),
      alphas: new Float32Array(alphas),
      seeds: new Float32Array(seeds),
      lines: new Float32Array(lines),
      schoolPos,
    };
  }

  // Build GPU Triangle-Strip Ribbon Geometry for a list of 3D Cubic Bézier Arcs
  function buildArcMesh(arcs, artwork, isDark) {
    const SEGS = 44;
    const verts = []; // stride 15 floats: pos(3), next(3), side(1), t(1), width(1), colA(3), colB(3)
    const palettePairs = isDark
      ? [[C_CRIMSON_DARK, C_GOLD_DARK], [C_SKY_DARK, C_GOLD_DARK], [C_GOLD_DARK, C_CRIMSON_DARK]]
      : [[C_CRIMSON_LIGHT, C_GOLD_LIGHT], [C_SKY_LIGHT, C_CRIMSON_LIGHT], [C_GOLD_LIGHT, C_SKY_LIGHT]];

    arcs.forEach((arc, aIdx) => {
      const p0 = arc.from, p3 = arc.to;
      const dist = Math.hypot(p3[0] - p0[0], p3[1] - p0[1], p3[2] - p0[2]);
      let p1, p2;

      if (artwork === 'armillary') {
        // Stripe's spherical cubic Bézier: elevate control points radially outward proportional to chord length!
        const lift = 1.0 + Math.min(0.62, 0.16 + dist * 0.42);
        function slerpLift(t) {
          const x = p0[0] * (1 - t) + p3[0] * t;
          const y = p0[1] * (1 - t) + p3[1] * t;
          const z = p0[2] * (1 - t) + p3[2] * t;
          const l = Math.hypot(x, y, z) || 1;
          return [(x / l) * lift, (y / l) * lift, (z / l) * lift];
        }
        p1 = slerpLift(0.32);
        p2 = slerpLift(0.68);
      } else {
        // Floating Relief & Constellation: soaring 3D arch rising along +Z proportional to distance!
        const apex = Math.min(0.82, 0.16 + dist * 0.44);
        p1 = [p0[0] * 0.68 + p3[0] * 0.32, p0[1] * 0.68 + p3[1] * 0.32, Math.max(p0[2], p3[2]) + apex];
        p2 = [p0[0] * 0.32 + p3[0] * 0.68, p0[1] * 0.32 + p3[1] * 0.68, Math.max(p0[2], p3[2]) + apex];
      }

      function evalCubic(t) {
        const u = 1 - t;
        const b0 = u*u*u, b1 = 3*u*u*t, b2 = 3*u*t*t, b3 = t*t*t;
        return [
          b0*p0[0] + b1*p1[0] + b2*p2[0] + b3*p3[0],
          b0*p0[1] + b1*p1[1] + b2*p2[1] + b3*p3[1],
          b0*p0[2] + b1*p1[2] + b2*p2[2] + b3*p3[2],
        ];
      }

      const [colA, colB] = palettePairs[aIdx % palettePairs.length];
      const width = arc.width || 2.8;
      const pts = [];
      for (let i = 0; i <= SEGS; i++) pts.push(evalCubic(i / SEGS));

      for (let i = 0; i < SEGS; i++) {
        const t0 = i / SEGS, t1 = (i + 1) / SEGS;
        const a = pts[i], b = pts[i + 1], c = pts[Math.min(SEGS, i + 2)];
        // Two triangles forming a ribbon segment
        const pushV = (pos, nxt, side, t) => verts.push(
          pos[0], pos[1], pos[2], nxt[0], nxt[1], nxt[2],
          side, t, width, colA[0], colA[1], colA[2], colB[0], colB[1], colB[2]
        );
        pushV(a, b, -1, t0); pushV(a, b, 1, t0); pushV(b, c, -1, t1);
        pushV(b, c, -1, t1); pushV(a, b, 1, t0); pushV(b, c, 1, t1);
      }
    });

    return new Float32Array(verts);
  }

  // =========================================================================
  // Main WebGL2 Studio Engine Controller
  // =========================================================================
  function createConstellationEngine(glCanvas, hudCanvas, callbacks = {}) {
    const gl = glCanvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: false });
    const hctx = hudCanvas.getContext('2d');
    const estuarySample = buildEstuarySampler();
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const dotProg = createProgram(gl, DOT_VS, DOT_FS);
    const arcProg = createProgram(gl, ARC_VS, ARC_FS);
    const lineProg = createProgram(gl, LINE_VS, LINE_FS);

    // GL Buffers
    const dotVao = gl.createVertexArray();
    const dotBufs = Array.from({ length: 6 }, () => gl.createBuffer());
    const arcVao = gl.createVertexArray();
    const arcBuf = gl.createBuffer();
    const lineVao = gl.createVertexArray();
    const lineBuf = gl.createBuffer();

    let artwork = 'constellation'; // 'relief' | 'constellation' | 'armillary'
    let isDark = true;
    let world = null;
    let arcVertCount = 0;

    // Featured Hypergraph Story Playlist (multi-school convergences & iconic Shanghai events)
    const playlist = HG.events.filter(e => e.arcSchoolIds.length >= 2);
    let storyIdx = 0;
    let autoPlay = true;
    let storyStart = performance.now();
    const STORY_DURATION = 5400; // ms per real event cycle (growth -> linger -> dissolve)
    let activeEvent = playlist[0] || HG.events[0];
    let focusedSchoolId = null;

    // Smooth Orbit Camera
    const camState = {
      yaw: 0.0, pitch: 0.45, dist: 3.1,
      tYaw: 0.0, tPitch: 0.45, tDist: 3.1,
      dragging: false, lastX: 0, lastY: 0,
    };

    const pointer = {
      ndX: 0, ndY: 0, active: false,
      world: [0, 0, 0], tWorld: [0, 0, 0],
      screenX: -999, screenY: -999,
    };

    let W = 900, H = 680, dpr = 1;
    let hoveredSchool = null;
    let screenSchoolList = [];

    function uploadWorld() {
      world = buildWorldData(artwork, isDark, estuarySample);
      gl.bindVertexArray(dotVao);
      const attrs = [
        [world.positions, 3], [world.normals, 3], [world.colors, 3],
        [world.sizes, 1], [world.alphas, 1], [world.seeds, 1],
      ];
      attrs.forEach(([arr, size], loc) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, dotBufs[loc]);
        gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
      });

      gl.bindVertexArray(lineVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, lineBuf);
      gl.bufferData(gl.ARRAY_BUFFER, world.lines, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);
      gl.bindVertexArray(null);

      rebuildEventArcs();
    }

    function getVenueWorldPos(ev) {
      if (!world) return [0, 0, 0];
      if (artwork === 'relief') {
        return [(ev.vgx / 1.48) * 2.65 * 0.5, (ev.vgy / 1.32) * 2.35 * 0.5, 0.085];
      }
      if (artwork === 'armillary') {
        return geoToSpherePos(ev.vtx * 0.88, ev.vty * 0.88, 1.032);
      }
      return [ev.vtx * 0.98, ev.vty * 0.88, ev.vtz * 1.35 + 0.06];
    }

    function rebuildEventArcs() {
      if (!world) return;
      const arcs = [];

      if (focusedSchoolId && world.schoolPos.has(focusedSchoolId)) {
        // Fire arcs from focused school to every co-organizing school across its historical events!
        const origin = world.schoolPos.get(focusedSchoolId);
        const relEvents = HG.events.filter(e => e.arcSchoolIds.includes(focusedSchoolId));
        const seen = new Set([focusedSchoolId]);
        for (const ev of relEvents) {
          for (const peer of ev.arcSchoolIds) {
            if (!seen.has(peer) && world.schoolPos.has(peer)) {
              seen.add(peer);
              arcs.push({ from: origin, to: world.schoolPos.get(peer), width: 2.8 });
            }
          }
          if (arcs.length < 3) {
            arcs.push({ from: origin, to: getVenueWorldPos(ev), width: 3.1 });
          }
        }
      } else if (activeEvent) {
        // Real Hypergraph Event: every participating campus fires a 3D Bézier arc into the real venue!
        const venuePos = getVenueWorldPos(activeEvent);
        for (const sid of activeEvent.arcSchoolIds) {
          const sp = world.schoolPos.get(sid);
          if (sp) arcs.push({ from: sp, to: venuePos, width: activeEvent.isCitywide ? 2.7 : 3.2 });
        }
      }

      const mesh = buildArcMesh(arcs, artwork, isDark);
      arcVertCount = mesh.length / 15;
      gl.bindVertexArray(arcVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, arcBuf);
      gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.DYNAMIC_DRAW);
      const stride = 15 * 4;
      const layout = [[0, 3, 0], [1, 3, 12], [2, 1, 24], [3, 1, 28], [4, 1, 32], [5, 3, 36], [6, 3, 48]];
      for (const [loc, size, off] of layout) {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, off);
      }
      gl.bindVertexArray(null);
    }

    function setArtwork(nextArt) {
      artwork = nextArt;
      if (nextArt === 'relief') {
        isDark = false;
        camState.tYaw = -0.18; camState.tPitch = 0.72; camState.tDist = 3.05;
      } else if (nextArt === 'constellation') {
        isDark = true;
        camState.tYaw = 0.14; camState.tPitch = 0.42; camState.tDist = 3.10;
      } else {
        isDark = true;
        camState.tYaw = -0.22; camState.tPitch = 0.24; camState.tDist = 3.68;
      }
      storyStart = performance.now();
      uploadWorld();
      if (callbacks.onStateChange) callbacks.onStateChange(getState());
    }

    function setTheme(dark) {
      isDark = dark;
      uploadWorld();
      if (callbacks.onStateChange) callbacks.onStateChange(getState());
    }

    function selectStoryEvent(idx) {
      focusedSchoolId = null;
      storyIdx = ((idx % playlist.length) + playlist.length) % playlist.length;
      activeEvent = playlist[storyIdx];
      storyStart = performance.now();
      rebuildEventArcs();
      if (callbacks.onEventChange) callbacks.onEventChange(activeEvent, storyIdx, playlist.length);
    }

    function toggleAutoPlay() {
      autoPlay = !autoPlay;
      if (autoPlay) storyStart = performance.now();
      if (callbacks.onStateChange) callbacks.onStateChange(getState());
    }

    function focusSchool(sid) {
      focusedSchoolId = sid;
      storyStart = performance.now();
      rebuildEventArcs();
      if (callbacks.onFocusSchool) callbacks.onFocusSchool(sid ? HG.schools.find(s => s.id === sid) : null);
    }

    function getState() {
      return { artwork, isDark, autoPlay, activeEvent, storyIdx, totalStories: playlist.length, focusedSchoolId };
    }

    function resize() {
      const rect = glCanvas.getBoundingClientRect();
      W = Math.max(360, Math.round(rect.width || 900));
      H = Math.max(420, Math.round(rect.height || 660));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      glCanvas.width = Math.round(W * dpr);
      glCanvas.height = Math.round(H * dpr);
      hudCanvas.width = Math.round(W * dpr);
      hudCanvas.height = Math.round(H * dpr);
      hctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      gl.viewport(0, 0, glCanvas.width, glCanvas.height);
    }
    resize();
    window.addEventListener('resize', resize);

    // Pointer: Drag-to-orbit + Tight Localized 3D Ray Hover
    hudCanvas.addEventListener('pointerdown', (e) => {
      camState.dragging = true;
      camState.lastX = e.clientX;
      camState.lastY = e.clientY;
      hudCanvas.setPointerCapture(e.pointerId);
    });
    hudCanvas.addEventListener('pointerup', (e) => {
      const moved = Math.hypot(e.clientX - camState.lastX, e.clientY - camState.lastY);
      camState.dragging = false;
      if (moved < 5 && hoveredSchool) {
        focusSchool(focusedSchoolId === hoveredSchool.id ? null : hoveredSchool.id);
      }
    });
    hudCanvas.addEventListener('pointermove', (e) => {
      const rect = hudCanvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      pointer.screenX = mx;
      pointer.screenY = my;
      pointer.ndX = (mx / rect.width) * 2 - 1;
      pointer.ndY = 1 - (my / rect.height) * 2;
      pointer.active = true;

      if (camState.dragging) {
        const dx = e.clientX - camState.lastX;
        const dy = e.clientY - camState.lastY;
        camState.lastX = e.clientX;
        camState.lastY = e.clientY;
        camState.tYaw -= dx * 0.0065;
        camState.tPitch = Math.max(-0.45, Math.min(1.22, camState.tPitch + dy * 0.0055));
        return;
      }

      let best = null, bestD = 20;
      for (const sc of screenSchoolList) {
        const d = Math.hypot(sc.sx - mx, sc.sy - my);
        if (d < bestD) { bestD = d; best = sc.school; }
      }
      hoveredSchool = best;
      hudCanvas.style.cursor = best ? 'pointer' : 'grab';
    });
    hudCanvas.addEventListener('pointerleave', () => {
      pointer.active = false;
      hoveredSchool = null;
      camState.dragging = false;
    });
    hudCanvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      camState.tDist = Math.max(1.85, Math.min(4.6, camState.tDist + e.deltaY * 0.0018));
    }, { passive: false });

    // Intersect 3D ray with current artwork surface for razor-accurate tight pointer field
    function updatePointer3D(invMvp) {
      if (!pointer.active || !invMvp) return;
      const ray = unprojectRay(invMvp, pointer.ndX, pointer.ndY);
      if (artwork === 'armillary') {
        // Ray-sphere intersection (R = 1.02)
        const R = 1.02;
        const b = ray.o[0]*ray.d[0] + ray.o[1]*ray.d[1] + ray.o[2]*ray.d[2];
        const c = ray.o[0]*ray.o[0] + ray.o[1]*ray.o[1] + ray.o[2]*ray.o[2] - R*R;
        const disc = b*b - c;
        if (disc >= 0) {
          const t = -b - Math.sqrt(disc);
          if (t > 0) {
            pointer.tWorld = [ray.o[0] + ray.d[0]*t, ray.o[1] + ray.d[1]*t, ray.o[2] + ray.d[2]*t];
          }
        }
      } else {
        // Ray-plane intersection (z = 0.04 for relief, z = 0.10 for constellation)
        const zPlane = artwork === 'relief' ? 0.04 : 0.10;
        if (Math.abs(ray.d[2]) > 0.0001) {
          const t = (zPlane - ray.o[2]) / ray.d[2];
          if (t > 0) {
            pointer.tWorld = [ray.o[0] + ray.d[0]*t, ray.o[1] + ray.d[1]*t, zPlane];
          }
        }
      }
      // Silky 38ms exponential smoothing
      pointer.world[0] += (pointer.tWorld[0] - pointer.world[0]) * 0.24;
      pointer.world[1] += (pointer.tWorld[1] - pointer.world[1]) * 0.24;
      pointer.world[2] += (pointer.tWorld[2] - pointer.world[2]) * 0.24;
    }

    // Crisp 2D Canvas HUD overlay for anchored University Star Nodes, Venue Ripple, and Labels
    function drawHUD(mvp, now, arcHead, arcTail) {
      hctx.clearRect(0, 0, W, H);
      screenSchoolList = [];
      if (!world) return;

      const activeSet = new Set(focusedSchoolId ? [focusedSchoolId] : (activeEvent ? activeEvent.arcSchoolIds : []));
      const pulse = (Math.sin(now * 0.004) + 1) * 0.5;

      // 1. Venue Danmaku Arrival Ripple when arcs arrive (arcHead >= 0.85)
      if (!focusedSchoolId && activeEvent && arcHead > 0.82 && arcTail < 0.92) {
        const vp = projectPoint(mvp, getVenueWorldPos(activeEvent), W, H);
        if (vp) {
          const arrivalT = Math.min(1, (arcHead - 0.82) / 0.18);
          const fadeOut = 1 - Math.max(0, (arcTail - 0.55) / 0.45);
          const r1 = 8 + ((now * 0.03) % 26);
          const r2 = 8 + (((now * 0.03) + 13) % 26);
          hctx.save();
          for (const rr of [r1, r2]) {
            const a = (1 - (rr - 8) / 26) * 0.65 * arrivalT * fadeOut;
            hctx.beginPath();
            hctx.arc(vp.sx, vp.sy, rr, 0, Math.PI * 2);
            hctx.strokeStyle = isDark ? `rgba(255, 190, 46, ${a.toFixed(3)})` : `rgba(153, 0, 51, ${a.toFixed(3)})`;
            hctx.lineWidth = 1.6;
            hctx.stroke();
          }
          // Glowing venue core beacon
          hctx.beginPath();
          hctx.arc(vp.sx, vp.sy, 5.2, 0, Math.PI * 2);
          hctx.fillStyle = isDark ? '#FFBE2E' : '#990033';
          hctx.fill();
          hctx.strokeStyle = isDark ? '#0C101A' : '#FFFDF8';
          hctx.lineWidth = 1.8;
          hctx.stroke();
          hctx.restore();
        }
      }

      // 2. Render all 33 University Nodes in crisp screen space
      for (const s of HG.schools) {
        const wp = world.schoolPos.get(s.id);
        if (!wp) continue;
        // On armillary sphere, hide nodes on the far back side
        if (artwork === 'armillary') {
          const camVec = [Math.sin(camState.yaw) * Math.cos(camState.pitch), Math.sin(camState.pitch), Math.cos(camState.yaw) * Math.cos(camState.pitch)];
          const dot = wp[0]*camVec[0] + wp[1]*camVec[1] + wp[2]*camVec[2];
          if (dot < -0.05) continue;
        }
        const sp = projectPoint(mvp, wp, W, H);
        if (!sp) continue;
        screenSchoolList.push({ sx: sp.sx, sy: sp.sy, school: s });

        const isAct = activeSet.has(s.id);
        const isHov = hoveredSchool && hoveredSchool.id === s.id;
        const isFoc = focusedSchoolId === s.id;

        if (isAct || isHov || isFoc) {
          hctx.beginPath();
          hctx.arc(sp.sx, sp.sy, (isHov || isFoc ? 12 : 8.5) + pulse * 3.5, 0, Math.PI * 2);
          hctx.strokeStyle = isDark ? 'rgba(255, 190, 46, 0.55)' : 'rgba(153, 0, 51, 0.45)';
          hctx.lineWidth = 1.3;
          hctx.stroke();
        }

        hctx.beginPath();
        hctx.arc(sp.sx, sp.sy, isHov || isFoc ? 6.2 : isAct ? 4.8 : 2.9, 0, Math.PI * 2);
        hctx.fillStyle = isAct || isFoc
          ? (isDark ? '#FF4D79' : '#990033')
          : (isDark ? '#FFBE2E' : '#FFB310');
        hctx.fill();
        hctx.strokeStyle = isDark ? '#0C101A' : '#17131A';
        hctx.lineWidth = isAct || isHov ? 1.5 : 0.9;
        hctx.stroke();

        // Show crisp label for hovered, focused, or participating schools of the active event!
        if (isHov || isFoc || (isAct && activeSet.size <= 6)) {
          const shortNm = s.name.length > 8 ? s.name.slice(0, 7) + '…' : s.name;
          hctx.font = `${isHov || isFoc ? '700 13.5px' : '600 12px'} "PingFang SC", "Noto Sans SC", sans-serif`;
          const tw = hctx.measureText(shortNm).width;
          const bx = Math.min(W - tw - 16, Math.max(10, sp.sx + 9));
          const by = sp.sy - 8;
          hctx.fillStyle = isDark ? 'rgba(12, 16, 26, 0.88)' : 'rgba(250, 248, 243, 0.94)';
          hctx.fillRect(bx - 5, by - 13, tw + 10, 20);
          hctx.strokeStyle = isHov || isFoc ? '#FFB310' : (isDark ? 'rgba(255,255,255,0.22)' : 'rgba(23,19,26,0.25)');
          hctx.lineWidth = 1;
          hctx.strokeRect(bx - 5, by - 13, tw + 10, 20);
          hctx.fillStyle = isDark ? '#F7F4EC' : '#17131A';
          hctx.fillText(shortNm, bx, by + 1);
        }
      }
    }

    // Main 60-120fps WebGL2 Render Loop
    function render(now) {
      const tSec = now * 0.001;

      // Auto-advance real SCTA Hypergraph event story
      const elapsed = now - storyStart;
      if (autoPlay && !focusedSchoolId && elapsed > STORY_DURATION) {
        selectStoryEvent(storyIdx + 1);
      }

      // Stripe-style arc timing curve (0..0.30 grow -> 0.30..0.76 linger -> 0.76..1.0 dissolve)
      let arcHead = 1.0, arcTail = 0.0;
      if (!reducedMotion) {
        const p = Math.min(1, (now - storyStart) / STORY_DURATION);
        if (focusedSchoolId) {
          arcHead = Math.min(1, (now - storyStart) / 950);
          arcTail = 0.0;
        } else {
          // Smooth cubic ease-out comet growth + smooth tail dissolve
          const g = Math.min(1, p / 0.28);
          arcHead = 1 - Math.pow(1 - g, 3);
          const d = Math.max(0, (p - 0.78) / 0.22);
          arcTail = d * d * (3 - 2 * d);
        }
      }

      // Gentle slow camera precession when idle
      if (!camState.dragging && !reducedMotion) {
        const autoYaw = artwork === 'armillary' ? Math.sin(tSec * 0.22) * 0.28 : Math.sin(tSec * 0.16) * 0.07;
        camState.yaw += (camState.tYaw + autoYaw - camState.yaw) * 0.06;
      } else {
        camState.yaw += (camState.tYaw - camState.yaw) * 0.12;
      }
      camState.pitch += (camState.tPitch - camState.pitch) * 0.10;
      camState.dist += (camState.tDist - camState.dist) * 0.10;

      const eye = [
        Math.sin(camState.yaw) * Math.cos(camState.pitch) * camState.dist,
        -Math.sin(camState.pitch) * camState.dist * (artwork === 'armillary' ? -1 : 1),
        Math.cos(camState.yaw) * Math.cos(camState.pitch) * camState.dist,
      ];
      const proj = mat4Perspective(0.68, W / H, 0.1, 20.0);
      const view = mat4LookAt(eye, [0, 0, 0], [0, 1, 0]);
      const mvp = mat4Mul(proj, view);
      const invMvp = mat4Invert(mvp);
      updatePointer3D(invMvp);

      // Clear background cleanly
      if (isDark) gl.clearColor(0.047, 0.063, 0.102, 1.0);
      else gl.clearColor(0.957, 0.941, 0.902, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.DEPTH_TEST);

      // 1. Draw delicate 3D architectural / armillary / constellation lines
      if (world && world.lines.length > 0) {
        gl.useProgram(lineProg);
        gl.uniformMatrix4fv(gl.getUniformLocation(lineProg, 'uMVP'), false, mvp);
        gl.bindVertexArray(lineVao);
        gl.drawArrays(gl.LINES, 0, world.lines.length / 7);
      }

      // 2. Draw volumetric SDF point cloud with tight GPU pointer smoothstep
      if (world) {
        gl.useProgram(dotProg);
        gl.uniformMatrix4fv(gl.getUniformLocation(dotProg, 'uMVP'), false, mvp);
        gl.uniform3fv(gl.getUniformLocation(dotProg, 'uCamPos'), eye);
        gl.uniform1f(gl.getUniformLocation(dotProg, 'uTime'), tSec);
        gl.uniform1f(gl.getUniformLocation(dotProg, 'uDpr'), dpr);
        gl.uniform3fv(gl.getUniformLocation(dotProg, 'uPointer'), pointer.world);
        gl.uniform1f(gl.getUniformLocation(dotProg, 'uPointerActive'), pointer.active && !camState.dragging ? 1.0 : 0.0);
        // Tight localized support (~2.6–3.0 dot pitches in 3D space!)
        gl.uniform1f(gl.getUniformLocation(dotProg, 'uPointerRadius'), artwork === 'relief' ? 0.16 : 0.21);
        gl.uniform1f(gl.getUniformLocation(dotProg, 'uLiftAmp'), artwork === 'armillary' ? 0.045 : 0.065);
        gl.uniform1f(gl.getUniformLocation(dotProg, 'uIsSphere'), artwork === 'armillary' ? 1.0 : 0.0);
        gl.uniform1f(gl.getUniformLocation(dotProg, 'uDark'), isDark ? 1.0 : 0.0);
        gl.bindVertexArray(dotVao);
        gl.drawArrays(gl.POINTS, 0, world.count);
      }

      // 3. Draw Stripe-inspired 3D Cubic Bézier Hypergraph Event Arcs!
      if (arcVertCount > 0) {
        gl.useProgram(arcProg);
        gl.uniformMatrix4fv(gl.getUniformLocation(arcProg, 'uMVP'), false, mvp);
        gl.uniform2f(gl.getUniformLocation(arcProg, 'uViewport'), W * dpr, H * dpr);
        gl.uniform1f(gl.getUniformLocation(arcProg, 'uDpr'), dpr);
        gl.uniform1f(gl.getUniformLocation(arcProg, 'uHead'), arcHead);
        gl.uniform1f(gl.getUniformLocation(arcProg, 'uTail'), arcTail);
        gl.uniform1f(gl.getUniformLocation(arcProg, 'uOpacity'), 0.94);
        gl.uniform1f(gl.getUniformLocation(arcProg, 'uDark'), isDark ? 1.0 : 0.0);
        gl.bindVertexArray(arcVao);
        gl.drawArrays(gl.TRIANGLES, 0, arcVertCount);
      }

      gl.bindVertexArray(null);
      drawHUD(mvp, now, arcHead, arcTail);
      requestAnimationFrame(render);
    }

    // Boot default artwork: Collegiate Constellation (B)
    setArtwork('constellation');
    if (callbacks.onEventChange) callbacks.onEventChange(activeEvent, storyIdx, playlist.length);
    requestAnimationFrame(render);

    return {
      setArtwork,
      setTheme,
      selectStoryEvent,
      toggleAutoPlay,
      focusSchool,
      getState,
      playlist,
    };
  }

  window.SCTAConstellationEngine = { createConstellationEngine };
})();
