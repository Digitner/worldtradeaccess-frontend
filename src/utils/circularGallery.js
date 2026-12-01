/* eslint-disable */
/* Circular gallery: photos on a curved strip you can drag, swipe, scroll sideways or step with the arrows.
   A plain-JavaScript version of the "Circular Gallery" component, drawn with OGL (WebGL).
   If WebGL is missing or a picture cannot be loaded as a texture, onFail() is called so the page can show a normal grid instead. */
import { Camera, Mesh, Plane, Program, Renderer, Texture, Transform } from 'ogl';

const lerp = (a, b, t) => a + (b - a) * t;

const VERT = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform float uTime;
uniform float uSpeed;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 p = position;
  p.z = (sin(p.x * 4.0 + uTime) * 1.5 + cos(p.y * 2.0 + uTime) * 1.5) * (0.1 + uSpeed * 0.5);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

const FRAG = `
precision highp float;
uniform vec2 uImageSizes;
uniform vec2 uPlaneSizes;
uniform sampler2D tMap;
uniform float uBorderRadius;
varying vec2 vUv;
float roundedBoxSDF(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - r;
}
void main() {
  vec2 ratio = vec2(
    min((uPlaneSizes.x / uPlaneSizes.y) / (uImageSizes.x / uImageSizes.y), 1.0),
    min((uPlaneSizes.y / uPlaneSizes.x) / (uImageSizes.y / uImageSizes.x), 1.0)
  );
  vec2 uv = vec2(vUv.x * ratio.x + (1.0 - ratio.x) * 0.5, vUv.y * ratio.y + (1.0 - ratio.y) * 0.5);
  vec4 color = texture2D(tMap, uv);
  float d = roundedBoxSDF(vUv - 0.5, vec2(0.5 - uBorderRadius), uBorderRadius);
  float alpha = 1.0 - smoothstep(-0.002, 0.002, d);
  gl_FragColor = vec4(color.rgb, alpha);
}`;

class Media {
  constructor({ geometry, gl, image, index, length, scene, screen, viewport, bend, borderRadius, aspect, onLoad, onError }) {
    Object.assign(this, { geometry, gl, image, index, length, scene, screen, viewport, bend, borderRadius, aspect, extra: 0, speed: 0 });
    const texture = new Texture(gl, { generateMipmaps: false });
    this.program = new Program(gl, {
      depthTest: false,
      depthWrite: false,
      vertex: VERT,
      fragment: FRAG,
      uniforms: {
        tMap: { value: texture },
        uPlaneSizes: { value: [0, 0] },
        uImageSizes: { value: [1, 1] },
        uSpeed: { value: 0 },
        uTime: { value: 100 * Math.random() },
        uBorderRadius: { value: borderRadius },
      },
      transparent: true,
    });
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      texture.image = img;
      this.program.uniforms.uImageSizes.value = [img.naturalWidth, img.naturalHeight];
      onLoad && onLoad();
    };
    img.onerror = () => onError && onError();
    img.src = image;
    this.plane = new Mesh(gl, { geometry, program: this.program });
    this.plane.setParent(scene);
    this.onResize({ screen, viewport });
  }

  onResize({ screen, viewport } = {}) {
    if (screen) this.screen = screen;
    if (viewport) this.viewport = viewport;
    // Card height is a share of the strip height; width follows the card shape but never wider than most of the view.
    let h = this.viewport.height * 0.7;
    let w = h * this.aspect;
    const maxW = this.viewport.width * 0.72;
    if (w > maxW) { w = maxW; h = w / this.aspect; }
    this.plane.scale.set(w, h, 1);
    this.program.uniforms.uPlaneSizes.value = [w, h];
    this.padding = this.viewport.width > 12 ? 1.2 : 0.8;
    this.width = w + this.padding;
    this.widthTotal = this.width * this.length;
    this.x = this.width * this.index;
  }

  update(scroll, direction) {
    this.plane.position.x = this.x - scroll.current - this.extra;
    const x = this.plane.position.x;
    const H = this.viewport.width / 2;
    if (this.bend === 0) {
      this.plane.position.y = 0;
      this.plane.rotation.z = 0;
    } else {
      const B = Math.abs(this.bend);
      const R = (H * H + B * B) / (2 * B);
      const ex = Math.min(Math.abs(x), H);
      const arc = R - Math.sqrt(R * R - ex * ex);
      if (this.bend > 0) {
        this.plane.position.y = -arc;
        this.plane.rotation.z = -Math.sign(x) * Math.asin(ex / R);
      } else {
        this.plane.position.y = arc;
        this.plane.rotation.z = Math.sign(x) * Math.asin(ex / R);
      }
    }
    this.speed = scroll.current - scroll.last;
    this.program.uniforms.uTime.value += 0.04;
    this.program.uniforms.uSpeed.value = this.speed;
    const half = this.plane.scale.x / 2;
    const vh = this.viewport.width / 2;
    const before = this.plane.position.x + half < -vh;
    const after = this.plane.position.x - half > vh;
    if (direction === "right" && before) this.extra -= this.widthTotal;
    if (direction === "left" && after) this.extra += this.widthTotal;
  }
}

/**
 * Start a circular gallery inside a container.
 * @param {HTMLElement} container element with a set height
 * @param {{images: string[], bend?: number, borderRadius?: number, scrollEase?: number, aspect?: number, onItemClick?: (index:number)=>void, onFail?: ()=>void}} opts options
 * @returns {{destroy: ()=>void, next: ()=>void, prev: ()=>void}} controls
 */
