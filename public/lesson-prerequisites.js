// Only owner-approved public lesson IDs can participate. No inference from
// skill level, title, category, equipment or a learner's purchase history.
export function approvedPrerequisites(lesson,publicLessons){
 if(!Array.isArray(lesson?.prerequisite_ids)||!Array.isArray(publicLessons))return [];
 const byId=new Map(publicLessons.map(row=>[row?.id,row]));
 const result=[],seen=new Set();
 for(const id of lesson.prerequisite_ids){
  if(!Number.isSafeInteger(id)||id<1||id===lesson.id||seen.has(id))continue;
  seen.add(id);const row=byId.get(id);
  if(!row||row.playback_ready!==true||row.sale_paused===1||row.published===0||typeof row.title!=='string'||!row.title.trim())continue;
  result.push(row);if(result.length===3)break;
 }
 return result;
}
