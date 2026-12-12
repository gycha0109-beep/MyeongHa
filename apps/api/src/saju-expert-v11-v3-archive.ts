import { createHash, sign, verify, type KeyObject } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { encodeV3ArchivePartAsync, decodeV3ArchivePart, V3_ARCHIVE_PART_BYTES } from './saju-expert-v11-v3-part-codec.js';
import { lstat, readFile, readdir, mkdir, open } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import type { PoolClient } from 'pg';
import { expertV11Digest, type Json } from './saju-expert-v11-service-adapter.js';
import { requireExpertV11 } from './saju-expert-v11-consumption.js';
import {
  assertV3Isolated, validateV3Trust, v3PacketBytes, EXPERT_V11_V3_PIN, EXPERT_V11_V3_VERSION,
  type V3Engine, type V3Scope, type V3Trust, type V3Authorization, type V3Receipt, type V3ChildMetrics,
} from './saju-expert-v11-v3-adapter.js';
import { decryptSajuNarrativeArtifactBodyV1, encryptSajuNarrativeArtifactBodyV1,
  type EncryptedSajuNarrativeArtifactBodyV1, type SajuNarrativeArtifactKeyProviderV1 } from './saju-narrative-artifact-crypto-v1.js';

const schema='expert_v11_foundation_private';
const chunkBytes=V3_ARCHIVE_PART_BYTES;
const maxFileBytes=64*1024*1024;
const maxFiles=100000;
const hex=/^[a-f0-9]{64}$/u;
const allowed=/^(?:receipt\.json|(?:archive|source)\/(?:archive\.json|part-(?:0|[1-9]\d*)\.gz)|packets\/(?:packets\.json|[a-f0-9]{64}\.json))$/u;
const packetName=/^packets\/([a-f0-9]{64})\.json$/u;
const domain='myeongha/saju/expert-v11/v3-encrypted-archive/v1\0';
const version='myeongha-expert-v11-v3-encrypted-archive-v1';
type FileEntry={path:string;bytes:number;sha256:string;parts:number};
type Payload={version:typeof version;authority:'isolated_test_only';issuer:string;engineCommit:string;deliveryVersion:typeof EXPERT_V11_V3_VERSION;
  archiveId:string;scopeHash:string;requestHash:string;authorizationHash:string;receiptHash:string;nativeGraphHash:string;
  readerSourceHash:string;directoryRoot:string;indexRoot:string;fileSetHash:string;fileCount:number;packetCount:number;rawBytes:number;
  totalDiskBytes:number;projectionHash:string;officialIssueAuthorized:false;maySell:false};
export type V3Manifest={payload:Payload;signature:string};
export type V3Header={manifest:V3Manifest;receipt:V3Receipt;authorization:V3Authorization;projection:V3ChildMetrics['projection']};
type Signer={id:string;verificationKey:KeyObject;signingKey:KeyObject};
type Verifier=Pick<Signer,'id'|'verificationKey'>;
type Transaction=<T>(operation:(c:PoolClient)=>Promise<T>)=>Promise<T>;
export type V3ArchiveOpen={scope:V3Scope;engine:V3Engine;trust:V3Trust;issuer:Verifier};
type Stage=V3ArchiveOpen&{issuer:Signer;authorization:V3Authorization;directory:string;metrics:V3ChildMetrics;transaction:Transaction;
  checkpoint?:(boundary:'archive-partial'|'archive-committed')=>Promise<void>};
