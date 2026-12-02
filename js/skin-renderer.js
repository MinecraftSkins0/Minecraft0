/**
 * Pure Vanilla JS 3D Voxel Minecraft Skin Renderer
 * Projects 64x64 / 64x32 Minecraft skin PNG textures onto an interactive 3D canvas.
 */

const TEXEL_SHADE = {
  top: 1.08,
  front: 1.0,
  right: 0.86,
  left: 0.82,
  back: 0.74,
  bottom: 0.65,
};

function rotatePoint(x, y, z, yaw, pitch) {
  // Rotate around Y (yaw)
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const x1 = x * cosY - z * sinY;
  const z1 = x * sinY + z * cosY;

  // Rotate around X (pitch)
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  const y2 = y * cosP - z1 * sinP;
  const z2 = y * sinP + z1 * cosP;

  return { x: x1, y: y2, z: z2 };
}

function rotateLocalX(px, py, pz, pivotY, angleRad) {
  if (!angleRad) return { x: px, y: py, z: pz };
  const dy = py - pivotY;
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  return {
    x: px,
    y: pivotY + dy * c - pz * s,
    z: dy * s + pz * c,
  };
}

function buildBoxFaces(options) {
  const {
    cx,
    cy,
    cz,
    w,
    h,
    d,
    uv,
    is64x64,
    swingAngle = 0,
    swingPivotY = cy,
    inflate = 0,
  } = options;

  const hw = (w + inflate * 2) / 2;
  const hh = (h + inflate * 2) / 2;
  const hd = (d + inflate * 2) / 2;

  // Face definitions in local box coordinates (y-down in screen space, y-up in model space -> we use y-up)
  const defs = [
    { name: 'front', u: uv.front, wPx: w, hPx: h, normal: [0, 0, 1] },
    { name: 'back', u: uv.back, wPx: w, hPx: h, normal: [0, 0, -1] },
    { name: 'right', u: uv.right, wPx: d, hPx: h, normal: [-1, 0, 0] },
    { name: 'left', u: uv.left, wPx: d, hPx: h, normal: [1, 0, 0] },
    { name: 'top', u: uv.top, wPx: w, hPx: d, normal: [0, 1, 0] },
    { name: 'bottom', u: uv.bottom, wPx: w, hPx: d, normal: [0, -1, 0] },
  ];

  const quads = [];

  for (const face of defs) {
    if (!face.u) continue;
    const [ux, uy] = face.u;
    if (!is64x64 && uy >= 32) continue;

    for (let row = 0; row < face.hPx; row++) {
      for (let col = 0; col < face.wPx; col++) {
        const u0 = col / face.wPx;
        const u1 = (col + 1) / face.wPx;
        const v0 = row / face.hPx;
        const v1 = (row + 1) / face.hPx;

        let corners;
        if (face.name === 'front') {
          const x0 = cx - hw + u0 * (hw * 2);
          const x1 = cx - hw + u1 * (hw * 2);
          const y0 = cy + hh - v0 * (hh * 2);
          const y1 = cy + hh - v1 * (hh * 2);
          const z = cz + hd;
          corners = [
            [x0, y0, z],
            [x1, y0, z],
            [x1, y1, z],
            [x0, y1, z],
          ];
        } else if (face.name === 'back') {
          const x0 = cx + hw - u0 * (hw * 2);
          const x1 = cx + hw - u1 * (hw * 2);
          const y0 = cy + hh - v0 * (hh * 2);
          const y1 = cy + hh - v1 * (hh * 2);
          const z = cz - hd;
          corners = [
            [x0, y0, z],
            [x1, y0, z],
            [x1, y1, z],
            [x0, y1, z],
          ];
        } else if (face.name === 'right') {
          // Viewer's left = character's right arm side (-X)
          const z0 = cz - hd + u0 * (hd * 2);
          const z1 = cz - hd + u1 * (hd * 2);
          const y0 = cy + hh - v0 * (hh * 2);
          const y1 = cy + hh - v1 * (hh * 2);
          const x = cx - hw;
          corners = [
            [x, y0, z0],
            [x, y0, z1],
            [x, y1, z1],
            [x, y1, z0],
          ];
        } else if (face.name === 'left') {
          // Viewer's right = character's left side (+X)
          const z0 = cz + hd - u0 * (hd * 2);
          const z1 = cz + hd - u1 * (hd * 2);
          const y0 = cy + hh - v0 * (hh * 2);
          const y1 = cy + hh - v1 * (hh * 2);
          const x = cx + hw;
          corners = [
            [x, y0, z0],
            [x, y0, z1],
            [x, y1, z1],
            [x, y1, z0],
          ];
        } else if (face.name === 'top') {
          const x0 = cx - hw + u0 * (hw * 2);
          const x1 = cx - hw + u1 * (hw * 2);
          const z0 = cz - hd + v0 * (hd * 2);
          const z1 = cz - hd + v1 * (hd * 2);
          const y = cy + hh;
          corners = [
            [x0, y, z0],
            [x1, y, z0],
            [x1, y, z1],
            [x0, y, z1],
          ];
        } else {
          const x0 = cx - hw + u0 * (hw * 2);
          const x1 = cx - hw + u1 * (hw * 2);
          const z0 = cz + hd - v0 * (hd * 2);
          const z1 = cz + hd - v1 * (hd * 2);
          const y = cy - hh;
          corners = [
            [x0, y, z0],
            [x1, y, z0],
            [x1, y, z1],
            [x0, y, z1],
          ];
        }

        const swung = corners.map(([px, py, pz]) =>
          rotateLocalX(px, py, pz, swingPivotY, swingAngle)
        );

        quads.push({
          tx: ux + col,
          ty: uy + row,
          shade: TEXEL_SHADE[face.name],
          corners: swung,
          inflate,
        });
      }
    }
  }

  return quads;
}

