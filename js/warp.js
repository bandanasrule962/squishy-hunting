// Bends a flat picture over a squashed squishy, using the graphics chip (WebGL).
// If WebGL isn't there, it falls back to the slower way with small tiles.

export const GRID = 20; // the picture is cut into this many squares each way

const canvas = document.createElement('canvas');
canvas.width = canvas.height = 1024;
let gl = null;
let points = null;
const kept = new Map(); // pictures the graphics chip is holding on to
const MOST_KEPT = 24;

function setUp() {
  gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false });
  kept.clear();
  if (!gl) return;
  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, 'attribute vec2 at, uv; varying vec2 v; void main() { v = uv; gl_Position = vec4(at, 0.0, 1.0); }'));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, 'precision mediump float; varying vec2 v; uniform sampler2D pic; void main() { gl_FragColor = texture2D(pic, v); }'));
  gl.linkProgram(program);
  gl.useProgram(program);

  const uv = [], corners = [];
  for (let j = 0; j <= GRID; j++) for (let i = 0; i <= GRID; i++) uv.push(i / GRID, j / GRID);
  for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) {
    const a = j * (GRID + 1) + i, b = a + GRID + 1;
    corners.push(a, a + 1, b, a + 1, b + 1, b);
  }
  const attach = (name, data, use) => {
    const spot = gl.getAttribLocation(program, name);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, use);
    gl.enableVertexAttribArray(spot);
    gl.vertexAttribPointer(spot, 2, gl.FLOAT, false, 0, 0);
    return buffer;
  };
  attach('uv', new Float32Array(uv), gl.STATIC_DRAW);
  points = attach('at', new Float32Array(uv.length), gl.DYNAMIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(corners), gl.STATIC_DRAW);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
}
setUp();
// iPads can take the graphics chip away when the game is in the background.
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl = null; });
canvas.addEventListener('webglcontextrestored', setUp);

// `grid` is a list of [x, y] places on screen, row by row.
// Set picture.changed = true whenever the picture has been drawn on.
export function drawBent(ctx, picture, grid) {
  if (!gl) return drawTiles(ctx, picture, grid);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of grid) {
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  const wide = x1 - x0, tall = y1 - y0;
  const zoom = Math.min(2, 1024 / Math.max(wide, tall));
  const w = Math.max(1, Math.round(wide * zoom)), h = Math.max(1, Math.round(tall * zoom));
  const at = new Float32Array(grid.length * 2);
  grid.forEach(([x, y], i) => {
    at[i * 2] = ((x - x0) / wide) * 2 - 1;
    at[i * 2 + 1] = 1 - ((y - y0) / tall) * 2;
  });
  let texture = kept.get(picture);
  const isNew = !texture;
  if (isNew) {
    if (kept.size >= MOST_KEPT) {
      const [oldest, old] = kept.entries().next().value;
      gl.deleteTexture(old);
      kept.delete(oldest);
    }
    texture = gl.createTexture();
  }
  // The most recently used goes to the back of the queue.
  kept.delete(picture);
  kept.set(picture, texture);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  if (isNew) for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  if (isNew || picture.changed) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    picture.changed = false;
  }
  gl.viewport(0, 0, w, h);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.bindBuffer(gl.ARRAY_BUFFER, points);
  gl.bufferData(gl.ARRAY_BUFFER, at, gl.DYNAMIC_DRAW);
  gl.drawElements(gl.TRIANGLES, GRID * GRID * 6, gl.UNSIGNED_SHORT, 0);
  ctx.drawImage(canvas, 0, canvas.height - h, w, h, x0, y0, wide, tall);
}

function drawTiles(ctx, picture, grid) {
  const px = picture.width / GRID;
  for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) {
    const a = grid[j * (GRID + 1) + i], b = grid[j * (GRID + 1) + i + 1], c = grid[(j + 1) * (GRID + 1) + i];
    const w = i < GRID - 1 ? 1.03 : 1, h = j < GRID - 1 ? 1.03 : 1;
    ctx.save();
    ctx.transform(b[0] - a[0], b[1] - a[1], c[0] - a[0], c[1] - a[1], a[0], a[1]);
    ctx.drawImage(picture, i * px, j * px, px * w, px * h, 0, 0, w, h);
    ctx.restore();
  }
}
