import { bootSong } from '/home/claude/sing-along-stage/test/harness.mjs';
const id = process.argv[2];
const page = bootSong(id, { storage: { 'sas-tune': '0' } });
const n = page.ctx.SingAlong.list()[0].lines.length;
let T=Date.now();
for (let i = 0; i <= n; i++) { const t=Date.now(); page.tap(); page.tick(1.5); if(i%4==0) console.log(id, i, Date.now()-t, 'ms rss', Math.round(process.memoryUsage().rss/1048576)); }
console.log(id,'TOTAL', Date.now()-T, 'msg:', page.msg().slice(0,50), 'errors', page.errors.length);
