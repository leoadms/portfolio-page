/* The mesh: points, Delaunay triangles, water simulation and WebGL drawing.
   Values to tune live in settings.js, not here. */
{
const DEFAULTS = {
  meshSize: 90, irregularity: 0.75, radius: 240, falloff: 1.5, push: 1, spread: 0.3, waves: 0.5, waveSpeed: 280, calm: 10, speed: 1,
  drift: 0, driftSpeed: 1, colorA: "#0f2a4f", colorMid: "#8ea9ba", colorB: "#e6c08a", angle: 25, colorShift: 0.5,
  relief: 0.5, edgeWidth: 1, edgeOpacity: 0.35, edgeColor: "#ffffff",
  textColor: "#ffffff", textPlace: "top left",
  // gap = distance from the line above, baseline to baseline
  lines: [
    { text: "leo adams", font: "Host Grotesk", weight: 700, size: 16, gap: 23 },
    { text: "designer, architect, teacher", font: "Host Grotesk", weight: 400, size: 16, gap: 23 },
    { text: "based in stuttgart, germany", font: "Host Grotesk", weight: 400, size: 16, gap: 23 },
    { text: "more", font: "Host Grotesk", weight: 700, size: 16, gap: 23, button: true }
  ],
  // the text after a click on "more"; a button line always leads to the other page
  page2: [
    { text: "your text goes here", font: "Host Grotesk", weight: 400, size: 16, gap: 23 },
    { text: "back", font: "Host Grotesk", weight: 700, size: 16, gap: 23, button: true }
  ],
  // always at the lower left; link = a web address or an email address
  links: ["email", "instagram", "linkedin"].map(text => ({ text, font: "Host Grotesk", weight: 400, size: 16, gap: 23, link: "" }))
};
const S = { ...DEFAULTS, ...window.MESH_SETTINGS };
const canvas = document.getElementById("mesh");
const calm = matchMedia("(prefers-reduced-motion: reduce)");

/* ---------- mesh ---------- */
let W = 0, H = 0, step = 0, limit = 0;
let points, tris;   // x, y, height, phase of each point; corner numbers of each triangle

// same sequence on every visit, so the layout Leo tuned is the layout visitors get
function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function build() {
  W = innerWidth; H = innerHeight;
  limit = S.radius * 0.5;
  // points continue outside the window, so a drag at the border never shows a gap
  const pad = limit + S.drift + S.meshSize * 1.5;
  // 5 px fits a 2560 x 1440 window; only larger ones get a slightly coarser mesh at that setting
  step = Math.max(S.meshSize, Math.sqrt(((W + 2 * pad) * (H + 2 * pad)) / 220000));
  const rowH = step * 0.866, rnd = random(7);
  const cols = Math.ceil((W + 2 * pad) / step) + 1, rows = Math.ceil((H + 2 * pad) / rowH) + 1, n = cols * rows;
  points = new Float32Array(Math.ceil(n / WIDE) * WIDE * 4);
  const flat = new Float64Array(n * 2), j = step * S.irregularity * 0.95;
  for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) {
    points[4 * i] = flat[2 * i] = -pad + (c + (r % 2) / 2) * step + (rnd() - 0.5) * j;
    points[4 * i + 1] = flat[2 * i + 1] = -pad + r * rowH + (rnd() - 0.5) * j;
    points[4 * i + 2] = (rnd() - 0.5) * step;
    points[4 * i + 3] = rnd() * 6.283;
  }
  tris = new Delaunator(flat).triangles;
  newMesh = true;
  fill();
}

