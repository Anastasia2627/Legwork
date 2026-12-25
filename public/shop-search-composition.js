// Keep ordinary Enter and compositionend behavior, but don't replace the
// search field while an IME is still composing text.
export function bindShopSearchComposition(root,{cancelPending,applySearch}){
 root.addEventListener('compositionstart',event=>{
  if(event.target.id==='shopSearch')cancelPending();
 });
 root.addEventListener('keydown',event=>{
  if(event.target.id!=='shopSearch'||event.key!=='Enter'||event.isComposing)return;
  event.preventDefault();
  cancelPending();
  applySearch(event.target.value,true,event.target.selectionStart);
 });
 root.addEventListener('compositionend',event=>{
  if(event.target.id==='shopSearch')event.target.dispatchEvent(new Event('input',{bubbles:true}));
 });
}
