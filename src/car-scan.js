import * as THREE from "three";

// Sedan roof line, Camry-like proportions (metres). x: rear -2.44 → front +2.44.
const ROOF = [[-2.44, .62], [-2.3, .86], [-1.95, .98], [-1.05, 1.42], [-.1, 1.45], [.75, 1.4], [1.25, .98], [1.95, .86], [2.32, .74], [2.44, .52]];
const BELT = .96, FLOOR = .2, HALF_W = .92;

export function topAt(x) {
  for (let i = 1; i < ROOF.length; i++) {
    const [x1, y1] = ROOF[i], [x0, y0] = ROOF[i - 1];
    if (x <= x1) { const t = (x - x0) / (x1 - x0), s = t * t * (3 - 2 * t); return y0 + (y1 - y0) * s; }
  }
  return ROOF.at(-1)[1];
}
const widthAt = (x) => HALF_W * Math.min(1, Math.cos((x / 2.5) * Math.PI / 2) ** .35);

function sedanPoints() {
  const p = [];
  for (let x = -2.44; x <= 2.44; x += .035) {
    const top = topAt(x), w = widthAt(x);
    // sides: body below the belt, tumblehome glass above it
    for (let y = FLOOR; y <= top; y += .05) {
      const hw = y < BELT ? w : w * (1 - .26 * (y - BELT) / Math.max(.01, top - BELT));
      p.push(x, y, hw, x, y, -hw);
    }
    // top surface: hood, roof, trunk
    const hwTop = top > BELT ? w * .74 : w;
    for (let z = -hwTop; z <= hwTop; z += .07) p.push(x, top - (z / hwTop) ** 2 * .06, z);
  }
  // wheels: rings at both axles, both sides
  for (const ax of [-1.42, 1.4]) for (const side of [-1, 1]) for (let r = .12; r <= .34; r += .055)
    for (let a = 0; a < Math.PI * 2; a += .09 / r * .3) p.push(ax + Math.cos(a) * r, .34 + Math.sin(a) * r, side * (HALF_W - .02));
  // ground grid
  for (let x = -5; x <= 5; x += .25) for (let z = -3; z <= 3; z += .25) p.push(x, 0, z);
  return new Float32Array(p);
}

export function mountCarScan(canvas, { color = "#c8ff3a" } = {}) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch { return null; }
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 50);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(sedanPoints(), 3));
  const uniforms = { uScan: { value: -3 }, uColor: { value: new THREE.Color(color) }, uPx: { value: Math.min(devicePixelRatio, 2) }, uPulse: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform float uScan, uPx, uPulse; varying float vA; varying float vHot;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float ground = step(position.y, .001);
        float d = abs(position.x - uScan);
        vHot = (1.0 - ground) * smoothstep(.35, 0.0, d);
        float fade = ground > .5 ? (1.0 - smoothstep(1.5, 5.0, length(position.xz))) * .22 : .5;
        vA = fade + vHot * .9 + uPulse * (1.0 - ground) * .35;
        gl_PointSize = uPx * (ground > .5 ? 1.2 : 1.7 + vHot * 2.2) * (6.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uColor; varying float vA; varying float vHot;
      void main() {
        float r = length(gl_PointCoord - .5); if (r > .5) discard;
        gl_FragColor = vec4(mix(uColor, vec3(1.0), vHot * .55), vA * (1.0 - r * 1.6));
      }`,
  });
  const car = new THREE.Points(geo, mat);
  scene.add(car);

  const size = () => {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setPixelRatio(uniforms.uPx.value); renderer.setSize(width, height, false);
    camera.aspect = width / height; camera.updateProjectionMatrix();
  };
  new ResizeObserver(size).observe(canvas); size();

  let visible = true, t = 0, pulse = 0;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);
  const frame = () => {
    requestAnimationFrame(frame);
    if (!visible || document.hidden) return;
    if (!reduce) t += .006;
    const ang = reduce ? .7 : .7 + Math.sin(t * .8) * .55;
    camera.position.set(Math.sin(ang) * 7.4, 2.4, Math.cos(ang) * 7.4);
    camera.lookAt(0, .55, 0);
    uniforms.uScan.value = reduce ? 9 : ((t * 1.4) % 1) * 7 - 3.5;
    pulse *= .94; uniforms.uPulse.value = pulse;
    renderer.render(scene, camera);
  };
  frame();
  return { pulse: () => { pulse = 1; } };
}
