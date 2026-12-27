import {stripFreeDemoSuffix} from './public-lesson-title.js';

export function lessonPresentation(item){
 const title=stripFreeDemoSuffix(String(item.title??''));
 const minutes=Number(item.duration);
 const artwork=item.cover_url||(item.thumbnail_available&&Number.isSafeInteger(item.id)&&item.id>0?'/api/lessons/'+item.id+'/thumbnail':'');
 return {title,artwork,minutes:Number.isFinite(minutes)&&minutes>0?minutes:null,
  level:String(item.level??'').trim(),equipment:String(item.equipment??'').trim()};
}

export function lessonSearchFields(item,course=''){
 return [item.title,item.category,item.kind,item.level,item.tags,item.teacher,item.equipment,item.focus,course].filter(Boolean);
}

export function catalogTerms(fields,translate){
 return [...new Set([...fields,...fields.map(translate)].filter(Boolean))].join(' ');
}

export function bundleMembers(bundle,lessons){
 if(!Array.isArray(bundle?.lesson_ids))return [];
 return bundle.lesson_ids.map(id=>lessons.find(row=>Number(row.id)===Number(id)));
}

// Pausing a standalone sale has no effect on access through a bundle.
export function playableBundle(members){
 return members.length>0&&members.every(row=>row?.playback_ready===true);
}

// These selectors are for discovery only. Never trim the source catalog used
// by the library, saved links, order history or Studio.
export const listedLesson = lesson => lesson.playback_ready === true && lesson.sale_paused !== 1;
export const validCatalogPrice = item => Number.isSafeInteger(item.price) && item.price >= 0;

export function storefrontItems(lessons, bundles, owns = () => false){
 const byId = new Map(lessons.map(lesson => [Number(lesson.id), lesson]));
 const classes = lessons.filter(lesson =>
  listedLesson(lesson) && (lesson.free || validCatalogPrice(lesson) || owns(lesson))
 );
 const groups = bundles.filter(bundle => {
  const members = (Array.isArray(bundle.lesson_ids) ? bundle.lesson_ids : []).map(id => byId.get(Number(id)));
  return playableBundle(members) && (validCatalogPrice(bundle) || members.every(lesson => lesson.free || owns(lesson)));
 });
 return {lessons: classes, bundles: groups};
}

// A linked sample introduces an existing lesson. It has its own watch link,
// but does not increment the number of lessons in the paid program.
export function publicCurriculum(ordered){
 const ready = ordered.filter(lesson => lesson.playback_ready === true);
 const samples = new Set(ready.filter(lesson => !lesson.free && lesson.free_demo_id).map(lesson => Number(lesson.free_demo_id)));
 return ready.filter(lesson => !lesson.free || !samples.has(Number(lesson.id)));
}

export function catalogProduct(item,{bundle,lessons,student,owns,accessUnknown}){
 const members=bundle?bundleMembers(item,lessons):[];
 const ready=bundle?playableBundle(members):item.playback_ready===true;
 const free=!bundle&&(item.free===1||item.free===true);
 const owned=student&&(bundle?ready&&members.every(row=>row.free||owns(row)):owns(item));
 const validPrice=validCatalogPrice(item);
 const unavailable=!ready||(!free&&!owned&&!validPrice);
 const kind=bundle?'bundle':'lesson',id=Number(item.id);
 return {...lessonPresentation(item),id,kind,href:'#/'+kind+'/'+id,members,free,owned,unavailable,
  unknown:!unavailable&&!free&&!owned&&accessUnknown};
}

export function bagStatus(state,id,bundle){
 if((bundle?state.bundleCart:state.cart).includes(id))return 'direct';
 if(!bundle&&state.bundles.some(row=>state.bundleCart.includes(row.id)&&row.lesson_ids.includes(id)))return 'included';
 return 'empty';
}
