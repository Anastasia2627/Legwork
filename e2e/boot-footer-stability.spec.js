import {test,expect} from '@playwright/test';

const gate=()=>{let release;const ready=new Promise(r=>{release=r});return {ready,release}};
const course={id:1,title:'Practice course',slug:'legwork-lab',price:16000,tier:'self'};
const lesson={id:2,title:'Practice lesson',course_id:1,kind:'Element',level:'Beginner',category:'Legwork',duration:15,free:0,price:1500,video_available:true,completed:false,homework_url:'',content:{}};

for(const width of [320,1440]){
 for(const route of ['shop','login','study/2','admin/certificates']){
  test('initial and route loaders reserve footer space: '+route+' at '+width,async({page})=>{
   await page.setViewportSize({width,height:850});
   await page.emulateMedia({reducedMotion:width===320?'reduce':'no-preference'});
   const script=gate(),identity=gate();
   const role=route.startsWith('admin')?'admin':route.startsWith('study')?'student':null;
   const data={
    '/api/me':{user:role?{id:41,role,name:'Example'}:null,features:{}},
    '/api/courses':{courses:[course]},'/api/lessons':{lessons:[lesson]},'/api/bundles':{bundles:[]},'/api/content':{pages:{}},'/api/media':{assets:{}},
    '/api/mentorship/offers':{offers:[]},'/api/email/config':{registration_open:true,enabled:true,verification_required:true},
    '/api/learning/2':{lesson,course,syllabus:[{id:2,title:lesson.title,duration:15,kind:'Element',accessible:true}]},'/api/learning/2/materials':{materials:[]},'/api/account/activity':{ok:true},
    '/api/admin/overview':{counts:{},users:[],orders:[],mentorships:[],courses:[],lessons:[]},'/api/admin/certificates':{courses:[],issued:[],metrics:{issued:0,ready:0,revoked:0}}
   };
   await page.route(u=>u.pathname==='/app.js',async r=>{await script.ready;await r.continue()});
   await page.route('**/api/**',async r=>{const path=new URL(r.request().url()).pathname;if(path==='/api/me')await identity.ready;await r.fulfill({json:data[path]||{}})});
   const reserving=()=>page.evaluate(()=>{
    const app=document.getElementById('app'),footer=document.querySelector('.site-footer');
    return !!app&&!!footer&&app.getBoundingClientRect().height>=innerHeight-1&&(getComputedStyle(footer).display==='none'||footer.getBoundingClientRect().top>=innerHeight-1);
   });
   try{
    await page.goto('/#/'+route,{waitUntil:'commit'});
    await expect(page.locator('#app > .seo-fallback, #app > .route-skeleton').first()).toBeAttached();
    await expect.poll(reserving).toBe(true);
    script.release();
    await expect(page.locator('#app > .route-skeleton, #app > .study-loading').first()).toBeAttached();
    await expect.poll(reserving).toBe(true);
    identity.release();
    const target=route==='shop'?'.shop-results-grid':route==='login'?'.auth-workspace':role==='admin'?'#studioCertificates':'.study-title';
    await expect(page.locator(target).first()).toBeVisible();
    const final=await page.evaluate(()=>{
     const app=document.getElementById('app'),footer=document.querySelector('.site-footer');
     // Removing just our loading-only minimum in the local test must not change
     // the position of final content or the footer (including hidden workspaces).
     const geometry=()=>[app.getBoundingClientRect().y,app.getBoundingClientRect().height,footer.getBoundingClientRect().y,footer.getBoundingClientRect().height,document.documentElement.scrollHeight];
     const before=geometry(),rule=Array.from(document.styleSheets).filter(s=>s.href&&new URL(s.href).pathname==='/css/skeletons.css').flatMap(s=>[...s.cssRules]).find(r=>r.selectorText?.startsWith('#app:has(')&&r.selectorText.includes('.seo-fallback'));
     const style=rule.style.cssText;rule.style.removeProperty('min-block-size');const after=geometry();rule.style.cssText=style;
     return {same:before.every((value,i)=>value===after[i]),over:document.documentElement.scrollWidth>innerWidth+1};
    });
    expect(final).toEqual({same:true,over:false});
   }finally{script.release();identity.release()}
  });
 }
}
