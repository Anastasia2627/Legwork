import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const readPublic = path => readFileSync(new URL('../public/' + path, import.meta.url), 'utf8');

function luminance(hex) {
  const rgb = hex.slice(1).match(/../g).map(pair => parseInt(pair, 16) / 255)
    .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}
const contrast = (a,b) => (Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);

test('student discovery controls, language and Studio lesson filters share the scoped neutral palette', () => {
  const app = readPublic('app.js');
  assert.match(app, /<input id="studentExploreSearch" class="field" type="search"/);
  assert.match(app, /<input class="field" id="studentLibrarySearch" type="search"/);
  assert.match(app, /<dialog id="studentExploreFilter" class="student-explore-filter"/);
  assert.match(app, /<select class="field" id="studentExploreDirection"/);
  assert.match(app, /<select class="field" id="studentExploreLevel"/);
  assert.match(app, /<select id="studentLanguage" class="field"/);
  assert.match(app, /class="admin-lesson-tools studio-lesson-tools"[^\n]*id="adminLessonSearch"/);

  const forms = readPublic('css/forms.css');
  const scope = forms.match(/#studentExploreSearch,#studentLibrarySearch,#studentExploreFilter select\.field,\s*\.admin-workspace #adminMount #studio-school \.studio-lesson-tools,#app \.cabinet #studentLanguage\{([^{}]*)\}/)?.[1];
  for (const declaration of ['--form-fill:var(--surface)', '--form-fill-hover:var(--workspace-canvas)', '--form-fill-readonly:var(--workspace-canvas)', '--form-ink:var(--text-primary)', '--form-placeholder:var(--text-readable)', '--form-focus:var(--brand-primary)', '--form-border:var(--control-border)']) {
    assert.ok(scope?.includes(declaration), declaration);
  }
  assert.match(forms, /#app \.cabinet #studentLanguage\{--form-fill:transparent;border:1px solid var\(--control-border\)\}/);
  assert.match(forms, /@media\(max-width:850px\)\{\s*#studentExploreSearch,#studentLibrarySearch,#studentExploreFilter select\.field\{--form-fill:var\(--workspace-canvas\);--form-fill-hover:#f0f0f2\}/);
  assert.match(forms, /:root\{[^{}]*--form-fill:#eaf2fa/);
  assert.match(forms, /outline:2px solid var\(--form-error\)!important/);
  assert.match(forms, /@media\(forced-colors:active\)\{[\s\S]*?background-color:Field!important/);

  const mobile = readPublic('css/mobile.css');
  assert.match(mobile, /\.student-explore-search input\{width:100%;min-height:44px\}/);
  assert.match(mobile, /\.cabinet \.student-profile-surface \.student-setting-row #studentLanguage\{[^{}]*min-height:44px/);
  const studio = readPublic('css/studio-soft-workspace.css');
  assert.match(studio, /\.admin-workspace #adminMount #studio-school \.studio-lesson-tools \.field,[\s\S]*?min-width:0;min-height:44px;border:1px solid var\(--control-border\);border-radius:var\(--radius-control\);background:var\(--surface\)/);

  const tokens = readPublic('css/tokens.css');
  const token = name => tokens.match(new RegExp('--' + name + ':(#[0-9a-fA-F]{6})'))?.[1];
  const readable = token('text-readable'), surface = token('surface'), canvas = token('workspace-canvas');
  assert.ok(readable && surface && canvas);
  assert.ok(contrast(readable, surface) >= 4.5);
  assert.ok(contrast(readable, canvas) >= 4.5);
});
