import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const readPublic = path => readFileSync(new URL('../public/' + path, import.meta.url), 'utf8');

test('desktop student and Studio navigation share neutral and brand-selected surfaces', () => {
  const app = readPublic('app.js');
  assert.match(app, /<aside class="cabinet-nav"/);
  assert.match(app, /navItem=n=>[^\n]*class="[^\n]*aria-current="page"/);
  const account = readPublic('css/pages/account.css');
  assert.match(account, /\.cabinet-nav\{background:var\(--surface\);border-right:1px solid var\(--border\)/);
  assert.match(account, /\.cabinet-nav button\.active\{background:var\(--brand-soft\);border-left:0;color:var\(--brand-primary\)\}/);
  const premium = readPublic('css/premium.css');
  assert.doesNotMatch(premium, /\.cabinet-nav\{background:#eee8e1\}/);
  assert.doesNotMatch(premium, /\.cabinet-nav button\.active\{color:var\(--red\);background:#fffdfb\}/);
  const studio = readPublic('css/studio-soft-workspace.css');
  assert.match(studio, /\.admin-workspace #adminMount>\.admin-studio-index\{[^{}]*background:var\(--surface\)/);
  assert.match(studio, /\.admin-workspace #adminMount>\.admin-studio-index \[data-studio-tab\]\[aria-current=page\]\{[^{}]*color:var\(--brand-primary\);background:var\(--brand-soft\)/);
  assert.match(readPublic('css/mobile.css'), /\.cabinet \.cabinet-primary-nav button\[aria-current=page\]\{[^{}]*background:var\(--brand-soft\);color:var\(--brand-primary\)/);
});

test('student filter dialogs and Quick Lesson mobile close follow the shared dialog contract', () => {
  const app = readPublic('app.js');
  assert.match(app, /<dialog id="studentExploreFilter" class="student-explore-filter"/);
  assert.match(app, /<dialog id="studentLibraryFilterDialog" class="student-explore-filter library-filter-dialog"/);
  assert.match(app, /class="quick-lesson-head"[^\n]*data-close-quick-lesson/);
  const mobile = readPublic('css/mobile.css');
  assert.match(mobile, /\.student-explore-filter\{border:0;border-radius:var\(--radius-dialog\);/);
  assert.match(mobile, /\.student-explore-filter\{[^{}]*border-radius:var\(--radius-dialog\) var\(--radius-dialog\) 0 0/);
  const studio = readPublic('css/studio-soft-workspace.css');
  assert.match(studio, /@media\(max-width:850px\)\{[\s\S]*?body\.is-admin-workspace #quickLessonDialog \.quick-lesson-head>button\[data-close-quick-lesson\]\{flex:0 0 var\(--mobile-touch\);min-width:var\(--mobile-touch\);width:var\(--mobile-touch\);min-height:var\(--mobile-touch\);height:var\(--mobile-touch\)\}/);
  assert.match(readPublic('css/tokens.css'), /--mobile-touch:44px/);
});

test('account load error reuses the library empty surface and typography, not its active CTA fill', () => {
  const app = readPublic('app.js');
  assert.match(app, /class="account-library-empty(?: account-load-error)?" role="alert"/);
  const css = readPublic('css/pages/account.css');
  assert.match(css, /#studentLibraryMount \.account-library-empty,\.cabinet-main \.account-load-error\{[^{}]*padding:20px;background:var\(--workspace-canvas\);border:0;border-radius:var\(--radius-surface\);color:var\(--text-primary\)/);
  assert.match(css, /#studentLibraryMount \.account-library-empty \.btn,\.cabinet-main \.account-load-error \.btn\{min-height:44px;border-radius:var\(--radius-control\)/);
  assert.match(css, /#studentLibraryMount \.account-library-empty a\.btn\{background:var\(--text-primary\);color:var\(--surface\);border:0\}/);
  assert.match(css, /#studentLibraryMount \.account-library-empty button\.btn\{background:var\(--surface\);border:0;color:var\(--text-primary\)\}/);
  assert.doesNotMatch(css, /\.account-load-error (?:a|button)\.btn\{[^{}]*background:/);
});
