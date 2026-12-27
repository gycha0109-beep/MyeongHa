import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const webRoot = fileURLToPath(new URL('.', import.meta.url));
const repositoryRoot = resolve(webRoot, '..', '..');
const sajuCacheRelease = JSON.parse(readFileSync(resolve(repositoryRoot, 'wrangler.jsonc'), 'utf8')).vars?.MYEONGHA_SAJU_CALCULATION_CACHE_RELEASE ?? null;
const htmlEntries = [
  'index.html',
  'error.html',
  'hall.html',
  'auth.html',
  'recover.html',
  'birth.html',
  'free-chat.html',
  'chat-hub.html',
  'chat.html',
  'my.html',
  'contact.html',
  'reading.html',
  'face-reading.html',
  'reading-detail.html',
  'records.html',
  'owner-portone-sandbox.html',
] as const;

export default defineConfig(({command,mode}) => {
 const rehearsal=mode==='narrative-rehearsal';
 if(rehearsal&&(command!=='serve'||process.env.MYEONGHA_LOCAL_NARRATIVE_REHEARSAL!=='explicit-local-only'))throw Error('LOCAL_REHEARSAL_ONLY');
 return {
  root: webRoot,
  appType: 'mpa',
  define:{__MYEONGHA_SAJU_CACHE_RELEASE__:JSON.stringify(sajuCacheRelease),__MYEONGHA_MANUAL_EDITORIAL_UI__:JSON.stringify(rehearsal&&(process.env.MYEONGHA_MANUAL_EDITORIAL_UI==='explicit-local-only'||(process.env.MYEONGHA_CUSTOMER_EDITORIAL_UI==='explicit-local-only'&&process.env.MYEONGHA_RUN_NARRATIVE_PG17_FIXTURE==='explicit-local-only'&&process.env.MYEONGHA_EDITORIAL_TRANSPORT_FIXTURE==='explicit-synthetic-only'))),__MYEONGHA_EDITORIAL_REHEARSAL__:JSON.stringify(rehearsal&&process.env.MYEONGHA_CUSTOMER_EDITORIAL_UI==='explicit-local-only'),__MYEONGHA_INDEPENDENT_EDITORIAL_UI__:JSON.stringify(rehearsal&&process.env.MYEONGHA_INDEPENDENT_EDITORIAL_UI==='explicit-local-only')},
  plugins: [react(), ...(rehearsal?[{name:'isolated-narrative-rehearsal',enforce:'pre' as const,resolveId(id:string){if(id.endsWith('/narrative-rehearsal.js'))return resolve(repositoryRoot,'scripts/local/narrative-rehearsal-client.ts');}}]:[])],
  server: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
    ...(rehearsal?{proxy:{'/api/':'http://127.0.0.1:4179','/__narrative_rehearsal':'http://127.0.0.1:4179'}}:{}),
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
  },
  build: {
    outDir: resolve(repositoryRoot, 'public'),
    emptyOutDir: false,
    sourcemap: false,
    rollupOptions: {
      input: Object.fromEntries(
        htmlEntries.map((entry) => [entry.replace(/\.html$/u, ''), resolve(webRoot, entry)]),
      ),
    },
  },
 };
});
