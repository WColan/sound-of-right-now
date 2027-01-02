// Audio thread: Sound of Now's engine with the riding band on top. Answers to the same name as the original.
class NowProcessor extends AudioWorkletProcessor {
  constructor(o) {
    super(); const p = o.processorOptions;
    this.x = new WebAssembly.Instance(new WebAssembly.Module(p.wasm), {}).exports; this.n = this.x.now_new(sampleRate); this.d = this.x.drive_new(sampleRate); this.k = 0;
    this.port.onmessage = ({ data: m }) => {
      const x = this.x, n = this.n;
      if (m.world) new Float64Array(x.memory.buffer, x.now_world(n), p.fields).set(m.world);
      if (m.type === 'ride') new Float32Array(x.memory.buffer, x.drive_want(this.d), m.v.length).set(m.v);
      if (m.type === 'area') x.drive_area(this.d, n, m.k, m.r ?? 1);
      if (m.type === 'hit') x.drive_event(this.d, n, m.k, m.a || 0, m.b || 0, m.c || 0);
      if (m.type === 'start') x.now_start(n, m.unix);
      if (m.type === 'update') x.now_update(n);
      if (m.type === 'fade') x.now_fade(n, m.to);
      if (m.type === 'output') x.now_output(n, m.mode);
      if (m.type === 'end') this.dead = true;
    };
    this.ns = p.states;
  }
  process(_, [out]) {
    if (this.dead) return false;
    const x = this.x, n = this.n; x.drive_render(this.d, n); const len = out[0].length, mem = x.memory.buffer;
    out[0].set(new Float32Array(mem, x.now_left(n), len)); if (out[1]) out[1].set(new Float32Array(mem, x.now_right(n), len));
    if (++this.k % 6 === 0) {
      const c = x.now_events(n), ev = c ? new Float32Array(mem, x.now_events_ptr(n), c * 9).slice() : null, st = this.k % 24 === 0 ? new Float32Array(mem, x.now_state(n), this.ns).slice() : null;
      if (ev || st) this.port.postMessage({ t: currentTime, ev, st, beat: x.drive_beat(n) });
    }
    return true;
  }
}
registerProcessor('now', NowProcessor);
