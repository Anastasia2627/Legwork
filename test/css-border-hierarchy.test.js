import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = path => readFileSync(new URL('../public/'+path,import.meta.url),'utf8');
const tokens = read('css/tokens.css');
const hex = key => tokens.match(new RegExp('--'+key+':#([0-9a-f]{6})(?:;|})','i'))[1];
const rgb = key => hex(key).match(/../g).map(x=>parseInt(x,16));
function luminance(key) {
 const [r,g,b]=rgb(key).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
 return .2126*r+.7152*g+.0722*b;
}
function contrast(a,b){const [lo,hi]=[luminance(a),luminance(b)].sort((x,y)=>x-y);return (hi+.05)/(lo+.05)}

test('decorative seams stay light and cool without weakening essential control boundaries',()=>{
 const [r,g,b]=rgb('border');assert.ok(r<g&&g<b,'subtle blue-gray hue');
 assert.ok(contrast('border','surface')<1.3,'quiet decorative outline');
 for(const surface of ['surface','workspace-canvas'])assert.ok(contrast('control-border',surface)>=3,'distinct control boundary on '+surface);
 assert.doesNotMatch(read('css/pages/account.css'),/--border\s*:/,'student workspace inherits the shared border');
 assert.match(read('css/pages/admin-workspace.css'),/--studio-border:var\(--border\)/);
 assert.match(tokens,/--focus-ring:var\(--info\)/);
});
