// Public catalog queries are intentionally separate from the authenticated classroom.
// Reuse its existing publication-readiness and metadata sanitization rules unchanged.
import {lessonVideoReadiness,publicLessonMetadata} from './learning.js';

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

export function listPublicLessons(db){
 return db.prepare(PUBLIC_LESSONS_SQL).all().map(publicLesson);
}

export function registerPublicCatalogRoutes(app,db,decorate=rows=>rows){
  app.get('/api/courses',(_req,res)=>res.json({
    courses:db.prepare(PUBLIC_COURSES_SQL).all().map(publicLessonMetadata)
  }));
  app.get('/api/lessons',(_req,res)=>res.json({
    lessons:decorate(listPublicLessons(db))
  }));
}
