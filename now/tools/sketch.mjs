import fs from 'node:fs';const [,,dir,out]=process.argv;const S={'maine-july':'Maine, July','maine-january':'Maine, January','delhi-june':'Delhi, June','namibia-rain':'Windhoek, first rain'};
const d=Object.entries(S).map(([id,short])=>({...JSON.parse(fs.readFileSync(`${dir}/${id}.json`)),short,audio:'data:audio/mp4;base64,'+fs.readFileSync(`${dir}/${id}.m4a`).toString('base64')}));
fs.writeFileSync(out,fs.readFileSync(new URL('sketch.html',import.meta.url),'utf8').replace('/*DATA*/[]',()=>JSON.stringify(d)));
