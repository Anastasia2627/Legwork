import {guruExpiry} from './guru-terms.js';
import {youtubeVideoId} from './security.js';

// Only the selected clip is released by the playback endpoint. Remove video URLs from prose as well as structured video entries.
export const redactVideoText=value=>typeof value==='string'?value.replace(/(?:https?:\/\/)?(?:www\.|m\.|music\.)?(?:youtube(?:-nocookie)?\.com|youtu\.be|(?:[a-z0-9-]+\.)?ytimg\.com)\/[^\s<>"']+/gi,'[video]'):value;
// External YouTube thumbnails reveal the video ID in their URL. Public artwork
// uses the same-origin thumbnail endpoint or a separately uploaded cover.
export function safeLessonCover(value){
 if(typeof value!=='string')return '';
 try{const u=new URL(value,'https://legwork.invalid');if(/(^|\.)(youtube(?:-nocookie)?\.com|youtu\.be|ytimg\.com|googlevideo\.com)$/i.test(u.hostname))return '';}catch{return ''}
 return value;
}
export function publicLessonMetadata(row){
 const out={...row};
 for(const key of ['video_url','video_id','content_json','private_content_for_readiness','private_video_url'])delete out[key];
 for(const key of ['title','category','kind','level','description','tags','equipment','focus','teacher'])if(typeof out[key]==='string')out[key]=redactVideoText(out[key]);
 if('cover_url' in out)out.cover_url=safeLessonCover(out.cover_url);
 if(out.public_preview_url){try{const u=new URL(out.public_preview_url);if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||! /\.(mp4|webm)$/i.test(u.pathname)||!safeLessonCover(u.href))out.public_preview_url='';}catch{out.public_preview_url=''}}
 return out;
}
export function studentLessonContent(content){return Object.fromEntries(Object.entries(content).map(([key,value])=>[key,Array.isArray(value)?value.map(v=>({title:redactVideoText(v.title)})):redactVideoText(value)]));}
const groups=new Set(['unassigned','prestart','tutorial']);
const emptyContent=()=>({group:'unassigned',intro:'',intro_videos:[],preparation:[],preparation_notes:'',tutorials:[],tutorial_notes:'',homework:'',examples:[],closing:'',closing_videos:[]});
const textField=(value,max,label)=>{
 if(typeof value!=='string'||value.length>max)throw Error(label+' must be text of at most '+max+' characters');
 return value.trim();
};
const videos=(value,label)=>{
 if(!Array.isArray(value)||value.length>12)throw Error(label+' must contain at most 12 videos');
 return value.map(row=>{
  if(!row||typeof row!=='object'||Array.isArray(row))throw Error('Invalid video entry');
  const title=textField(row.title,150,'Video title');
  if(!title||!youtubeVideoId(row.url))throw Error('Each video needs a title and a valid HTTPS YouTube URL');
  return {title,url:row.url};
 });
};
export function validateLessonContent(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||!groups.has(value.group))throw Error('Select a curriculum section');
 const content={group:value.group,intro:textField(value.intro,8000,'Introduction'),intro_videos:videos(value.intro_videos??[],'Introduction videos'),preparation:videos(value.preparation,'Preparation'),preparation_notes:textField(value.preparation_notes??'',4000,'Preparation notes'),tutorials:videos(value.tutorials,'Tutorials'),tutorial_notes:textField(value.tutorial_notes??'',4000,'Tutorial notes'),homework:textField(value.homework,8000,'Homework'),examples:videos(value.examples,'Homework examples'),closing:textField(value.closing,4000,'Closing'),closing_videos:videos(value.closing_videos??[],'Closing videos')};
 if(JSON.stringify(content).length>48000)throw Error('Lesson content is too large');
 return content;
}

// Publication uses the same validation as the student classroom. A valid
// structured tutorial is an alternative to the legacy main video; auxiliary
// preparation and example clips alone do not count as the main lesson.
export function lessonVideoReadiness(legacyUrl,rawContent){
 let structuredCount=0;
 if(rawContent!==null&&rawContent!==undefined){
  try{structuredCount=validateLessonContent(JSON.parse(rawContent)).tutorials.length}
  catch{return {ready:false,structuredCount:0,invalidContent:true}}
 }
 return {ready:structuredCount>0||Boolean(youtubeVideoId(legacyUrl)),structuredCount,invalidContent:false};
}

