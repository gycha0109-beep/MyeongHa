// KCP T0000: Kakao Money is actually charged. Only direct card-company checkout.
export const DIRECT_TRIAL_CARDS = [
 {id:'KOOKMIN_CARD',label:'KB국민카드'}, {id:'SHINHAN_CARD',label:'신한카드'},
 {id:'SAMSUNG_CARD',label:'삼성카드'}, {id:'HYUNDAI_CARD',label:'현대카드'},
 {id:'LOTTE_CARD',label:'롯데카드'}, {id:'HANA_CARD',label:'하나카드'},
 {id:'NH_CARD',label:'NH농협카드'}, {id:'WOORI_CARD',label:'우리카드'},
 {id:'BC_CARD',label:'BC카드'},
] as const;
export function isDirectTrialCard(value:unknown):value is typeof DIRECT_TRIAL_CARDS[number]['id'] {
 return DIRECT_TRIAL_CARDS.some(card=>card.id===value);
}
