// What a mountain is called. It belongs to the mountain, not to any town: the same coordinates that shape it choose the name.
const FIRST = 'Kettle Otter Anvil Magpie Button Ladder Juniper Flint Bramble Teapot Heron Kestrel Badger Copper Thimble Pepper Walnut Barrel Hatchet Pickle Candle Biscuit Marten Plover Curlew Thistle Lantern Mitten Spoon Bellows Buckle Goose Hare Jackdaw Larch Mallet Nettle Quill Rook Sorrel Yarrow Cartwheel Pudding Domino Tinker’s Fiddler’s Miller’s Cobbler’s Drover’s Cooper’s Piper’s Baker’s'.split(' ');
// For snow and grass, for sand, for volcanic ash
const LAST = ['Peak Horn Pike Crag Fell Tor Head Top Spire'.split(' '), 'Butte Mesa Bluff Needle Rock Table'.split(' '), 'Cone Dome Crater Stack'.split(' ')];
const mix = n => { n = Math.imul(n ^ n >>> 16, 0x45d9f3b); n = Math.imul(n ^ n >>> 15, 0x2c1b3c6d); return (n ^ n >>> 16) >>> 0; };
export function mountain(lat, lon, earth = 0) {
  const seed = mix(Math.round(lat * 10) * 7919 + Math.round(lon * 10) * 104729), first = FIRST[seed % FIRST.length], last = LAST[earth] ?? LAST[0], n = mix(seed);
  return n % 7 === 0 && !first.endsWith('s') ? `Mount ${first}` : `${first} ${last[(n >>> 5) % last.length]}`;
}
