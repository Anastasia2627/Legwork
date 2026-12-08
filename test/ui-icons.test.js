import {test} from 'node:test';
import assert from 'node:assert/strict';
import {icon,iconButton,studioGlyph,workspaceGlyph,LUCIDE_VERSION} from '../public/ui-icons.js';
test('all shared navigation and action glyphs use the same Lucide renderer',()=>{
 assert.equal(LUCIDE_VERSION,'0.468.0');
 for(const name of ['video','bookmark','play','lock','arrow-up-right','menu','clock','x','book-open','clipboard-check','users-round']){
  const html=icon(name);
  assert.match(html,new RegExp('lucide-'+name+'[" ]'));
  assert.match(html,/stroke-width="2"/);
  assert.match(html,/aria-hidden="true"/);
 }
 assert.match(studioGlyph('homework'),/lucide-clipboard-check/);
 assert.match(workspaceGlyph('privacy'),/lucide-lock/);
 assert.match(icon('bookmark',18,true),/fill="currentColor"/);
 assert.match(iconButton('x','Close <dialog>'),/aria-label="Close &lt;dialog&gt;"/);
});
