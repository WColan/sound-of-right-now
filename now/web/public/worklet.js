// Audio thread: runs the Rust engine and reports what was played.
class NowProcessor extends AudioWorkletProcessor {
  constructor(o) {
    super();
    this.x = new WebAssembly.Instance(new WebAssembly.Module(o.processorOptions.wasm), {}).exports;
    this.n = this.x.now_new(sampleRate); this.k = 0; this.nf = o.processorOptions.fields; this.ns = o.processorOptions.states;
    this.outs = o.processorOptions.outs || 2; if (this.outs > 2) this.x.now_speakers(this.n, this.outs);
    this.port.onmessage = ({ data: m }) => {
      const x = this.x, n = this.n;
      if (m.world) new Float64Array(x.memory.buffer, x.now_world(n), this.nf).set(m.world);
      if (m.type === 'start') x.now_start(n, m.unix);
      if (m.type === 'update') x.now_update(n);
      if (m.type === 'fade') x.now_fade(n, m.to);
      if (m.type === 'output') x.now_output(n, m.mode);
      if (m.type === 'end') this.dead = true;
      if (m.type === 'why') this.port.postMessage({ why: new Float32Array(x.memory.buffer, x.now_why(n), m.size).slice() });
    };
  }
  process(_, [out]) {
    if (this.dead) return false;
    const x = this.x, n = this.n; x.now_render(n);
    const len = out[0].length, mem = x.memory.buffer;
    if (this.outs > 2) { const p = x.now_ring(n); for (let c = 0; c < out.length; c++) out[c].set(new Float32Array(mem, p + c * len * 4, len)); }
    else out[0].set(new Float32Array(mem, x.now_left(n), len)); if (this.outs === 2 && out[1]) out[1].set(new Float32Array(mem, x.now_right(n), len));
    if (++this.k % 8 === 0) {
      const c = x.now_events(n), ev = c ? new Float32Array(mem, x.now_events_ptr(n), c * 9).slice() : null;
      const st = this.k % 24 === 0 ? new Float32Array(mem, x.now_state(n), this.ns).slice() : null;
      if (ev || st) this.port.postMessage({ t: currentTime, ev, st });
    }
    return true;
  }
}
registerProcessor('now', NowProcessor);
