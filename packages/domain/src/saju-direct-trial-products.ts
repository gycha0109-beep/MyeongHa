import {SAJU_EDITORIAL_PRODUCTS_V2} from './saju-editorial-products-v2.js';
export const DIRECT_TRIAL_PRODUCTS=SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.route==='specialist'||p.route==='seasonal');
export const DIRECT_TRIAL_PRODUCT_IDS=new Set(DIRECT_TRIAL_PRODUCTS.map(p=>p.id));
export const ORDINARY_ZERO_PRODUCT_IDS=new Set(['wealth.base','business.base','romance.base']);
