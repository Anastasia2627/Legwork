import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const readPublic = path => readFileSync(new URL('../public/' + path, import.meta.url), 'utf8');

test('Studio Overview reporting selects use the neutral workspace palette without changing their native controls', () => {
  const app = readPublic('app.js'), commerce = readPublic('admin-commerce.js');
  assert.match(app, /class="studio-overview-period"[^\n]*<select class="field" data-overview-period>/);
  assert.match(commerce, /panel\.className='studio-analytics-surface studio-overview-revenue'/);
  assert.match(commerce, /select\('granularity',t\('Granularity','Detalle'\),\[\['day',t\('Daily','Diario'\)\],\['week',t\('Weekly','Semanal'\)\]\]/);
  assert.match(commerce, /const select=\(name,title,values,value\)=>'<select name="/);
  const forms = readPublic('css/forms.css');
  const scope = forms.match(/\.admin-workspace #adminMount #studio-overview select\[data-overview-period\],\s*\.admin-workspace #adminMount #studio-overview \.studio-overview-revenue select\[name=granularity\]\{([^{}]*)\}/)?.[1];
  for (const declaration of ['--form-fill:var(--workspace-canvas)', '--form-fill-readonly:var(--workspace-canvas)', '--form-ink:var(--text-primary)', '--form-placeholder:var(--text-readable)', '--form-focus:var(--brand-primary)', '--form-border:var(--control-border)']) {
    assert.ok(scope?.includes(declaration), declaration);
  }
  assert.match(forms, /:root\{[^{}]*--form-fill:#eaf2fa/);
  assert.match(forms, /outline:2px solid var\(--form-error\)!important/);
  assert.match(forms, /@media\(forced-colors:active\)\{[\s\S]*?background-color:Field!important/);
  const workspace = readPublic('css/pages/admin-workspace.css');
  assert.match(workspace, /\.studio-overview-period \.field\{min-height:36px;font-size:13px\}/);
  assert.match(workspace, /\.studio-analytics-surface header \.field\{min-width:0;width:auto;max-width:110px;min-height:38px\}/);
});

test('certificate requirements keep their label, count and full-width progress without exposing the accessible status label', () => {
  const markup = readPublic('certificates.js');
  assert.match(markup, /<li class="certificate-requirement"[^\n]*<span>[^\n]*<\/span><strong>[^\n]*<\/strong><div class="progress-bar" role="progressbar"[^\n]*<span class="sr-only">/);
  const account = readPublic('css/pages/account.css'), reference = readPublic('css/reference-2026.css');
  assert.match(account, /\.certificate-requirement\{display:grid;grid-template-columns:minmax\(0,1fr\) auto;/);
  assert.match(account, /\.certificate-requirement \.progress-bar\{grid-column:1\/-1/);
  assert.doesNotMatch(reference, /\.certificate-requirement\{[^{}]*grid-template-columns:20px/);
  assert.match(reference, /\.certificate-requirement>span:first-child\{min-width:0;overflow-wrap:anywhere\}/);
  const hidden = reference.match(/\.certificate-requirement>\.sr-only\{([^{}]*)\}/)?.[1];
  assert.ok(hidden?.includes('position:absolute') && hidden?.includes('width:1px') && hidden?.includes('height:1px'));
  assert.ok(hidden.includes('clip-path:inset(50%)') && hidden.includes('overflow:hidden'));
  assert.doesNotMatch(hidden, /display:none|visibility:hidden/);
  const index = readPublic('index.html');
  assert.ok(index.indexOf('href="/css/pages/account.css?') < index.indexOf('href="/css/reference-2026.css?'));
});
