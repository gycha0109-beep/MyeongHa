import {constants,createCipheriv,createDecipheriv,publicEncrypt,privateDecrypt,randomBytes} from 'node:crypto';
export function seal(data,pub){
 const key=randomBytes(32),iv=randomBytes(12);
 const c=createCipheriv('aes-256-gcm',key,iv),body=Buffer.concat([c.update(JSON.stringify(data),'utf8'),c.final()]);
 const wrap=publicEncrypt({key:pub,oaepHash:'sha256',padding:constants.RSA_PKCS1_OAEP_PADDING},key);
 return Object.fromEntries(Object.entries({wrap,iv,body,tag:c.getAuthTag()}).map(([k,v])=>[k,v.toString('base64')]));
}
export function open(bundle,priv){
 const b=k=>Buffer.from(bundle[k],'base64'), key=privateDecrypt({key:priv,oaepHash:'sha256',padding:constants.RSA_PKCS1_OAEP_PADDING},b('wrap'));
 const d=createDecipheriv('aes-256-gcm',key,b('iv'));
 d.setAuthTag(b('tag'));
 return JSON.parse(Buffer.concat([d.update(b('body')),d.final()]).toString('utf8'));
}
