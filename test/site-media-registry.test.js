import test from 'node:test';
import assert from 'node:assert/strict';
import {registerSiteMediaRoutes} from '../lib/site-media.js';

// Historical ordered registry is a public/admin compatibility contract, not an inferred range.
const expected=`home_hero_video|Home · hero dance video|video
home_hero_poster|Home · video poster|image
home_timeline_1|Home · story image 1|image
home_timeline_2|Home · story image 2|image
home_timeline_3|Home · story image 3|image
home_timeline_4|Home · story image 4|image
home_timeline_5|Home · story image 5|image
home_workshop_1|Home · masterclass 1|image
home_workshop_2|Home · masterclass 2|image
home_workshop_3|Home · masterclass 3|image
home_workshop_4|Home · masterclass 4|image
home_workshop_5|Home · masterclass 5|image
home_workshop_6|Home · masterclass 6|image
home_workshop_7|Home · masterclass 7|image
home_review_1|Home · approved student review 1|image
home_review_2|Home · approved student review 2|image
home_review_3|Home · approved student review 3|image
home_review_4|Home · approved student review 4|image
home_review_5|Home · approved student review 5|image
home_review_6|Home · approved student review 6|image
course_review_1|Legwork Lab · approved student review 1|image
course_review_2|Legwork Lab · approved student review 2|image
course_review_3|Legwork Lab · approved student review 3|image
course_review_4|Legwork Lab · approved student review 4|image
course_review_5|Legwork Lab · approved student review 5|image
course_review_6|Legwork Lab · approved student review 6|image
course_review_7|Legwork Lab · approved student review 7|image
course_review_8|Legwork Lab · approved student review 8|image
course_review_9|Legwork Lab · approved student review 9|image
course_review_10|Legwork Lab · approved student review 10|image
mentorship_review_1|Mentorship · approved review 1|image
mentorship_review_2|Mentorship · approved review 2|image
mentorship_review_3|Mentorship · approved review 3|image
mentorship_review_4|Mentorship · approved review 4|image
home_course_video|Home · signature course cover clip|video
home_course_poster|Home · signature course cover image|image
home_workshop_video_1|Home · approved masterclass video 1|video
home_workshop_video_2|Home · approved masterclass video 2|video
home_workshop_video_3|Home · approved masterclass video 3|video
home_workshop_video_4|Home · approved masterclass video 4|video
home_workshop_video_5|Home · approved masterclass video 5|video
home_workshop_video_6|Home · approved masterclass video 6|video
home_workshop_video_7|Home · approved masterclass video 7|video
home_review_video_1|Home · approved student video review 1|video
home_review_video_2|Home · approved student video review 2|video
home_review_video_3|Home · approved student video review 3|video
home_review_video_4|Home · approved student video review 4|video
home_review_video_5|Home · approved student video review 5|video
home_review_video_6|Home · approved student video review 6|video
course_review_video_1|Legwork Lab · approved video review 1|video
course_review_video_2|Legwork Lab · approved video review 2|video
course_review_video_3|Legwork Lab · approved video review 3|video
course_review_video_4|Legwork Lab · approved video review 4|video
course_review_video_5|Legwork Lab · approved video review 5|video
course_review_video_6|Legwork Lab · approved video review 6|video
course_review_video_7|Legwork Lab · approved video review 7|video
course_review_video_8|Legwork Lab · approved video review 8|video
course_review_video_9|Legwork Lab · approved video review 9|video
course_review_video_10|Legwork Lab · approved video review 10|video
mentorship_review_video_1|Mentorship · approved video review 1|video
mentorship_review_video_2|Mentorship · approved video review 2|video
mentorship_review_video_3|Mentorship · approved video review 3|video
mentorship_review_video_4|Mentorship · approved video review 4|video
mentorship_example_video|Mentorship · approved review example video|video
course_hero|Course · header photo|image
course_hero_video|Course · public hero promo clip|video
course_result_video|Course · public result promo clip|video
shop_hero_video|Classes · public background motion|video
shop_hero_poster|Classes · background poster|image
mentorship_hero_video|Mentorship · public performance clip|video
mentorship_hero_poster|Mentorship · performance poster|image
course_preview|Course · free preview cover|image
mentorship_portrait|Mentorship · mentor portrait|image
mentorship_example|Mentorship · example thumbnail|image
shop_bundle|Shop · generic bundle thumbnail|image
account_course|Account · course thumbnail|image
school_instagram|School · Instagram profile|link
artist_instagram|Artist · Instagram profile|link
school_youtube|School · YouTube channel|link
home_interview|Home · approved interview link|link
home_interview_cover|Home · interview thumbnail|image
school_contact|School · official contact page|link
school_privacy|School · approved privacy policy|link
school_terms|School · approved terms of service|link
school_refunds|School · approved refund policy|link`.split('\n');

test('Numbered media slots keep the full existing ordered registry, labels and types',()=>{
 const routes=new Map();
 const rows=[
  {slot:'home_timeline_5',url:'/media/fixture.webp',alt:'Fixture',credit:'School',source_url:'',updated_at:'2026-01-01'},
  {slot:'course_review_video_10',url:'https://example.org/fixture.mp4',alt:'Clip',credit:'',source_url:'',updated_at:'2026-01-01'},
  {slot:'home_review_1',url:'',alt:'',credit:'',source_url:'',updated_at:'2026-01-01'},
  {slot:'home_timeline_6',url:'https://example.org/unrecognized.webp',alt:'Unknown',credit:'',source_url:'',updated_at:'2026-01-01'}
 ];
 const app={
  get(path,...handlers){routes.set(path,handlers)},
  patch(path,...handlers){routes.set(path,handlers)}
 };
 const db={
  exec(){},
  prepare(sql){
   if(sql.includes('WHERE slot=?'))return {get(slot){return rows.find(row=>row.slot===slot)}};
   if(sql.includes('ORDER BY slot'))return {all(){return rows}};
   throw Error('Unexpected SQL in registry test: '+sql);
  }
 };
 const auth=()=>{},admin=()=>{};
 registerSiteMediaRoutes(app,db,{auth,admin,safeExternalUrl:()=>false,safePublicImageUrl:()=>false});
 assert.deepEqual(routes.get('/api/admin/media').slice(0,-1),[auth,admin]);
 const get=path=>{
  let body;const headers={};
  routes.get(path).at(-1)({}, {setHeader(key,value){headers[key]=value},json(value){body=value}});
  return {body,headers};
 };
 const {body,headers}=get('/api/admin/media');
 assert.deepEqual(body.slots.map(({key,label,type})=>key+'|'+label+'|'+type),expected);
 assert.equal(new Set(body.slots.map(slot=>slot.key)).size,85);
 assert.equal(headers['Cache-Control'],'private, no-store');
 assert.equal(body.slots.find(slot=>slot.key==='home_timeline_5').url,'/media/fixture.webp');
 assert.equal(body.slots.find(slot=>slot.key==='home_timeline_4').url,'');
 const publicMedia=get('/api/media');
 assert.equal(publicMedia.headers['Cache-Control'],'no-store');
 assert.deepEqual(publicMedia.body.assets,{
  home_timeline_5:{url:'/media/fixture.webp',alt:'Fixture',credit:'School',source_url:'',type:'image'},
  course_review_video_10:{url:'https://example.org/fixture.mp4',alt:'Clip',credit:'',source_url:'',type:'video'}
 });
});
