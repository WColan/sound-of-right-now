// The page of Moments: pictures, newest first, one of them large, and a copy to keep.
const $ = i => document.getElementById(i), day = (m, o) => { try { return new Date(m.at).toLocaleDateString([], { timeZone: m.tz, ...o }); } catch { return new Date(m.at).toLocaleDateString([], o); } }, hour = m => { const o = { hour: 'numeric', minute: '2-digit' }; try { return new Date(m.at).toLocaleTimeString([], { timeZone: m.tz, ...o }); } catch { return new Date(m.at).toLocaleTimeString([], o); } };
const PAGE = 60;
export class Album {
  /** `rows` draws a list of facts. `go` rides at a Moment's mountain, `keep` keeps the one in front of the player, `shut` is told when the page closes. */
  constructor({ save, rows, go, keep, shut }) {
    Object.assign(this, { save, rows, go, keep, shut }); this.on = false; this.one = null; this.many = PAGE; this.pics = new Map();
    this.eye = new IntersectionObserver(all => { for (const e of all) if (e.isIntersecting) { this.eye.unobserve(e.target); this.fill(e.target.querySelector('img'), e.target.m); } }, { root: $('moments'), rootMargin: '300px' });
    $('m-close').onclick = () => this.back(); $('o-back').onclick = () => this.back(); $('m-more').onclick = () => { this.many += PAGE; this.draw(); };
    $('m-keep').onclick = async () => { const b = $('m-keep'); b.disabled = true; try { await this.keep(); } finally { b.disabled = false; b.focus({ focusVisible: false, preventScroll: true }); } }; $('o-go').onclick = () => { const m = this.one; if (m) this.go(m); };
    $('o-drop').onclick = () => { const b = $('o-drop'); if (b.dataset.sure) { const id = this.one?.id; this.back(); if (id) { this.pics.delete(id); this.save.drop(id); } return; } b.dataset.sure = 1; b.textContent = 'Delete this Moment'; };
    $('m-copy').onclick = () => this.copy(); $('m-load').onclick = () => $('m-file').click(); $('m-file').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const n = await this.save.load(await f.text()); this.say($('m-load'), `${n} added`); } catch { this.say($('m-load'), 'Not a SNOW copy'); } };
    if (globalThis.claude?.use) { $('m-copy').hidden = true; globalThis.claude.use('downloads').then(d => { this.downloads = d; $('m-copy').hidden = !d; }, () => {}); } // inside Claude a page can't start a download by itself
    save.on = () => { if (this.on) this.draw(); };
  }
  open(out) { this.on = true; this.one = null; this.many = PAGE; $('m-keep').hidden = !out; $('moments').hidden = false; $('moment').hidden = true; $('moments').scrollTop = 0; this.draw(); this.save.back(); (out ? $('m-keep') : $('m-close')).focus({ focusVisible: false, preventScroll: true }); }
  /** One step back: from one to all of them, from all of them out */
  back() { if (this.one) { const id = this.one.id; this.one = null; $('moment').hidden = true; $('moments').hidden = false; this.draw(); [...$('m-list').children].find(b => b.m.id === id)?.focus({ focusVisible: false }); } else if (this.on) { this.close(); this.shut(); } }
  close() { this.on = false; this.one = null; $('moments').hidden = $('moment').hidden = true; }
  async fill(img, m) { let jpg = this.pics.get(m.id); if (!jpg) { jpg = await this.save.picture(m.id); if (jpg) this.pics.set(m.id, jpg); if (this.pics.size > 90) this.pics.delete(this.pics.keys().next().value); } if (jpg) img.src = jpg; }
  /** Those already on the page stay as they are, so nothing flickers or loses its place */
  draw() {
    const all = this.save.moments, box = $('m-list'), have = new Map([...box.children].map(b => [b.m.id, b])), list = all.slice(0, this.many); $('m-none').hidden = all.length > 0; $('m-more').hidden = all.length <= this.many; $('m-where').textContent = this.save.far && this.save.synced ? 'Saved on this device and in Claude' : 'Saved on this device';
    box.replaceChildren(...list.map(m => {
      const old = have.get(m.id); if (old && !!old.m.pic === !!m.pic) return old; const b = document.createElement('button'), i = document.createElement('img'), n = document.createElement('b'), s = document.createElement('small'); b.type = 'button'; b.m = m; i.alt = ''; n.textContent = m.name; s.textContent = [m.hill, day(m, { day: 'numeric', month: 'short', year: 'numeric' })].filter(Boolean).join(', '); b.append(i, n, s); b.onclick = () => this.show(m); if (m.pic) this.eye.observe(b); return b;
    }));
  }
  show(m) {
    this.one = m; $('moments').hidden = true; $('moment').hidden = false; $('moment').scrollTop = 0; const i = $('o-pic'); i.removeAttribute('src'); i.hidden = !m.pic; i.alt = [m.name, m.hill].filter(Boolean).join(', '); this.fill(i, m); $('o-name').textContent = m.name; const b = $('o-drop'); delete b.dataset.sure; b.textContent = 'Delete';
    this.rows($('o-rows'), Object.fromEntries(Object.entries({ Date: day(m, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), Time: hour(m), Mountain: m.hill, Location: m.spot === m.name ? '' : m.spot, 'Conditions from': m.from, Weather: m.weather, Moon: m.moon, Music: m.music, Doing: m.doing }).filter(([, v]) => v))); $('o-go').hidden = !Number.isFinite(m.lat) || !Number.isFinite(m.lon); $('o-back').focus({ focusVisible: false });
  }
  say(b, words) { const was = b.dataset.was ??= b.textContent; b.textContent = words; clearTimeout(b.wait); b.wait = setTimeout(() => { b.textContent = was; }, 2600); }
  async copy() {
    const b = $('m-copy'), name = `SNOW ${new Date().toLocaleDateString('en-CA')}.json`; try { const text = await this.save.copy(); if (this.downloads) await this.downloads.save({ filename: name, data: text }); else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); } this.say(b, 'Copy saved'); } catch (e) { if (e?.code !== 'declined') this.say(b, 'Not saved'); }
  }
}
