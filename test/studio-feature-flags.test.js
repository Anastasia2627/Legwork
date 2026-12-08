import test from 'node:test';
import assert from 'node:assert/strict';
import {studioFeatureFlags,pausedStudioFeature} from '../lib/studio-feature-flags.js';
test('deferred modules default to off and direct routes cannot bypass pause',()=>{
 const off=studioFeatureFlags({});
 assert.deepEqual(off,{staff:false,loyalty:false,referrals:false,campaigns:false});
 for(const [feature,paths] of Object.entries({staff:['/api/admin/staff','/api/admin/staff/2','/api/staff/work','/api/staff/lessons/2','/api/staff/homework/2/3/review'],loyalty:['/api/account/rewards','/api/admin/rewards/1/award','/api/admin/rewards/1/redeem','/api/admin/studio/loyalty/members'],referrals:['/api/account/referrals/code','/api/admin/referrals/settings','/api/admin/referrals/1/review','/api/admin/studio/referrals/1']})){
  for(const path of paths)assert.equal(pausedStudioFeature(path,off),feature);
 }
 for(const path of ['/api/admin/mfa/status','/api/staff/mfa/status','/api/discounts/quote','/api/admin/studio/bundles','/api/admin/studio/waitlist','/api/admin/mentorship-queue'])assert.equal(pausedStudioFeature(path,off),null);
 assert.equal(pausedStudioFeature('/API/ADMIN/REWARDS/1/AWARD',off),'loyalty');
 assert.equal(studioFeatureFlags({LOYALTY_ENABLED:'1'}).loyalty,false);
 assert.equal(pausedStudioFeature('/api/account/rewards',studioFeatureFlags({LOYALTY_ENABLED:'true'})),null);
});
