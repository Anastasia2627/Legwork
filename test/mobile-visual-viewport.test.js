import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mobileVisualGeometry } from '../public/mobile-viewport.js';

const readPublic = path => readFileSync(new URL('../public/' + path, import.meta.url), 'utf8');

test('mobile visual geometry fits the actual viewport inside a resized layout viewport', () => {
  const actual = mobileVisualGeometry({layoutWidth:411,layoutHeight:891,clientWidth:360,clientHeight:780,visualWidth:360,visualHeight:780,scale:1});
  assert.deepEqual(actual, {width:360,height:780,left:0,top:0,bottom:111});
  // Existing 16px sheet padding and 48px target now place the bag within the visible rectangle.
  assert.ok(actual.left+actual.width-16-24 < 360);
  assert.ok(891-actual.bottom-16-24 < 780);
  assert.deepEqual(mobileVisualGeometry({layoutWidth:390,layoutHeight:844,clientWidth:390,clientHeight:844,visualWidth:390,visualHeight:844}),{width:390,height:844,left:0,top:0,bottom:0});
  assert.deepEqual(mobileVisualGeometry({layoutWidth:411,layoutHeight:891,clientWidth:360,clientHeight:780}),actual);
  assert.deepEqual(mobileVisualGeometry({layoutWidth:390,layoutHeight:844}),{width:390,height:844,left:0,top:0,bottom:0});
  assert.deepEqual(mobileVisualGeometry({layoutWidth:411,layoutHeight:891,visualWidth:359.5,visualHeight:779.5,offsetLeft:2.25,offsetTop:5.25}),{width:358,height:778,left:3,top:6,bottom:107});
  assert.equal(mobileVisualGeometry({layoutWidth:411,layoutHeight:891,visualWidth:300,visualHeight:500,scale:1.4}),null);
  assert.equal(mobileVisualGeometry({layoutWidth:0,layoutHeight:891}),null);
  assert.equal(mobileVisualGeometry({layoutWidth:411,layoutHeight:Infinity}),null);
});

test('purchase sheet uses visual viewport bounds, retaining existing keyboard contract', () => {
  const viewport = readPublic('mobile-viewport.js'), mobile = readPublic('css/mobile.css');
  assert.match(viewport, /const geometry=mobile\.matches\?mobileVisualGeometry/);
  assert.match(viewport, /else doc\.style\.removeProperty\('--mobile-visual-'\+key\)/);
  assert.match(viewport, /if\(keyboard\)\{\s*doc\.style\.setProperty\('--mobile-visible-height'/);
  assert.match(mobile, /@media\(max-width:850px\)\{\.student-purchase-sheet\{[^{}]*\}#app \.student-purchase-sheet\{inset:auto auto var\(--mobile-visual-bottom,0px\) var\(--mobile-visual-left,0px\);width:min\(100%,var\(--mobile-visual-width,100%\)\);max-height:calc\(var\(--mobile-visual-height,100dvh\)\*\.92\);margin:0\}/);
  const app = readPublic('app.js');
  assert.match(app, /dialog\.className='student-purchase-sheet'/);
  assert.match(app, /dialog\.showModal\(\)/);
});

test('short landscape caps the current custom player host without altering its 16:9 viewport', () => {
  const css = readPublic('learning.css');
  assert.match(css, /\.lgw-player-viewport\{position:relative;width:100%;aspect-ratio:16\/9;background:#101216\}/);
  assert.match(css, /@media\(max-height:520px\) and \(orientation:landscape\)\{\.study-primary-video \.study-video-host\.lgw-custom-player\{max-width:calc\(\(min\(100dvh,var\(--mobile-visual-height,100dvh\)\) - 70px\)\*16\/9\);margin-inline:auto\}\}/);
  assert.match(css, /\.lgw-player-shell:fullscreen \.lgw-player-viewport,\.lgw-player-shell\.is-expanded \.lgw-player-viewport\{flex:1;min-height:0;aspect-ratio:auto\}/);
});


test('mobile bag drawer and its keyboard variant share the same actual visual bounds', () => {
  const css = readPublic('css/pages/shop.css'), app=readPublic('app.js');
  assert.match(css, /@media\(max-width:760px\)\{\s*#cartDrawer\.drawer\{inset:auto auto var\(--mobile-visual-bottom,0px\) var\(--mobile-visual-left,0px\);width:min\(100%,var\(--mobile-visual-width,100%\)\);height:auto;max-height:calc\(var\(--mobile-visual-height,100dvh\)\*\.94\)/);
  assert.match(css, /html\.is-mobile-keyboard-open #cartDrawer\.drawer\{top:auto;bottom:var\(--mobile-visual-bottom,max\(0px,calc\(100dvh - var\(--mobile-visible-height,100dvh\) - var\(--mobile-viewport-top,0px\)\)\)\);height:auto;max-height:var\(--mobile-visual-height,var\(--mobile-visible-height,100dvh\)\)/);
  assert.match(css, /#cartDrawer #cartBody\{min-height:0;flex:1;display:flex;flex-direction:column;overflow-y:auto/);
  assert.match(app, /id="cartUndo"/);
  assert.match(app, /removedButton&&\$\('#cartUndo'\)\?\$\('#cartUndo'\)/);
  const geometry=mobileVisualGeometry({layoutWidth:411,layoutHeight:891,clientWidth:360,clientHeight:780,visualWidth:360,visualHeight:780,scale:1});
  const drawerBottom=891-geometry.bottom, drawerTop=drawerBottom-geometry.height*.94;
  assert.equal(drawerBottom,780);
  assert.ok(drawerTop>=0&&geometry.left+geometry.width===360);
});
