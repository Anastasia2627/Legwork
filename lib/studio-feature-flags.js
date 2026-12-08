// Explicit opt-in only. Business records are not changed by the pause.
export function studioFeatureFlags(env={}){
 return Object.freeze({staff:env.STAFF_DELEGATION_ENABLED==='true',loyalty:env.LOYALTY_ENABLED==='true',referrals:env.REFERRALS_ENABLED==='true',campaigns:env.MARKETING_CAMPAIGNS_ENABLED==='true'});
}
export function pausedStudioFeature(path,flags){
 path=String(path).toLowerCase();
 if(/^\/api\/(?:admin\/staff(?:\/|$)|staff\/(?!mfa(?:\/|$)))/.test(path)&&!flags.staff)return 'staff';
 if(/^\/api\/(?:account\/rewards|admin\/(?:rewards|studio\/loyalty))(?:\/|$)/.test(path)&&!flags.loyalty)return 'loyalty';
 if(/^\/api\/(?:account\/referrals|admin\/(?:referrals|studio\/referrals))(?:\/|$)/.test(path)&&!flags.referrals)return 'referrals';
 return null;
}
