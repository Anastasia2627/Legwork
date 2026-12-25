import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { skeletonKind, skeletonMarkup } from '../public/skeletons.js';

const readPublic = path => readFileSync(new URL('../public/' + path, import.meta.url), 'utf8');

test('profile loading matches the visible identity and settings list, not edit dialogs', () => {
  const app = readPublic('app.js');
  assert.match(app, /class="student-profile-page"/);
  assert.match(app, /class="profile-heading profile-identity-button" data-profile-dialog="studentPersonalDialog"/);
  assert.match(app, /class="profile-list-link"/);
  assert.match(app, /dialog\('studentPersonalDialog',[^\n]+id="profileForm"/);
  assert.equal(skeletonKind('account', 'profile'), 'profile');

  const markup = skeletonMarkup('profile', 'Loading profile');
  assert.match(markup, /data-skeleton="profile" role="status" aria-label="Loading profile"/);
  assert.match(markup, /class="sk-content" aria-hidden="true"/);
  assert.match(markup, /class="sk-profile-identity"/);
  assert.equal([...markup.matchAll(/class="sk-profile-group"/g)].length, 2);
  assert.equal([...markup.matchAll(/class="sk-profile-row"/g)].length, 9);
  assert.equal([...markup.matchAll(/class="sk-profile-control"/g)].length, 2);
  assert.match(markup, /class="sk-profile-signout"/);
  assert.doesNotMatch(markup, /<(?:button|a|input|select|textarea|form|dialog)\b|\btabindex=|sk-form/);

  const css = readPublic('css/skeletons.css');
  assert.match(css, /\.route-skeleton\.sk-layout-profile\{max-width:720px\}/);
  assert.match(css, /\.sk-layout-profile \.sk-profile-avatar\{width:76px;height:76px;flex:none;border-radius:50%\}/);
  assert.match(css, /\.sk-layout-profile \.sk-profile-row\{[^{}]*min-height:52px/);
  assert.match(css, /\.sk-layout-profile \.sk-profile-control\{width:min\(112px,38%\);height:44px/);
  assert.match(css, /@media\(max-width:359px\)\{\.sk-layout-profile \.sk-profile-control\{width:min\(100px,38%\)/);
});
