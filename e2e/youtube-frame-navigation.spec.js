import {test,expect} from '@playwright/test';
import {YOUTUBE_FRAME_SANDBOX,youtubeEmbedUrl} from '../public/youtube-player.js';

// Deterministic cross-origin fixture: tests actual browser sandbox semantics,
// not YouTube's remotely changing UI or real media compatibility.
test('lesson frame cannot launch a popup or replace the school page',async({page,context})=>{
 const url=youtubeEmbedUrl('abcdefghijk','http://127.0.0.1:3000');
 await page.route('https://www.youtube-nocookie.com/embed/**',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><body><button id="local" onclick="this.textContent=\'Works\'">Play</button><a id="popup" href="https://www.youtube.com/watch?v=abcdefghijk" target="_blank">Original video</a><a id="top" href="https://www.youtube.com/watch?v=abcdefghijk" target="_top">Open original</a></body></html>'}));
 await page.goto('/health');
 await page.evaluate(({url,sandbox})=>{
  document.body.replaceChildren();
  const frame=document.createElement('iframe');frame.setAttribute('sandbox',sandbox);frame.src=url;frame.width='300';frame.height='240';frame.allow='autoplay; encrypted-media; fullscreen';frame.allowFullscreen=true;document.body.append(frame);
 },{url,sandbox:YOUTUBE_FRAME_SANDBOX});
 const frame=page.frameLocator('iframe');
 await frame.locator('#local').click();await expect(frame.locator('#local')).toHaveText('Works');
 const original=page.url();let popups=0;const onPage=()=>popups++;context.on('page',onPage);
 try{
  await frame.locator('#popup').click();await frame.locator('#top').click();
  await expect(page).toHaveURL(original);expect(context.pages()).toHaveLength(1);expect(popups).toBe(0);
 }finally{context.off('page',onPage)}
});
