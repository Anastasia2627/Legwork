// Presentation rules for the public course catalog. No DOM, account or payment state.
// Keep the flagship route and its legacy alias together so all public links agree.
const flagshipSlug='legwork-lab';
const localizedRoutes=new Set(['','course','mentorship','shop','courses','about']);

export const courseRoute=course=>course.slug===flagshipSlug?'course':'course/'+encodeURIComponent(course.slug);
export const findCourseByRoute=(courses,route)=>courses.find(course=>courseRoute(course)===route||(course.slug===flagshipSlug&&route==='course/'+flagshipSlug));
export const orderPublicCourses=courses=>[...courses].sort((a,b)=>Number(b.slug===flagshipSlug)-Number(a.slug===flagshipSlug)||Number(a.id)-Number(b.id));
export const courseEntryRoute=courses=>courses.length===1?courseRoute(courses[0]):'courses';
export const isLocalizedPublicRoute=route=>localizedRoutes.has(route);

export function publicRoutePath(courses,route,lang){
 if(route==='course/'+flagshipSlug)route='course';
 if(route==='course'&&!findCourseByRoute(courses,'course'))return null;
 if(!localizedRoutes.has(route)&&!(route.startsWith('course/')&&findCourseByRoute(courses,route)))return null;
 const base='/'+route;
 return lang==='es'&&isLocalizedPublicRoute(route)?(base==='/'?'/es':'/es'+base):base;
}

// Keep the published row order; do not sort or rewrite the original catalog array.
export const orderedCourseLessons=(lessons,courseId)=>lessons.filter(lesson=>Number(lesson.course_id)===Number(courseId)).sort((a,b)=>Number(a.sort_order)-Number(b.sort_order)||Number(a.id)-Number(b.id));
