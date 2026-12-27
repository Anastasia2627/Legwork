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

export function catalogProduct(item,{bundle,lessons,student,owns,accessUnknown}){
 const members=bundle?bundleMembers(item,lessons):[];
 const ready=bundle?playableBundle(members):item.playback_ready===true;
 const free=!bundle&&(item.free===1||item.free===true);
 const owned=student&&(bundle?ready&&members.every(row=>row.free||owns(row)):owns(item));
 const validPrice=Number.isSafeInteger(item.price)&&item.price>=0;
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
