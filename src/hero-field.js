import { linkProgram } from "./webgl.js";

function makeField(canvas) {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, depth: false, premultipliedAlpha: false });
  if (!gl) return null;

  const program = linkProgram(gl, `
    attribute vec2 vertex;

    void main() {
      gl_Position = vec4(vertex, 0., 1.);
    }
  `, `
    precision mediump float;
    uniform vec2 size;
    uniform vec2 aim;
    uniform float time;

    float line(float phase, float width) {
      float edge = abs(fract(phase + .5) - .5);
      return 1. - smoothstep(width * .24, width, edge);
    }

    void main() {
      vec2 uv = gl_FragCoord.xy / size;
      float portrait = 1. - smoothstep(.8, 1.35, size.x / size.y);
      float floor = pow(1. - uv.y, 1.55);
      float spread = mix(.15, .21, portrait) + floor * .94;
      float center = mix(.79, .64, portrait) - floor * .34 + aim.x * .045;
      center += .075 * sin(floor * 6.4 - time * .55);
      float lane = (uv.x - center) / spread;
      lane += .11 * sin(lane * 5.2 + floor * 9.7 - time * .62);
      float lanes = line(lane * 23., mix(.074, .120, portrait));
      float edge = (1. - smoothstep(.05, .54, abs(lane)));
      float foreground = smoothstep(.25, .47, 1. - uv.y) * smoothstep(0., .10, uv.y);
      float ripples = .48 + .52 * pow(.5 + .5 * sin(floor * 17. + lane * 2.6 - time * 1.08), 2.);
      float sweep = pow(.5 + .5 * sin(floor * 9. + time * .85 + aim.y * 1.4), 5.);
      float mesh = line(floor * 11. - time * .20, .035) * .18;
      float horizon = exp(-pow((uv.y - .49) * 8.5, 2.));
      float veil = horizon * edge * ripples * .075;
      float alpha = foreground * edge * (.59 * lanes * ripples + .24 * lanes * sweep + mesh) + veil;
      gl_FragColor = vec4(vec3(.70, .77, .82), alpha);
    }
  `);
  const vertices = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.useProgram(program);
  const vertex = gl.getAttribLocation(program, "vertex");
  gl.enableVertexAttribArray(vertex);
  gl.vertexAttribPointer(vertex, 2, gl.FLOAT, false, 0, 0);

  const size = gl.getUniformLocation(program, "size");
  const aim = gl.getUniformLocation(program, "aim");
  const time = gl.getUniformLocation(program, "time");
  return (timestamp, pointer) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(size, canvas.width, canvas.height);
    gl.uniform2fv(aim, pointer);
    gl.uniform1f(time, timestamp);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

export function connectHeroField(hero, canvas, toggle) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const hover = window.matchMedia("(hover: hover) and (pointer: fine)");
  const pointer = [0, 0];
  const target = [0, 0];
  let render;
  let visible = true;
  let paused = false;
  let frame = 0;
  let previous = 0;
  let elapsed = 0;
  let needsPaint = true;

  try {
    render = makeField(canvas);
  } catch {
    // A steel light sweep provides a CSS fallback on devices without the shader.
  }
  hero.dataset.fieldRenderer = render ? "webgl" : "css";
  canvas.addEventListener("webglcontextlost", () => {
    render = null;
    hero.dataset.fieldRenderer = "css";
  });

  function schedule() {
    if (!frame && visible && !document.hidden && render) frame = requestAnimationFrame(draw);
  }

  function draw(now) {
    frame = 0;
    if (!visible || document.hidden || !render) return;
    const moving = hero.dataset.motion === "playing";
    if (needsPaint || now - previous >= 30) {
      const density = Math.min(1, window.devicePixelRatio || 1, 1600 / canvas.clientWidth);
      const width = Math.max(1, Math.round(canvas.clientWidth * density));
      const height = Math.max(1, Math.round(canvas.clientHeight * density));
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      if (moving) {
        elapsed += Math.min(.05, (now - (previous || now)) / 1000);
        pointer[0] += (target[0] - pointer[0]) * .10;
        pointer[1] += (target[1] - pointer[1]) * .10;
      }
      render(elapsed, pointer);
      previous = now;
      needsPaint = false;
    }
    if (moving) schedule();
  }

  function update() {
    const playing = !paused && !reduced.matches;
    hero.dataset.motion = playing && visible && !document.hidden ? "playing" : "paused";
    toggle.hidden = reduced.matches;
    const label = playing ? "Pause background motion" : "Resume background motion";
    toggle.setAttribute("aria-label", label);
    toggle.setAttribute("title", label);
    toggle.querySelector("use").setAttribute("href", playing ? "#pause" : "#play");
    needsPaint = true;
    schedule();
  }

  new ResizeObserver(() => {
    needsPaint = true;
    schedule();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  }).observe(hero);

  hero.addEventListener("pointermove", ({ clientX, clientY }) => {
    if (!hover.matches || reduced.matches) return;
    const { left, top, width, height } = hero.getBoundingClientRect();
    target[0] = (clientX - left) / width - .5;
    target[1] = (clientY - top) / height - .5;
  });
  hero.addEventListener("pointerleave", () => target.fill(0));
  document.addEventListener("visibilitychange", update);
  reduced.addEventListener("change", update);
  toggle.addEventListener("click", () => {
    paused = !paused;
    update();
  });

  update();
}
