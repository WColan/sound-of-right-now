import { FIELDS, STATE, WHY } from './fields.js';
export const pack = w => Float64Array.from(FIELDS, k => (typeof w[k] === 'number' ? w[k] : NaN));
export const unpack = a => Object.fromEntries(STATE.map((k, i) => [k, a[i]]));

let bytes = null;
export const engineBytes = () => bytes ??= fetch(new URL('now.wasm', document.baseURI)).then(r => { if (!r.ok) throw new Error('engine ' + r.status); return r.arrayBuffer(); }).catch(e => { bytes = null; throw e; });

/** A silent copy on the main thread that turns readings into feelings for the picture. */
export async function peeker() {
  const x = (await WebAssembly.instantiate(await engineBytes(), {})).instance.exports, n = x.now_new(48000);
  return (world, unix = Date.now() / 1000) => { new Float64Array(x.memory.buffer, x.now_world(n), FIELDS.length).set(pack(world)); return unpack(new Float32Array(x.memory.buffer, x.now_peek(n, unix), STATE.length)); };
}

// iPhones mute web audio with the ring switch unless the page may choose its audio session, which embedded pages
// may not. Playing any media element, even a silent one, has the same effect.
function hush() {
  if (!/iP(hone|ad|od)/.test(navigator.userAgent) && !(navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent))) return null;
  const n = 8000 * 4, b = new DataView(new ArrayBuffer(44 + n * 2)), t = (o, s) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt()));
  t(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); t(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 8000, true); b.setUint32(28, 16000, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); t(36, 'data'); b.setUint32(40, n * 2, true);
  const a = new Audio(URL.createObjectURL(new Blob([b.buffer], { type: 'audio/wav' }))); a.loop = true; a.setAttribute('playsinline', ''); return a;
}

export class Sound {
  constructor() { this.onNote = this.onState = () => {}; }
  /** Must be called from a tap. */
  async open() {
    // iPhones otherwise treat web audio as a sound effect and mute it with the silent switch
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
    this.quiet = hush(); this.quiet?.play().catch(() => {});
    this.ctx = new AudioContext({ latencyHint: 'playback', sampleRate: 48000 });
    const resumed = this.ctx.resume();
    await this.ctx.audioWorklet.addModule(new URL('worklet.js', document.baseURI));
    this.gain = this.ctx.createGain();
    // A ring of speakers, if one was asked for and the sound card has the channels
    const want = Math.round(this.ring || 0), d = this.ctx.destination; this.outs = want >= 3 && want <= 8 && d.maxChannelCount >= want ? want : 2;
    if (want && this.outs === 2) console.warn(`${want} speakers requested, ${d.maxChannelCount} channels available. Using stereo.`);
    if (this.outs > 2) { d.channelCount = this.outs; for (const n of [d, this.gain]) n.channelInterpretation = 'discrete'; this.gain.channelCount = this.outs; this.gain.channelCountMode = 'explicit'; }
    this.gain.connect(d);
    await resumed; this.wasm = await engineBytes();
  }
  /** The moment the engine believes it is. It stops while audio is suspended, and drifts by seconds over days. */
  get clock() { return this.from + this.ctx.currentTime; }
  play(world, unix = Date.now() / 1000) {
    this.from = unix - this.ctx.currentTime; this.heard = performance.now();
    const old = this.node;
    if (old) { old.port.postMessage({ type: 'fade', to: 0 }); setTimeout(() => { old.port.postMessage({ type: 'end' }); old.disconnect(); }, 2600); }
    const node = this.node = new AudioWorkletNode(this.ctx, 'now', { numberOfInputs: 0, outputChannelCount: [this.outs], processorOptions: { outs: this.outs, wasm: this.wasm, fields: FIELDS.length, states: STATE.length } });
    node.port.onmessage = ({ data: m }) => {
      if (node !== this.node) return; this.heard = performance.now();
      if (m.ev) for (let i = 0; i < m.ev.length; i += 9) this.onNote({ role: m.ev[i], inst: m.ev[i + 1], midi: m.ev[i + 2], level: m.ev[i + 3], az: m.ev[i + 4], el: m.ev[i + 5], dur: m.ev[i + 6], id: m.ev[i + 7] });
      if (m.st) this.onState(unpack(m.st));
      if (m.why) this.onWhy?.(m.why);
    };
    node.onprocessorerror = () => { if (node === this.node) this.heard = -1e9; };
    node.connect(this.gain);
    node.port.postMessage({ type: 'output', mode: this.mode ?? 1 });
    node.port.postMessage({ type: 'start', world: pack(world), unix });
  }
  update(world) { this.node?.port.postMessage({ type: 'update', world: pack(world) }); }
  ask() { this.node?.port.postMessage({ type: 'why', size: WHY }); }
  output(mode) { this.mode = mode; this.node?.port.postMessage({ type: 'output', mode }); }
  /** Call from a tap where possible: iPhones only start sound that way. */
  wake() { this.quiet?.play().catch(() => {}); this.volume(1); return this.ctx?.resume(); }
  sleep() { this.quiet?.pause(); return this.ctx?.suspend(); }
  volume(v) { this.gain?.gain.setTargetAtTime(v * v, this.ctx.currentTime, .08); }
  get latency() { return (this.ctx?.outputLatency || this.ctx?.baseLatency || 0) + .02; }
}