export class MinecraftSkinViewer {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.yaw = options.yaw ?? 0.55;
    this.pitch = options.pitch ?? -0.22;
    this.slim = Boolean(options.slim);
    this.showOverlay = options.showOverlay ?? true;
    this.walkPhase = 0;
    this.animate = options.animate ?? false;
    this.pixelData = null;
    this.texWidth = 64;
    this.texHeight = 64;
    this.rafId = null;
    this.isDragging = false;
    this.lastPointer = null;

    if (options.interactive !== false) {
      this._bindInteraction();
    }
  }

  _bindInteraction() {
    this.canvas.style.cursor = 'grab';

    const onDown = (e) => {
      this.isDragging = true;
      this.canvas.style.cursor = 'grabbing';
      const pt = e.touches ? e.touches[0] : e;
      this.lastPointer = { x: pt.clientX, y: pt.clientY };
    };

    const onMove = (e) => {
      if (!this.isDragging || !this.lastPointer) return;
      const pt = e.touches ? e.touches[0] : e;
      const dx = pt.clientX - this.lastPointer.x;
      const dy = pt.clientY - this.lastPointer.y;
      this.yaw += dx * 0.012;
      this.pitch = Math.max(-0.95, Math.min(0.95, this.pitch + dy * 0.009));
      this.lastPointer = { x: pt.clientX, y: pt.clientY };
      if (!this.animate) this.render();
    };

    const onUp = () => {
      this.isDragging = false;
      this.lastPointer = null;
      this.canvas.style.cursor = 'grab';
    };

    this.canvas.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    this.canvas.addEventListener('touchstart', onDown, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onUp);

    this._cleanupListeners = () => {
      this.canvas.removeEventListener('mousedown', onDown);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      this.canvas.removeEventListener('touchstart', onDown);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onUp);
    };
  }

  destroy() {
    this.stopAnimation();
    if (this._cleanupListeners) this._cleanupListeners();
  }

  setPose({ yaw, pitch, slim, showOverlay, animate }) {
    if (typeof yaw === 'number') this.yaw = yaw;
    if (typeof pitch === 'number') this.pitch = pitch;
    if (typeof slim === 'boolean') this.slim = slim;
    if (typeof showOverlay === 'boolean') this.showOverlay = showOverlay;
    if (typeof animate === 'boolean') {
      this.animate = animate;
      if (animate) this.startAnimation();
      else {
        this.stopAnimation();
        this.walkPhase = 0;
      }
    }
    this.render();
  }

  startAnimation() {
    if (this.rafId) return;
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!this.isDragging) {
        this.yaw += dt * 0.65;
      }
      this.walkPhase += dt * 4.2;
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stopAnimation() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  async loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const off = document.createElement('canvas');
        off.width = img.naturalWidth || 64;
        off.height = img.naturalHeight || 64;
        const octx = off.getContext('2d');
        octx.imageSmoothingEnabled = false;
        octx.drawImage(img, 0, 0);
        this.texWidth = off.width;
        this.texHeight = off.height;
        this.pixelData = octx.getImageData(0, 0, off.width, off.height).data;
        this.render();
        resolve();
      };
      img.onerror = () => reject(new Error('Failed to load skin texture'));
      img.src = src;
    });
  }

  _getColor(tx, ty) {
    if (!this.pixelData) return null;
    if (tx < 0 || ty < 0 || tx >= this.texWidth || ty >= this.texHeight) return null;
    const idx = (ty * this.texWidth + tx) * 4;
    const a = this.pixelData[idx + 3];
    if (a < 15) return null;
    return [
      this.pixelData[idx],
      this.pixelData[idx + 1],
      this.pixelData[idx + 2],
      a / 255,
    ];
  }

  render() {
    const { canvas, ctx } = this;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (!this.pixelData) return;

    const is64x64 = this.texHeight >= 64;
    const armW = this.slim ? 3 : 4;
    const swing = this.animate ? Math.sin(this.walkPhase) * 0.45 : 0.08;

    const parts = [
      // Head (center y = +12)
      {
        cx: 0, cy: 12, cz: 0, w: 8, h: 8, d: 8,
        uv: { front: [8, 8], back: [24, 8], right: [0, 8], left: [16, 8], top: [8, 0], bottom: [16, 0] },
      },
      // Torso (center y = +2)
      {
        cx: 0, cy: 2, cz: 0, w: 8, h: 12, d: 4,
        uv: { front: [20, 20], back: [32, 20], right: [16, 20], left: [28, 20], top: [20, 16], bottom: [28, 16] },
      },
      // Right Arm (-X)
      {
        cx: -(4 + armW / 2), cy: 2, cz: 0, w: armW, h: 12, d: 4,
        swingAngle: -swing, swingPivotY: 8,
        uv: { front: [44, 20], back: [48 + armW, 20], right: [40, 20], left: [44 + armW, 20], top: [44, 16], bottom: [44 + armW, 16] },
      },
      // Left Arm (+X)
      {
        cx: 4 + armW / 2, cy: 2, cz: 0, w: armW, h: 12, d: 4,
        swingAngle: swing, swingPivotY: 8,
        uv: is64x64
          ? { front: [36, 52], back: [40 + armW, 52], right: [32, 52], left: [36 + armW, 52], top: [36, 48], bottom: [36 + armW, 48] }
          : { front: [44, 20], back: [48 + armW, 20], right: [40, 20], left: [44 + armW, 20], top: [44, 16], bottom: [44 + armW, 16] },
      },
      // Right Leg (-X)
      {
        cx: -2, cy: -10, cz: 0, w: 4, h: 12, d: 4,
        swingAngle: swing, swingPivotY: -4,
        uv: { front: [4, 20], back: [12, 20], right: [0, 20], left: [8, 20], top: [4, 16], bottom: [8, 16] },
      },
      // Left Leg (+X)
      {
        cx: 2, cy: -10, cz: 0, w: 4, h: 12, d: 4,
        swingAngle: -swing, swingPivotY: -4,
        uv: is64x64
          ? { front: [20, 52], back: [28, 52], right: [16, 52], left: [24, 52], top: [20, 48], bottom: [24, 48] }
          : { front: [4, 20], back: [12, 20], right: [0, 20], left: [8, 20], top: [4, 16], bottom: [8, 16] },
      },
    ];

    if (this.showOverlay) {
      // Hat overlay
      parts.push({
        cx: 0, cy: 12, cz: 0, w: 8, h: 8, d: 8, inflate: 0.45,
        uv: { front: [40, 8], back: [56, 8], right: [32, 8], left: [48, 8], top: [40, 0], bottom: [48, 0] },
      });

      if (is64x64) {
        // Jacket overlay
        parts.push({
          cx: 0, cy: 2, cz: 0, w: 8, h: 12, d: 4, inflate: 0.28,
          uv: { front: [20, 36], back: [32, 36], right: [16, 36], left: [28, 36], top: [20, 32], bottom: [28, 32] },
        });
        // Right Sleeve
        parts.push({
          cx: -(4 + armW / 2), cy: 2, cz: 0, w: armW, h: 12, d: 4, inflate: 0.25,
          swingAngle: -swing, swingPivotY: 8,
          uv: { front: [44, 36], back: [48 + armW, 36], right: [40, 36], left: [44 + armW, 36], top: [44, 32], bottom: [44 + armW, 32] },
        });
        // Left Sleeve
        parts.push({
          cx: 4 + armW / 2, cy: 2, cz: 0, w: armW, h: 12, d: 4, inflate: 0.25,
          swingAngle: swing, swingPivotY: 8,
          uv: { front: [52, 52], back: [56 + armW, 52], right: [48, 52], left: [52 + armW, 52], top: [52, 48], bottom: [52 + armW, 48] },
        });
        // Right Pants
        parts.push({
          cx: -2, cy: -10, cz: 0, w: 4, h: 12, d: 4, inflate: 0.25,
          swingAngle: swing, swingPivotY: -4,
          uv: { front: [4, 36], back: [12, 36], right: [0, 36], left: [8, 36], top: [4, 32], bottom: [8, 32] },
        });
        // Left Pants
        parts.push({
          cx: 2, cy: -10, cz: 0, w: 4, h: 12, d: 4, inflate: 0.25,
          swingAngle: -swing, swingPivotY: -4,
          uv: { front: [4, 52], back: [12, 52], right: [0, 52], left: [8, 52], top: [4, 48], bottom: [8, 48] },
        });
      }
    }

    const scale = Math.min(w, h) / 36;
    const centerX = w / 2;
    const centerY = h / 2 + scale * 0.4;

    // Ground shadow
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(centerX, centerY + scale * 15.8, scale * 7.2, scale * 2.1, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.fill();
    ctx.restore();

    const projected = [];

    for (const part of parts) {
      const quads = buildBoxFaces({ ...part, is64x64 });
      for (const q of quads) {
        const rgba = this._getColor(q.tx, q.ty);
        if (!rgba) continue;

        const pts = q.corners.map(([px, py, pz]) =>
          rotatePoint(px, py, pz, this.yaw, this.pitch)
        );

        // Backface culling in screen coordinates (y is inverted in canvas)
        const ax = pts[1].x - pts[0].x;
        const ay = pts[1].y - pts[0].y;
        const bx = pts[2].x - pts[0].x;
        const by = pts[2].y - pts[0].y;
        const crossZ = ax * by - ay * bx;
        if (crossZ >= 0) continue;

        const avgZ = (pts[0].z + pts[1].z + pts[2].z + pts[3].z) * 0.25;
        projected.push({
          pts,
          avgZ,
          rgba,
          shade: q.shade,
        });
      }
    }

    // Painter's sort back-to-front
    projected.sort((a, b) => a.avgZ - b.avgZ);

    for (const q of projected) {
      const [r, g, b, a] = q.rgba;
      const sr = Math.min(255, Math.round(r * q.shade));
      const sg = Math.min(255, Math.round(g * q.shade));
      const sb = Math.min(255, Math.round(b * q.shade));

      ctx.beginPath();
      ctx.moveTo(centerX + q.pts[0].x * scale, centerY - q.pts[0].y * scale);
      ctx.lineTo(centerX + q.pts[1].x * scale, centerY - q.pts[1].y * scale);
      ctx.lineTo(centerX + q.pts[2].x * scale, centerY - q.pts[2].y * scale);
      ctx.lineTo(centerX + q.pts[3].x * scale, centerY - q.pts[3].y * scale);
      ctx.closePath();

      ctx.fillStyle = `rgba(${sr}, ${sg}, ${sb}, ${a})`;
      ctx.fill();
      // Subtle hairline stroke eliminates subpixel seams between adjacent texels
      ctx.strokeStyle = `rgba(${sr}, ${sg}, ${sb}, ${a})`;
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }
  }
}

/**
 * Generates a crisp 800x600 preview PNG data URL from any 64x64 skin image URL or data URL.
 */
export async function generateSkinPreviewDataUrl(skinSrc, slim = false) {
  const off = document.createElement('canvas');
  off.width = 640;
  off.height = 480;
  const ctx = off.getContext('2d');

  // Subtle dark studio backdrop matching the site palette
  const grad = ctx.createRadialGradient(320, 220, 30, 320, 240, 380);
  grad.addColorStop(0, '#231e38');
  grad.addColorStop(0.65, '#151320');
  grad.addColorStop(1, '#0e0d15');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, off.width, off.height);

  const charCanvas = document.createElement('canvas');
  charCanvas.width = 640;
  charCanvas.height = 480;
  const viewer = new MinecraftSkinViewer(charCanvas, {
    yaw: 0.55,
    pitch: -0.22,
    slim,
    showOverlay: true,
    animate: false,
    interactive: false,
  });
  await viewer.loadImage(skinSrc);
  ctx.drawImage(charCanvas, 0, 0);
  return off.toDataURL('image/png');
}
