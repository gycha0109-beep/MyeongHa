import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {classifyNarrativeAndroidWindow as classify} from './narrative-android-window.mjs';
const dir='docs/operations/evidence/';
const native1=dir+'saju-expert-v11-user-integration-final-closure-20261204/android-final-closure/native/';
const native3=dir+'saju-expert-v11-v3-user-closure-20261204/ui/native/';
const read=(d,f)=>readFileSync(d+f,'utf8');
test('actual v2 and v3 relaunch failures are notification shade, not app screens',()=>{
 for(const xml of [read(native1,'failure-native.xml'),read(native1,'failure-native-revoke.xml'),read(native3,'failure-native.xml')])assert.equal(classify(xml),'notification_shade');
});
test('actual successful v3 reader screen is app',()=>{
 assert.equal(classify(read(native3,'04-native-chapter-reader.xml')),'app');
});
test('unknown UI must never be treated as app or dismissed as notification shade',()=>{
 for(const xml of ['','<node package="com.android.settings" />','<node package="com.android.systemui" resource-id="keyguard" />'])assert.equal(classify(xml),'other');
});
