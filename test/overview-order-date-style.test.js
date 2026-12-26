import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const css=readFileSync(new URL('../public/css/pages/admin-workspace.css',import.meta.url),'utf8');
const source=readFileSync(new URL('../public/admin-commerce.js',import.meta.url),'utf8');

test('recent orders uses a readable date column rather than the shared action width',()=>{
 const start=source.indexOf('async function overviewRevenue('),end=source.indexOf('async function analytics(',start);
 assert.ok(start>=0&&end>start);
 const overview=source.slice(start,end);
 assert.ok(overview.includes("section?.querySelector('[data-overview-orders]')"));
 assert.ok(overview.includes("['date',t('Date','Fecha')]"));
 assert.ok(overview.includes("<td>'+e(date(r.created_at))+'</td></tr>"));
 const actionRule='.studio-commerce-table:not(.website-page-table) td:last-child{width:44px}';
 const dateRule='[data-overview-orders] .studio-commerce-table :is(th,td):last-child{width:104px;min-width:104px;white-space:nowrap;overflow-wrap:normal}';
 assert.ok(css.indexOf(actionRule)>=0&&css.indexOf(dateRule)>css.indexOf(actionRule));
 assert.match(source, /<div class="studio-table-wrap" tabindex="0"><table class="studio-commerce-table">/);
 assert.match(css,/\.studio-table-wrap\{[^}]*overflow:auto/);
});
