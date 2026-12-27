import test from 'node:test';
import assert from 'node:assert/strict';
import {staticTeacherProfile,publicSeoModel,renderPublicSeo,sitemapXml,robotsText,seoIndexAllowed,canonicalOrigin,publicNodePageRoutes,isFixedPublicPage,isPublicPage} from '../lib/public-seo.js';

const origin='https://school.example.org';
const courses=[
 {id:1,slug:'legwork-lab',title:'Legwork Lab',description:'Technique training.',active:1,lesson_count:12},
 {id:2,slug:'wave-lab',title:'Wave $& <script> Lab',description:'Practice waves </script><script>bad()</script>',active:1,lesson_count:5},
 {id:3,slug:'draft-course',title:'Private draft',active:0},
 {id:4,slug:'archived-course',title:'Archived program',active:2},
];
const db={prepare(sql){
 if(sql.includes('FROM courses c')){
  assert.ok(sql.includes('c.active=1'));
  assert.ok(sql.includes('l.published=1'));
  return {all:()=>courses.filter(c=>c.active===1)};
 }
 if(sql.includes('editorial_content'))return {get:(page,lang)=>page==='home'&&lang==='es'?{content_json:JSON.stringify({metaTitle:'Escuela de prueba',metaDescription:'Clases de baile.'})}:undefined};
 throw Error('Unexpected SQL: '+sql);
}};
const template='<html lang="en"><head><title>Old title</title><meta name="description" content="Old description"></head><body><div class="loading">Preparing your experience…</div></body></html>';

test('SEO catalog excludes unpublished and archived courses and canonicalizes flagship alias',()=>{
 assert.equal(publicSeoModel(db,'/course/draft-course'),null);
 assert.equal(publicSeoModel(db,'/course/archived-course'),null);
 assert.equal(publicSeoModel(db,'/course/unknown'),null);
 assert.equal(publicSeoModel(db,'/course/legwork-lab').path,'/course');
 assert.equal(publicSeoModel(db,'/course/wave-lab').path,'/course/wave-lab');
 const paths=publicSeoModel(db,'sitemap').paths;
 assert.ok(paths.includes('/courses'));
 assert.ok(paths.includes('/course/wave-lab'));
 assert.ok(paths.includes('/es/course'));
 assert.ok(!paths.includes('/course/legwork-lab'));
 assert.ok(!paths.some(p=>p.includes('draft')||p.includes('archived')||p.includes('account')));
 const xml=sitemapXml(origin,paths);
 assert.ok(xml.includes(origin+'/course/wave-lab'));
 assert.ok(!xml.includes('Private draft'));
});

test('Spanish editorial metadata and hreflang are reciprocal; untranslated courses have no fake alternate',()=>{
 const es=publicSeoModel(db,'/es'),en=publicSeoModel(db,'/');
 assert.equal(es.lang,'es');assert.equal(es.title,'Escuela de prueba');
 assert.deepEqual(es.alternates,en.alternates);
 assert.equal(publicSeoModel(db,'/es/course/wave-lab'),null);
 assert.equal(publicSeoModel(db,'/course/wave-lab').alternates,null);
 const html=renderPublicSeo(template,es,origin,false);
 assert.ok(html.includes('<html lang="es">'));
 assert.ok(html.includes('hreflang="es" href="'+origin+'/es"'));
 assert.ok(html.includes('hreflang="en" href="'+origin+'/"'));
 assert.ok(html.includes('href="/course/wave-lab"'));
});

test('SEO rendering escapes stored content and JSON-LD while preserving literal dollar text',()=>{
 const model=publicSeoModel(db,'/course/wave-lab');
 const html=renderPublicSeo(template,model,origin,false);
 assert.ok(html.includes('Wave $&amp; &lt;script&gt; Lab'));
 assert.ok(!html.includes('<script>bad()'));
 assert.ok(html.includes('content="noindex,nofollow"'));
 const raw=html.match(/<script type="application\/ld\+json" id="publicSeoSchema">([\s\S]+?)<\/script>/)[1];
 assert.ok(!raw.includes('<'));
 const schema=JSON.parse(raw);
 assert.equal(schema['@type'],'Course');
 assert.equal(schema.name,courses[1].title);
 assert.equal(schema.url,origin+'/course/wave-lab');
 assert.ok(!JSON.stringify(schema).includes('video_url'));
});

