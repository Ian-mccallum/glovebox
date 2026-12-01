import { linkProgram } from "./webgl.js";

const route = [
  [-5.35, 2.5], [-4.6, 2.54], [-4.19, 1.88], [-3.08, 1.87], [-2.43, 1.16],
  [-.82, 1.16], [-.18, .51], [1.08, .51], [1.83, -.41], [2.74, -.43],
  [3.08, -1.03], [4.02, -1.03], [4.46, -2.07], [5.38, -2.1],
];
const fuelStop = [.75, -.73];
const stopRoute = [route[6], [-.18, -.02], fuelStop, [1.48, -.74], route[8]];
const withStop = [...route.slice(0, 6), ...stopRoute, ...route.slice(9)];
const color = {
  terrain: [0.46, 0.50, 0.51],
  roads: [0.60, 0.65, 0.66],
  route: [.69, .79, .86],
  marker: [.86, .91, .95],
};

function height(x, z) {
  const hills = Math.sin(x * .58 + z * .87) * .22 + Math.cos(z * .79 - x * .41) * .31;
  const ridge = Math.min(1, Math.abs(z + x * .4) * .26);
  return (hills + .46) * ridge * ridge;
}

function point(x, z, lift = 0) {
  return [x, height(x, z) + lift, z];
}

function terrainMesh() {
  const lines = [];
  for (let row = 0; row < 28; row += 1) {
    const z = (row - 13.5) * .39;
    lines.push(Array.from({ length: 75 }, (_, col) => point((col - 37) * .24, z)));
  }
  for (let col = 0; col < 25; col += 1) {
    const x = (col - 12) * .73;
    lines.push(Array.from({ length: 53 }, (_, row) => point(x, (row - 26) * .2)));
  }
  return lines;
}

const terrain = terrainMesh();
const roads = [
  [[-7.8, 3.3], [-4.6, 3.3], [-3.1, 3.45], [-.56, 3.45], [1.38, 2.3], [3.5, 2.27], [5.24, 1.02], [7.3, .81]],
  [[-7.1, .25], [-4.6, .22], [-4.27, -.48], [-2.65, -.47], [-1.3, -1.79], [.12, -1.79], [1.89, -2.48], [3.8, -2.48], [4.46, -2.07]],
  [[-4.8, -3.75], [-2.9, -2.7], [-2.9, -1.3], [-3.1, -.47], [-3.08, 1.87], [-2.35, 2.45], [-2.38, 3.4], [-1.7, 4.28]],
  [[2.06, 3.88], [2.08, 1.02], [1.83, -.41], [1.89, -2.48], [2.87, -3.71], [5.42, -3.73]],
  [[-6.75, -2.16], [-5.26, -1.82], [-4.14, -.41], [-4.19, 1.88], [-4.6, 3.3]],
  [[4.55, 4.1], [4.55, 2], [5.24, 1.02], [5.35, -.63], [5.38, -2.1], [7.54, -3.02]],
].map(line => line.map(([x, z]) => point(x, z, .02)));

function cameraFor(width, height, yaw) {
  const aspect = width / height;
  const halfWidth = Math.max(6.85, 3.05 * aspect);
  return [Math.cos(yaw), Math.sin(yaw), halfWidth, halfWidth / aspect];
}

function project([x, y, z], [cos, sin, halfWidth, halfHeight]) {
  const depth = x * sin + z * cos;
  const scale = 1 + depth * .032;
  return [
    (x * cos - z * sin) * scale / halfWidth,
    (y * .81 - depth * .53) * scale / halfHeight - .12,
  ];
}

function measure(line) {
  let distance = 0;
  return line.map(([x, z], index) => {
    if (index) {
      const [lastX, lastZ] = line[index - 1];
      distance += Math.hypot(x - lastX, z - lastZ);
    }
    return { x, z, distance };
  });
}

function ribbon(line, width) {
  const measured = measure(line);
  const total = measured.at(-1).distance;
  return measured.flatMap(({ x, z, distance }, index) => {
    const first = measured[Math.max(0, index - 1)];
    const last = measured[Math.min(index + 1, measured.length - 1)];
    const angle = Math.atan2(last.z - first.z, last.x - first.x);
    const dx = Math.sin(angle) * width;
    const dz = Math.cos(angle) * width;
    const along = distance / total;
    return [...point(x + dx, z - dz, .075), along, ...point(x - dx, z + dz, .075), along];
  });
}

