import { readFileSync, writeFileSync } from 'node:fs';
// Extract only calendar metadata from the pinned actual Saju engine, not its interpretation logic.
// The explicit pattern intentionally fails closed if the bundled source structure changes.
const pinned=readFileSync(new URL('../../workers/free-chat-engine-pinned.mjs',import.meta.url),'utf8');
const match=pinned.match(/var nr=_e\(\),dt=(\[[0-9,]+\]);H\.LUNAR_MIN_YEAR=1391;H\.LUNAR_MAX_YEAR=H\.LUNAR_MIN_YEAR\+dt\.length-1;H\.LUNAR_BASE_UTC_MS=Date\.UTC\(1391,1,13\)/);
if(!match)throw new Error('Pinned lunar metadata changed; verify new engine source.');
const codes=JSON.parse(match[1]);
let day=Date.UTC(1391,1,13)/86400000;
const rows=[];
for(let i=0;i<codes.length;i++){
 const code=codes[i],year=1391+i;
 if(year>=1800) rows.push([day,code]);
 let yearDays=348;
 for(let mask=32768;mask>8;mask>>=1)yearDays+=(code&mask)?1:0;
 if(code&15)yearDays+=(code&65536)?30:29;
 day+=yearDays;
}
const output='// Generated from the pinned Saju lunar calendar engine (e6d6ddc560bfb4c70669b51afcb4b55d3f091d44).\n// Regenerate: node scripts/operations/build-web-lunar-calendar.mjs\nexport const LUNAR_START_YEAR=1800;\nexport const LUNAR_YEAR_ROWS='+JSON.stringify(rows)+';\n';
const target=new URL('../../apps/web/src/birth/lunar-calendar-data.ts',import.meta.url);
if(process.argv.includes('--check')){if(readFileSync(target,'utf8').replaceAll('\r\n','\n')!==output)throw new Error('Lunar metadata differs from pinned engine');}
else writeFileSync(target,output);
