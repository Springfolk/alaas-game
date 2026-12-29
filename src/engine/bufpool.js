// Small GPU buffers share big ones. Safari gives every WebGPU buffer whole 16 KB pages, and the world has ~5000,
// most of them under 1 KB: half of the buffer memory was padding. `device.createBuffer` hands out a piece of a slab for
// a small vertex, index or uniform buffer; the calls that take a buffer put the slab and the offset in.
// A piece has what three uses of a GPUBuffer: size, usage, label, getMappedRange(), unmap(), destroy().
const U = typeof GPUBufferUsage === 'undefined' ? null : GPUBufferUsage;
const SMALL = 65536, SLAB = 1 << 20, ALIGN = 256; // (256: minUniformBufferOffsetAlignment)
const COPY = (b) => (b instanceof Piece ? b.slab : b), AT = (b, o = 0) => (b instanceof Piece ? b.offset + o : o);

class Piece {
  constructor(pool, slab, offset, room, d) { this.pool = pool; this.slab = slab; this.offset = offset; this.room = room; this.size = d.size; this.usage = d.usage; this.label = d.label || ''; this.data = d.mappedAtCreation ? new ArrayBuffer(d.size) : null; }
  getMappedRange() { return this.data; }
  unmap() { if (this.data) { this.pool.write(this.slab, this.offset, this.data); this.data = null; } }
  destroy() { if (this.room) { this.pool.free(this); this.room = 0; } }
}

export function poolBuffers(device) {
  const queue = device.queue, make = (d) => GPUDevice.prototype.createBuffer.call(device, d), group = device.createBindGroup.bind(device), write = queue.writeBuffer.bind(queue);
  const slabs = new Map(); // usage → { slab, at, spare: size → offsets freed }
  const ok = U.VERTEX | U.INDEX | U.UNIFORM | U.COPY_DST | U.COPY_SRC;
  const pool = {
    write,
    free(p) { const s = slabs.get(p.usage), l = s.spare.get(p.room) || []; l.push([p.slab, p.offset]); s.spare.set(p.room, l); },
  };
  device.createBuffer = (d) => {
    if (d.size > SMALL || !d.size || d.usage & ~ok || !(d.usage & U.COPY_DST)) return make(d);
    const room = Math.ceil(d.size / ALIGN) * ALIGN;
    let s = slabs.get(d.usage);
    if (!s) slabs.set(d.usage, s = { slab: null, at: SLAB, spare: new Map() });
    const old = s.spare.get(room)?.pop();
    if (old) { if (!d.mappedAtCreation) write(old[0], old[1], new Uint8Array(room)); return new Piece(pool, old[0], old[1], room, d); } // (a new buffer is zeros)
    if (s.at + room > SLAB) { s.slab = make({ label: 'slab', size: SLAB, usage: d.usage }); s.at = 0; }
    const p = new Piece(pool, s.slab, s.at, room, d);
    s.at += room;
    return p;
  };
  queue.writeBuffer = (b, o, ...rest) => write(COPY(b), AT(b, o), ...rest);
  device.createBindGroup = (d) => group({ label: d.label, layout: d.layout, entries: [...d.entries].map((e) => (e.resource?.buffer instanceof Piece
    ? { binding: e.binding, resource: { buffer: e.resource.buffer.slab, offset: AT(e.resource.buffer, e.resource.offset), size: e.resource.size ?? e.resource.buffer.size - (e.resource.offset || 0) } } : e)) });
  for (const E of [GPURenderPassEncoder, GPURenderBundleEncoder]) {
    const P = E.prototype;
    if (P.pooled) continue;
    const v = P.setVertexBuffer, i = P.setIndexBuffer;
    P.pooled = true;
    P.setVertexBuffer = function (n, b, o = 0, s) { if (b instanceof Piece) v.call(this, n, b.slab, b.offset + o, s ?? b.size - o); else if (s === undefined) v.call(this, n, b, o); else v.call(this, n, b, o, s); };
    P.setIndexBuffer = function (b, f, o = 0, s) { if (b instanceof Piece) i.call(this, b.slab, f, b.offset + o, s ?? b.size - o); else if (s === undefined) i.call(this, b, f, o); else i.call(this, b, f, o, s); };
  }
  const C = GPUCommandEncoder.prototype, copy = C.copyBufferToBuffer;
  if (!C.pooled) { C.pooled = true; C.copyBufferToBuffer = function (a, ao, b, bo, n) { return typeof ao === 'number' ? copy.call(this, COPY(a), AT(a, ao), COPY(b), AT(b, bo), n) : copy.apply(this, arguments); }; }
}