function makeWebGL(canvas) {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: true, depth: false });
  if (!gl) return null;

  const program = linkProgram(gl, `
    precision mediump float;
    attribute vec4 vertex;
    uniform vec4 camera;
    uniform float pointSize;
    varying float vEdge;
    varying float vAlong;

    void main() {
      vec3 p = vertex.xyz;
      float x = p.x * camera.x - p.z * camera.y;
      float depth = p.x * camera.y + p.z * camera.x;
      float scale = 1.0 + depth * 0.032;
      gl_Position = vec4(x * scale / camera.z, (p.y * .81 - depth * .53) * scale / camera.w - .12, 0., 1.);
      gl_PointSize = pointSize;
      vEdge = 1.0 - smoothstep(.64, 1.02, length(vec2(p.x / 9.1, p.z / 6.55)));
      vAlong = vertex.w;
    }
  `, `
    precision mediump float;
    uniform vec4 ink;
    uniform float progress;
    uniform float pointSize;
    varying float vEdge;
    varying float vAlong;

    void main() {
      float alpha = ink.a * vEdge;
      if (pointSize > 1.) {
        float radius = length(gl_PointCoord - vec2(.5)) * 2.;
        alpha *= max(1.0 - smoothstep(.25, .37, radius), smoothstep(.56, .67, radius) * (1. - smoothstep(.78, .94, radius)));
      } else {
        alpha *= 1.0 - smoothstep(progress, progress + .035, vAlong);
      }
      gl_FragColor = vec4(ink.rgb, alpha);
    }
  `);

  gl.useProgram(program);
  gl.clearColor(0, 0, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const coordinate = gl.getAttribLocation(program, "vertex");
  const cameraUniform = gl.getUniformLocation(program, "camera");
  const ink = gl.getUniformLocation(program, "ink");
  const progress = gl.getUniformLocation(program, "progress");
  const pointSize = gl.getUniformLocation(program, "pointSize");
  gl.enableVertexAttribArray(coordinate);

  function upload(values, stride) {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(values), gl.STATIC_DRAW);
    return { buffer, stride, count: values.length / stride };
  }

  function uploadLines(lines) {
    const segments = lines.flatMap(line => line.slice(1).flatMap((end, i) => [...line[i], ...end]));
    return upload(segments, 3);
  }

  function draw(geometry, mode, rgb, alpha, drawn = 1, size = 1) {
    gl.bindBuffer(gl.ARRAY_BUFFER, geometry.buffer);
    gl.vertexAttribPointer(coordinate, geometry.stride, gl.FLOAT, false, 0, 0);
    // Short vertices default to a W value of one, so non-route geometry uses progress >= 1.
    gl.uniform4f(ink, ...rgb, alpha);
    gl.uniform1f(progress, drawn);
    gl.uniform1f(pointSize, size);
    gl.drawArrays(mode, 0, geometry.count);
  }

  const terrainLines = uploadLines(terrain);
  const roadLines = uploadLines(roads);
  const routes = [upload(ribbon(route, .053), 4), upload(ribbon(withStop, .053), 4)];
  const endpoints = upload([route[0], route.at(-1)].flatMap(([x, z]) => point(x, z, .076)), 3);
  const fuelMarker = upload(point(...fuelStop, .076), 3);

  return function render(camera, stopped, drawn, pixelRatio) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform4fv(cameraUniform, camera);
    draw(terrainLines, gl.LINES, color.terrain, .27);
    draw(roadLines, gl.LINES, color.roads, .46);
    draw(routes[Number(stopped)], gl.TRIANGLE_STRIP, color.route, 1, drawn);
    draw(endpoints, gl.POINTS, color.marker, .98, 1, 14 * pixelRatio);
    if (stopped) draw(fuelMarker, gl.POINTS, color.marker, 1, 1, 16 * pixelRatio);
  };
}

