export function classifyNarrativeAndroidWindow(xml){
 const packages=[...new Set([...xml.matchAll(/\bpackage="([^"]+)"/gu)].map(m=>m[1]))];
 if(packages.includes('com.android.systemui')&&/notification_stack_scroller|notification_panel|quick_settings_panel|qs_frame/u.test(xml))return 'notification_shade';
 if(packages.includes('host.exp.exponent')&&packages.every(p=>p==='host.exp.exponent'||p==='com.android.systemui'))return 'app';
 return 'other';
}