test('Indexing requires exact configured HTTPS production origin and explicit opt-in',()=>{
 const ready={enabled:true,stage:'production',origin,requestOrigin:origin};
 assert.equal(seoIndexAllowed(ready),true);
 for(const change of [{enabled:false},{stage:'staging'},{origin:'http://school.example.org'},{origin:undefined},{origin:origin+'/path'},{requestOrigin:'https://other.example.org'}])assert.equal(seoIndexAllowed({...ready,...change}),false);
 assert.equal(canonicalOrigin(origin+'/path'),null);
 assert.ok(robotsText(origin,false).includes('Disallow: /\n'));
 assert.ok(!robotsText(origin,false).includes('Sitemap:'));
 assert.ok(robotsText(origin,true).includes(origin+'/sitemap.xml'));
 assert.ok(renderPublicSeo(template,publicSeoModel(db,'/'),origin,true).includes('content="index,follow"'));
});

 test('Spanish catalog and directory have direct localized metadata and reciprocal alternates',()=>{
 for(const path of ['/shop','/courses']){
  const en=publicSeoModel(db,path),es=publicSeoModel(db,'/es'+path);
  assert.equal(es.lang,'es');assert.equal(es.path,'/es'+path);
  assert.notEqual(es.title,en.title);assert.notEqual(es.description,en.description);
  assert.deepEqual(es.alternates,en.alternates);
  assert.ok(publicSeoModel(db,'sitemap').paths.includes('/es'+path));
  assert.ok(es.links.some(link=>link.path==='/es/shop'));
 }
});

test('Catalog metadata uses one truthful shared heading and description in both public languages',()=>{
 const shop=publicSeoModel(db,'/shop'),spanish=publicSeoModel(db,'/es/shop'),directory=publicSeoModel(db,'/courses');
 assert.equal(shop.heading,'Video lessons');assert.match(shop.title,/Online Pole Dance Classes/);
 assert.equal(spanish.heading,'Videoclases');assert.match(spanish.title,/pole dance/);
 assert.equal(directory.heading,'Online pole dance courses');
 assert.match(renderPublicSeo(template,shop,origin,false),/noindex,nofollow/);
});
test('Only an existing publicly approved page image appears in metadata, with escaped alt and no indexing change',()=>{
 const posterDb={prepare(sql){if(sql.includes('FROM site_media'))return {get:slot=>slot==='home_hero_poster'?{url:'/media/fixture.webp',alt:'Fixture "safe" <image>'}:slot==='shop_hero_poster'?{url:'https://school.example.org/api/learning/private?token=secret',alt:'Private'}:undefined};return db.prepare(sql)}};
 const html=renderPublicSeo(template,publicSeoModel(posterDb,'/'),origin,false);
 assert.ok(html.includes('property="og:image" content="'+origin+'/media/fixture.webp"'));
 assert.ok(html.includes('og:image:alt" content="Fixture &quot;safe&quot; &lt;image&gt;"'));
 assert.ok(html.includes('summary_large_image'));assert.ok(html.includes('noindex,nofollow'));
 for(const path of ['/shop','/courses','/course/wave-lab']){const result=renderPublicSeo(template,publicSeoModel(posterDb,path),origin,false);assert.ok(!result.includes('property="og:image"'));assert.ok(!result.includes('token=secret'))}
});

test('Static SEO navigation and sitemap preserve order, labels and translation boundaries',()=>{
 const englishLinks=[
  {path:'/',title:'Home'},
  {path:'/courses',title:'All courses'},
  {path:'/shop',title:'Classes'},
  {path:'/about',title:'About'},
  {path:'/mentorship',title:'Mentorship'},
 ];
 const spanishLinks=[
  {path:'/es',title:'Inicio'},
  {path:'/es/courses',title:'Cursos'},
  {path:'/es/shop',title:'Clases'},
  {path:'/es/about',title:'Sobre mí'},
  {path:'/es/mentorship',title:'Mentoría'},
 ];
 const staticSitemap=['/','/courses','/shop','/about','/mentorship'];
 const spanishSitemap=['/es','/es/courses','/es/shop','/es/about','/es/mentorship'];
 const wave={path:'/course/wave-lab',title:courses[1].title};
 const flagship={path:'/course',title:courses[0].title};
 const noFlagship={prepare(sql){if(sql.includes('FROM courses c'))return {all:()=>[courses[1]]};return db.prepare(sql)}};
 const noCourses={prepare(sql){if(sql.includes('FROM courses c'))return {all:()=>[]};return db.prepare(sql)}};
 for(const [fixture,enCourseLinks,esCourseLinks,sitemap] of [
  [db,[flagship,wave],[{...flagship,path:'/es/course'},wave],[...staticSitemap,'/course','/course/wave-lab',...spanishSitemap,'/es/course']],
  [noFlagship,[wave],[wave],[...staticSitemap,'/course/wave-lab',...spanishSitemap].filter(p=>!p.endsWith('/courses'))],
  [noCourses,[],[],[...staticSitemap,...spanishSitemap]],
 ]){
  assert.deepEqual(publicSeoModel(fixture,'sitemap'),{paths:sitemap});
  for(const path of staticSitemap){
   const spanish=path==='/'?'/es':'/es'+path;
   const en=publicSeoModel(fixture,path),es=publicSeoModel(fixture,spanish);
   if(fixture===noFlagship&&path==='/courses'){
    assert.deepEqual(en,{path:wave.path,redirect:302});
    assert.deepEqual(es,en);
    continue;
   }
   const visible=link=>fixture!==noFlagship||!link.path.endsWith('/courses');
   assert.deepEqual(en.links,[...englishLinks.filter(visible),...enCourseLinks]);
   assert.deepEqual(es.links,[...spanishLinks.filter(visible),...esCourseLinks]);
   assert.deepEqual(en.alternates,{en:path,es:spanish});
   assert.deepEqual(es.alternates,en.alternates);
  }
 }
 assert.equal(publicSeoModel(noFlagship,'/course'),null);
 assert.equal(publicSeoModel(noCourses,'/es/course'),null);
 assert.deepEqual(publicSeoModel(db,'/es/course').alternates,{en:'/course',es:'/es/course'});
 assert.equal(publicSeoModel(db,'/course/wave-lab').alternates,null);
 assert.equal(publicSeoModel(db,'/es/course/wave-lab'),null);
});

