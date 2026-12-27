import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogWithDemos} from '../lib/public-catalog.js';

test('A paid lesson may link to an actual free tutorial in the same course without exposing playback data',()=>{
 const source={id:24,course_id:1,free:1,title:'Free sample',private_video_url:'https://youtu.be/abcdefghijk'};
 const content={group:'tutorial',intro:'',preparation:[],tutorials:[{title:'Tutorial',url:'https://www.youtube.com/watch?v=abcdefghijk'}],homework:'',examples:[],closing:''};
 const paid={id:32,course_id:1,free:0,title:'Full class',private_content_for_readiness:JSON.stringify(content)};
 const rows=catalogWithDemos([paid,source,{...paid,id:33,course_id:2},{...paid,id:34,private_content_for_readiness:'invalid'},{...source,id:35,free:0,private_video_url:'https://youtu.be/12345678901'}]);
 assert.deepEqual(rows.map(row=>row.free_demo_id),[24,undefined,undefined,undefined,undefined]);
 assert.doesNotMatch(JSON.stringify(rows),/abcdefghijk|12345678901|private_|youtube/);
});