function scopeHash(scope:V3Scope){return expertV11Digest({binding:scope.binding,purchase:scope.purchase,product:scope.product});}
function fileHash(b:Buffer){return createHash('sha256').update(b).digest('hex');}
function filePath(path:string){requireExpertV11(allowed.test(path),'EXPERT_V11_V3_FILE_PATH');return path;}
function fileEntriesHash(files:FileEntry[]){return expertV11Digest([...files].sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0));}
function checkIssuer(input:V3ArchiveOpen) {
  assertV3Isolated();validateV3Trust(input.trust);
  requireExpertV11(input.issuer.id==='isolated-myeongha-v3-service'&&input.issuer.verificationKey.type==='public'
    &&input.issuer.verificationKey.asymmetricKeyType==='ed25519'
    &&!input.issuer.verificationKey.equals(input.trust.verificationKey)&&!input.issuer.verificationKey.equals(input.trust.requestVerificationKey),
  'EXPERT_V11_V3_ISSUER_INVALID');
}
export function checkV3Header(input:V3ArchiveOpen,header:V3Header) {
  checkIssuer(input);
  const {scope,engine,trust,issuer}=input,{manifest,receipt,authorization}=header,p=manifest.payload,r=receipt.payload;
  requireExpertV11(engine.verifyServiceReceipt(receipt,scope.request,trust,authorization)
    &&p.version===version&&p.authority==='isolated_test_only'&&p.issuer===issuer.id&&p.engineCommit===EXPERT_V11_V3_PIN
    &&p.deliveryVersion===EXPERT_V11_V3_VERSION&&p.archiveId===scope.binding.attemptId&&p.scopeHash===scopeHash(scope)
    &&p.requestHash===expertV11Digest(scope.request)&&p.authorizationHash===expertV11Digest(authorization)&&p.receiptHash===expertV11Digest(receipt)
    &&p.nativeGraphHash===r.nativeGraphHash&&p.readerSourceHash===r.readerSourceHash&&p.directoryRoot===r.directoryRoot&&p.indexRoot===r.indexRoot
    &&p.projectionHash===expertV11Digest(header.projection)&&hex.test(p.fileSetHash)&&Number.isSafeInteger(p.fileCount)&&p.fileCount>0&&p.fileCount<=maxFiles
    &&Number.isSafeInteger(p.packetCount)&&p.packetCount>0&&p.packetCount<=p.fileCount&&Number.isSafeInteger(p.totalDiskBytes)&&p.totalDiskBytes>0
    &&Number.isSafeInteger(p.rawBytes)&&p.rawBytes>0&&p.officialIssueAuthorized===false&&p.maySell===false
    &&typeof manifest.signature==='string'&&verify(null,Buffer.from(domain+expertV11Digest(p)),issuer.verificationKey,Buffer.from(manifest.signature,'base64url')),
  'EXPERT_V11_V3_MANIFEST_INVALID');
}
async function scan(directory:string):Promise<FileEntry[]>{
  const files:FileEntry[]=[];
  async function visit(relative:string){
    for(const entry of await readdir(join(directory,relative),{withFileTypes:true})){
      const path=relative?relative+'/'+entry.name:entry.name;
      const absolute=join(directory,path);
      if(entry.isDirectory()){
        requireExpertV11(['archive','source','packets'].includes(path),'EXPERT_V11_V3_FILE_PATH');await visit(path);continue;
      }
      filePath(path);
      const st=await lstat(absolute);
      requireExpertV11(entry.isFile()&&!st.isSymbolicLink()&&st.isFile()&&st.size>0&&st.size<=maxFileBytes&&files.length<maxFiles,
        'EXPERT_V11_V3_FILE_LIMIT');
      const hash=createHash('sha256');let bytes=0;
      const m=packetName.exec(path);
      if(m){
        requireExpertV11(st.size<=131072,'EXPERT_V11_V3_PACKET_INVALID');
        const b=await readFile(absolute);
        hash.update(b);bytes=b.length;
        v3PacketBytes(m[1]!,JSON.parse(b.toString('utf8')) as Json);
      }else{
        for await(const b of createReadStream(absolute,{highWaterMark:chunkBytes})){hash.update(b);bytes+=b.length;}
      }
      requireExpertV11(bytes===st.size,'EXPERT_V11_V3_FILE_CHANGED');
      files.push({path,bytes,sha256:hash.digest('hex'),parts:Math.ceil(bytes/chunkBytes)});
    }
  }
  await visit('');
  return files;
}
function identity(scope:V3Scope,manifestHash:string,key:string){
  return {subjectId:scope.binding.subjectId,readingId:scope.binding.readingId,originatingGrantId:scope.binding.grantId,
    target:scope.binding.target,editionRef:scope.purchase.editionRef,sourcePayloadHash:manifestHash,artifactId:scope.binding.attemptId+':v3:'+key};
}
export class ExpertV11V3Archive {
  constructor(private readonly keys:SajuNarrativeArtifactKeyProviderV1){}
  private encrypt(scope:V3Scope,h:string,key:string,plaintext:string){
    return encryptSajuNarrativeArtifactBodyV1({identity:identity(scope,h,key),plaintext,keyProvider:this.keys});
  }
  private decrypt(scope:V3Scope,h:string,key:string,encrypted:EncryptedSajuNarrativeArtifactBodyV1){
    return decryptSajuNarrativeArtifactBodyV1({identity:identity(scope,h,key),encrypted,keyProvider:this.keys});
  }
  /** Verify child inventory and sign the isolated archive manifest. */
  async prepare(input:Omit<Stage,'transaction'|'checkpoint'>){
    checkIssuer(input);
    const {scope,engine,trust,issuer,authorization,directory,metrics}=input;
    const receipt=JSON.parse(await readFile(join(directory,'receipt.json'),'utf8')) as V3Receipt;
    requireExpertV11(engine.verifyServiceReceipt(receipt,scope.request,trust,authorization),'EXPERT_V11_V3_RECEIPT_INVALID');
    const files=await scan(directory);
    const packetFiles=files.filter(f=>packetName.test(f.path));
    const packetIndex=JSON.parse(await readFile(join(directory,'packets/packets.json'),'utf8')) as string[];
    requireExpertV11(Array.isArray(packetIndex)&&packetIndex.length===packetFiles.length&&new Set(packetIndex).size===packetIndex.length
      &&expertV11Digest([...packetIndex].sort())===expertV11Digest(packetFiles.map(f=>packetName.exec(f.path)![1]).sort())
      &&fileEntriesHash(files)===metrics.fileSetHash&&packetFiles.length===metrics.packets&&files.reduce((n,f)=>n+f.bytes,0)===metrics.diskBytes
      &&['receipt.json','archive/archive.json','source/archive.json','packets/packets.json'].every(p=>files.some(f=>f.path===p)),
    'EXPERT_V11_V3_FILE_SET');
    const rawManifest=JSON.parse(await readFile(join(directory,'archive/archive.json'),'utf8')) as Json;
    requireExpertV11(rawManifest.sha256===receipt.payload.nativeGraphHash&&rawManifest.byteLength===metrics.rawBytes,'EXPERT_V11_V3_RAW_BINDING');
    const payload:Payload={version,authority:'isolated_test_only',issuer:issuer.id,engineCommit:EXPERT_V11_V3_PIN,deliveryVersion:EXPERT_V11_V3_VERSION,
      archiveId:scope.binding.attemptId,scopeHash:scopeHash(scope),requestHash:expertV11Digest(scope.request),authorizationHash:expertV11Digest(authorization),
      receiptHash:expertV11Digest(receipt),nativeGraphHash:receipt.payload.nativeGraphHash,readerSourceHash:receipt.payload.readerSourceHash,
      directoryRoot:receipt.payload.directoryRoot,indexRoot:receipt.payload.indexRoot,fileSetHash:fileEntriesHash(files),fileCount:files.length,
      packetCount:packetFiles.length,rawBytes:metrics.rawBytes,totalDiskBytes:metrics.diskBytes,projectionHash:expertV11Digest(metrics.projection),officialIssueAuthorized:false,maySell:false};
    const manifest={payload,signature:sign(null,Buffer.from(domain+expertV11Digest(payload)),issuer.signingKey).toString('base64url')};
    const header={manifest,receipt,authorization,projection:metrics.projection};checkV3Header(input,header);
    return {header,files};
  }
  async stage(input:Stage){
    const prepared=await this.prepare(input);
    const saved=await this.writePrepared(input,prepared);
    return {...saved,metrics:{...input.metrics,...saved.metrics}};
  }
  /** Publish only the signed, encrypted manifest. The original files remain
   * in the existing private same-host spool until a storage worker takes over. */
  async publishPrepared(c:PoolClient,input:V3ArchiveOpen,header:V3Header){
    checkV3Header(input,header);
    const h=expertV11Digest(header.manifest),p=header.manifest.payload;
    const encrypted=await this.encrypt(input.scope,h,'manifest',JSON.stringify(header));
    const r=await c.query('insert into '+schema+".v3_archive(job_id,manifest_hash,encrypted,file_count,packet_count,state) values($1,$2,$3,$4,$5,'pending')",
      [input.scope.binding.attemptId,h,JSON.stringify(encrypted),p.fileCount,p.packetCount]);
    requireExpertV11(r.rowCount===1,'EXPERT_V11_V3_PUBLISH_FENCE');
  }
  async openPending(c:PoolClient,input:V3ArchiveOpen){
    const {rows:[row]}=await c.query('select manifest_hash,encrypted,file_count,packet_count from '+schema+".v3_archive where job_id=$1 and state='pending'",[input.scope.binding.attemptId]);
    if(!row)return undefined;
    const header=JSON.parse(await this.decrypt(input.scope,row.manifest_hash,'manifest',row.encrypted)) as V3Header;
    checkV3Header(input,header);
    requireExpertV11(expertV11Digest(header.manifest)===row.manifest_hash&&header.manifest.payload.fileCount===row.file_count&&header.manifest.payload.packetCount===row.packet_count,'EXPERT_V11_V3_MANIFEST_INVALID');
    return header;
  }
  async storePending(input:V3ArchiveOpen&Pick<Stage,'directory'|'transaction'|'checkpoint'>,header:V3Header){
    checkV3Header(input,header);
    const files=await scan(input.directory);
    const p=header.manifest.payload;
    requireExpertV11(fileEntriesHash(files)===p.fileSetHash&&files.length===p.fileCount&&files.filter(f=>packetName.test(f.path)).length===p.packetCount&&files.reduce((n,f)=>n+f.bytes,0)===p.totalDiskBytes,'EXPERT_V11_V3_FILE_SET');
    return this.writePrepared(input,{header,files},true);
  }
  private async writePrepared(input:Pick<Stage,'scope'|'directory'|'transaction'|'checkpoint'>,{header,files}:{header:V3Header;files:FileEntry[]},resume=false){
    const {scope,directory,transaction}=input;
    const {manifest,receipt,authorization}=header,payload=manifest.payload;
    const packetFiles=files.filter(f=>packetName.test(f.path));
    const h=expertV11Digest(manifest),id=scope.binding.attemptId;
    const encrypted=await this.encrypt(scope,h,'manifest',JSON.stringify(header));
    await transaction(async c=>{
      if(resume){
        const deleted=await c.query('delete from '+schema+".v3_archive where job_id=$1 and manifest_hash=$2 and state='pending'",[id,h]);
        requireExpertV11(deleted.rowCount===1,'EXPERT_V11_V3_PUBLISH_FENCE');
      }
      await c.query('insert into '+schema+".v3_archive(job_id,manifest_hash,encrypted,file_count,packet_count,state) values($1,$2,$3,$4,$5,'pending')",
        [id,h,JSON.stringify(encrypted),files.length,packetFiles.length]);
    });
    let encryptedBytes=Buffer.byteLength(JSON.stringify(encrypted)),legacyCiphertextDelta=0,partCount=0,written=0,archiveWriteStatements=1;
    let archiveEncodeMs=0,archiveBatchTransactionMs=0;
    type PreparedPart={path:string;n:number;json:string};
    const prepareParts=async function*(self:ExpertV11V3Archive,f:FileEntry):AsyncGenerator<PreparedPart>{
      const handle=await open(join(directory,f.path),'r');
      const hash=createHash('sha256');let total=0;
      try{
        const before=await handle.stat();
        requireExpertV11(before.isFile()&&before.size===f.bytes,'EXPERT_V11_V3_FILE_CHANGED');
        for(let n=0;n<f.parts;n++){
          const started=performance.now();
          const len=Math.min(chunkBytes,f.bytes-total),buf=Buffer.alloc(len);
          const {bytesRead}=await handle.read(buf,0,len,total);
          requireExpertV11(bytesRead===len,'EXPERT_V11_V3_FILE_CHANGED');hash.update(buf);total+=len;
          const encoded=await encodeV3ArchivePartAsync(buf);
          legacyCiphertextDelta+=4*(Math.ceil((4*Math.ceil(buf.length/3))/3)-Math.ceil(encoded.length/3));partCount++;
          const part=await self.encrypt(scope,h,f.path+':'+n,encoded);
          const json=JSON.stringify(part);encryptedBytes+=Buffer.byteLength(json);
          archiveEncodeMs+=performance.now()-started;
          yield {path:f.path,n,json};
        }
        const after=await handle.stat();
        requireExpertV11(after.size===f.bytes&&total===f.bytes&&hash.digest('hex')===f.sha256,'EXPERT_V11_V3_FILE_CHANGED');
      }finally{await handle.close();}
    };
    for(let offset=0;offset<files.length;){
      const batch:FileEntry[]=[];let bytes=0;
      while(offset<files.length&&batch.length<32&&(batch.length===0||bytes+files[offset]!.bytes<=4*1024*1024)){
        const f=files[offset++]!;batch.push(f);bytes+=f.bytes;
      }
      // Read, hash, compress and encrypt normal batches before taking the DB
      // transaction. Keep the old bounded streaming path for unusually large files.
      // The pending manifest and per-batch scope/lease checks remain authoritative.
      const prepared:PreparedPart[]|undefined=bytes<=4*1024*1024?[]:undefined;
      if(prepared)for(const f of batch)for await(const part of prepareParts(this,f))prepared.push(part);
      const transactionStarted=performance.now();
      await transaction(async c=>{
        const descriptors=await c.query('insert into '+schema+'.v3_file(job_id,path,bytes,sha256,parts) values '+batch.map((_,i)=>'('+Array.from({length:5},(_,j)=>'$'+(i*5+j+1)).join(',')+')').join(','),batch.flatMap(f=>[id,f.path,f.bytes,f.sha256,f.parts]));
        archiveWriteStatements++;
        requireExpertV11(descriptors.rowCount===batch.length,'EXPERT_V11_V3_FILE_SET');
        let pending:PreparedPart[]=[],pendingBytes=0;
        const flush=async()=>{
          if(!pending.length)return;
          const rows=await c.query('insert into '+schema+'.v3_file_part(job_id,path,part_no,encrypted) values '+pending.map((_,i)=>'('+Array.from({length:4},(_,j)=>'$'+(i*4+j+1)).join(',')+')').join(','),pending.flatMap(p=>[id,p.path,p.n,p.json]));
          archiveWriteStatements++;
          requireExpertV11(rows.rowCount===pending.length,'EXPERT_V11_V3_PARTS_INCOMPLETE');
          pending=[];pendingBytes=0;
        };
        const append=async(p:PreparedPart)=>{
          const size=Buffer.byteLength(p.json);
          if(pending.length>=32||pendingBytes+size>4*1024*1024)await flush();
          pending.push(p);pendingBytes+=size;
        };
        if(prepared){for(const part of prepared)await append(part);}
        else{for(const f of batch)for await(const part of prepareParts(this,f))await append(part);}
        await flush();
      });
      archiveBatchTransactionMs+=performance.now()-transactionStarted;
      written+=batch.length;
      if(written===batch.length)await input.checkpoint?.('archive-partial');
    }
    await transaction(async c=>{
      const descriptors=await this.descriptors(c,id);
      requireExpertV11(descriptors.length===files.length&&fileEntriesHash(descriptors)===payload.fileSetHash,'EXPERT_V11_V3_FILE_SET');
      const counts=await c.query<{path:string;n:number}>('select path,count(*)::int n from '+schema+'.v3_file_part where job_id=$1 group by path',[id]);
      const byPath=new Map(counts.rows.map(x=>[x.path,x.n]));
      requireExpertV11(counts.rows.length===files.length&&files.every(f=>byPath.get(f.path)===f.parts),'EXPERT_V11_V3_PARTS_INCOMPLETE');
      const result=await c.query('update '+schema+".v3_archive set state='ready' where job_id=$1 and manifest_hash=$2 and state='pending'",[id,h]);
      requireExpertV11(result.rowCount===1,'EXPERT_V11_V3_PUBLISH_FENCE');
    });
    await input.checkpoint?.('archive-committed');
    return {manifest,receipt,authorization,metrics:{encryptedBytes,legacyEncryptedBytes:encryptedBytes+legacyCiphertextDelta,partCount,files:files.length,archiveWriteStatements:archiveWriteStatements+1,archiveEncodeMs,archiveBatchTransactionMs}};
  }
  async discardPending(c:PoolClient,id:string){
    await c.query('delete from '+schema+".v3_archive where job_id=$1 and state='pending'",[id]);
  }
  async open(c:PoolClient,input:V3ArchiveOpen){
    const id=input.scope.binding.attemptId;
    const {rows:[row]}=await c.query('select manifest_hash,encrypted,file_count,packet_count from '+schema+".v3_archive where job_id=$1 and state='ready'",[id]);
    if(!row)return undefined;
    const header=JSON.parse(await this.decrypt(input.scope,row.manifest_hash,'manifest',row.encrypted)) as V3Header;
    checkV3Header(input,header);
    requireExpertV11(expertV11Digest(header.manifest)===row.manifest_hash&&header.manifest.payload.fileCount===row.file_count
      &&header.manifest.payload.packetCount===row.packet_count,'EXPERT_V11_V3_MANIFEST_INVALID');
    return header;
  }
  private async descriptors(c:PoolClient,id:string){
    const rows=(await c.query<{path:string;bytes:string;sha256:string;parts:number}>('select path,bytes,sha256,parts from '+schema+'.v3_file where job_id=$1 order by path',[id])).rows;
    return rows.map(f=>({path:filePath(f.path),bytes:Number(f.bytes),sha256:f.sha256,parts:f.parts}));
  }
  private async descriptor(c:PoolClient,id:string,path:string){
    const {rows:[f]}=await c.query<{path:string;bytes:string;sha256:string;parts:number}>('select path,bytes,sha256,parts from '+schema+'.v3_file where job_id=$1 and path=$2',[id,filePath(path)]);
    if(!f)return undefined;
    const bytes=Number(f.bytes);
    requireExpertV11(Number.isSafeInteger(bytes)&&bytes>0&&bytes<=maxFileBytes&&f.parts===Math.ceil(bytes/chunkBytes)&&hex.test(f.sha256),'EXPERT_V11_V3_FILE_DESCRIPTOR');
    return {...f,bytes};
  }
  private async *parts(c:PoolClient,input:V3ArchiveOpen,header:V3Header,f:FileEntry){
    const id=input.scope.binding.attemptId,h=expertV11Digest(header.manifest);
    let total=0;const hash=createHash('sha256');
    for(let n=0;n<f.parts;n++){
      const {rows:[row]}=await c.query('select encrypted from '+schema+'.v3_file_part where job_id=$1 and path=$2 and part_no=$3',[id,f.path,n]);
      requireExpertV11(row,'EXPERT_V11_V3_PART_MISSING');
      const text=await this.decrypt(input.scope,h,f.path+':'+n,row.encrypted);
      const buf=decodeV3ArchivePart(text,Math.min(chunkBytes,f.bytes-total));
      
      total+=buf.length;hash.update(buf);yield buf;
    }
    requireExpertV11(total===f.bytes&&hash.digest('hex')===f.sha256,'EXPERT_V11_V3_FILE_INTEGRITY');
  }
  async readPacket(c:PoolClient,input:V3ArchiveOpen,header:V3Header,hash:string){
    requireExpertV11(hex.test(hash),'EXPERT_V11_V3_PACKET_INVALID');
    const f=await this.descriptor(c,input.scope.binding.attemptId,'packets/'+hash+'.json');
    if(!f)return undefined;
    requireExpertV11(f.bytes<=131072&&f.parts===1,'EXPERT_V11_V3_PACKET_INVALID');
    for await(const part of this.parts(c,input,header,f)){
      const p=JSON.parse(part.toString('utf8')) as Json;v3PacketBytes(hash,p);
      requireExpertV11(fileHash(part)===f.sha256,'EXPERT_V11_V3_FILE_INTEGRITY');return p;
    }
    return undefined;
  }
  /** Audit/field worker only. Reconstitutes exact files, not the native object graph. */
  async restore(c:PoolClient,input:V3ArchiveOpen,header:V3Header,directory:string){
    checkV3Header(input,header);
    const files=await this.descriptors(c,input.scope.binding.attemptId);
    requireExpertV11(files.length===header.manifest.payload.fileCount&&fileEntriesHash(files)===header.manifest.payload.fileSetHash,'EXPERT_V11_V3_FILE_SET');
    await mkdir(directory,{recursive:false,mode:0o700});
    for(const f of files){
      const valid=await this.descriptor(c,input.scope.binding.attemptId,f.path);
      requireExpertV11(valid&&expertV11Digest(valid)===expertV11Digest(f),'EXPERT_V11_V3_FILE_DESCRIPTOR');
      const path=join(directory,filePath(f.path));await mkdir(dirname(path),{recursive:true,mode:0o700});
      const out=await open(path,'wx',0o600);
      try{for await(const buf of this.parts(c,input,header,f))await out.writeFile(buf);}finally{await out.close();}
    }
  }
}
