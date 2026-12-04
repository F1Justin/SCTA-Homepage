/**
 * SCTA True Pop-Art / Risograph Halftone Ink-Dot Separation Engine
 * Samples the actual SCTA Alice emblem PNG and separates its Red, Gold, Sky-Blue,
 * and dark channels onto rotated printing-screen halftone grids (15° / 0° / 75° / 45°).
 */
(function () {
  const imageCache = new Map();

  function loadImg(src) {
    if (imageCache.has(src)) return imageCache.get(src);
    const p = new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
    imageCache.set(src, p);
    return p;
  }

  /**
   * Separates a pixel (r,g,b,a) from SCTA's iconic 3-color Alice logo into
   * crisp plate intensities: redPlate, goldPlate, bluePlate, inkPlate, paperPlate.
   */
  function separateSCTAChannels(r, g, b, a) {
    if (a < 28) return null;
    const af = a / 255;
    // Detect white/near-white interior (Alice's face, collar, book highlights)
    if (r > 232 && g > 228 && b > 220) {
      return { red: 0, gold: 0, blue: 0, ink: 0, white: af };
    }
    // Detect SCTA Crimson (#990033 / dark maroon) -> strong R, low G
    let red = 0, gold = 0, blue = 0, ink = 0;
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC > 0 ? (maxC - minC) / maxC : 0;

    if (sat < 0.18 && maxC < 140) {
      // Neutral dark gray/black (e.g. Shanghai doll lance in submark_2)
      ink = (1 - maxC / 255) * af;
    } else if (r > g * 1.45 && r > b * 1.25 && g < 110) {
      // Crimson / maroon
      red = Math.min(1, ((r - g) / 145) * 1.15) * af;
      if (r < 140) ink = 0.28 * af;
    } else if (r > 185 && g > 125 && b < 115) {
      // Gold / yellow hair
      gold = Math.min(1, ((r + g - b * 2) / 360) * 1.2) * af;
    } else if (b > r * 1.15 && b > 120) {
      // Sky blue dress
      blue = Math.min(1, ((b - r * 0.6) / 150) * 1.15) * af;
    } else {
      // Edge anti-alias fallback
      ink = Math.max(0, (1 - (r + g + b) / 765)) * 0.7 * af;
    }
    return { red, gold, blue, ink, white: 0 };
  }

  /**
   * Renders a single-plate or multi-plate rotated halftone screen onto a canvas context.
   */
  function drawHalftonePlate(ctx, field, width, height, opts) {
    const {
      channel,
      color,
      step = 7,
      angleDeg = 15,
      maxRadiusScale = 0.64,
      offsetX = 0,
      offsetY = 0,
      blend = 'multiply',
      minDot = 0.75,
      solidCore = false,
    } = opts;

    const rad = (angleDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const cx = width / 2;
    const cy = height / 2;
    const diag = Math.hypot(width, height) * 0.62;

    ctx.save();
    ctx.globalCompositeOperation = blend;
    ctx.fillStyle = color;

    for (let gy = -diag; gy <= diag; gy += step) {
      for (let gx = -diag; gx <= diag; gx += step) {
        const px = cx + gx * cos - gy * sin;
        const py = cy + gx * sin + gy * cos;
        const ix = Math.round(px);
        const iy = Math.round(py);
        if (ix < 0 || ix >= width || iy < 0 || iy >= height) continue;
        const val = field[iy * width + ix];
        if (val <= 0.06) continue;
        const radius = Math.sqrt(val) * step * maxRadiusScale;
        if (radius < minDot) continue;
        ctx.beginPath();
        ctx.arc(px + offsetX, py + offsetY, solidCore ? Math.min(radius, step * 0.68) : radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /**
   * High-level renderer: renders SCTA logo as a crisp Pop Art / Risograph halftone print.
   */
  async function renderSCTAHalftone(canvas, options = {}) {
    const {
      src = '/Logos/上海.png',
      size = 640,
      dotStep = 7.5,
      palette = {
        bg: null,
        paper: '#FFFDF7',
        red: '#990033',
        gold: '#FFB310',
        blue: '#56A0D3',
        ink: '#141118',
      },
      shift = { red: [0, 0], gold: [0, 0], blue: [0, 0], ink: [0, 0] },
      drawOutline = true,
      blend = 'multiply',
      padding = 0.09,
      bgDots = false,
      bgDotColor = 'rgba(153, 0, 51, 0.14)',
    } = options;

    const img = await loadImg(src);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const aspect = img.naturalWidth / img.naturalHeight;
    const cw = Math.round(size);
    const ch = Math.round(size / Math.max(0.65, Math.min(1.4, aspect)));

    canvas.width = cw * dpr;
    canvas.height = ch * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);

    if (palette.bg) {
      ctx.fillStyle = palette.bg;
      ctx.fillRect(0, 0, cw, ch);
    }

    // Optional background Ben-Day comic radial dots
    if (bgDots) {
      ctx.save();
      ctx.fillStyle = bgDotColor;
      const bStep = 14;
      const maxD = Math.hypot(cw, ch) * 0.55;
      for (let y = 0; y < ch; y += bStep) {
        for (let x = 0; x < cw; x += bStep) {
          const dist = Math.hypot(x - cw / 2, y - ch / 2);
          const t = Math.max(0, 1 - dist / maxD);
          const r = 1.2 + t * 3.6;
          ctx.beginPath();
          ctx.arc(x + ((y / bStep) % 2) * (bStep / 2), y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Sample image onto offscreen buffer
    const off = document.createElement('canvas');
    off.width = cw;
    off.height = ch;
    const octx = off.getContext('2d');
    const padX = cw * padding;
    const padY = ch * padding;
    const availW = cw - padX * 2;
    const availH = ch - padY * 2;
    const scale = Math.min(availW / img.naturalWidth, availH / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    const dx = (cw - dw) / 2;
    const dy = (ch - dh) / 2;
    octx.drawImage(img, dx, dy, dw, dh);

    const imgData = octx.getImageData(0, 0, cw, ch).data;
    const total = cw * ch;
    const redF = new Float32Array(total);
    const goldF = new Float32Array(total);
    const blueF = new Float32Array(total);
    const inkF = new Float32Array(total);
    const maskF = new Uint8Array(total);

    for (let i = 0; i < total; i++) {
      const idx = i * 4;
      const sep = separateSCTAChannels(imgData[idx], imgData[idx + 1], imgData[idx + 2], imgData[idx + 3]);
      if (!sep) continue;
      maskF[i] = 1;
      redF[i] = sep.red;
      goldF[i] = sep.gold;
      blueF[i] = sep.blue;
      inkF[i] = sep.ink;
    }

    // Crisp opaque paper silhouette backing so halftone dots pop dramatically off colored Pop backdrops
    if (palette.paper) {
      const sil = octx.createImageData(cw, ch);
      const rgb = hexToRgb(palette.paper);
      for (let i = 0; i < total; i++) {
        if (maskF[i]) {
          sil.data[i * 4] = rgb.r;
          sil.data[i * 4 + 1] = rgb.g;
          sil.data[i * 4 + 2] = rgb.b;
          sil.data[i * 4 + 3] = 255;
        }
      }
      octx.clearRect(0, 0, cw, ch);
      octx.putImageData(sil, 0, 0);
      // Slight ink drop-shadow behind silhouette for comic/silkscreen punch
      if (drawOutline) {
        ctx.save();
        ctx.filter = 'drop-shadow(7px 7px 0px ' + palette.ink + ')';
        ctx.drawImage(off, 0, 0);
        ctx.restore();
      } else {
        ctx.drawImage(off, 0, 0);
      }
    }

    // Draw the 4 rotated screenprint halftone plates!
    // Gold (8°), Sky Blue (75°), Crimson (18°), Key Ink (45°)
    // Crisp 0.54–0.56 radius ceiling preserves genuine Pop-Art Ben-Day dot separation inside solid fills!
    drawHalftonePlate(ctx, goldF, cw, ch, {
      color: palette.gold,
      step: dotStep,
      angleDeg: 8,
      maxRadiusScale: 0.56,
      offsetX: shift.gold[0],
      offsetY: shift.gold[1],
      blend,
    });
    drawHalftonePlate(ctx, blueF, cw, ch, {
      color: palette.blue,
      step: dotStep,
      angleDeg: 75,
      maxRadiusScale: 0.56,
      offsetX: shift.blue[0],
      offsetY: shift.blue[1],
      blend,
    });
    drawHalftonePlate(ctx, redF, cw, ch, {
      color: palette.red,
      step: dotStep,
      angleDeg: 18,
      maxRadiusScale: 0.55,
      offsetX: shift.red[0],
      offsetY: shift.red[1],
      blend,
    });
    drawHalftonePlate(ctx, inkF, cw, ch, {
      color: palette.ink,
      step: dotStep * 0.9,
      angleDeg: 45,
      maxRadiusScale: 0.54,
      offsetX: shift.ink[0],
      offsetY: shift.ink[1],
      blend,
    });

    // Edge-detection keyline (Roy Lichtenstein / screenprint black contour)
    if (drawOutline) {
      const edgeImg = octx.createImageData(cw, ch);
      const inkRgb = hexToRgb(palette.ink);
      for (let y = 2; y < ch - 2; y++) {
        for (let x = 2; x < cw - 2; x++) {
          const i = y * cw + x;
          if (!maskF[i]) continue;
          const border =
            !maskF[i - 2] || !maskF[i + 2] || !maskF[i - cw * 2] || !maskF[i + cw * 2] ||
            !maskF[i - 1] || !maskF[i + 1] || !maskF[i - cw] || !maskF[i + cw];
          if (border) {
            edgeImg.data[i * 4] = inkRgb.r;
            edgeImg.data[i * 4 + 1] = inkRgb.g;
            edgeImg.data[i * 4 + 2] = inkRgb.b;
            edgeImg.data[i * 4 + 3] = 245;
          }
        }
      }
      octx.clearRect(0, 0, cw, ch);
      octx.putImageData(edgeImg, 0, 0);
      ctx.drawImage(off, 0, 0);
    }

    return { width: cw, height: ch };
  }

  function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean;
    const n = parseInt(full, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  window.SCTAHalftone = { renderSCTAHalftone, loadImg };
})();
