import {LOCAL_PREVIEW_PDF_BASE64} from './local-preview-pdf-data';
import {isLocalReportPreview} from './local-report-preview';
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function localPreviewPdfBytes(id:string):Uint8Array{
 if(!isLocalReportPreview(id))throw Error('PREVIEW_PDF_NOT_AVAILABLE');
 const s=LOCAL_PREVIEW_PDF_BASE64[id];if(!s)throw Error('PREVIEW_PDF_NOT_FOUND');
 const out=new Uint8Array(s.length/4*3-(s.endsWith('==')?2:s.endsWith('=')?1:0));let j=0;
 for(let i=0;i<s.length;i+=4){const a=alphabet.indexOf(s[i]!),b=alphabet.indexOf(s[i+1]!),c=alphabet.indexOf(s[i+2]!),d=alphabet.indexOf(s[i+3]!);out[j++]=(a<<2)|(b>>4);if(c>=0)out[j++]=((b&15)<<4)|(c>>2);if(d>=0)out[j++]=((c&3)<<6)|d}
 return out;
}