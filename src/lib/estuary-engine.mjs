/* Estuary Field — WebGL2 renderer for the SCTA estuary point field.
 *
 *  Layers (back to front): dots (print), lens shadows, lens dots (object),
 *  campus / venue markers, arcs and pin stems, pin heads.
 *
 *  The lens is a compact-support kernel tied to the dot spacing:
 *    k(d) = (1 - d²/R²)³ for d < R, R = 2.9 spacings.
 *  Only radius, lift and shading change. Dot centres never move in the plane.
 *  The pointer position is low-pass filtered once (τ ≈ 45 ms); dots carry no state.
 */

  const LIGHT_PALETTE = {
    ink: [0.165, 0.245, 0.345],     // clean architectural Prussian slate-blue
    sea: [0.310, 0.595, 0.810],     // crisp Yangtze sky-blue
    arcSea: [0.600, 0.000, 0.200],  // unified SCTA Brick Crimson ribbons
    gold: [1.0, 0.702, 0.063],
    crimson: [0.600, 0.000, 0.200],
    stone: [0.949, 0.933, 0.902],   // #F2EEE6 warm stone
  };
  const DARK_PALETTE = {
    ink: [0.715, 0.690, 0.648],     // warm silver-parchment land stipple
    sea: [0.345, 0.625, 0.835],     // nocturnal Yangtze azure
    arcSea: [0.865, 0.245, 0.415],  // luminous vermilion-crimson ribbons
    gold: [1.0, 0.745, 0.185],
    crimson: [0.855, 0.220, 0.395], // luminous crimson-rose on obsidian
    stone: [0.075, 0.067, 0.082],   // #131115 warm sumi-obsidian
  };

  // ---------- math ----------
  const M = {
    mul(a, b) {
      const o = new Float32Array(16);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k];
        o[i * 4 + j] = s;
      }
      return o;
    },
    persp(fovy, asp, n, f) {
      const t = 1 / Math.tan(fovy / 2), o = new Float32Array(16);
      o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f);
      return o;
    },
    look(e, c, u) {
      let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2];
      let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
      let xx = u[1] * zz - u[2] * zy, xy = u[2] * zx - u[0] * zz, xz = u[0] * zy - u[1] * zx;
      l = Math.hypot(xx, xy, xz); xx /= l; xy /= l; xz /= l;
      const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
      return new Float32Array([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
        -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]);
    },
    inv(m) {
      const inv = new Float32Array(16);
      inv[0] = m[5]*m[10]*m[15]-m[5]*m[11]*m[14]-m[9]*m[6]*m[15]+m[9]*m[7]*m[14]+m[13]*m[6]*m[11]-m[13]*m[7]*m[10];
      inv[4] = -m[4]*m[10]*m[15]+m[4]*m[11]*m[14]+m[8]*m[6]*m[15]-m[8]*m[7]*m[14]-m[12]*m[6]*m[11]+m[12]*m[7]*m[10];
      inv[8] = m[4]*m[9]*m[15]-m[4]*m[11]*m[13]-m[8]*m[5]*m[15]+m[8]*m[7]*m[13]+m[12]*m[5]*m[11]-m[12]*m[7]*m[9];
      inv[12] = -m[4]*m[9]*m[14]+m[4]*m[10]*m[13]+m[8]*m[5]*m[14]-m[8]*m[6]*m[13]-m[12]*m[5]*m[10]+m[12]*m[6]*m[9];
      inv[1] = -m[1]*m[10]*m[15]+m[1]*m[11]*m[14]+m[9]*m[2]*m[15]-m[9]*m[3]*m[14]-m[13]*m[2]*m[11]+m[13]*m[3]*m[10];
      inv[5] = m[0]*m[10]*m[15]-m[0]*m[11]*m[14]-m[8]*m[2]*m[15]+m[8]*m[3]*m[14]+m[12]*m[2]*m[11]-m[12]*m[3]*m[10];
      inv[9] = -m[0]*m[9]*m[15]+m[0]*m[11]*m[13]+m[8]*m[1]*m[15]-m[8]*m[3]*m[13]-m[12]*m[1]*m[11]+m[12]*m[3]*m[9];
      inv[13] = m[0]*m[9]*m[14]-m[0]*m[10]*m[13]-m[8]*m[1]*m[14]+m[8]*m[2]*m[13]+m[12]*m[1]*m[10]-m[12]*m[2]*m[9];
      inv[2] = m[1]*m[6]*m[15]-m[1]*m[7]*m[14]-m[5]*m[2]*m[15]+m[5]*m[3]*m[14]+m[13]*m[2]*m[7]-m[13]*m[3]*m[6];
      inv[6] = -m[0]*m[6]*m[15]+m[0]*m[7]*m[14]+m[4]*m[2]*m[15]-m[4]*m[3]*m[14]-m[12]*m[2]*m[7]+m[12]*m[3]*m[6];
      inv[10] = m[0]*m[5]*m[15]-m[0]*m[7]*m[13]-m[4]*m[1]*m[15]+m[4]*m[3]*m[13]+m[12]*m[1]*m[7]-m[12]*m[3]*m[5];
      inv[14] = -m[0]*m[5]*m[14]+m[0]*m[6]*m[13]+m[4]*m[1]*m[14]-m[4]*m[2]*m[13]-m[12]*m[1]*m[6]+m[12]*m[2]*m[5];
      inv[3] = -m[1]*m[6]*m[11]+m[1]*m[7]*m[10]+m[5]*m[2]*m[11]-m[5]*m[3]*m[10]-m[9]*m[2]*m[7]+m[9]*m[3]*m[6];
      inv[7] = m[0]*m[6]*m[11]-m[0]*m[7]*m[10]-m[4]*m[2]*m[11]+m[4]*m[3]*m[10]+m[8]*m[2]*m[7]-m[8]*m[3]*m[6];
      inv[11] = -m[0]*m[5]*m[11]+m[0]*m[7]*m[9]+m[4]*m[1]*m[11]-m[4]*m[3]*m[9]-m[8]*m[1]*m[7]+m[8]*m[3]*m[5];
      inv[15] = m[0]*m[5]*m[10]-m[0]*m[6]*m[9]-m[4]*m[1]*m[10]+m[4]*m[2]*m[9]+m[8]*m[1]*m[6]-m[8]*m[2]*m[5];
      let det = m[0]*inv[0]+m[1]*inv[4]+m[2]*inv[8]+m[3]*inv[12];
      det = 1 / det; for (let i = 0; i < 16; i++) inv[i] *= det;
      return inv;
    },
    xf(m, x, y, z) {
      const X = m[0]*x+m[4]*y+m[8]*z+m[12], Y = m[1]*x+m[5]*y+m[9]*z+m[13], W = m[3]*x+m[7]*y+m[11]*z+m[15], Z = m[2]*x+m[6]*y+m[10]*z+m[14];
      return [X / W, Y / W, Z / W, W];
    },
  };

  // ---------- shaders ----------
  const LENS_GLSL = `
    uniform vec3 uLens; uniform float uS; uniform float uR;
    float lensK(vec2 p){
      float d = distance(p, uLens.xy) / uS;
      float q = clamp(1.0 - d*d/(uR*uR), 0.0, 1.0);
      return q*q*q*uLens.z;
    }`;

  const DOT_VS = `#version 300 es
    precision highp float;
    layout(location=0) in vec2 aC;
    layout(location=1) in vec4 aP; // ex, ey, er(frac of S), ekind(0=land,1=sea)
    layout(location=2) in vec4 aS; // sx, sy, sz(relief), sr(frac of S)
    layout(location=3) in vec4 aM; // shade, dollCol(0/1/2), delay(0..1), phase
    uniform mat4 uVP; uniform float uTime; uniform float uMode; uniform float uGrow; uniform float uLift;
    uniform float uMorph; uniform float uMorphDir; uniform float uIntro; uniform vec3 uCamRight; uniform vec3 uCamUp;
    uniform vec4 uFocus; uniform float uDark;
    ${LENS_GLSL}
    out vec2 vC; out float vKind; out float vK; out float vT; out float vDCol; out float vShade;
    out float vFlight; out float vLayer; out float vPhase; out float vIntroA; out float vDim;
    float hash1(float n){ return fract(sin(n) * 43758.5453123); }
    vec2 rot2(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c*p.x - s*p.y, s*p.x + c*p.y); }

    // Divergence-free 2D curl-noise wind field (nabla x psi) — guaranteed zero clumping or rigid bundles!
    float psi(vec2 p, float t){
      vec2 q1 = p * 0.0052 + vec2(t * 0.85, -t * 0.42);
      vec2 q2 = p * 0.0115 + vec2(-t * 1.15, t * 0.78);
      vec2 q3 = p * 0.0230 + vec2(t * 1.60, t * 1.10);
      return sin(q1.x) * cos(q1.y)
           + 0.48 * sin(q2.x + q2.y * 0.8 + 1.3) * cos(q2.y - q2.x * 0.6)
           + 0.22 * sin(q3.x - 0.7 * q3.y + 2.4);
    }
    vec2 curlWind(vec2 p, float t){
      float e = 3.5;
      float dPy = (psi(p + vec2(0.0, e), t) - psi(p - vec2(0.0, e), t)) / (2.0 * e);
      float dPx = (psi(p + vec2(e, 0.0), t) - psi(p - vec2(e, 0.0), t)) / (2.0 * e);
      return vec2(dPy, -dPx) * 260.0; // scale back from frequency derivative to world-unit flow
    }

    void main(){
      // Per-petal buoyancy & organic wind response (all 3 colors intermingle freely!)
      float h1 = hash1(aM.w * 23.17 + aS.x * 0.73 + aP.y * 0.41);
      float h2 = hash1(aM.w * 59.43 + aS.y * 0.61 + aP.x * 0.37);
      float h3 = hash1(aM.w * 97.19 + (aS.x - aP.x) * 0.29);
      float buoy = pow(h3, 1.15); // 0=gentle river drift, 1=high-soaring sky blossom

      // Direction-aware wind-peel delay:
      //  - Doll -> Estuary (+1): breeze sweeps gracefully across the Doll from skirt to crown
      //  - Estuary -> Doll (-1): outer borders & east coast of Shanghai peel & feather FIRST (zero sharp boundary!)
      float prog = uMorphDir >= 0.0 ? uMorph : (1.0 - uMorph);
      float estOuter = 1.0 - smoothstep(45.0, 205.0, length(aP.xy));
      float estCoast = 1.0 - clamp((aP.x + 210.0) / 420.0, 0.0, 1.0);
      float estWave = clamp(estOuter * 0.58 + estCoast * 0.42, 0.0, 1.0);
      float wave = uMorphDir >= 0.0 ? aM.z : estWave;

      float span = 0.62;
      float delay = clamp(wave * 0.42 + h1 * 0.58, 0.0, 1.0);
      float lt = clamp((prog - delay * (1.0 - span)) / span, 0.0, 1.0);
      // Smooth airy ease (faster initial edge feathering than quintic so boundaries never linger rigid!)
      float eProg = lt * lt * (3.0 - 2.0 * lt);
      float t = uMorphDir >= 0.0 ? eProg : (1.0 - eProg);
      float flight = sin(3.14159265 * t);
      float env = pow(max(0.0, flight), 0.72);
      float feather = pow(max(0.0, flight), 0.52);

      vec2 baseXY = uMorph < 0.5 ? aS.xy : aP.xy;
      float lensActive = (uMorph < 0.02 || uMorph > 0.98) ? 1.0 : 0.0;
      float k = lensK(baseXY) * lensActive;

      // Exact start (Doll) -> exact end (Estuary)
      vec3 w = mix(vec3(aS.xy, aS.z), vec3(aP.xy, 0.0), t);

      if (flight > 0.0004) {
        // Immediate per-petal feather offset breaks straight edges on the very first frames of lift-off!
        vec2 edgeBreak = vec2((h1 - 0.5) * 145.0, (h2 - 0.5) * 145.0) * feather;
        vec2 fp = w.xy + edgeBreak;
        float wt = eProg * 2.6 + h2 * 0.9;
        vec2 v1 = curlWind(fp, wt);
        vec2 v2 = curlWind(fp + v1 * 0.35, wt + 0.35);
        vec2 v3 = curlWind(fp + (v1 + v2) * 0.35, wt + 0.70);
        vec2 adv = (v1 + 2.0 * v2 + v3) * 0.25;

        // Soft prevailing breeze sweeping freely across the sky
        vec2 breeze = vec2(
          -70.0 * sin(3.14159265 * eProg * 0.85) + 140.0 * (h1 - 0.50),
           55.0 * sin(3.14159265 * eProg)        + 130.0 * (h2 - 0.46)
        );
        vec2 flutter = vec2(
          sin(uTime * 2.9 + h1 * 31.0 + eProg * 8.0),
          cos(uTime * 2.4 + h2 * 29.0 + eProg * 7.0)
        ) * (15.0 + 26.0 * buoy);

        w.xy += (adv * (0.65 + 0.95 * buoy) + breeze * (0.42 + 0.85 * buoy) + flutter) * env + edgeBreak * 0.36;

        // 3D depth-of-field sky canopy: blossoms float freely across near, mid, and far air layers!
        float zLift = 38.0 + 175.0 * buoy + (buoy > 0.72 ? 210.0 * (buoy - 0.72) / 0.28 : 0.0);
        w.z += (zLift + 32.0 * sin(wt * 2.2 + h1 * 6.28)) * pow(max(0.0, flight), 0.82);
      }

      // Ceremonial opening crystal-mist fade-in (top-left crown -> bottom-right skirt with delicate organic sparkle)
      float iDelay = clamp((1.0 - aM.z) * 0.44 + h2 * 0.56, 0.0, 1.0);
      float iRaw = clamp((uIntro - iDelay * 0.46) / 0.54, 0.0, 1.0);
      float iT = iRaw * iRaw * (3.0 - 2.0 * iRaw);
      w.z += (1.0 - iT) * 18.0 * (1.0 - t);

      // Gentle living relief breath while standing as the Shanghai Doll
      w.z += (1.0 - t) * 1.15 * sin(uTime * 1.45 + aS.y * 0.024 + aM.w);

      // Pure single-hex non-overlapping Doll dots -> airy varied-depth blossoms -> spotless architectural estuary stipple
      float dollR = aS.w * mix(1.0, 1.14, uDark);
      float estR = mix(0.24, aP.z, 0.66) * 0.94;
      float r = mix(dollR, estR, t) * uS;
      r *= mix(0.28, 1.0, iT);
      float flightScale = mix(0.72, 1.65, pow(buoy, 1.45));
      r *= mix(1.0, flightScale, flight);

      float e = 0.0;
      if (uMode < 0.5) {
        if (k > 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
      } else {
        e = k * k * (3.0 - 2.0 * k);
        float target = min(max(r * uGrow, 0.30 * uS), 0.62 * uS);
        r = mix(r, target, e);
        float lift = uLift * uS * k + 0.10 * uS * k * sin(uTime * 1.7 + aM.w);
        if (uMode < 1.5) w.z += lift;
        else { w.xy += vec2(0.42, -0.52) * lift; r *= 1.0 + 0.3 * k; }
      }

      float qScale = mix(1.2, 2.25, flight * (0.35 + 0.65 * buoy));
      vC = aC * qScale;
      vKind = aP.w; vK = k; vT = t; vDCol = aM.y; vShade = aM.x;
      vFlight = flight; vLayer = buoy; vPhase = aM.w + h1 * 6.283; vIntroA = iT;
      float fDist = distance(aP.xy, uFocus.xy);
      float fOut = smoothstep(uFocus.z * 0.42, uFocus.z * 1.65, fDist);
      vDim = mix(1.0, 0.36, fOut * uFocus.w * t);

      // Delicate tumbling petal silhouette while drifting through the air
      vec2 shapedC = vC;
      if (flight > 0.01 && uMode < 1.5) {
        float pAng = uTime * (1.8 + 1.4 * h2) + vPhase * 3.0 + t * 6.0;
        vec2 pr = rot2(shapedC, pAng);
        float tumble = 0.52 + 0.36 * abs(sin(uTime * 2.5 + h1 * 18.0 + t * 7.0));
        pr.y *= mix(1.0, tumble, flight);
        shapedC = rot2(pr, -pAng);
      }

      vec3 flatOff = vec3(shapedC * r, 0.0);
      vec3 billOff = (uCamRight * shapedC.x + uCamUp * shapedC.y) * r;
      float billAmt = (uMode > 1.5) ? 0.0 : clamp(max(e, max(1.0 - t, flight)), 0.0, 1.0);
      vec3 off = mix(flatOff, billOff, billAmt);
      gl_Position = uVP * vec4(w + off, 1.0);
    }`;

  const DOT_FS = `#version 300 es
    precision highp float;
    in vec2 vC; in float vKind; in float vK; in float vT; in float vDCol; in float vShade;
    in float vFlight; in float vLayer; in float vPhase; in float vIntroA; in float vDim;
    uniform vec3 uInk; uniform vec3 uSea; uniform vec3 uCrimson; uniform vec3 uGold;
    uniform float uTime; uniform float uMode; uniform float uAlpha; uniform float uDark;
    out vec4 o;
    void main(){
      float d = length(vC);
      if (uMode > 1.5) {
        float a = (1.0 - smoothstep(0.2, 1.2, d)) * 0.20 * vK * vIntroA;
        o = vec4(vec3(0.10, 0.08, 0.06) * a, a); return;
      }
      float aa = max(fwidth(d), 1e-4);
      float core = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, d);

      // Soft luminous backlit aura halo around drifting blossoms (vanishes cleanly at t=0 and t=1!)
      float aura = exp(-d * d * 1.9) * 0.42 * vFlight * (0.35 + 0.65 * vLayer);
      float a = clamp(core + aura, 0.0, 1.0) * uAlpha * vIntroA * vDim;
      // Airy depth-of-field translucency on high-soaring petals
      a *= mix(1.0, 0.56 + 0.40 * (1.0 - vLayer), vFlight * 0.85);
      if (a <= 0.002) discard;

      vec3 estC = mix(uInk, uSea, vKind);
      // Vibrant SCTA Tri-Primaries stay luminous throughout flight, cooling into ink-stone as they land!
      vec3 dollBase = vDCol > 1.5 ? uSea : (vDCol > 0.5 ? uGold : uCrimson);
      float darkShade = mix(vShade, vShade * 1.38 + 0.22, uDark);
      vec3 dollC = clamp(dollBase * mix(darkShade, mix(1.08, 1.24, uDark), vFlight), 0.0, 1.0);
      vec3 c = mix(dollC, estC, smoothstep(0.66, 0.97, vT));

      // Sunlit petal glint & warm golden-ivory aura shimmer while tumbling in the breeze
      float twinkle = pow(0.5 + 0.5 * sin(uTime * 4.8 + vPhase * 5.0), 3.0) * vFlight;
      vec3 sunGlow = mix(vec3(1.0, 0.94, 0.78), vec3(1.0, 0.86, 0.64), vLayer);
      c = mix(c, sunGlow, clamp(twinkle * 0.58 + (1.0 - core) * 0.45 * vFlight, 0.0, 0.82));

      // 3D sphere shading on standing Doll & lens pearls
      vec3 n = vec3(vC, sqrt(max(0.0, 1.0 - min(d*d, 1.0))));
      float hl = pow(max(0.0, dot(n, normalize(vec3(-0.5, 0.55, 0.68)))), 8.0);
      float reliefPop = max(vK, (1.0 - vT) * 0.30);
      c = mix(c, c * 0.74, (1.0 - n.z) * 0.44 * reliefPop);
      c = mix(c, vec3(1.0, 0.98, 0.94), hl * (0.55 * vK + 0.16 * (1.0 - vT)));
      o = vec4(c * a, a);
    }`;

  const MARK_VS = `#version 300 es
    precision highp float;
    layout(location=0) in vec2 aC;
    layout(location=1) in vec4 aM;  // x y kind size
    layout(location=2) in vec4 aT;  // tOn tOff height emphasis
    uniform mat4 uVP; uniform float uTime; uniform vec3 uCamRight; uniform vec3 uCamUp; uniform float uReveal;
    ${LENS_GLSL}
    out vec2 vC; out float vKind; out float vOn; out float vK; out float vEm; out float vRev;
    float ease(float t){ t = clamp(t,0.0,1.0); return 1.0 - pow(1.0 - t, 3.0); }
    void main(){
      if (uReveal <= 0.001) { gl_Position = vec4(2.0,2.0,2.0,1.0); return; }
      float on = ease((uTime - aT.x) / 0.5) * (1.0 - ease((uTime - aT.y) / 0.6));
      if (aT.x < 0.0) on = 0.0;
      float k = lensK(aM.xy);
      float r = aM.w * uS * (1.0 + 0.35 * on + 0.45 * k) * (0.45 + 0.55 * uReveal);
      float z = 0.0;
      vec3 off = vec3(aC.x * 1.25, aC.y * 1.25, 0.0);
      if (aM.z > 1.5) {            // pin head: true camera-facing lacquered sphere!
        z = aT.z * on; r *= 0.35 + 0.65 * on;
        if (on <= 0.001) { gl_Position = vec4(2.0,2.0,2.0,1.0); return; }
        off = uCamRight * (aC.x * 1.25) + uCamUp * (aC.y * 1.25);
      } else {
        z = 1.2 * uS * k;
      }
      vC = aC * 1.25; vKind = aM.z; vOn = on; vK = k; vEm = aT.w; vRev = uReveal;
      gl_Position = uVP * vec4(vec3(aM.xy, z) + off * r, 1.0);
    }`;

  const MARK_FS = `#version 300 es
    precision highp float;
    in vec2 vC; in float vKind; in float vOn; in float vK; in float vEm; in float vRev;
    uniform vec3 uInk; uniform vec3 uGold; uniform vec3 uCrimson; uniform vec3 uStone;
    out vec4 o;
    void main(){
      float d = length(vC); float aa = max(fwidth(d), 1e-4);
      float a = (1.0 - smoothstep(1.0 - aa, 1.0 + aa, d)) * vRev;
      vec3 c;
      if (vKind < 0.5) {            // campus: gold disc, ink ring, crimson ring when active
        float ring = smoothstep(0.62 - aa, 0.62 + aa, d);
        vec3 rc = mix(uInk, uCrimson, max(vOn, vEm));
        c = mix(uGold, rc, ring);
      } else if (vKind < 1.5) {     // venue on the ground
        c = uCrimson;
        a *= 0.85;
      } else {                      // pin head: a lacquered sphere
        vec3 n = vec3(vC, sqrt(max(0.0, 1.0 - d*d)));
        float l = max(0.0, dot(n, normalize(vec3(-0.5, 0.6, 0.62))));
        c = uCrimson * (0.55 + 0.6 * l) + vec3(1.0) * pow(l, 24.0) * 0.6;
      }
      o = vec4(c * a, a);
    }`;

  const ARC_VS = `#version 300 es
    precision highp float;
    layout(location=0) in vec2 aSeg;   // s, side
    layout(location=1) in vec4 aAB;    // ax ay bx by
    layout(location=2) in vec4 aZ;     // z0 z1 h widthPx
    layout(location=3) in vec4 aT;     // t0 dur tailStart colour
    uniform mat4 uVP; uniform vec2 uView; uniform float uTime; uniform float uDpr;
    out float vS; out float vSide; out float vHead; out float vTail; out float vCol;
    vec3 P(float s){
      vec3 A = vec3(aAB.xy, aZ.x), B = vec3(aAB.zw, aZ.y);
      vec2 dd = B.xy - A.xy; vec2 side = vec2(-dd.y, dd.x) * 0.10;
      vec3 C1 = mix(A, B, 0.22) + vec3(side, aZ.z);
      vec3 C2 = mix(A, B, 0.78) + vec3(side, aZ.z);
      float u = 1.0 - s;
      return u*u*u*A + 3.0*u*u*s*C1 + 3.0*u*s*s*C2 + s*s*s*B;
    }
    float ease(float t){ t = clamp(t,0.0,1.0); return t < 0.5 ? 4.0*t*t*t : 1.0 - pow(-2.0*t + 2.0, 3.0)/2.0; }
    void main(){
      float s = aSeg.x;
      vec4 c0 = uVP * vec4(P(s), 1.0);
      vec4 ca = uVP * vec4(P(max(s - 0.01, 0.0)), 1.0);
      vec4 cb = uVP * vec4(P(min(s + 0.01, 1.0)), 1.0);
      vec2 sa = ca.xy / ca.w * uView, sb = cb.xy / cb.w * uView;
      vec2 dir = normalize(sb - sa + vec2(1e-6, 0.0));
      vec2 nrm = vec2(-dir.y, dir.x);
      float w = (aZ.w * 0.5 + 0.6) * uDpr;
      c0.xy += nrm * aSeg.y * w / uView * c0.w;
      gl_Position = c0;
      vS = s; vSide = aSeg.y;
      vHead = ease((uTime - aT.x) / aT.y);
      vTail = ease((uTime - aT.z) / aT.y);
      vCol = aT.w;
    }`;

  const ARC_FS = `#version 300 es
    precision highp float;
    in float vS; in float vSide; in float vHead; in float vTail; in float vCol;
    uniform vec3 uCrimson; uniform vec3 uGold; uniform vec3 uInk; uniform vec3 uSea;
    out vec4 o;
    void main(){
      if (vHead <= 0.0 || vTail >= 1.0) discard;
      float a = smoothstep(vTail, vTail + 0.015, vS) * (1.0 - smoothstep(vHead - 0.004, vHead, vS));
      float edge = 1.0 - smoothstep(0.45, 1.0, abs(vSide));
      a *= edge;
      bool isStem = (vCol > 0.5 && vCol < 1.5);
      bool isAmbient = (vCol > 2.5);
      // Unified SCTA Brick Crimson ribbons tipped with Plane-Tree Gold traveling comet sparks
      vec3 c = isStem ? uInk : uCrimson;
      float spark = vHead < 1.0 ? smoothstep(vHead - (isAmbient ? 0.24 : 0.14), vHead, vS) : 0.0;
      c = mix(c, uGold, spark * (isStem ? 0.0 : 0.95));
      float alphaScale = isStem ? 0.72 : (isAmbient ? 0.50 : 0.88);
      a *= alphaScale;
      o = vec4(c * a, a);
    }`;

  function compile(gl, vs, fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
      gl.deleteShader(s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); u[info.name] = gl.getUniformLocation(p, info.name); }
    return { p, u };
  }

  function ease3(t) { t = Math.min(Math.max(t, 0), 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  // ---------- mount ----------
  async function mount(container, opts = {}) {
    const base = opts.base || '';
    const wantDoll = opts.doll !== false;
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { antialias: true, premultipliedAlpha: true, alpha: false });
    if (!gl) throw new Error('WebGL2 unavailable');
    const load = async (file, type) => {
      const response = await fetch(base + file, { signal: opts.signal });
      if (!response.ok) throw new Error('Unable to load estuary ' + file);
      return response[type]();
    };
    try {
      const [meta, bin, dollBin] = await Promise.all([
        load('field.json', 'json'),
        load('field.bin', 'arrayBuffer'),
        wantDoll ? load('doll.bin', 'arrayBuffer').catch(() => null) : null,
      ]);
      if (opts.signal?.aborted) throw new Error('Estuary mount aborted');
      if (!bin.byteLength || bin.byteLength % 8 || !Array.isArray(meta.campuses)) {
        throw new Error('Invalid estuary assets');
      }
      return setup(container, opts, canvas, gl, meta, bin, dollBin);
    } catch (error) {
      canvas.remove();
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      throw error;
    }
  }

  function setup(container, opts, canvas, gl, meta, bin, dollBin) {
    const S = meta.meta.spacing;
    const crop = opts.bbox || meta.meta.crop;
    const CX = (crop[0] + crop[2]) / 2, CY = (crop[1] + crop[3]) / 2;
    const W = (x, y) => [x - CX, -(y - CY)];

    // dots: 12 floats per dot [ex, ey, er, ekind, sx, sy, sz, sr, shade, dcol, delay, phase]
    const dv = new DataView(bin), N = bin.byteLength / 8;
    const hasDoll = Boolean(dollBin && dollBin.byteLength === N * 8);
    const ddv = hasDoll ? new DataView(dollBin) : null;
    const STRIDE = 12;
    const dots = new Float32Array(N * STRIDE);
    for (let i = 0; i < N; i++) {
      const o = i * 8;
      const [ex, ey] = W(dv.getInt16(o, true) / 10, dv.getInt16(o + 2, true) / 10);
      const er = dv.getUint8(o + 5) / 255;
      const ekind = dv.getUint8(o + 4);
      const phase = ((ex * 12.9898 + ey * 78.233) % 6.283);
      let sx = ex, sy = ey, sz = 0, sr = er, shade = 1, dcol = 0, delay = 0;
      if (ddv) {
        sx = ddv.getInt16(o, true) / 10;
        sy = ddv.getInt16(o + 2, true) / 10;
        sz = (ddv.getUint8(o + 4) / 255) * 68.0;
        sr = ddv.getUint8(o + 5) / 255;
        shade = 0.55 + (ddv.getUint8(o + 6) / 255) * 0.65;
        const pack = ddv.getUint8(o + 7);
        dcol = pack & 3;
        delay = (pack >> 2) / 63.0;
      }
      dots.set([ex, ey, er, ekind, sx, sy, sz, sr, shade, dcol, delay, phase], i * STRIDE);
    }
    // spatial hashes for lens selection (Estuary + Doll)
    const CELL = S * 3, grid = new Map(), dollGrid = new Map();
    for (let i = 0; i < N; i++) {
      const key = Math.floor(dots[i * STRIDE] / CELL) + ',' + Math.floor(dots[i * STRIDE + 1] / CELL);
      (grid.get(key) || grid.set(key, []).get(key)).push(i);
      if (hasDoll) {
        const dk = Math.floor(dots[i * STRIDE + 4] / CELL) + ',' + Math.floor(dots[i * STRIDE + 5] / CELL);
        (dollGrid.get(dk) || dollGrid.set(dk, []).get(dk)).push(i);
      }
    }

    const campuses = meta.campuses.map(c => ({ ...c, w: W(c.x, c.y) }));
    const cById = Object.fromEntries(campuses.map(c => [c.id, c]));
    const events = meta.events.map(e => ({ ...e, w: W(e.x, e.y) }));
    const venueKey = e => e.w[0].toFixed(1) + ',' + e.w[1].toFixed(1);

    // canvas
    canvas.className = 'ef-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    container.appendChild(canvas);

    const pDot = compile(gl, DOT_VS, DOT_FS);
    const pMark = compile(gl, MARK_VS, MARK_FS);
    const pArc = compile(gl, ARC_VS, ARC_FS);

    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    function vao(instBuf, layout, perVertex = quad, perVertexSize = 2) {
      const v = gl.createVertexArray(); gl.bindVertexArray(v);
      gl.bindBuffer(gl.ARRAY_BUFFER, perVertex);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, perVertexSize, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
      const stride = layout.reduce((a, b) => a + b, 0) * 4; let off = 0;
      layout.forEach((n, i) => {
        gl.enableVertexAttribArray(i + 1);
        gl.vertexAttribPointer(i + 1, n, gl.FLOAT, false, stride, off);
        gl.vertexAttribDivisor(i + 1, 1); off += n * 4;
      });
      gl.bindVertexArray(null); return v;
    }

    const dotBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, dotBuf); gl.bufferData(gl.ARRAY_BUFFER, dots, gl.STATIC_DRAW);
    const dotVao = vao(dotBuf, [4, 4, 4]);
    const lensBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, lensBuf); gl.bufferData(gl.ARRAY_BUFFER, 4096 * STRIDE * 4, gl.DYNAMIC_DRAW);
    const lensVao = vao(lensBuf, [4, 4, 4]);

    // markers: campuses, venues, pin heads
    const venueList = [...new Map(events.map(e => [venueKey(e), e])).values()];
    const MK = 8, markCount = campuses.length + venueList.length + 64;
    const marks = new Float32Array(markCount * MK);
    const markBuf = gl.createBuffer();
    const markVao = vao(markBuf, [4, 4]);
    let nMarks = 0;
    const campusIndex = {};
    function writeMark(i, x, y, kind, size, tOn, tOff, h, em) { marks.set([x, y, kind, size, tOn, tOff, h, em], i * MK); }
    campuses.forEach(c => { campusIndex[c.id] = nMarks; writeMark(nMarks++, c.w[0], c.w[1], 0, 0.52, -1, 0, 0, 0); });
    const pinBase = nMarks;
    let pinCursor = 0;
    function uploadMarks() { gl.bindBuffer(gl.ARRAY_BUFFER, markBuf); gl.bufferData(gl.ARRAY_BUFFER, marks, gl.DYNAMIC_DRAW); }
    uploadMarks();

    // arcs
    const SEG = 72;
    const segData = new Float32Array((SEG + 1) * 4);
    for (let i = 0; i <= SEG; i++) segData.set([i / SEG, -1, i / SEG, 1], i * 4);
    const segBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, segBuf); gl.bufferData(gl.ARRAY_BUFFER, segData, gl.STATIC_DRAW);
    const arcBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, arcBuf); gl.bufferData(gl.ARRAY_BUFFER, 512 * 48, gl.DYNAMIC_DRAW);
    const arcVao = vao(arcBuf, [4, 4, 4], segBuf, 2);
    let arcs = []; // {data:Float32Array(12), end}

    // ---------- camera & Doll->Estuary morph choreography ----------
    const targetTilt = (opts.tilt ?? 55) * Math.PI / 180;
    const orbitEnabled = opts.orbit !== false;
    const dollFov = 20 * Math.PI / 180;
    const estFov = (opts.estFov ?? 34) * Math.PI / 180;
    let curTilt = targetTilt, curYaw = 0, fitD = 1000, fitDDoll = 1000, curAsp = 1;
    let camRight = [1, 0, 0], camUp = [0, 1, 0];
    let VP, IVP, view = [1, 1], dpr = 1, cssW = 1, cssH = 1;
    const focus = opts.focus || [0, 0];
    let focusBlend = 0, focusTargetBlend = 0;
    let focusCur = [focus[0], focus[1]], focusGoal = [focus[0], focus[1]];
    let activeActAnchor = null;
    let activeSchoolAnchor = null;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const introEnabled = hasDoll && Boolean(opts.intro) && !reduce;
    let morph = introEnabled ? 0 : 1;
    let morphDir = 1;
    let morphFrom = morph, morphTarget = morph, morphStart = 0, morphDur = opts.morphDur ?? 4.1;
    let morphActive = false;
    let introDur = opts.introDur ?? 1.45;
    let introP = introEnabled ? 0 : 1;
    let autoMorphAt = introEnabled ? (opts.holdDoll ?? 3.1) : -1;
    let turnStart = 0;
    let lastNotifiedState = '';

    function notifyMorph() {
      const st = morph < 0.01 ? 'doll' : (morph > 0.99 ? 'estuary' : 'morphing');
      if (st !== lastNotifiedState) {
        lastNotifiedState = st;
        opts.onMorph && opts.onMorph(st, morph);
      }
    }

    function cameraFromEye(D, asp, eye, up, fovRad = estFov, shOverride = null, txOverride = focus[0], tyOverride = focus[1]) {
      const sh = shOverride || (opts.shift && opts.shift()) || [0, 0];
      const T = new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, sh[0],sh[1],0,1]);
      return M.mul(T, M.mul(M.persp(fovRad, asp, D * 0.08, D * 6), M.look(eye, [txOverride, tyOverride, 0], up)));
    }
    function heliPose(D, tlt, az, txOverride = focus[0], tyOverride = focus[1]) {
      // True Z-up helicopter on a constant-altitude circle around Shanghai center (XY = solid ground, +Z = sky!)
      // az < 0 = Southwest looking NE toward center; az = 0 = due South; az > 0 = Southeast looking NW toward center
      const R = D * Math.sin(tlt); // horizontal ground distance from center (tlt = angle from vertical, e.g. 54 deg)
      const H = D * Math.cos(tlt); // constant helicopter altitude above solid earth
      return [txOverride + R * Math.sin(az), tyOverride - R * Math.cos(az), H];
    }
    function dollPose(D, pitch, yaw) {
      const tx = focus[0], ty = focus[1];
      const cp = Math.cos(pitch), sp = Math.sin(pitch);
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      return [tx + D * sy * cp, ty - D * sp, D * cy * cp];
    }
    function updateCameraForMorph() {
      const e = ease3(morph);
      const fb = focusBlend * e;
      // 1. Standing Shanghai Doll subtle 3D gallery turn (up = +Y)
      const turnDur = Math.max(3.5, (opts.holdDoll ?? 2.65) + 0.95);
      const tu = Math.min(1, Math.max(0, (clock - turnStart) / turnDur));
      const te = 1 - Math.pow(1 - tu, 2.8);
      const poiseYaw = tu >= 1 ? Math.sin((clock - turnStart - turnDur) * 0.28) * 2.2 : 0;
      const poisePitch = tu >= 1 ? Math.cos((clock - turnStart - turnDur) * 0.22) * 1.2 : 0;
      const dollYawRad = ((16.0 + (-6.0 - 16.0) * te) + poiseYaw) * Math.PI / 180;
      const dollPitchRad = ((9.0 + (-3.0 - 9.0) * te) + poisePitch) * Math.PI / 180;

      // 2. Solid-earth Z-up helicopter tracking orbit from Southwest (-18°) -> South (0°) -> Southeast (+18°)
      // Gently settles and zooms in ~1.47x toward the selected school when School Focus is active!
      const orbOn = orbitEnabled && !reduce;
      const estAzRad = orbOn ? Math.sin(clock * 0.032 - 0.85) * 18.0 * (1 - 0.68 * fb) * Math.PI / 180 : 0;
      const tx = focus[0] + (focusCur[0] - focus[0]) * fb * 0.78;
      const ty = focus[1] + (focusCur[1] - focus[1]) * fb * 0.78;
      const estD = fitD * (1 - 0.32 * fb);

      const eyeD = dollPose(fitDDoll, dollPitchRad, dollYawRad);
      const eyeH = heliPose(estD, targetTilt, estAzRad, tx, ty);
      const eye = hasDoll
        ? [eyeD[0] + (eyeH[0] - eyeD[0]) * e, eyeD[1] + (eyeH[1] - eyeD[1]) * e, eyeD[2] + (eyeH[2] - eyeD[2]) * e]
        : eyeH;

      // Blend world up smoothly: Doll uses [0,1,0] (+Y), Helicopter uses true gravity [0,0,1] (+Z)!
      let ux = 0, uy = hasDoll ? (1 - e) : 0, uz = hasDoll ? e : 1;
      const ul = Math.hypot(ux, uy, uz) || 1;
      const up = [ux / ul, uy / ul, uz / ul];

      // Exact orthonormal camera right & up basis from (eye -> target, up)
      const lookX = hasDoll ? (focus[0] + (tx - focus[0]) * e) : tx;
      const lookY = hasDoll ? (focus[1] + (ty - focus[1]) * e) : ty;
      let fx = lookX - eye[0], fy = lookY - eye[1], fz = -eye[2];
      const fl = Math.hypot(fx, fy, fz) || 1;
      fx /= fl; fy /= fl; fz /= fl;
      let rx = fy * up[2] - fz * up[1], ry = fz * up[0] - fx * up[2], rz = fx * up[1] - fy * up[0];
      const rl = Math.hypot(rx, ry, rz) || 1;
      rx /= rl; ry /= rl; rz /= rl;
      camRight = [rx, ry, rz];
      camUp = [ry * fz - rz * fy, rz * fx - rx * fz, rx * fy - ry * fx];

      const curD = hasDoll ? (fitDDoll + (estD - fitDDoll) * e) : estD;
      const curFov = hasDoll ? (dollFov + (estFov - dollFov) * e) : estFov;
      const shE = (opts.shift && opts.shift()) || [0, 0];
      const shD = (opts.dollShift && opts.dollShift()) || shE;
      const curSh = hasDoll ? [shD[0] + (shE[0] - shD[0]) * e, shD[1] + (shE[1] - shD[1]) * e] : shE;
      VP = cameraFromEye(curD, curAsp, eye, up, curFov, curSh, lookX, lookY);
      IVP = M.inv(VP);
      pxPerUnit = Math.abs(project(S, 0, 0)[0] - project(0, 0, 0)[0]);
    }
    function fit() {
      if (lost || disposed) return;
      const r = container.getBoundingClientRect();
      cssW = Math.max(1, r.width); cssH = Math.max(1, r.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
      canvas.style.width = cssW + 'px'; canvas.style.height = cssH + 'px';
      view = [canvas.width / 2, canvas.height / 2];
      curAsp = cssW / cssH;
      const hw = (crop[2] - crop[0]) / 2, hh = (crop[3] - crop[1]) / 2;
      const corners = [[-hw, -hh], [hw, -hh], [-hw, hh], [hw, hh]];
      const margin = opts.margin ?? 0.96;
      const shE = (opts.shift && opts.shift()) || [0, 0];
      const shD = (opts.dollShift && opts.dollShift()) || shE;
      let lo = 50, hi = 20000;
      for (let it = 0; it < 40; it++) {
        const D = (lo + hi) / 2, m = cameraFromEye(D, curAsp, heliPose(D, targetTilt, 0), [0, 0, 1], estFov, shE);
        const ok = corners.every(([x, y]) => { const p = M.xf(m, x, y, 0); return Math.abs(p[0]) <= margin && Math.abs(p[1]) <= margin; });
        if (ok) hi = D; else lo = D;
      }
      fitD = hi * (opts.zoom ? 1 / opts.zoom : 1);
      // Separate clean framing distance for the upright Shanghai Doll (20° portrait lens, monumental & proud!)
      const dCorners = [[-hw * 0.62, -hh * 0.86], [hw * 0.62, -hh * 0.86], [-hw * 0.62, hh * 0.86], [hw * 0.62, hh * 0.86]];
      let dlo = 50, dhi = 20000;
      for (let it = 0; it < 40; it++) {
        const D = (dlo + dhi) / 2, m = cameraFromEye(D, curAsp, dollPose(D, 0.14, 0), [0, 1, 0], dollFov, shD);
        const ok = dCorners.every(([x, y]) => { const p = M.xf(m, x, y, 0); return Math.abs(p[0]) <= 0.84 && p[1] <= 0.80 && p[1] >= -0.84; });
        if (ok) dhi = D; else dlo = D;
      }
      fitDDoll = dhi;
      gl.viewport(0, 0, canvas.width, canvas.height);
      updateCameraForMorph();
      if (opts.onLayout) opts.onLayout(api);
      kick();
    }
    let pxPerUnit = 1;
    function project(x, y, z = 0) {
      const p = M.xf(VP, x, y, z);
      return [(p[0] + 1) / 2 * cssW, (1 - p[1]) / 2 * cssH];
    }
    function unproject(sx, sy) {
      const nx = sx / cssW * 2 - 1, ny = 1 - sy / cssH * 2;
      const a = M.xf(IVP, nx, ny, -1), b = M.xf(IVP, nx, ny, 1);
      const t = a[2] / (a[2] - b[2]);
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    }

    // ---------- lens state ----------
    const lens = { x: 0, y: 0, tx: 0, ty: 0, s: 0, ts: 0, has: false };
    const LR = opts.radius ?? 2.9;
    let hover = null;
    function pointer(e) {
      const r = canvas.getBoundingClientRect();
      const sx = e.clientX - r.left, sy = e.clientY - r.top;
      const [wx, wy] = unproject(sx, sy);
      if (!lens.has || lens.s < 0.02) { lens.x = wx; lens.y = wy; }
      lens.tx = wx; lens.ty = wy; lens.ts = 1; lens.has = true;
      // nearest campus in screen space (only when settled on Estuary)
      let best = null, bd = Math.max(12, pxPerUnit * 1.6);
      if (morph > 0.95) {
        for (const c of campuses) {
          const p = project(c.w[0], c.w[1], 0);
          const d = Math.hypot(p[0] - sx, p[1] - sy);
          if (d < bd) { bd = d; best = c; }
        }
      }
      if (best !== hover) { hover = best; opts.onHover && opts.onHover(best, best && project(best.w[0], best.w[1], 0)); }
      canvas.style.cursor = 'pointer';
      kick();
    }
    function leave() { lens.ts = 0; if (hover) { hover = null; opts.onHover && opts.onHover(null); } kick(); }
    canvas.addEventListener('pointermove', pointer);
    canvas.addEventListener('pointerdown', e => { pointer(e); });
    canvas.addEventListener('pointerleave', leave);
    canvas.addEventListener('pointercancel', leave);
    canvas.addEventListener('click', (e) => {
      pointer(e);
      if (morphActive) {
        toggleMorph();
        return;
      }
      if (morph < 0.5) {
        morphTo(1);
        return;
      }
      if (hover) {
        showSchool(hover.school, hover.id);
      } else if (mode === 'school') {
        resumeStory();
      } else {
        toggleMorph();
      }
    });
    canvas.style.touchAction = 'pan-y';

    // ---------- narrative ----------
    const featuredSingles = new Set(['lingang-th03', '第五届东方南堂界遇', 'jiyouying-vi', '华理-touhouparty02-虹彩月梨时', 'live-东方光华语-05']);
    const acts = events.filter(e => e.from.length >= 2 || featuredSingles.has(e.id));
    let actIdx = -1, nextAt = introEnabled ? Infinity : 0, nextAmbientAt = introEnabled ? Infinity : 0.25, mode = 'story', storyPaused = false;
    let clock = 0;

    function hashStr(s) {
      let h = 2166136261 >>> 0;
      for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
      return h >>> 0;
    }

    // Pick geographically diverse Shanghai campuses sending visiting attendees to an event
    function pickVisitors(e, count) {
      const hostSet = new Set(e.schools || []);
      const cands = [];
      const seenSchool = new Set();
      const seed = hashStr(e.id || e.title || 'scta');
      for (let i = 0; i < campuses.length; i++) {
        const c = campuses[(i + (seed % campuses.length)) % campuses.length];
        if (hostSet.has(c.school) || seenSchool.has(c.school)) continue;
        const d = Math.hypot(c.w[0] - e.w[0], c.w[1] - e.w[1]);
        if (d < 12) continue;
        seenSchool.add(c.school);
        const ang = Math.atan2(c.w[1] - e.w[1], c.w[0] - e.w[0]);
        cands.push({ c, d, ang });
      }
      // Spread across angular sectors around the venue so convergence looks city-wide
      cands.sort((a, b) => a.ang - b.ang);
      const picked = [];
      if (!cands.length) return picked;
      const step = cands.length / Math.min(count, cands.length);
      for (let k = 0; k < Math.min(count, cands.length); k++) {
        picked.push(cands[Math.floor(k * step)].c);
      }
      return picked.sort((a, b) => Math.hypot(b.w[0] - e.w[0], b.w[1] - e.w[1]) - Math.hypot(a.w[0] - e.w[0], a.w[1] - e.w[1]));
    }

    function addArc(a, b, t0, tail, colour = 0, h, z0 = 0, z1 = 0, width = 1.6) {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const H = h ?? Math.min(170, 10 + L * 0.42);
      const dur = 1.05 + L / 420;
      arcs.push({ d: new Float32Array([a[0], a[1], b[0], b[1], z0, z1, H, width, t0, dur, tail, colour]), end: tail + dur + 0.1 });
      return t0 + dur;
    }
    function raisePin(w, t0, tOff, height) {
      const i = pinBase + (pinCursor++ % 64);
      writeMark(i, w[0], w[1], 2, 0.80, t0, tOff, height, 0);
      nMarks = Math.max(nMarks, i + 1);
    }
    function lightCampus(id, t0, tOff) {
      const i = campusIndex[id]; if (i == null) return;
      marks[i * MK + 4] = t0; marks[i * MK + 5] = tOff;
    }
    function clearLights(t) {
      for (const c of campuses) { const i = campusIndex[c.id]; if (marks[i * MK + 4] >= 0 && marks[i * MK + 5] > t) marks[i * MK + 5] = t; }
    }

    // Living city pulse: random point-to-point campus exchange arcs across Shanghai
    function spawnAmbient() {
      if (campuses.length < 2 || arcs.length > 52) return;
      let a, b, L = 0;
      for (let tries = 0; tries < 10; tries++) {
        a = campuses[Math.floor(Math.random() * campuses.length)];
        b = campuses[Math.floor(Math.random() * campuses.length)];
        if (a.school === b.school) continue;
        L = Math.hypot(b.w[0] - a.w[0], b.w[1] - a.w[1]);
        if (L > 18) break;
      }
      if (!a || !b || L <= 18) return;
      const t0 = clock + 0.02;
      const H = Math.min(130, 14 + L * 0.36);
      const tail = t0 + 0.48; // gliding comet-like ribbon across the estuary
      addArc(a.w, b.w, t0, tail, 3, H, 0, 0, 1.05);
      // Gently pulse origin/destination only if not currently lit by an active event
      const ia = campusIndex[a.id], ib = campusIndex[b.id];
      if (ia != null && marks[ia * MK + 5] < t0) { marks[ia * MK + 4] = t0; marks[ia * MK + 5] = t0 + 1.1; uploadMarks(); }
      if (ib != null && marks[ib * MK + 5] < t0) { marks[ib * MK + 4] = t0 + 0.85; marks[ib * MK + 5] = t0 + 2.0; uploadMarks(); }
    }

    function playEvent(e, t, hold = 4.6) {
      const tail = t + hold;
      const from = e.from.map(id => cById[id]).filter(Boolean).sort((a, b) =>
        Math.hypot(b.w[0] - e.w[0], b.w[1] - e.w[1]) - Math.hypot(a.w[0] - e.w[0], a.w[1] - e.w[1]));
      const isMany = from.length > 12;
      const arcW = isMany ? 1.15 : 1.75;
      let firstArrive = Infinity;

      // 1. Official hosts / co-organizers (Brick Crimson)
      if (from.length) {
        from.forEach((c, i) => {
          const t0 = t + i * (isMany ? 0.05 : 0.14);
          const col = (isMany && i % 3 === 0) ? 2 : 0;
          const arrive = addArc(c.w, e.w, t0, tail + i * 0.02, col, undefined, 0, 0, arcW);
          firstArrive = Math.min(firstArrive, arrive);
          lightCampus(c.id, t0, tail + 1.2);
        });
      } else {
        // Single-campus host: illuminate host campus strongly + launch crimson origin arc if off-campus venue
        const hostCampus = campuses.find(c => (e.schools || []).includes(c.school));
        if (hostCampus) {
          lightCampus(hostCampus.id, t, tail + 1.4);
          const dHost = Math.hypot(hostCampus.w[0] - e.w[0], hostCampus.w[1] - e.w[1]);
          if (dHost > 5) {
            const arrive = addArc(hostCampus.w, e.w, t, tail + 0.1, 0, undefined, 0, 0, 1.85);
            firstArrive = Math.min(firstArrive, arrive);
          }
        }
      }

      // 2. City-wide visiting Touhou attendees converging from other Shanghai campuses (Yangtze Sky Blue)
      if (!isMany) {
        const visitorCount = from.length === 0 ? 9 : Math.max(4, 9 - from.length);
        const visitors = pickVisitors(e, visitorCount);
        visitors.forEach((c, i) => {
          const t0 = t + 0.12 + i * 0.11;
          const arrive = addArc(c.w, e.w, t0, tail + 0.06 * i, 2, undefined, 0, 0, 1.22);
          firstArrive = Math.min(firstArrive, arrive);
          lightCampus(c.id, t0, tail + 0.9);
        });
      }

      const pinH = 7.4 * S;
      const arriveBase = isFinite(firstArrive) ? Math.min(firstArrive, t + 0.95) : t + 0.45;
      addArc(e.w, e.w, arriveBase - 0.50, tail + 0.6, 1, 0, 0, pinH, 1.15);
      raisePin(e.w, arriveBase - 0.04, tail + 1.6, pinH);
      activeActAnchor = { w: e.w, pinH, start: t, pinAt: arriveBase - 0.04, end: tail + 1.1, id: e.id };
      uploadMarks();
      return tail + 1.8;
    }

    function focusEvent(eventId) {
      const e = events.find(x => x.id === eventId);
      if (!e) return;
      if (hasDoll && morph < 0.95) morphTo(1, 1.45);
      mode = 'event';
      const t = clock + 0.02;
      clearLights(t);
      arcs.forEach(a => { if (a.d[10] > t) a.d[10] = t; a.end = Math.min(a.end, t + 2.2); });
      for (let i = pinBase; i < pinBase + 64; i++) if (marks[i * MK + 5] > t) marks[i * MK + 5] = t;
      playEvent(e, t, 12.0);
      opts.onAct && opts.onAct(e, Math.max(0, acts.indexOf(e)), acts.length);
      kick();
    }

    function nextAct() {
      actIdx = (actIdx + 1) % acts.length;
      const e = acts[actIdx];
      const end = playEvent(e, clock + 0.05);
      nextAt = end - 0.7;
      opts.onAct && opts.onAct(e, actIdx, acts.length);
    }

    function showSchool(sid, campusId) {
      const schoolCampuses = campuses.filter(c => c.school === sid);
      const c0 = cById[campusId] || schoolCampuses[0];
      if (!c0) return;
      if (hasDoll && morph < 0.95) morphTo(1, 1.35);
      mode = 'school';
      // Compute smooth camera focus centroid (60% clicked campus, 40% all-campus mean)
      let cx = 0, cy = 0;
      for (const sc of schoolCampuses) { cx += sc.w[0]; cy += sc.w[1]; }
      cx /= schoolCampuses.length; cy /= schoolCampuses.length;
      focusGoal = [c0.w[0] * 0.6 + cx * 0.4, c0.w[1] * 0.6 + cy * 0.4];
      focusTargetBlend = 1;

      const t = clock + 0.02;
      clearLights(t);
      // Gracefully retire previous arcs & pins
      arcs.forEach(a => { if (a.d[10] > t) a.d[10] = t; a.end = Math.min(a.end, t + 1.6); });
      for (let j = pinBase; j < pinBase + 64; j++) if (marks[j * MK + 5] > t) marks[j * MK + 5] = t;

      const tail = t + 1e6;
      const pinH = 8.4 * S;
      // Pin EVERY campus of the selected school across Shanghai with staggered lacquered crimson pins!
      schoolCampuses.forEach((c, idx) => {
        const t0 = t + idx * 0.08;
        lightCampus(c.id, t0, tail);
        addArc(c.w, c.w, t0, tail, 1, 0, 0, pinH, 1.3);
        raisePin(c.w, t0 + 0.14, tail, pinH);
      });

      // Gently illuminate real Shanghai event connections radiating from this school
      const evs = events.filter(e => e.schools.includes(sid));
      const linked = new Set();
      let arcCount = 0;
      for (const ev of evs) {
        if (arcCount >= 6) break;
        const dVenue = Math.hypot(ev.w[0] - c0.w[0], ev.w[1] - c0.w[1]);
        const key = `${Math.round(ev.w[0] / 4)},${Math.round(ev.w[1] / 4)}`;
        if (dVenue > 10 && !linked.has(key)) {
          linked.add(key);
          addArc(c0.w, ev.w, t + 0.12 + arcCount * 0.09, tail, arcCount % 2 === 0 ? 0 : 2, undefined, 0, 0, 1.15);
          arcCount++;
        }
      }

      activeSchoolAnchor = { w: c0.w, pinH };
      uploadMarks();
      opts.onSchool && opts.onSchool(sid, c0, evs, schoolCampuses);
      kick();
    }
    function resumeStory() {
      if (mode === 'story') return;
      mode = 'story';
      focusTargetBlend = 0;
      activeSchoolAnchor = null;
      const t = clock;
      arcs.forEach(a => { if (a.d[10] > t) a.d[10] = t; a.end = Math.min(a.end, t + 1.6); });
      for (let i = pinBase; i < pinBase + 64; i++) if (marks[i * MK + 5] > t) marks[i * MK + 5] = t;
      clearLights(t); uploadMarks();
      nextAt = clock + 0.55;
      nextAmbientAt = clock + 0.35;
      opts.onResume && opts.onResume();
      kick();
    }
    function goto(delta) {
      if (mode !== 'story') resumeStory();
      const t = clock;
      arcs.forEach(a => { if (a.d[10] > t) a.d[10] = t; a.end = Math.min(a.end, t + 3); });
      for (let i = pinBase; i < pinBase + 64; i++) if (marks[i * MK + 5] > t) marks[i * MK + 5] = t;
      clearLights(t); uploadMarks();
      actIdx = (actIdx + delta - 1 + acts.length * 2) % acts.length;
      nextAt = clock + 0.25; kick();
    }

    function morphTo(target, dur = morphDur) {
      if (!hasDoll) return;
      autoMorphAt = -1;
      target = Math.max(0, Math.min(1, target));
      if (Math.abs(target - morph) < 0.002 && !morphActive) { notifyMorph(); return; }
      morphFrom = morph;
      morphTarget = target;
      morphDir = target >= morph ? 1 : -1;
      morphStart = clock;
      morphDur = dur;
      morphActive = true;
      nextAt = Infinity;
      nextAmbientAt = Infinity;
      if (target < 0.5) {
        // Gently retire arcs, pins & school focus before reassembling into the Shanghai Doll
        const wasSchool = mode === 'school';
        mode = 'story';
        focusTargetBlend = 0;
        activeSchoolAnchor = null;
        activeActAnchor = null;
        const t = clock;
        arcs.forEach(a => { if (a.d[10] > t) a.d[10] = t; a.end = Math.min(a.end, t + 1.2); });
        for (let i = pinBase; i < pinBase + 64; i++) if (marks[i * MK + 5] > t) marks[i * MK + 5] = t;
        clearLights(t); uploadMarks();
        if (wasSchool) opts.onResume && opts.onResume();
      }
      notifyMorph();
      kick();
    }
    function setMorph(v) {
      if (!hasDoll) return;
      autoMorphAt = -1; morphActive = false;
      introP = 1;
      morph = Math.max(0, Math.min(1, v));
      morphTarget = morph;
      updateCameraForMorph();
      notifyMorph();
      kick();
    }
    function toggleMorph() {
      if (morphTarget > 0.5) turnStart = clock + 1.2;
      morphTo(morphTarget > 0.5 ? 0 : 1);
    }

    // ---------- loop ----------
    let raf = 0, last = 0, lost = false, disposed = false, motionPaused = false;
    function intersectsViewport() {
      const rect = container.getBoundingClientRect();
      return rect.bottom > 0 && rect.top < window.innerHeight && rect.right > 0 && rect.left < window.innerWidth;
    }
    let inViewport = intersectsViewport();
    const canRender = () => inViewport && !document.hidden && !lost && !disposed;
    function stop() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }
    function kick() {
      if (!raf && canRender()) { last = performance.now(); raf = requestAnimationFrame(frame); }
    }
    const lensData = new Float32Array(4096 * STRIDE);
    function frame(now) {
      raf = 0;
      if (!canRender()) return;
      if (motionPaused) { draw(); return; }
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      clock += dt;

      // Ceremonial opening fade-in
      if (introP < 1) {
        introP = Math.min(1, introP + dt / Math.max(0.2, introDur));
      }

      // Auto intro morph from Shanghai Doll -> Shanghai Estuary after graceful hold & 3D turn
      if (autoMorphAt >= 0 && clock >= autoMorphAt) {
        morphTo(1);
      }
      if (morphActive) {
        const u = Math.min(1, (clock - morphStart) / Math.max(0.1, morphDur));
        // Avoid double-easing startup stall (per-dot smoothstep in DOT_VS already eases each petal cleanly!)
        // Use gentle ease-out global clock so petals begin peeling IMMEDIATELY as the turn decelerates!
        const eu = 1 - Math.pow(1 - u, 1.35);
        morph = morphFrom + (morphTarget - morphFrom) * eu;
        if (u >= 1) {
          morph = morphTarget;
          morphActive = false;
          updateCameraForMorph();
          if (morph > 0.99) {
            nextAt = clock + 0.12;
            nextAmbientAt = clock + 0.35;
          }
        }
        notifyMorph();
      }
      // Smooth camera focus damping for School Focus
      const fbStep = 1 - Math.exp(-dt / 0.32);
      const focusMoving =
        Math.abs(focusBlend - focusTargetBlend) > 0.001 ||
        Math.hypot(focusCur[0] - focusGoal[0], focusCur[1] - focusGoal[1]) > 0.05;
      if (focusMoving) {
        focusBlend += (focusTargetBlend - focusBlend) * fbStep;
        if (Math.abs(focusBlend - focusTargetBlend) < 0.001) focusBlend = focusTargetBlend;
        focusCur[0] += (focusGoal[0] - focusCur[0]) * fbStep;
        focusCur[1] += (focusGoal[1] - focusCur[1]) * fbStep;
      }

      // Continuously update camera for Doll 3D turn, morph transition, School Focus glide, AND subtle Estuary orbit!
      if ((hasDoll && morph < 0.999) || focusMoving || (orbitEnabled && !reduce)) {
        updateCameraForMorph();
      }

      // pointer filter
      const a = 1 - Math.exp(-dt / 0.045), b = 1 - Math.exp(-dt / (lens.ts > lens.s ? 0.09 : 0.16));
      lens.x += (lens.tx - lens.x) * a; lens.y += (lens.ty - lens.y) * a; lens.s += (lens.ts - lens.s) * b;
      if (lens.s < 0.003 && lens.ts === 0) lens.s = 0;

      if (!morphActive && morph > 0.99 && mode === 'story' && !storyPaused && !reduce && clock >= nextAt) nextAct();
      if (!morphActive && morph > 0.99 && mode === 'story' && !storyPaused && !reduce && clock >= nextAmbientAt) {
        spawnAmbient();
        nextAmbientAt = clock + 0.55 + Math.random() * 0.45;
      }
      arcs = arcs.filter(x => x.end > clock);

      draw();

      if (opts.onAnchor) {
        if (mode === 'school' && activeSchoolAnchor && morph > 0.92) {
          const [ax, ay] = project(activeSchoolAnchor.w[0], activeSchoolAnchor.w[1], activeSchoolAnchor.pinH);
          opts.onAnchor({ kind: 'school', x: ax, y: ay, progress: 1, pinVisible: true, w: cssW, h: cssH });
        } else if (mode !== 'school' && activeActAnchor && !morphActive && morph > 0.98) {
          const [ax, ay] = project(activeActAnchor.w[0], activeActAnchor.w[1], activeActAnchor.pinH);
          const span = Math.max(0.1, activeActAnchor.end - activeActAnchor.start);
          const progress = Math.max(0, Math.min(1, (clock - activeActAnchor.start) / span));
          const pinVisible = clock >= activeActAnchor.pinAt && clock <= activeActAnchor.end;
          opts.onAnchor({ kind: 'event', x: ax, y: ay, progress, pinVisible, w: cssW, h: cssH });
        } else {
          opts.onAnchor({ kind: 'none', x: 0, y: 0, progress: 0, pinVisible: false, w: cssW, h: cssH });
        }
      }

      const settling = Math.abs(lens.tx - lens.x) + Math.abs(lens.ty - lens.y) > 0.01 || Math.abs(lens.ts - lens.s) > 0.003 || focusMoving;
      const dollBreathing = morph < 0.99;
      const orbiting = orbitEnabled && !reduce;
      const animating = morphActive || autoMorphAt >= 0 || dollBreathing || orbiting || (!reduce && mode === 'story') || arcs.some(x => x.d[8] + x.d[9] > clock - 0.1) || lens.s > 0;
      if (!raf && (settling || animating)) raf = requestAnimationFrame(frame);
    }

    const darkMql = window.matchMedia('(prefers-color-scheme: dark)');
    let isDark = darkMql.matches;
    const activePalette = () => (isDark ? DARK_PALETTE : LIGHT_PALETTE);
    const onThemeChange = (ev) => {
      isDark = ev.matches;
      kick();
    };
    if (darkMql.addEventListener) darkMql.addEventListener('change', onThemeChange);
    else if (darkMql.addListener) darkMql.addListener(onThemeChange);

    function draw() {
      const pal = activePalette();
      gl.clearColor(...(opts.background || pal.stone), 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      // lens selection (works seamlessly on BOTH the standing Shanghai Doll and the Estuary!)
      let nL = 0;
      const lensAllowed = morph < 0.02 || morph > 0.98;
      if (lens.s > 0 && lensAllowed) {
        const useDoll = morph < 0.5 && hasDoll;
        const activeGrid = useDoll ? dollGrid : grid;
        const xOff = useDoll ? 4 : 0;
        const R = LR * S, cx = Math.floor(lens.x / CELL), cy = Math.floor(lens.y / CELL), span = Math.ceil(R / CELL);
        const sel = [];
        for (let gx = cx - span; gx <= cx + span; gx++) for (let gy = cy - span; gy <= cy + span; gy++) {
          const cell = activeGrid.get(gx + ',' + gy); if (!cell) continue;
          for (const i of cell) {
            const d = Math.hypot(dots[i * STRIDE + xOff] - lens.x, dots[i * STRIDE + xOff + 1] - lens.y);
            if (d < R) sel.push([d, i]);
          }
        }
        sel.sort((p, q) => q[0] - p[0]);
        for (const [, i] of sel) {
          if (nL >= 4096) break;
          lensData.set(dots.subarray(i * STRIDE, i * STRIDE + STRIDE), nL * STRIDE);
          nL++;
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, lensBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, lensData.subarray(0, nL * STRIDE));
      }

      const lensU = (u) => { gl.uniform3f(u.uLens, lens.x, lens.y, lens.s); gl.uniform1f(u.uS, S); gl.uniform1f(u.uR, LR); };
      const markReveal = hasDoll ? Math.max(0, Math.min(1, (morph - 0.72) / 0.28)) : 1.0;

      gl.useProgram(pDot.p);
      gl.uniformMatrix4fv(pDot.u.uVP, false, VP);
      gl.uniform1f(pDot.u.uTime, clock);
      gl.uniform1f(pDot.u.uMorph, morph);
      gl.uniform1f(pDot.u.uMorphDir, morphDir);
      gl.uniform1f(pDot.u.uIntro, introP);
      gl.uniform3fv(pDot.u.uCamRight, camRight);
      gl.uniform3fv(pDot.u.uCamUp, camUp);
      gl.uniform3fv(pDot.u.uInk, opts.ink || pal.ink);
      gl.uniform3fv(pDot.u.uSea, pal.sea);
      gl.uniform3fv(pDot.u.uCrimson, pal.crimson);
      gl.uniform3fv(pDot.u.uGold, pal.gold);
      gl.uniform1f(pDot.u.uDark, isDark ? 1.0 : 0.0);
      gl.uniform1f(pDot.u.uGrow, opts.grow ?? 1.9); gl.uniform1f(pDot.u.uLift, opts.lift ?? 1.5);
      gl.uniform1f(pDot.u.uAlpha, opts.alpha ?? 1);
      gl.uniform4f(pDot.u.uFocus, focusCur[0], focusCur[1], 115.0, focusBlend);
      lensU(pDot.u);
      gl.bindVertexArray(dotVao); gl.uniform1f(pDot.u.uMode, 0);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, N);
      if (nL) {
        gl.bindVertexArray(lensVao);
        gl.uniform1f(pDot.u.uMode, 2); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nL);
        gl.uniform1f(pDot.u.uMode, 1); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nL);
      }

      // ground markers (venues, campuses) — bloom gently as the Estuary forms
      if (markReveal > 0.001) {
        gl.useProgram(pMark.p);
        gl.uniformMatrix4fv(pMark.u.uVP, false, VP); gl.uniform1f(pMark.u.uTime, clock);
        gl.uniform3fv(pMark.u.uCamRight, camRight); gl.uniform3fv(pMark.u.uCamUp, camUp); gl.uniform1f(pMark.u.uReveal, markReveal); lensU(pMark.u);
        gl.uniform3fv(pMark.u.uInk, pal.ink); gl.uniform3fv(pMark.u.uGold, pal.gold); gl.uniform3fv(pMark.u.uCrimson, pal.crimson); gl.uniform3fv(pMark.u.uStone, pal.stone);
        gl.bindVertexArray(markVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, pinBase);
      }

      // arcs and stems
      if (arcs.length && markReveal > 0.1) {
        const buf = new Float32Array(arcs.length * 12);
        arcs.forEach((x, i) => buf.set(x.d, i * 12));
        gl.bindBuffer(gl.ARRAY_BUFFER, arcBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf);
        gl.useProgram(pArc.p);
        gl.uniformMatrix4fv(pArc.u.uVP, false, VP); gl.uniform2f(pArc.u.uView, view[0], view[1]);
        gl.uniform1f(pArc.u.uTime, clock); gl.uniform1f(pArc.u.uDpr, dpr);
        gl.uniform3fv(pArc.u.uCrimson, pal.crimson); gl.uniform3fv(pArc.u.uGold, pal.gold); gl.uniform3fv(pArc.u.uInk, pal.ink); gl.uniform3fv(pArc.u.uSea, pal.arcSea);
        gl.bindVertexArray(arcVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEG + 1) * 2, arcs.length);
      }

      // pin heads
      if (markReveal > 0.001 && nMarks > pinBase) {
        gl.useProgram(pMark.p);
        gl.bindVertexArray(markVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, markBuf);
        for (let i = 1; i <= 2; i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, pinBase * 32 + (i - 1) * 16);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nMarks - pinBase);
        for (let i = 1; i <= 2; i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, (i - 1) * 16);
      }
      gl.bindVertexArray(null);
    }

    // ---------- lifecycle ----------
    const onVis = () => { if (canRender()) kick(); else stop(); };
    const updateViewport = () => { inViewport = intersectsViewport(); onVis(); };
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null;
    if (ro) ro.observe(container);
    else window.addEventListener('resize', fit);
    const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver(([entry]) => {
      inViewport = entry.isIntersecting && entry.intersectionRatio > 0;
      onVis();
    }) : null;
    if (io) io.observe(container);
    else {
      window.addEventListener('scroll', updateViewport, { passive: true });
      window.addEventListener('resize', updateViewport);
    }
    const onLoss = (event) => {
      event.preventDefault();
      lost = true;
      stop();
      opts.onContextLost?.();
    };
    const onRestore = () => opts.onContextRestored?.();
    canvas.addEventListener('webglcontextlost', onLoss);
    canvas.addEventListener('webglcontextrestored', onRestore);
    document.addEventListener('visibilitychange', onVis);

    const api = {
      project: (fx, fy, z = 0) => { const [x, y] = W(fx, fy); return project(x, y, z); },
      projectW: project, meta, campuses, events, acts, showSchool, focusEvent, resumeStory, goto,
      morphTo, setMorph, toggleMorph, hasDoll,
      get morph() { return morph; },
      get morphState() { return morph < 0.01 ? 'doll' : (morph > 0.99 ? 'estuary' : 'morphing'); },
      pause(v) { storyPaused = v; if (!v) kick(); },
      setMotionPaused(paused) {
        motionPaused = paused;
        if (paused) stop();
        kick();
      },
      get mode() { return mode; },
      pxPerUnit: () => pxPerUnit,
      canvas,
      destroy() {
        if (disposed) return;
        disposed = true;
        stop();
        ro?.disconnect(); io?.disconnect();
        window.removeEventListener('resize', fit);
        window.removeEventListener('scroll', updateViewport);
        window.removeEventListener('resize', updateViewport);
        document.removeEventListener('visibilitychange', onVis);
        canvas.removeEventListener('webglcontextlost', onLoss);
        canvas.removeEventListener('webglcontextrestored', onRestore);
        if (darkMql.removeEventListener) darkMql.removeEventListener('change', onThemeChange);
        else if (darkMql.removeListener) darkMql.removeListener(onThemeChange);
        for (const array of [dotVao, lensVao, markVao, arcVao]) gl.deleteVertexArray(array);
        for (const buffer of [quad, dotBuf, lensBuf, markBuf, segBuf, arcBuf]) gl.deleteBuffer(buffer);
        for (const program of [pDot, pMark, pArc]) gl.deleteProgram(program.p);
        canvas.remove();
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      },
      staticAct() { // reduced-motion: show the most recent joint event fully drawn
        morph = 1; morphTarget = 1; updateCameraForMorph();
        const e = acts[acts.length - 1];
        if (e) { clock = 10; playEvent(e, -5, 1e6); opts.onAct?.(e, acts.length - 1, acts.length); }
        kick();
      },
    };
    fit();
    notifyMorph();
    if (reduce) api.staticAct();
    return api;
  }
export const mountEstuaryField = mount;
