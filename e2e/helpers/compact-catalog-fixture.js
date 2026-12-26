// Isolated read-only fixture for navigation tests: exercise genuinely distinct
// published categories, kinds, levels and runtimes instead of invisible seed
// rows which have no configured videos.
const base={course_id:1,price:1500,free:false,playback_ready:true,level:'Beginner',equipment:'Pole',duration:10,category:'Legwork',kind:'Element'};
export const filterLessons=[
 {...base,id:501,title:'Knee Circle'},
 {...base,id:502,title:'Flow technique',duration:12,kind:'Preparation',level:'Advanced'},
 {...base,id:503,title:'Warm-up',category:'Warm-up',kind:'Warm-up',equipment:'Mat',duration:14}
];
export async function mockUsefulCatalog(page){await page.route('**/api/lessons',route=>route.fulfill({json:{lessons:filterLessons}}))}
