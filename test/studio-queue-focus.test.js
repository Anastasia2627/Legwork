import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const from=source.indexOf(' let queueNavigation=0;'),to=source.indexOf(' const renderQueues=',from);
assert.ok(from>=0&&to>from);
const make=new Function('root','nav','user','state','location','document',source.slice(from,to)+'return openWorkQueue;');
function fixture(){
 const document={};const node=()=>({isConnected:true,visible:true,tabIndex:0,getClientRects(){return this.visible?[{}]:[]},hasAttribute(){return this.tabIndex===-1},matches(){return false},focus(){document.activeElement=this}});
 const body=node(),bell=node(),initial=node(),heading=node(),other=node(),tab=node();
 document.body=body;document.activeElement=bell;heading.visible=false;
 const section={querySelector(selector){return selector.includes('studio-commerce')?heading:selector.includes('admin-studio-group-title')?initial:tab}};
 const user={id:1},state={user,tab:'admin'},location={hash:'#/admin/overview'},nav={querySelector:()=>bell};
 let release;
 const root={isConnected:true,dataset:{activeGroup:'overview'},querySelector:()=>section,_activateStudio(group){this.dataset.activeGroup=group;location.hash='#/admin/'+group;initial.focus();return new Promise(resolve=>release=()=>{initial.visible=false;heading.visible=true;if(document.activeElement===initial)document.activeElement=body;resolve(true)})}};
 return {open:make(root,nav,user,state,location,document),root,state,location,document,body,bell,initial,heading,other,release:()=>release()};
}
test('queue focus follows visible lazy commerce title instead of hidden shell heading',async()=>{
 const f=fixture(),pending=f.open('business','orders_pending');assert.equal(f.document.activeElement,f.initial);
 f.release();await pending;assert.equal(f.document.activeElement,f.heading);assert.equal(f.heading.tabIndex,-1);
});
test('queue load completion leaves a newer user-selected control focused',async()=>{
 const f=fixture(),pending=f.open('business','orders_pending');f.other.focus();f.release();await pending;assert.equal(f.document.activeElement,f.other);
});
test('retired queue load cannot restore focus on another route or user',async()=>{
 for(const change of [f=>{f.location.hash='#/admin/overview';f.root.dataset.activeGroup='overview'},f=>{f.state.user={id:2}},f=>{f.root.isConnected=false}]){
  const f=fixture(),pending=f.open('business','orders_pending');change(f);f.release();await pending;assert.equal(f.document.activeElement,f.body);
 }
});
