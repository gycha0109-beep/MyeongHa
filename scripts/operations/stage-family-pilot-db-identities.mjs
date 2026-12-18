import assert from 'node:assert/strict';
import {chmodSync,writeFileSync,readFileSync} from 'node:fs';
import {constants,createHash,createHmac,createPublicKey,pbkdf2Sync,publicEncrypt,randomBytes} from 'node:crypto';
import {join} from 'node:path';
const publicPem="-----BEGIN PUBLIC KEY-----\nMIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEAuljcq5XwUQXvyuksuQDn\nJGIkQlozw8V52pFabb0rhFJVEruOx4DZtLKf95l2IdeDREWZ4CzhzqkgeDromIXy\ndMFrFjCYqbrf8lt3z9MF6/mQKIkMWHYeIblT+srBk1p0v0PbsdSFQI6enAH8YtLw\nFuLTPMjIKk1QDR3KE6+coTtIpcCaGhd0O8OicwYkwhpB80qBKiNrjD+IDITZnSSJ\nwJEYAwDjB5lx//N8bd1PNeNSdpsmgfSVSco8CSfifYI51aLZ8+qMXu+mr9k4VhcO\nF7d0CTZjfn6B9ZqujaQTDDUj53ChdMdZoUn+DJMNuoLN1O6nErr/UbB14gPsza6s\nGAwnEbrfxYca355Rta5HkOAg4cj7sqvN59qz80X0ssvHBmNVvWT3tQZ+pkNEki7V\neyxDIJlscLL/OisNKTzQ8DHw0l31WjsWf3cyJDrj6/PoPlcIOfk0rR1NWl+kigIB\nvADSWk86mGhRhUKLkxFpRrAFqBTOyQCUZkDcwZsoeWzXAgMBAAE=\n-----END PUBLIC KEY-----\n";
const key=createPublicKey(publicPem);
assert.equal(key.asymmetricKeyType,'rsa');
assert.equal(key.asymmetricKeyDetails.modulusLength,3072);
const roles=['issuer','source','native','release','control'];
const root=process.env.RUNNER_TEMP;
assert(root && process.env.GITHUB_REPOSITORY==='gycha0109-beep/MyeongHa' && process.env.GITHUB_REF==='refs/heads/main');
const uid='myeongha_family_pilot_';
const out={version:'myeongha-db-envelope-v1',recipientSha256:createHash('sha256').update(key.export({format:'der',type:'spki'})).digest('hex'),encrypted:{}};
const lines=['begin;', "set local statement_timeout='15s';", "set local lock_timeout='2s';", "do $$ begin if to_regclass('saju_family_pilot_private.invites') is null then raise exception 'PILOT_EMPTY_SCHEMA_REQUIRED'; end if; if exists(select 1 from saju_family_pilot_private.invites) then raise exception 'PILOT_NOT_EMPTY'; end if; if exists(select 1 from pg_catalog.pg_roles where rolname in ("+roles.map(r=>"'"+uid+r+"_v1'").join(',')+")) then raise exception 'PILOT_ROLE_EXISTS'; end if; end $$;"];
for(const role of roles){
 const pass=Buffer.from(randomBytes(36).toString('base64url'),'ascii'),salt=randomBytes(20),iterations=4096;
 const salted=pbkdf2Sync(pass,salt,iterations,32,'sha256');
 const h=(label)=>createHmac('sha256',salted).update(label).digest();
 const digest=createHash('sha256').update(h('Client Key')).digest('base64');
 const verifier='SCRAM-SHA-256$'+iterations+':'+salt.toString('base64')+'$'+digest+':'+h('Server Key').toString('base64');
 out.encrypted[role]=publicEncrypt({key,padding:constants.RSA_PKCS1_OAEP_PADDING,oaepHash:'sha256',oaepLabel:Buffer.from('myeongha-db-envelope-v1:'+role)},pass).toString('base64');
 pass.fill(0);salted.fill(0);
 lines.push("create role "+uid+role+"_v1 login nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls connection limit 2 password '"+verifier+"';");
}
lines.push("do $$ begin if (select count(*) from pg_catalog.pg_roles where rolname in ("+roles.map(r=>"'"+uid+r+"_v1'").join(',')+") and rolcanlogin and not (rolsuper or rolcreaterole or rolcreatedb or rolreplication or rolbypassrls))<>5 then raise exception 'PILOT_ROLE_VERIFICATION_FAILED'; end if; end $$;","commit;");
writeFileSync(join(root,'pilot-role-setup.sql'),lines.join('\n')+'\n',{mode:0o600,flag:'wx'});
writeFileSync(join(root,'myeongha-pilot-db-envelope.json'),JSON.stringify(out)+'\n',{mode:0o600,flag:'wx'});
