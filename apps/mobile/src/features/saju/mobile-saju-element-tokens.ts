import type { SajuElementV1 } from '@myeongha/api-client';
import type { MobileSajuPillarViewV1 } from './saju-view-model';

export const mobileSajuElementOrder=['목','화','토','금','수'] as const satisfies readonly SajuElementV1[];
export interface MobileSajuElementToken {
  readonly id:string;
  readonly hanja:string;
  readonly element:SajuElementV1;
  readonly pillar:MobileSajuPillarViewV1['key'];
  readonly pillarIndex:number;
  readonly kind:'stem'|'branch';
}
export function groupMobileSajuElementTokens(pillars:readonly MobileSajuPillarViewV1[]) {
  const tokens:MobileSajuElementToken[]=[];
  pillars.forEach((p,pillarIndex)=>{
    if(p.status!=='resolved')return;
    for(const kind of ['stem','branch'] as const){
      const element=kind==='stem'?p.stemElement:p.branchElement;
      const hanja=kind==='stem'?p.stemHanja:p.branchHanja;
      if(element&&hanja&&hanja!=='—')tokens.push({id:p.key+'-'+kind,hanja,element,pillar:p.key,pillarIndex,kind});
    }
  });
  return mobileSajuElementOrder.map(element=>({element,tokens:tokens.filter(token=>token.element===element)}));
}
