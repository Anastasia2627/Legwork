import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('Mentorship Studio keeps the active settings workspace as its only offer editor',()=>{
 const app=read('public/app.js');
 const workspace=read('public/admin-mentorship-workspace.js');
 assert.match(app,/\['Mentorship queue',\(\)=>adminMentorshipQueuePanel\(\)\]/);
 assert.match(app,/['"]Mentorship queue['"]\s*:\s*['"]mentorship['"]/);
 assert.match(app,/import\('\.\/admin-mentorship-workspace\.js\?v=[^']+'\)/);
 assert.match(app,/await mountMentorshipWorkspace\(root,\{state,api,esc,t,notice,askConfirmation,onOfferSaved:invalidateMentorshipOffers\}\)/);
 assert.match(workspace,/data-mentor-settings/);
 assert.match(workspace,/root\.querySelector\('\[data-mentor-settings\]'\)\.onclick/);
 assert.match(workspace,/api\('\/admin\/mentorship\/offers'\)/);
 assert.match(workspace,/api\('\/admin\/mentorship\/offers\/'\+encodeURIComponent\(panel\.dataset\.offer\),'PATCH',v\)/);
 for(const field of ['price_usd_cents','turnaround_business_days','published'])assert.ok(workspace.includes(field));
 assert.match(workspace,/askConfirmation\(t\('Save these exact terms for future requests\?'/);
 assert.match(app,/function invalidateMentorshipOffers\(\)\{delete publicOptionalLoads\.mentorship;state\.mentorshipOffers=\[\]\}/);
 assert.match(workspace,/onOfferSaved\(\);baseline\.set\(panel\.dataset\.offer/);
 assert.doesNotMatch(app,/async function adminMentorshipOffersPanel\b|data-mentor-offer=|form\.dataset\.mentorOffer/);
});
