import test from 'node:test';
import assert from 'node:assert/strict';
import {skeletonKind,skeletonMarkup} from '../public/skeletons.js';
test('Route loading shapes cover every public and workspace route family',()=>{
 for(const [route,tab,expected] of [['','overview','home'],['shop?free=1','overview','catalog'],['courses','overview','courses'],['course/legwork-lab#prices','overview','course'],['lesson/12','overview','product'],['bundle/2','overview','product'],['mentorship','overview','mentorship'],['login','overview','auth'],['register','overview','auth'],['forgot-password','overview','auth'],['reset-password/token','overview','auth'],['policy/privacy','overview','policy'],['study/12','overview','study'],['account','lessons','lessons'],['account','achievements','achievements'],['account','profile','profile'],['account','orders','orders'],['account','homework','homework'],['account','reviews','reviews'],['admin/overview','overview','admin'],['admin/school','overview','table'],['checkout','overview','checkout'],['payment/2','overview','status'],['verify-email/token','overview','status'],['verify-certificate/code','overview','status'],['unsubscribe/token','overview','status']]){
  assert.equal(skeletonKind(route,tab),expected);const markup=skeletonMarkup(expected,'Loading');assert.match(markup,/role="status"/);assert.ok(markup.includes('data-skeleton="'+expected+'"'));assert.match(markup,/aria-hidden="true"/);assert.doesNotMatch(markup,/<(?:button|input|a|video)\b/);
 }
});
test('Skeleton status labels are escaped and unknown shapes fall back',()=>{const markup=skeletonMarkup('bad','"><script>');assert.match(markup,/data-skeleton="panel"/);assert.ok(!markup.includes('<script>'));});
