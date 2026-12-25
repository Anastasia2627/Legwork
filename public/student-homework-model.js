// Presentation projections only. The caller supplies its already scoped
// purchased lessons and reviews; these helpers do not authorize learning,
// submission, Guru expiry, or access to an account.
export function homeworkDisplayLessons(model,reviews){
 return model.purchased.filter(l=>model.enrollments.get(Number(l.course_id))?.tier==='guru'||reviews.some(r=>Number(r.lesson_id)===Number(l.id)));
}

export function homeworkReviewTimestamp(value){
 return Date.parse(String(value||'').replace(' ','T')+(value&&!/Z$|[+-]\d\d:\d\d$/.test(value)?'Z':''));
}

export function homeworkStatus(progress,review){
 if(!progress?.homework_url)return 'todo';
 if(review?.approved===1||review?.approved===true)return 'completed';
 const reviewed=homeworkReviewTimestamp(review?.reviewed_at);
 if(review?.feedback&&(!Number.isFinite(progress.homework_submitted_at)||!Number.isFinite(reviewed)||reviewed+999>=progress.homework_submitted_at))return 'todo';
 return 'review';
}
