import {mkdir,copyFile} from 'node:fs/promises';
await mkdir(new URL('../dist/apps/web/',import.meta.url),{recursive:true});
await copyFile(new URL('../apps/web/ui-i18n-saju-editorial-copy-v1.js',import.meta.url),new URL('../dist/apps/web/ui-i18n-saju-editorial-copy-v1.js',import.meta.url));