test('Shared public route registry preserves the Node route array and strict Worker eligibility',()=>{
 const fixed=['/','/courses','/course','/shop','/mentorship','/es','/es/course','/es/mentorship','/es/shop','/es/courses','/about','/es/about'];
 const node=['/','/courses','/course','/course/:slug','/shop','/mentorship','/es','/es/course','/es/mentorship','/es/shop','/es/courses','/about','/es/about'];
 assert.deepEqual(publicNodePageRoutes(),node);
 // Caller changes must not change the registry that the Worker uses.
 const copy=publicNodePageRoutes();copy.push('/unexpected');
 assert.deepEqual(publicNodePageRoutes(),node);
 for(const path of fixed){assert.equal(isFixedPublicPage(path),true,path);assert.equal(isPublicPage(path),true,path)}
 for(const slug of ['ab','wave-lab','legwork-lab','00','a'.repeat(80)]){
  assert.equal(isPublicPage('/course/'+slug),true,slug);
  assert.equal(isFixedPublicPage('/course/'+slug),false,slug);
 }
 for(const path of ['/course/a','/course/'+ 'a'.repeat(81),'/course/UPPER','/course/has_underscore','/course/has%20space','/course/:slug','/course/a/b','/course/ab/','/es/course/wave-lab','/es/','/sitemap.xml','/robots.txt','/health','/api/courses','/internal/public-seo','/unexpected']){
  assert.equal(isPublicPage(path),false,path);
  assert.equal(isFixedPublicPage(path),false,path);
 }
});

test('Single flagship directory redirects temporarily, and language pairs exclude untranslated pages',()=>{
 const only={prepare(sql){return sql.includes('FROM courses c')?{all:()=>[courses[0]]}:db.prepare(sql)}};
 for(const prefix of ['','/es']){
  assert.deepEqual(publicSeoModel(only,prefix+'/courses'),{path:prefix+'/course',redirect:302});
  assert.ok(!publicSeoModel(only,'sitemap').paths.includes(prefix+'/courses'));
 }
 const xml=sitemapXml(origin,['/','/es','/about','/es/about','/course/wave-lab','/shop']);
 assert.equal((xml.match(/hreflang="x-default"/g)||[]).length,4);
 assert.equal((xml.match(/hreflang="es" href="https:\/\/school.example.org\/es\/about"/g)||[]).length,2);
 assert.ok(!xml.includes('/es/course/wave-lab')&&!xml.includes('/es/shop'));
});

test('Home and teacher metadata is localized, with historical seeds replaced and custom text retained',()=>{
 const seeded={prepare(sql){return sql.includes('editorial_content')?{get:()=>({content_json:JSON.stringify({headlineTop:'HI THERE! SVITLANA YURCHAK,',intro:'My own intro'})})}:db.prepare(sql)}};
 const home=publicSeoModel(seeded,'/');
 assert.equal(home.heading,'Master legwork. Move your own way.');
 assert.equal(home.intro,'My own intro');
 const html=renderPublicSeo(template,publicSeoModel(db,'/es/about'),origin,true);
 assert.match(html,/name="twitter:title" content="Svitlana Yurchak/);
 assert.match(html,/"@type":"ProfilePage"/);
 assert.match(html,/"@type":"Person"/);
 assert.match(html,/hreflang="en" href="https:\/\/school.example.org\/about"/);
});

test('Teacher metadata survives a rolling upgrade without creating pages for unknown courses',()=>{
 for(const path of ['/about','/es/about']){
  const model=staticTeacherProfile(path);
  const html=renderPublicSeo(template,model,origin,false);
  assert.equal(model.title,publicSeoModel(db,path).title);
  assert.ok(html.includes('href="'+origin+path+'"'));
  assert.ok(html.includes('"@type":"ProfilePage"'));
  assert.ok(!html.includes('/course/'));
 }
 for(const path of ['/course','/es/course','/course/missing','/about/private'])assert.equal(staticTeacherProfile(path),null);
});
