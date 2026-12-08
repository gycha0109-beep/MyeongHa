import {Platform} from 'react-native';
import {File,Paths} from 'expo-file-system';
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Sharing from 'expo-sharing';
import * as SecureStore from 'expo-secure-store';

export type ReadingPdfSaveReceipt=Readonly<{bytes:number;location:'selected folder'|'app documents'}>;
export type ReadingPdfSaveResult=ReadingPdfSaveReceipt&Readonly<{shareSheetOpened:boolean;viewerOpened:boolean}>;
const SAF_DIRECTORY_KEY='myeongha.reading-pdf.directory.v1';

async function androidDownloadDirectory():Promise<string>{
 const saved=await SecureStore.getItemAsync(SAF_DIRECTORY_KEY);
 if(saved){try{const info=await FileSystem.getInfoAsync(saved);if(info.exists&&info.isDirectory)return saved}catch{}}
 const initial=FileSystem.StorageAccessFramework.getUriForDirectoryInRoot('Download');
 const grant=await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync(initial);
 if(!grant.granted)throw Error('READING_PDF_SAVE_CANCELLED');
 await SecureStore.setItemAsync(SAF_DIRECTORY_KEY,grant.directoryUri);
 return grant.directoryUri;
}

function toBase64(bytes:Uint8Array):string{
 const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';let out='';
 for(let i=0;i<bytes.length;i+=3){
  const a=bytes[i]??0,hasB=i+1<bytes.length,hasC=i+2<bytes.length,b=bytes[i+1]??0,c=bytes[i+2]??0;
  out+=alphabet.charAt(a>>2)+alphabet.charAt(((a&3)<<4)|(b>>4))+(hasB?alphabet.charAt(((b&15)<<2)|(c>>6)):'=')+(hasC?alphabet.charAt(c&63):'=');
 }
 return out;
}
function safeName(value:string){return value.normalize('NFKC').replace(/[^a-zA-Z0-9_-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,72)||'myeongha-reading'}
function uniqueName(value:string){return safeName(value)+'-'+new Date().toISOString().slice(0,10)+'-'+Date.now()+'.pdf'}
function assertPdf(bytes:Uint8Array){if(bytes.length<8||String.fromCharCode(...bytes.subarray(0,5))!=='%PDF-')throw Error('READING_PDF_INVALID')}

async function openAndroid(uri:string){
 await IntentLauncher.startActivityAsync('android.intent.action.VIEW',{data:uri,type:'application/pdf',flags:1});
}

export async function saveAndOpenReadingPdf(bytes:Uint8Array,name:string,onSaved?:(receipt:ReadingPdfSaveReceipt)=>void):Promise<ReadingPdfSaveResult>{
 assertPdf(bytes);const filename=uniqueName(name);
 if(__DEV__)console.log('READING_PDF_PLATFORM',JSON.stringify({os:Platform.OS,version:Platform.Version,apiLevel:Number(Platform.Version)}));
 if(Platform.OS==='android'&&Number(Platform.Version)>=30){
  const directoryUri=await androidDownloadDirectory();
  if(__DEV__)console.log('READING_PDF_SAF_DIRECTORY_READY');
  const uri=await FileSystem.StorageAccessFramework.createFileAsync(directoryUri,filename,'application/pdf');
  try{
   await FileSystem.StorageAccessFramework.writeAsStringAsync(uri,toBase64(bytes),{encoding:FileSystem.EncodingType.Base64});
   const info=await FileSystem.getInfoAsync(uri);
   if(!info.exists||info.size!==bytes.length)throw Error('READING_PDF_SAVE_VERIFY_FAILED');
   const receipt:ReadingPdfSaveReceipt={bytes:info.size??bytes.length,location:'selected folder'};onSaved?.(receipt);
   let viewerOpened=false;try{await openAndroid(uri);viewerOpened=true}catch{}
   return {...receipt,shareSheetOpened:false,viewerOpened};
  }catch(error){try{await FileSystem.deleteAsync(uri,{idempotent:true})}catch{}throw error}
 }
 const file=new File(Paths.document,filename);file.create();await file.write(bytes);
 if(!file.exists||file.size!==bytes.length){try{file.delete()}catch{}throw Error('READING_PDF_SAVE_VERIFY_FAILED')}
 const receipt:ReadingPdfSaveReceipt={bytes:file.size,location:'app documents'};onSaved?.(receipt);
 if(Platform.OS==='android'){
  let viewerOpened=false;try{const uri=await FileSystem.getContentUriAsync(file.uri);await openAndroid(uri);viewerOpened=true}catch{}
  return {...receipt,shareSheetOpened:false,viewerOpened};
 }
 let shareSheetOpened=false;
 try{if(await Sharing.isAvailableAsync()){await Sharing.shareAsync(file.uri,{mimeType:'application/pdf',UTI:'com.adobe.pdf',dialogTitle:'명하 PDF'});shareSheetOpened=true}}catch{}
 return {...receipt,shareSheetOpened,viewerOpened:false};
}