/**
 * The student player API returns metadata; the playback endpoint releases one video at a time.
 * Syllabus rows never expose URLs for other lessons.
 */
export function registerLearningRoutes(app,db,{auth,admin}){
  db.exec("CREATE TABLE IF NOT EXISTS lesson_content (lesson_id INTEGER PRIMARY KEY REFERENCES lessons(id) ON DELETE CASCADE, curriculum_group TEXT NOT NULL DEFAULT 'unassigned', content_json TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1)");
  db.exec("CREATE TABLE IF NOT EXISTS student_lesson_notes(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,body TEXT NOT NULL,revision INTEGER NOT NULL,updated_at INTEGER NOT NULL,PRIMARY KEY(user_id,lesson_id))");
  const readContent=db.prepare('SELECT curriculum_group,content_json,revision FROM lesson_content WHERE lesson_id=?');
  const readModel=id=>{
    const row=readContent.get(id);
    return row?{...validateLessonContent(JSON.parse(row.content_json)),revision:row.revision}:{...emptyContent(),revision:0};
  };
  const exists=db.prepare('SELECT id FROM lessons WHERE id=?');
  const writeContent=db.transaction((id,expected,content)=>{
    const previous=readContent.get(id);
    const revision=previous?.revision||0;
    if(expected!==revision)return null;
    db.prepare('INSERT INTO lesson_content(lesson_id,curriculum_group,content_json,revision) VALUES(?,?,?,?) ON CONFLICT(lesson_id) DO UPDATE SET curriculum_group=excluded.curriculum_group,content_json=excluded.content_json,revision=excluded.revision').run(id,content.group,JSON.stringify(content),revision+1);
    return {...content,revision:revision+1};
  });
  app.get('/api/admin/lessons/:id/content',auth,admin,(req,res)=>{
    const id=Number(req.params.id);
    if(!Number.isSafeInteger(id)||id<1||!exists.get(id))return res.status(404).json({error:'Lesson not found'});
    res.setHeader('Cache-Control','private, no-store');
    res.json({content:readModel(id)});
  });
  app.put('/api/admin/lessons/:id/content',auth,admin,(req,res)=>{
    const id=Number(req.params.id);
    if(!Number.isSafeInteger(id)||id<1||!exists.get(id))return res.status(404).json({error:'Lesson not found'});
    if(!Number.isSafeInteger(req.body?.expected_revision)||req.body.expected_revision<0)return res.status(400).json({error:'Invalid content revision'});
    let content;
    try{content=validateLessonContent(req.body.content)}catch(error){return res.status(400).json({error:error.message})}
    const saved=writeContent(id,req.body.expected_revision,content);
    if(!saved)return res.status(409).json({error:'Lesson content changed. Reload before saving again.'});
    res.setHeader('Cache-Control','private, no-store');
    res.json({content:saved});
  });
  // A private recovery file can repair existing empty lessons. Preview and apply
  // share exactly the same matching rules. The free demo receives only Day 8's
  // single approved tutorial, never the paid lesson's homework or other clips.
  app.put('/api/admin/lesson-content/repair',auth,admin,(req,res)=>{
    res.setHeader('Cache-Control','private, no-store');
    const {lessons,apply,expected}=req.body||{};
    if(!Array.isArray(lessons)||lessons.length<1||lessons.length>25||Buffer.byteLength(JSON.stringify(lessons),'utf8')>90000)
      return res.status(400).json({error:'Choose a private source file containing 1–25 lessons (90 KB maximum).'});
    const normalize=s=>String(s||'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
    const demoTitle='Lesson 8 · Leg Throw Over the Pole (Free Demo)';
    let source;
    try{
      source=lessons.map(row=>{
        if(typeof row?.title!=='string'||!row.title.trim()||row.title.length>120)throw Error('Invalid source lesson title');
        return {title:row.title.trim(),content:validateLessonContent(row.content)};
      });
      if(new Set(source.map(row=>normalize(row.title))).size!==source.length)throw Error('Duplicate source titles');
      if(source.some(row=>normalize(row.title)===normalize(demoTitle)))throw Error('Use the original Day 8 source; the free demo is derived separately.');
    }catch(error){return res.status(400).json({error:error.message})}
    const day8=source.find(row=>normalize(row.title)===normalize('Leg Throw Over the Pole'));
    if(day8?.content.tutorials.length===1){
      const id=youtubeVideoId(day8.content.tutorials[0].url);
      source.push({title:demoTitle,demo:true,content:validateLessonContent({...emptyContent(),group:'tutorial',intro:'Try the main technique from Day 8 of Legwork LaB. Follow the setup and safety instructions in the tutorial.',tutorials:[{title:'Leg Throw Over the Pole',url:'https://www.youtube.com/watch?v='+id}]})});
    }
    try{
      const result=db.transaction(()=>{
        const course=db.prepare("SELECT id FROM courses WHERE slug='legwork-lab' AND active=1").get();
        if(!course)throw Error('Active LEGWORK program not found');
        const targets=db.prepare('SELECT l.id,l.title,l.free,l.published,l.price,l.video_url,lc.lesson_id AS content_id FROM lessons l LEFT JOIN lesson_content lc ON lc.lesson_id=l.id WHERE l.course_id=?').all(course.id);
        const plan=source.map(row=>{
          const matches=targets.filter(target=>normalize(target.title)===normalize(row.title));
          const target=matches.length===1?matches[0]:null;
          const status=!target?(matches.length?'ambiguous':'unmatched'):
            row.demo?(target.free!==1||target.published!==1||target.price!==0?'ineligible':target.content_id!=null||String(target.video_url||'').trim()?'existing':'ready'):
            target.free!==0?'ineligible':target.content_id!=null||String(target.video_url||'').trim()?'existing':!row.content.tutorials.length?'no-tutorial':'ready';
          return {row,target,status};
        });
        const ready=plan.filter(entry=>entry.status==='ready');
        const rows=plan.map(({row,target,status})=>({title:row.title,lesson_id:target?.id??null,status,published:target?.published===1,demo:!!row.demo,video_count:row.content.tutorials.length}));
        const ids=ready.map(entry=>entry.target.id).sort((a,b)=>a-b);
        if(apply!==true)return {rows,ready:ids,saved:[]};
        if(!Array.isArray(expected)||!ids.length||JSON.stringify(expected)!==JSON.stringify(ids))throw Error('Repair targets changed. Preview the source file again before applying.');
        const insert=db.prepare('INSERT INTO lesson_content(lesson_id,curriculum_group,content_json,revision) VALUES(?,?,?,1)');
        for(const entry of ready)insert.run(entry.target.id,entry.row.content.group,JSON.stringify(entry.row.content));
        return {rows,ready:ids,saved:ready.map(({row,target})=>({id:target.id,revision:1,group:row.content.group,videoCount:row.content.tutorials.length}))};
      })();
      res.json(result);
    }catch(error){res.status(409).json({error:error.message})}
  });
  // First-time imports only: never overwrite an existing structured lesson in bulk.
  app.put('/api/admin/lesson-content/import',auth,admin,(req,res)=>{
    res.setHeader('Cache-Control','private, no-store');
    const input=req.body?.items;
    if(!Array.isArray(input)||input.length<1||input.length>25||Buffer.byteLength(JSON.stringify(input),'utf8')>90000)
      return res.status(400).json({error:'Choose 1–25 lessons and keep the import below 90 KB'});
    if(input.some(item=>!item||!Number.isSafeInteger(item.lesson_id)||item.lesson_id<1)||new Set(input.map(item=>item.lesson_id)).size!==input.length)
      return res.status(400).json({error:'Select distinct valid lesson targets'});
    let items;
    try{items=input.map(item=>({id:item.lesson_id,content:validateLessonContent(item.content)}))}
    catch(error){return res.status(400).json({error:error.message})}
    const target=db.prepare('SELECT id,published FROM lessons WHERE id=?');
    const insert=db.prepare('INSERT INTO lesson_content(lesson_id,curriculum_group,content_json,revision) VALUES(?,?,?,1)');
    try{
      const saved=db.transaction(()=>{
        for(const item of items){
          const lesson=target.get(item.id);
          if(!lesson)throw Error('A selected lesson no longer exists');
          if(readContent.get(item.id))throw Error('A target already has structured content. Import nothing; review the existing lesson individually.');
          if(lesson.published===1&&req.body.confirm_published!==true)throw Error('Confirm updating published lessons before importing');
        }
        for(const item of items)insert.run(item.id,item.content.group,JSON.stringify(item.content));
        return items.map(item=>({lesson_id:item.id,revision:1}));
      })();
      res.json({saved});
    }catch(error){res.status(409).json({error:error.message})}
  });
  // Missing source lessons may be staged as new, unpublished rows. Never repurpose sold IDs.
  app.put('/api/admin/lesson-content/import-drafts',auth,admin,(req,res)=>{
    res.setHeader('Cache-Control','private, no-store');
    const {course_id:courseId,items,confirm}=req.body||{};
    const normalize=value=>String(value||'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
    if(confirm!==true||!Number.isSafeInteger(courseId)||courseId<1||!Array.isArray(items)||items.length<1||items.length>25||Buffer.byteLength(JSON.stringify(items),'utf8')>90000)
      return res.status(400).json({error:'Confirm 1–25 draft lessons (90 KB maximum) and choose a course'});
    if(items.some(item=>!item||typeof item.title!=='string'||!item.title.trim()||item.title.trim().length>120)||new Set(items.map(item=>normalize(item.title))).size!==items.length)
      return res.status(400).json({error:'Choose distinct lesson titles (1–120 characters)'});
    let validated;
    try{validated=items.map(item=>({title:item.title.trim(),content:validateLessonContent(item.content)}))}
    catch(error){return res.status(400).json({error:error.message})}
    try{
      const saved=db.transaction(()=>{
        const course=db.prepare('SELECT id,active FROM courses WHERE id=?').get(courseId);
        if(!course||course.active===2)throw Error('Choose an existing non-archived course');
        const current=db.prepare('SELECT title,sort_order FROM lessons WHERE course_id=?').all(courseId);
        const names=new Set(current.map(item=>normalize(item.title)));
        if(validated.some(item=>names.has(normalize(item.title))))throw Error('A source title already exists. Review existing lessons instead; no drafts were created.');
        let order=Math.max(0,...current.map(item=>Number(item.sort_order)||0));
        if(order+validated.length>1000000)throw Error('Review the course sort order before importing');
        const add=db.prepare("INSERT INTO lessons(course_id,title,category,kind,level,duration,price,video_url,cover_url,free,sort_order,published) VALUES(?,?,'Legwork','Element','',0,0,NULL,'',0,?,0)");
        const content=db.prepare('INSERT INTO lesson_content(lesson_id,curriculum_group,content_json,revision) VALUES(?,?,?,1)');
        return validated.map(item=>{
          const id=Number(add.run(courseId,item.title,++order).lastInsertRowid);
          content.run(id,item.content.group,JSON.stringify(item.content));
          return {lesson_id:id,title:item.title,course_id:courseId,published:0,revision:1,sort_order:order};
        });
      })();
      res.status(201).json({saved});
    }catch(error){res.status(409).json({error:error.message})}
  });
  const enrollment=db.prepare('SELECT tier FROM enrollments WHERE user_id=? AND course_id=?');
  const single=db.prepare('SELECT a.lesson_id FROM lesson_access a JOIN lessons l ON l.id=a.lesson_id WHERE a.user_id=? AND l.course_id=?');
  const getLesson=db.prepare('SELECT l.*,c.title AS course_title,c.slug AS course_slug,c.active AS course_active FROM lessons l JOIN courses c ON c.id=l.course_id WHERE l.id=?');
  const syllabus=db.prepare("SELECT l.id,l.title,l.duration,l.sort_order,l.free,l.course_id,l.kind,l.level,l.cover_url,COALESCE(lc.curriculum_group,'unassigned') AS curriculum_group,p.completed,p.homework_url,r.feedback AS teacher_feedback,r.reviewed_at,r.approved FROM lessons l LEFT JOIN lesson_content lc ON lc.lesson_id=l.id LEFT JOIN progress p ON p.lesson_id=l.id AND p.user_id=? LEFT JOIN homework_reviews r ON r.lesson_id=l.id AND r.user_id=? WHERE l.course_id=? AND (l.published=1 OR ?=1) ORDER BY l.sort_order,l.id");
  const noteAccess=(user,id)=>{const row=getLesson.get(id);return row&&(user.role==='admin'||([1,2].includes(row.course_active)&&row.published===1&&((row.course_active===1&&row.free===1)||!!enrollment.get(user.id,row.course_id)||single.all(user.id,row.course_id).some(r=>r.lesson_id===id))))};
  const getNote=db.prepare('SELECT body,revision,updated_at FROM student_lesson_notes WHERE user_id=? AND lesson_id=?');
  app.get('/api/learning/:id/notes',auth,(req,res)=>{
   res.setHeader('Cache-Control','private, no-store');const id=Number(req.params.id);if(!Number.isSafeInteger(id)||id<1||!noteAccess(req.user,id))return res.status(403).json({error:'Lesson access required'});
   res.json({note:getNote.get(req.user.id,id)||{body:'',revision:0,updated_at:null}});
  });
  app.put('/api/learning/:id/notes',auth,(req,res)=>{
   res.setHeader('Cache-Control','private, no-store');const id=Number(req.params.id),b=req.body||{};if(!Number.isSafeInteger(id)||id<1||!noteAccess(req.user,id))return res.status(403).json({error:'Lesson access required'});
   if(typeof b.body!=='string'||b.body.length>4000||!Number.isSafeInteger(b.expected_revision)||b.expected_revision<0)return res.status(400).json({error:'Invalid note'});
   const saved=db.transaction(()=>{const revision=getNote.get(req.user.id,id)?.revision||0;if(revision!==b.expected_revision)return null;const updated_at=Date.now();db.prepare('INSERT INTO student_lesson_notes(user_id,lesson_id,body,revision,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(user_id,lesson_id) DO UPDATE SET body=excluded.body,revision=excluded.revision,updated_at=excluded.updated_at').run(req.user.id,id,b.body,revision+1,updated_at);return {body:b.body,revision:revision+1,updated_at}})();
   if(!saved)return res.status(409).json({error:'Note changed in another session. Reload the saved version before editing.'});res.json({note:saved});
  });
  app.get('/api/learning/:id',auth,(req,res)=>{
    const id=Number(req.params.id);
    if(!Number.isSafeInteger(id)||id<1)return res.status(400).json({error:'Invalid lesson ID'});
    const l=getLesson.get(id);
    if(!l||(req.user.role!=='admin'&&(![1,2].includes(l.course_active)||l.published!==1)))return res.status(404).json({error:'Lesson not found'});
    const enrolled=enrollment.get(req.user.id,l.course_id),tier=enrolled?.tier||'none';
    const all=req.user.role==='admin'||!!enrolled;
    const purchased=all?new Set():new Set(single.all(req.user.id,l.course_id).map(row=>row.lesson_id));
    const isAllowed=item=>all||(l.course_active===1&&item.free===1)||purchased.has(item.id);
    if(!isAllowed(l))return res.status(403).json({error:'This lesson is not part of your library'});
    const items=syllabus.all(req.user.id,req.user.id,l.course_id,req.user.role==='admin'?1:0).map(item=>publicLessonMetadata({
      id:item.id,title:item.title,duration:item.duration,kind:item.kind,level:item.level,cover_url:item.cover_url,curriculum_group:item.curriculum_group,
      completed:item.completed===1,homework_url:item.homework_url||'',
      teacher_feedback:item.teacher_feedback||'',reviewed_at:item.reviewed_at||null,approved:item.approved===1,
      accessible:isAllowed(item)
    }));
    const selected=items.find(item=>item.id===l.id);
    res.setHeader('Cache-Control','private, no-store');
    res.json({
      playback_protection:true,
      course:{id:l.course_id,slug:l.course_slug,title:l.course_title,tier,guru_feedback_expires_at:guruExpiry(db,req.user.id,l.course_id)},
      lesson:publicLessonMetadata({id:l.id,title:l.title,category:l.category,kind:l.kind,level:l.level,duration:l.duration,free:l.free===1,
        equipment:l.equipment,tags:l.tags,focus:l.focus,description:redactVideoText(l.description||''),cover_url:l.cover_url,thumbnail_available:l.course_active===1&&!!youtubeVideoId(l.video_url),video_available:!!youtubeVideoId(l.video_url),content:studentLessonContent(readModel(l.id)),
        completed:selected.completed,homework_url:selected.homework_url,teacher_feedback:selected.teacher_feedback,reviewed_at:selected.reviewed_at,approved:selected.approved}),
      syllabus:items
    });
  });
}