function makeFallback(canvas) {
  const ctx = canvas.getContext("2d");
  const toPixel = (worldPoint, camera) => {
    const [x, y] = project(worldPoint, camera);
    return [(x + 1) * canvas.width / 2, (1 - y) * canvas.height / 2];
  };

  function line(positions, camera) {
    ctx.beginPath();
    positions.forEach((position, index) => {
      const [x, y] = toPixel(position, camera);
      if (index) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.stroke();
  }

  return function render(camera, stopped, _drawn, pixelRatio) {
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineWidth = pixelRatio * .65;
    ctx.strokeStyle = "#323637";
    terrain.forEach(points => line(points, camera));
    ctx.strokeStyle = "#505858";
    roads.forEach(points => line(points, camera));
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#b0c9db";
    ctx.lineWidth = pixelRatio * 2.4;
    line((stopped ? withStop : route).map(([x, z]) => point(x, z, .075)), camera);

    ctx.lineWidth = pixelRatio;
    ctx.strokeStyle = "#dce8ef";
    ctx.fillStyle = "#dce8ef";
    [route[0], route.at(-1), ...(stopped ? [fuelStop] : [])].forEach(([x, z]) => {
      const [px, py] = toPixel(point(x, z, .076), camera);
      ctx.beginPath();
      ctx.arc(px, py, 5 * pixelRatio, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px, py, 2 * pixelRatio, 0, 2 * Math.PI);
      ctx.fill();
    });
  };
}

export function connectRouteMap(visual, fuelLabel) {
  let canvas = visual.querySelector("canvas");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const pointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  let renderScene;
  let visible = false;
  let active = true;
  let stopped = false;
  let yaw = .14;
  let targetYaw = yaw;
  let started = null;
  let frame = 0;

  function fallBack() {
    const replacement = canvas.cloneNode();
    canvas.replaceWith(replacement);
    canvas = replacement;
    renderScene = makeFallback(canvas);
    canvas.dataset.renderer = "canvas";
  }

  function init() {
    if (renderScene) return;
    try {
      renderScene = makeWebGL(canvas);
    } catch {
      // The route remains usable with a canvas renderer when WebGL initialization fails.
    }
    if (renderScene) {
      canvas.dataset.renderer = "webgl";
      canvas.addEventListener("webglcontextlost", () => {
        fallBack();
        schedule();
      }, { once: true });
    } else {
      fallBack();
    }
  }

  function schedule() {
    if (visible && active && !frame) frame = requestAnimationFrame(draw);
  }

  function draw(now) {
    frame = 0;
    if (!visible || !active) return;
    const { clientWidth: width, clientHeight: height } = visual;
    if (!width || !height) return;
    init();

    const pixelRatio = Math.min(2, window.devicePixelRatio || 1);
    const pixelWidth = Math.round(width * pixelRatio);
    const pixelHeight = Math.round(height * pixelRatio);
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;

    yaw += (targetYaw - yaw) * (reduced.matches ? 1 : .12);
    started ??= now;
    const time = Math.min(1, (now - started) / 940);
    const drawn = reduced.matches ? 1 : .12 + .88 * (1 - (1 - time) ** 2.4);
    const camera = cameraFor(width, height, yaw);
    renderScene(camera, stopped, drawn, pixelRatio);

    if (stopped) {
      const [x, y] = project(point(...fuelStop, .076), camera);
      fuelLabel.style.left = `${(x + 1) * 50}%`;
      fuelLabel.style.top = `${(1 - y) * 50}%`;
      fuelLabel.hidden = false;
    }
    if (!reduced.matches && (time < 1 || Math.abs(targetYaw - yaw) > .0005)) schedule();
  }

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }).observe(visual);
  new ResizeObserver(schedule).observe(visual);
  reduced.addEventListener("change", () => {
    if (reduced.matches) targetYaw = .14;
    schedule();
  });

  visual.addEventListener("pointermove", ({ clientX }) => {
    if (!pointer.matches || reduced.matches) return;
    const { left, width } = visual.getBoundingClientRect();
    targetYaw = .14 + ((clientX - left) / width - .5) * .22;
    schedule();
  });
  visual.addEventListener("pointerleave", () => {
    targetYaw = .14;
    schedule();
  });

  return {
    update(isNavigation, hasStop) {
      if (hasStop && !stopped) started = null;
      active = isNavigation;
      stopped = hasStop;
      fuelLabel.hidden = !stopped;
      schedule();
    },
  };
}
