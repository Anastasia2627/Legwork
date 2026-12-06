import {youtubeVideoId} from './security.js';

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

/**
 * The student player API returns only the currently authorized video URL.
 * Syllabus rows never expose URLs for other lessons.
 */
export function registerLearningRoutes(app,db,{auth,admin}){
  db.exec("CREATE TABLE IF NOT EXISTS lesson_content (lesson_id INTEGER PRIMARY KEY REFERENCES lessons(id) ON DELETE CASCADE, curriculum_group TEXT NOT NULL DEFAULT 'unassigned', content_json TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1)");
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
  const enrollment=db.prepare('SELECT tier FROM enrollments WHERE user_id=? AND course_id=?');
  const single=db.prepare('SELECT a.lesson_id FROM lesson_access a JOIN lessons l ON l.id=a.lesson_id WHERE a.user_id=? AND l.course_id=?');
  const getLesson=db.prepare('SELECT l.*,c.title AS course_title,c.slug AS course_slug,c.active AS course_active FROM lessons l JOIN courses c ON c.id=l.course_id WHERE l.id=?');
  const syllabus=db.prepare("SELECT l.id,l.title,l.duration,l.sort_order,l.free,l.course_id,l.kind,l.level,COALESCE(lc.curriculum_group,'unassigned') AS curriculum_group,p.completed,p.homework_url,r.feedback AS teacher_feedback FROM lessons l LEFT JOIN lesson_content lc ON lc.lesson_id=l.id LEFT JOIN progress p ON p.lesson_id=l.id AND p.user_id=? LEFT JOIN homework_reviews r ON r.lesson_id=l.id AND r.user_id=? WHERE l.course_id=? AND (l.published=1 OR ?=1) ORDER BY l.sort_order,l.id");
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
    const items=syllabus.all(req.user.id,req.user.id,l.course_id,req.user.role==='admin'?1:0).map(item=>({
      id:item.id,title:item.title,duration:item.duration,kind:item.kind,level:item.level,curriculum_group:item.curriculum_group,
      completed:item.completed===1,homework_url:item.homework_url||'',
      teacher_feedback:item.teacher_feedback||'',
      accessible:isAllowed(item)
    }));
    const selected=items.find(item=>item.id===l.id);
    res.setHeader('Cache-Control','private, no-store');
    res.json({
      course:{id:l.course_id,slug:l.course_slug,title:l.course_title,tier},
      lesson:{id:l.id,title:l.title,category:l.category,kind:l.kind,level:l.level,duration:l.duration,
        equipment:l.equipment,tags:l.tags,focus:l.focus,video_url:l.video_url||null,content:readModel(l.id),
        completed:selected.completed,homework_url:selected.homework_url,teacher_feedback:selected.teacher_feedback},
      syllabus:items
    });
  });
}
