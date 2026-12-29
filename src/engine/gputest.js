// A short test of the graphics chip, before the first load builds anything (tier.js keeps the result per chip): how fast it
// shades pixels (noise, as the game's materials are) and how fast it places blades. ~0.25 s, stopped at 0.5 s, once.
// Each part is drawn twice as often until one round takes 8 ms, then again for 0.1 s: the best, for a chip wakes slowly.
const VS = `#version 300 es
precision highp int; uniform int blades; out vec2 u; flat out float s;
float h(float n){return fract(sin(n)*43758.5453);}
void main(){
  if(blades==0){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);u=p*8.;s=0.;gl_Position=vec4(p,0,1);return;}
  float i=float(gl_InstanceID),b=0.;for(int k=0;k<24;k++)b+=h(i+float(k)*7.1);
  vec2 q=vec2(h(i),h(i+.5))*1.9-.95+vec2(gl_VertexID==1?.004:0.,gl_VertexID==2?.008:0.);u=q;s=b;gl_Position=vec4(q,0,1);}`;
const FS = `#version 300 es
precision highp float; precision highp int; uniform int blades; in vec2 u; flat in float s; out vec4 o;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){if(blades==1){o=vec4(fract(s),0,0,1);return;}float a=0.;vec2 p=u;for(int k=0;k<12;k++){a+=n(p);p=p*1.7+a*.01;}o=vec4(a/12.,0,0,1);}`;
const SIZE = 512, BLADES = 60000;

// { px: millions of test pixels a second, tri: millions of test blades a second }, or null where it cannot run
export function gpuTest(gl) {
  const end = performance.now() + 500;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram(), dot = new Uint8Array(4);
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, SIZE, SIZE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, gl.getParameter(gl.TEXTURE_BINDING_2D), 0);
  gl.viewport(0, 0, SIZE, SIZE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); // (blended: no layer may be skipped)
  const blades = gl.getUniformLocation(pr, 'blades');
  const run = (mode, n) => { // ms of n rounds, waited for
    gl.uniform1i(blades, mode);
    const t = performance.now();
    for (let i = 0; i < n; i++) { if (mode) gl.drawArraysInstanced(gl.TRIANGLES, 0, 3, BLADES); else gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);
    return Math.max(0.05, performance.now() - t);
  };
  const rate = (mode, unit) => {
    run(mode, 1); // the pipeline's own making
    let n = 1, ms = run(mode, 1);
    while (ms < 8 && n < 4096 && performance.now() < end) { n *= 2; ms = run(mode, n); }
    for (const t = performance.now(); performance.now() - t < 110 && performance.now() < end;) ms = Math.min(ms, run(mode, n));
    return Math.round(unit * n / ms / 100) / 10;
  };
  return { px: rate(0, SIZE * SIZE), tri: rate(1, BLADES) };
}
