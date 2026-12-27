import {youtubeVideoId} from './security.js';
// Public catalog queries are intentionally separate from the authenticated classroom.
// Reuse its existing publication-readiness and metadata sanitization rules unchanged.
import {lessonVideoReadiness,publicLessonMetadata,validateLessonContent} from './learning.js';

const PUBLIC_COURSES_SQL =
  "SELECT id,slug,title,description,price,guru_price"
 + ",COALESCE((SELECT days FROM guru_course_terms WHERE course_id=courses.id),0) guru_feedback_days"
 + " FROM courses WHERE active=1";
const PUBLIC_LESSONS_SQL =
  "SELECT l.id,l.course_id,l.title,l.category,l.kind,l.level,l.duration,l.price,l.free,l.sale_paused,l.sort_order,l.cover_url"
 + ",l.video_url AS private_video_url,lc.content_json AS private_content_for_readiness"
 + ",CASE WHEN TRIM(COALESCE(l.video_url,''))<>'' THEN 1 ELSE 0 END AS thumbnail_available"
 + ",l.tags,l.equipment,l.focus,l.teacher,c.slug,COALESCE(lc.curriculum_group,'unassigned') AS curriculum_group,COALESCE(lp.clip_url,'') AS public_preview_url"
 + " FROM lessons l JOIN courses c ON c.id=l.course_id"
 + " LEFT JOIN lesson_content lc ON lc.lesson_id=l.id"
 + " LEFT JOIN lesson_public_previews lp ON lp.lesson_id=l.id"
 + " WHERE c.active=1 AND l.published=1"
 + " ORDER BY l.course_id,l.sort_order,l.id";

const publicLesson = row => publicLessonMetadata({
  ...row,
  playback_ready: lessonVideoReadiness(row.private_video_url,row.private_content_for_readiness).ready
});

// Day 8 may be published both as a free demonstration and a longer class.
// Compare actual tutorials on the server. Never serialize video identifiers.
function tutorials(row){
 try{
  const raw=row.private_content_for_readiness;
  const videos=raw?validateLessonContent(JSON.parse(raw)).tutorials:[];
  return videos.length?videos.map(video=>youtubeVideoId(video.url)):[youtubeVideoId(row.private_video_url)].filter(Boolean);
 }catch{return []}
}

export function catalogWithDemos(rows){
 const demoVideos=new Map();
 for(const row of rows){
  if(!row.free)continue;
  for(const id of tutorials(row))demoVideos.set(row.course_id+':'+id,row.id);
 }
 return rows.map(row=>{
  const item=publicLesson(row);
  if(!item.free&&item.playback_ready&&demoVideos.size){
   const demo=tutorials(row).map(id=>demoVideos.get(row.course_id+':'+id)).find(Boolean);
   if(demo)item.free_demo_id=demo;
  }
  return item;
 });
}

export function listPublicLessons(db){
 return catalogWithDemos(db.prepare(PUBLIC_LESSONS_SQL).all());
}

export function registerPublicCatalogRoutes(app,db,decorate=rows=>rows){
  app.get('/api/courses',(_req,res)=>res.json({
    courses:db.prepare(PUBLIC_COURSES_SQL).all().map(publicLessonMetadata)
  }));
  app.get('/api/lessons',(_req,res)=>res.json({
    lessons:decorate(listPublicLessons(db))
  }));
}