export function createCircularGallery(container, opts) {
  const { images = [], bend = 3, borderRadius = 0.05, scrollEase = 0.05, aspect = 1.35, onItemClick, onFail } = opts;
  let dead = false, raf = 0, failed = false;
  const fail = () => { if (failed || dead) return; failed = true; destroy(); onFail && onFail(); };

  let renderer;
  try { renderer = new Renderer({ alpha: true, antialias: true, dpr: Math.min(window.devicePixelRatio || 1, 2) }); }
  catch (e) { onFail && onFail(); return { destroy() {}, next() {}, prev() {} }; }
  const gl = renderer.gl;
  gl.clearColor(0, 0, 0, 0);
  const canvas = gl.canvas;
  canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:pan-y";
  container.appendChild(canvas);

  const camera = new Camera(gl);
  camera.fov = 45;
  camera.position.z = 20;
  const scene = new Transform();
  const geometry = new Plane(gl, { heightSegments: 20, widthSegments: 30 });
  const scroll = { ease: scrollEase, current: 0, target: 0, last: 0 };
  let screen = { width: 1, height: 1 }, viewport = { width: 1, height: 1 };

  const measure = () => {
    screen = { width: container.clientWidth || 1, height: container.clientHeight || 1 };
    renderer.setSize(screen.width, screen.height);
    camera.perspective({ aspect: gl.canvas.width / gl.canvas.height });
    const fov = (camera.fov * Math.PI) / 180;
    const height = 2 * Math.tan(fov / 2) * camera.position.z;
    viewport = { width: height * camera.aspect, height };
  };
  measure();

  // With only a few pictures, repeat them so the strip always loops without gaps.
  const n = images.length;
  const list = n >= 5 ? images : Array.from({ length: Math.max(6, n * Math.ceil(6 / n)) }, (_, i) => images[i % n]);
  const medias = list.map((image, index) => new Media({
    geometry, gl, image, index, length: list.length, scene, screen, viewport, bend, borderRadius, aspect,
    onError: fail,
  }));

  const snap = () => {
    const width = medias[0].width;
    const idx = Math.round(Math.abs(scroll.target) / width);
    const item = width * idx;
    scroll.target = scroll.target < 0 ? -item : item;
  };

  const step = (dir) => { scroll.target += medias[0].width * dir; snap(); };

  let down = false, startX = 0, startPos = 0, moved = 0;
  const px = (e) => (e.touches ? e.touches[0].clientX : e.clientX);
  const onDown = (e) => { down = true; moved = 0; startPos = scroll.current; startX = px(e); };
  const onMove = (e) => {
    if (!down) return;
    const d = startX - px(e);
    moved = Math.max(moved, Math.abs(d));
    scroll.target = startPos + d * 0.025 * 2 * (viewport.width / 20);
  };
  const onUp = (e) => {
    if (!down) return;
    down = false;
    if (moved < 6 && onItemClick) {
      const r = canvas.getBoundingClientRect();
      const cx = (e.changedTouches ? e.changedTouches[0].clientX : e.clientX) - r.left;
      const xv = (cx / r.width - 0.5) * viewport.width;
      let hit = -1, best = 1e9;
      medias.forEach((m, i) => { const dx = Math.abs(m.plane.position.x - xv); if (dx < m.plane.scale.x / 2 && dx < best) { best = dx; hit = i; } });
      if (hit >= 0) onItemClick(hit % n);
    }
    snap();
  };
  const onWheel = (e) => {
    // Sideways wheel or trackpad swipe moves the strip; plain vertical scrolling still scrolls the page.
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) {
      e.preventDefault();
      const d = e.deltaX || e.deltaY;
      scroll.target += (d > 0 ? 1 : -1) * 2;
      clearTimeout(onWheel.t);
      onWheel.t = setTimeout(snap, 180);
    }
  };
  const onKey = (e) => {
    if (e.key === "ArrowRight") { e.preventDefault(); step(1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
  };
  const onResize = () => { measure(); medias.forEach((m) => m.onResize({ screen, viewport })); };

  canvas.addEventListener("mousedown", onDown);
  window.addEventListener("mousemove", onMove);
  window.addEventListener("mouseup", onUp);
  canvas.addEventListener("touchstart", onDown, { passive: true });
  canvas.addEventListener("touchmove", onMove, { passive: true });
  canvas.addEventListener("touchend", onUp);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  container.addEventListener("keydown", onKey);
  window.addEventListener("resize", onResize);
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(onResize) : null;
  ro && ro.observe(container);

  const loop = () => {
    if (dead) return;
    scroll.current = lerp(scroll.current, scroll.target, scroll.ease);
    const direction = scroll.current > scroll.last ? "right" : "left";
    medias.forEach((m) => m.update(scroll, direction));
    renderer.render({ scene, camera });
    scroll.last = scroll.current;
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);

  function destroy() {
    if (dead) return;
    dead = true;
    cancelAnimationFrame(raf);
    canvas.removeEventListener("mousedown", onDown);
    window.removeEventListener("mousemove", onMove);
    window.removeEventListener("mouseup", onUp);
    canvas.removeEventListener("touchstart", onDown);
    canvas.removeEventListener("touchmove", onMove);
    canvas.removeEventListener("touchend", onUp);
    canvas.removeEventListener("wheel", onWheel);
    container.removeEventListener("keydown", onKey);
    window.removeEventListener("resize", onResize);
    ro && ro.disconnect();
    try { canvas.remove(); const ext = gl.getExtension("WEBGL_lose_context"); ext && ext.loseContext(); } catch (e) {}
  }

  return { destroy, next: () => step(1), prev: () => step(-1) };
}
