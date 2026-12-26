import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mobileVisualGeometry } from '../public/mobile-viewport.js';

test('mobile Studio nav respects visual viewport while retaining centered safe-area geometry and keyboard suppression',()=>{
 const css=readFileSync(new URL('../public/css/studio-soft-workspace.css',import.meta.url),'utf8');
 assert.match(css,/inset:auto calc\(max\(0px,100% - var\(--mobile-visual-left,0px\) - var\(--mobile-visual-width,100%\)\) \+ max\(12px,env\(safe-area-inset-right,0px\)\)\) calc\(var\(--mobile-visual-bottom,0px\) \+ 12px \+ env\(safe-area-inset-bottom,0px\)\) calc\(var\(--mobile-visual-left,0px\) \+ max\(12px,env\(safe-area-inset-left,0px\)\)\);z-index:30;width:auto;max-width:480px/);
 assert.match(css,/html\.is-mobile-keyboard-open \.admin-workspace #adminMount>\.admin-studio-index\{display:none\}/);
 assert.match(css,/min-width:44px;width:auto;min-height:48px/);
 const geometry=mobileVisualGeometry({layoutWidth:411,layoutHeight:891,visualWidth:360,visualHeight:780});
 const left=geometry.left+12,right=411-geometry.left-geometry.width+12,bottom=geometry.bottom+12;
 assert.equal(left,12);assert.equal(411-right,348);assert.equal(891-bottom,768);
});