/* ---------- colour: mixed in OKLab so the middle stays clean ---------- */
const STEPS = 512, ramp = new Float32Array((STEPS + 1) * 4);
let edge = [1, 1, 1];
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
const toLinear = v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
const toSrgb = v => v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;
function oklab(hex) {
  const [r, g, b] = rgb(hex).map(toLinear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
          1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
          0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function colours() {
  const stops = [S.colorA, S.colorMid, S.colorB].map(oklab);
  for (let i = 0; i <= STEPS; i++) {
    const at = i / STEPS * 2, A = stops[at < 1 ? 0 : 1], B = stops[at < 1 ? 1 : 2];
    const [L, a, b] = A.map((v, k) => v + (B[k] - v) * (at < 1 ? at : at - 1));
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
     -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
     -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
      .forEach((v, k) => { ramp[i * 4 + k] = toSrgb(Math.max(0, v)); });
  }
  edge = rgb(S.edgeColor);
  newRamp = true;
}

/* ---------- water ----------
   The movement is a shallow basin of water on a coarse grid. The cursor is the hand: it pushes a
   flow (U, V) that swirls on by itself, and raises waves (E) that cross the page and come back
   from its borders. X, Y is how far the surface has been carried; the mesh floats on that. */
const TICK = 1 / 120;
const cursor = { on: false, x: 0, y: 0, px: 0, py: 0 };   // p = where the water has got to
let clock = 0;
let cell = 0, gw = 0, gh = 0, row = 0, left = 0, top = 0;
let U, V, U2, V2, P, D, E, F, X, Y, water;

function fill() {   // a still basin a little larger than the window
  cell = Math.max(32, Math.sqrt(W * H / 3000));
  gw = Math.ceil(W / cell) + 2; gh = Math.ceil(H / cell) + 2; row = gw + 2;   // plus a border ring
  left = (W - gw * cell) / 2; top = (H - gh * cell) / 2;
  [U, V, U2, V2, P, D, E, F, X, Y] = Array.from({ length: 10 }, () => new Float32Array(row * (gh + 2)));
  water = new Float32Array(row * (gh + 2) * 4);
}

// border ring: sx, sy = -1 where the value turns back at that wall
function border(A, sx, sy) {
  for (let j = 1; j <= gh; j++) { const r = j * row; A[r] = sx * A[r + 1]; A[r + gw + 1] = sx * A[r + gw]; }
  const end = (gh + 1) * row;
  for (let i = 0; i < row; i++) { A[i] = sy * A[i + row]; A[end + i] = sy * A[end - row + i]; }
}

// one step; the hand moves from (ax, ay) by (mx, my). Returns true while the water still moves.
function tick(ax, ay, mx, my) {
  const fade = 3 / S.calm, keep = Math.exp(-fade * TICK), home = 1.5, h = cell;

  // the hand: water slips around it, so fast strokes push only a little harder than slow ones
  const way = Math.hypot(mx, my) / TICK;
  if (way) {
    const cx = mx / TICK / (1 + way / 1000), cy = my / TICK / (1 + way / 1000), R = S.radius;
    const grip = 1 - Math.exp(-8 * S.push * Math.min(1, way / 100) * TICK);
    const i0 = Math.max(1, Math.floor((ax - R - left) / h)), i1 = Math.min(gw, Math.ceil((ax + R - left) / h) + 1);
    const j0 = Math.max(1, Math.floor((ay - R - top) / h)), j1 = Math.min(gh, Math.ceil((ay + R - top) / h) + 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const qx = left + (i - 0.5) * h - ax, qy = top + (j - 0.5) * h - ay, q = (qx * qx + qy * qy) / (R * R);
      if (q >= 1) continue;
      const g = (1 - q) ** S.falloff, k = j * row + i;
      U[k] += (cx - U[k]) * g * grip; V[k] += (cy - V[k]) * g * grip;
      // water piles up in front of the hand and dips behind it
      F[k] += (qx * cx + qy * cy) * g * (1 - q) / (R * R) * 40 * S.push * TICK;
    }
  }

  // flow: carried along by itself, spread a little, slowly fading
  border(U, -1, 1); border(V, 1, -1);
  const thick = Math.min(0.2, S.spread * 8000 * TICK / (h * h)), s = TICK / h;
  for (let j = 1; j <= gh; j++) for (let i = 1, k = j * row + 1; i <= gw; i++, k++) {
    const x = Math.min(gw + 0.5, Math.max(0.5, i - U[k] * s)), y = Math.min(gh + 0.5, Math.max(0.5, j - V[k] * s));
    const a = x | 0, b = y | 0, fx = x - a, fy = y - b, m = b * row + a;
    const w0 = (1 - fx) * (1 - fy), w1 = fx * (1 - fy), w2 = (1 - fx) * fy, w3 = fx * fy;
    U2[k] = (w0 * U[m] + w1 * U[m + 1] + w2 * U[m + row] + w3 * U[m + row + 1]
      + thick * (U[k - 1] + U[k + 1] + U[k - row] + U[k + row] - 4 * U[k])) * keep;
    V2[k] = (w0 * V[m] + w1 * V[m + 1] + w2 * V[m + row] + w3 * V[m + row + 1]
      + thick * (V[k - 1] + V[k + 1] + V[k - row] + V[k + row] - 4 * V[k])) * keep;
  }
  [U, U2, V, V2] = [U2, U, V2, V];
  border(U, -1, 1); border(V, 1, -1);

  // water cannot be squeezed: what is pushed away here has to flow back around there
  for (let j = 1; j <= gh; j++) for (let i = 1, k = j * row + 1; i <= gw; i++, k++)
    D[k] = 0.5 * (U[k + 1] - U[k - 1] + V[k + row] - V[k - row]);
  for (let n = 0; n < 10; n++) {
    for (let j = 1; j <= gh; j++) for (let i = 1, k = j * row + 1; i <= gw; i++, k++)
      P[k] += 1.6 * ((P[k - 1] + P[k + 1] + P[k - row] + P[k + row] - D[k]) / 4 - P[k]);
    border(P, 1, 1);
  }

  // waves, and the surface following flow and waves
  const c2 = (S.waveSpeed / h) ** 2 * TICK;
  // a stroke at the border can raise the level everywhere, which nobody sees but never drains
  let level = 0;
  for (let j = 1; j <= gh; j++) for (let i = 1, k = j * row + 1; i <= gw; i++, k++) level += E[k];
  level /= gw * gh;
  let most = 0;
  for (let j = 1; j <= gh; j++) for (let i = 1, k = j * row + 1; i <= gw; i++, k++) {
    U[k] -= 0.5 * (P[k + 1] - P[k - 1]); V[k] -= 0.5 * (P[k + row] - P[k - row]);
    X[k] += (U[k] * 0.8 - X[k] * home) * TICK; Y[k] += (V[k] * 0.8 - Y[k] * home) * TICK;
    D[k] = E[k - 1] + E[k + 1] + E[k - row] + E[k + row] - 4 * E[k];
    most = Math.max(most, Math.abs(X[k]), Math.abs(Y[k]), Math.abs(U[k]) * 0.3, Math.abs(V[k]) * 0.3, Math.abs(E[k] - level) * 60, Math.abs(F[k]) * 30);
  }
  for (let j = 1; j <= gh; j++) for (let i = 1, k = j * row + 1; i <= gw; i++, k++) {
    F[k] = (F[k] + c2 * D[k]) * keep; E[k] += F[k] * TICK + 0.004 * D[k] - level;
  }
  border(E, 1, 1);
  if (most > 0.25) return true;
  for (const A of [U, V, P, E, F, X, Y]) A.fill(0);
  return false;
}

/* ---------- drawing ----------
   The mesh itself is sent to the graphics card once. Each frame only the small water grid is
   sent, and the card moves, shades and colours every triangle, so very fine meshes stay smooth. */
let gl, uni, slots, scale = 1, newMesh = true, newRamp = true;
const WIDE = 2048;   // points per row of the point texture
const VERT = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in uvec3 tri; uniform sampler2D points, water, ramp;
uniform vec2 size, origin, way; uniform ivec2 grid;
uniform float cell, limit, lift, relief, shift, drift, clock;
flat out vec3 col; out vec3 bar;
vec2 rest;   // sum of the three rest positions
vec4 corner(uint i){   // position, height, distance moved
  vec4 p=texelFetch(points,ivec2(i%${WIDE}u,i/${WIDE}u),0); rest+=p.xy;
  vec2 g=clamp((p.xy-origin)/cell+.5,vec2(1),vec2(grid)-.01), f=fract(g); ivec2 k=ivec2(g);
  vec3 w=mix(mix(texelFetch(water,k,0).xyz,texelFetch(water,k+ivec2(1,0),0).xyz,f.x),
    mix(texelFetch(water,k+ivec2(0,1),0).xyz,texelFetch(water,k+ivec2(1,1),0).xyz,f.x),f.y);
  vec2 d=w.xy/sqrt(1.+dot(w.xy,w.xy)/(limit*limit));   // never past the limit
  float l=length(d);
  return vec4(p.xy+d+drift*vec2(cos(clock*.7+p.w),sin(clock*.9+p.w*1.7)),(p.z+l*.3+w.z*lift)*relief,l); }
void main(){
  rest=vec2(0); vec4 a=corner(tri.x), b=corner(tri.y), c=corner(tri.z);
  // facet shading: waves tilt the facets, so the light runs across with them
  vec3 m=cross(b.xyz-a.xyz,c.xyz-a.xyz); m*=(m.z<0.?-1.:1.)/max(length(m),1e-9);
  float shade=1.+(dot(m,vec3(-.36,-.36,.857))-.857)*.9;
  // where the mesh is displaced the colour moves along the gradient and turns back at its end
  float g=clamp(.5+dot(rest/3.-size*.5,way),0.,1.)+shift*(a.w+b.w+c.w)/3./limit*2.;
  g=mod(g,2.); if(g>1.) g=2.-g;
  col=texelFetch(ramp,ivec2(int(g*${STEPS}.+.5),0),0).rgb*shade;
  bar=vec3(gl_VertexID==0,gl_VertexID==1,gl_VertexID==2);
  vec2 p=gl_VertexID==0?a.xy:gl_VertexID==1?b.xy:c.xy;
  gl_Position=vec4(p.x/size.x*2.-1.,1.-p.y/size.y*2.,0,1); }`;
const FRAG = `#version 300 es
precision highp float; flat in vec3 col; in vec3 bar; uniform vec4 line; uniform float width; out vec4 o;
void main(){ vec3 d=bar/max(fwidth(bar),1e-6); float e=min(d.x,min(d.y,d.z));
  o=vec4(mix(col,line.rgb,line.a*clamp(width*.5+.5-e,0.,1.)*min(1.,width)),1); }`;

function setupGL() {
  gl = canvas.getContext("webgl2", { alpha: false, antialias: true, powerPreference: "high-performance" });
  if (!gl) return false;
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(prog)); gl = null; return false; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  const at = gl.getAttribLocation(prog, "tri");
  gl.enableVertexAttribArray(at);
  gl.vertexAttribIPointer(at, 3, gl.UNSIGNED_INT, 0, 0);
  gl.vertexAttribDivisor(at, 1);
  uni = {};
  for (let i = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); i--;) {
    const { name } = gl.getActiveUniform(prog, i);
    uni[name] = gl.getUniformLocation(prog, name);
  }
  slots = {};
  ["points", "water", "ramp"].forEach((name, i) => {
    slots[name] = i;
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.uniform1i(uni[name], i);
  });
  newMesh = newRamp = true;
  return true;
}
function send(name, w, h, data) {
  gl.activeTexture(gl.TEXTURE0 + slots[name]);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, data);
}

function draw() {
  if (newMesh) {
    send("points", WIDE, points.length / 4 / WIDE, points);
    gl.bufferData(gl.ARRAY_BUFFER, tris, gl.STATIC_DRAW);
    newMesh = false;
  }
  if (newRamp) { send("ramp", STEPS + 1, 1, ramp); newRamp = false; }
  const lean = S.waves * S.radius * S.radius * 0.25 / (2 * cell);
  for (let j = 1; j <= gh; j++) for (let i = 1, k = j * row + 1; i <= gw; i++, k++) {
    water[4 * k] = X[k] - lean * (E[k + 1] - E[k - 1]);
    water[4 * k + 1] = Y[k] - lean * (E[k + row] - E[k - row]);
    water[4 * k + 2] = E[k];
  }
  send("water", row, gh + 2, water);

  const a = S.angle * Math.PI / 180, gx = Math.cos(a), gy = Math.sin(a), span = Math.abs(gx) * W + Math.abs(gy) * H;
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.uniform2f(uni.size, W, H); gl.uniform2f(uni.origin, left, top); gl.uniform2f(uni.way, gx / span, gy / span);
  gl.uniform2i(uni.grid, gw, gh);
  gl.uniform1f(uni.cell, cell); gl.uniform1f(uni.limit, limit); gl.uniform1f(uni.lift, S.waves * S.radius * 0.35);
  gl.uniform1f(uni.relief, S.relief * 0.9); gl.uniform1f(uni.shift, S.colorShift);
  gl.uniform1f(uni.drift, calm.matches ? 0 : Math.min(S.drift, step * 0.25));   // more would fold small triangles
  gl.uniform1f(uni.clock, clock);
  gl.uniform4f(uni.line, ...edge, S.edgeOpacity);
  gl.uniform1f(uni.width, S.edgeWidth * scale);
  gl.drawArraysInstanced(gl.TRIANGLES, 0, 3, tris.length / 3);
}

/* ---------- loop: runs only while something moves ---------- */
let frame = 0, last = 0, owed = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now; owed += dt * S.speed;
  clock += dt * S.driftSpeed;
  const steps = Math.floor(owed / TICK);
  let moving = steps === 0;
  if (steps) {
    owed -= steps * TICK;
    const mx = cursor.on ? (cursor.x - cursor.px) / steps : 0, my = cursor.on ? (cursor.y - cursor.py) / steps : 0;
    for (let i = 0; i < steps; i++) moving = tick(cursor.px + mx * i, cursor.py + my * i, mx, my);
    cursor.px = cursor.x; cursor.py = cursor.y;
  }
  draw();
  frame = moving || (S.drift && !calm.matches) ? requestAnimationFrame(loop) : 0;
}
function wake() {
  if (!frame && gl) { last = performance.now(); owed = TICK; frame = requestAnimationFrame(loop); }
}

function resize() {
  scale = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * scale); canvas.height = Math.round(innerHeight * scale);
  build(); place(); if (gl) { draw(); wake(); }
}

/* ---------- text ---------- */
function place() {
  const box = document.getElementById("text"), nav = document.getElementById("links").getBoundingClientRect();
  document.documentElement.style.setProperty("--foot", nav.height ? nav.height + 24 + "px" : "0px");
  box.classList.remove("long");
  const all = box.getBoundingClientRect();
  box.classList.toggle("long", all.height > innerHeight - 2 * Math.min(40, Math.max(20, innerWidth * 0.03)) - (nav.height && nav.height + 24));
}
const FALLBACK = f => `"${f}", ${f === "Source Serif 4" ? "Georgia, serif" : f === "IBM Plex Mono" ? "monospace" : "Helvetica, Arial, sans-serif"}`;
const ruler = document.createElement("canvas").getContext("2d");
const PAGES = ["lines", "page2"];
let page = location.hash === "#more" ? 1 : 0;
function address(link) {   // only web and email addresses become links
  const to = (link || "").trim();
  if (/^mailto:|^https?:\/\//i.test(to)) return to;
  if (/^[^\s@\/]+@[^\s@\/]+$/.test(to)) return "mailto:" + to;
  return /^[\w-]+(\.[\w-]+)+([\/?#]\S*)?$/.test(to) ? "https://" + to : "";
}
function set(box, list) {
  let below = 0;   // from the baseline of the line above to the bottom of its box
  box.replaceChildren(...list.map((l, i) => {
    const el = document.createElement(l.button ? "button" : "link" in l ? (address(l.link) ? "a" : "span") : i ? "p" : "h1");
    if (el.tagName === "A") {
      el.href = address(l.link);
      if (!el.href.startsWith("mailto:")) { el.target = "_blank"; el.rel = "noopener"; }
    }
    if (l.button) { el.type = "button"; }
    el.textContent = l.text || "\u00a0";
    ruler.font = `${l.weight} ${l.size}px ${FALLBACK(l.font)}`;
    const m = ruler.measureText("x"), high = Math.max(l.gap, l.size);   // high also spaces a line that wraps
    const above = (high + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
    el.style.cssText = `font-family:${FALLBACK(l.font)};font-weight:${l.weight};font-size:${l.size}px;line-height:${high}px;margin-top:${i ? l.gap - above - below : 0}px`;
    below = high - above;
    return el;
  }));
}
function text() {
  const box = document.getElementById("text"), nav = document.getElementById("links");
  set(box, S[PAGES[page]]); set(nav, S.links);
  box.style.color = nav.style.color = S.textColor; box.dataset.place = S.textPlace;
  place();
}
function turn(to) {   // only the text changes, the water keeps moving
  if (to === page) return;
  page = to; document.getElementById("text").scrollTop = 0;
  text(); wake(); if (gl && !frame) draw();
  dispatchEvent(new Event("pageturn"));
}
document.getElementById("text").addEventListener("click", e => {
  if (!e.target.closest("button")) return;
  const to = 1 - page;
  if (location.hash === "#studio") turn(to);
  else location.hash = to ? "more" : "";   // so the browser's back button works too
  if (!e.detail) setTimeout(() => document.querySelector("#text button")?.focus());   // keyboard
});
addEventListener("hashchange", () => { if (location.hash !== "#studio") turn(location.hash === "#more" ? 1 : 0); });
// fonts arrive after the first drawing, and each has its own height, so the lines are set again
document.fonts?.addEventListener("loadingdone", () => { text(); if (gl) draw(); });

/* ---------- start ---------- */
const enter = e => { cursor.on = true; cursor.x = cursor.px = e.clientX; cursor.y = cursor.py = e.clientY; };
addEventListener("pointerdown", e => { if (e.isPrimary) enter(e); });   // a new touch never drags from where the last one ended
addEventListener("pointermove", e => {   // on the whole page, so text and links never interrupt a stroke
  if (!e.isPrimary) return;
  if (e.target.closest?.("#studio")) { cursor.on = false; return; }
  if (!cursor.on) enter(e);
  cursor.x = e.clientX; cursor.y = e.clientY; wake();
});
document.documentElement.addEventListener("pointerleave", () => { cursor.on = false; });
addEventListener("pointercancel", () => { cursor.on = false; });
canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); cancelAnimationFrame(frame); frame = 0; gl = null; });
canvas.addEventListener("webglcontextrestored", () => { if (setupGL()) resize(); });
addEventListener("resize", resize);
calm.addEventListener("change", wake);

function apply(key) {
  if (!key || /^(lines|page2|links|text)/.test(key)) text();
  if (/^(color(A|Mid|B)|edgeColor)$/.test(key || "colorA")) colours();
  if (!key || /^(meshSize|irregularity|radius|drift)$/.test(key)) build();
  if (gl) { draw(); wake(); }
}
window.MESH = { settings: S, defaults: structuredClone(S), apply, turn, get page() { return PAGES[page]; } };

colours(); text();
if (setupGL()) resize();
else {   // no WebGL: the plain gradient
  canvas.style.background = `linear-gradient(${S.angle + 90}deg in oklab, ${S.colorA}, ${S.colorMid}, ${S.colorB})`;
}

// Leo's controls load only with #studio at the end of the address
function studio() {
  if (location.hash !== "#studio" || document.querySelector("script[src='studio.js']")) return;
  document.body.append(Object.assign(document.createElement("script"), { src: "studio.js" }));
}
addEventListener("hashchange", studio); studio();
}
