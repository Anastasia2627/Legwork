import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bundleComparison,suggestBundle} from '../public/catalog-bundles.js';
const lessons=[{id:1,price:1500},{id:2,price:1000},{id:3,price:800}];
const bundle={id:10,price:2000,original_price:9000,lesson_ids:[1,2]};
test('comparison uses current published individual prices, not stored original price',()=>{
 assert.equal(bundleComparison(bundle,lessons).savings,500);
 assert.equal(bundleComparison({...bundle,price:3000},lessons).savings,0);
 assert.equal(bundleComparison(bundle,lessons.slice(0,1)),null);
 assert.equal(bundleComparison(bundle,[lessons[0],{...lessons[1],free:1}]).savings,0);
});
test('recommendations omit owned, free, overlapping, unavailable and unconfirmed access',()=>{
 assert.equal(suggestBundle(1,[bundle],lessons).bundle.id,10);
 for(const options of [{owned:l=>l.id===2},{cart:[2]},{bundleCart:[10]},{bundleCart:[999]},{accessKnown:false}])assert.equal(suggestBundle(1,[bundle],lessons,options),null);
 assert.equal(suggestBundle(1,[bundle],lessons.map(l=>l.id===2?{...l,free:1}:l)),null);
 const overlap={id:11,price:1200,lesson_ids:[2,3]};
 assert.equal(suggestBundle(1,[bundle,overlap],lessons,{bundleCart:[11]}),null);
 assert.equal(suggestBundle(1,[{...bundle,price:2600}],lessons),null);
});
