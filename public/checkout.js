import {icon} from './ui-icons.js?v=20261213-tag';
/**
 * Browser-side handoff to hosted payment providers. This module never sees the merchant secret.
 * User return is informative; ONLY the signed webhook grants purchased content.
 */
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
async function requestHostedIntent(api,path,payload){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);
 try{return await api(path,'POST',payload,{signal:controller.signal})}
 catch(error){
  if(controller.signal.aborted||!Number.isInteger(error.status)||error.status>=500){
   const lang=document.documentElement.lang,message=lang==='es'?'No se pudo confirmar la solicitud de pago. Revisa tus compras y estados de pago antes de intentarlo otra vez.':lang==='uk'?'Не вдалося підтвердити платіжний запит. Перевірте покупки та статуси платежів перед повторною спробою.':'We could not confirm the payment request. Review your purchases and payment statuses before trying again.';
   const uncertain=Error(message);uncertain.paymentUncertain=true;throw uncertain;
  }
  throw error;
 }finally{clearTimeout(timer)}
}
export async function beginCheckout(orderIds,{api,isCurrent=()=>true,confirmAction,directLessonId=null}){
 const result=await requestHostedIntent(api,'/payments/checkout',{order_ids:orderIds,language:document.documentElement.lang});
 if(!isCurrent())return false;
 try{return await submitHostedPayment(result,{isCurrent,confirmAction,directLessonId})}catch(error){error.paymentUncertain=true;throw error}
}
export async function resumeCheckout(attemptId,{api,isCurrent=()=>true,confirmAction}){
 const result=await requestHostedIntent(api,'/payments/continue',{attempt_id:attemptId,language:document.documentElement.lang});
 if(!isCurrent())return false;
 try{return await submitHostedPayment(result,{isCurrent,confirmAction})}catch(error){error.paymentUncertain=true;throw error}
}
async function submitHostedPayment(result,{isCurrent,confirmAction,directLessonId=null}){
 if(result?.provider==='Stripe'){
  let url;try{url=new URL(result.url)}catch{throw Error('Payment gateway response is invalid')}
  if(url.protocol!=='https:'||url.hostname!=='checkout.stripe.com'||url.port||url.username||url.password||!url.pathname.startsWith('/c/pay/')||!Number.isSafeInteger(result.price?.usd_cents)||result.price.usd_cents<50||result.price.currency!=='USD')throw Error('Payment gateway response is invalid');
  const amount=(result.price.usd_cents/100).toFixed(2)+' USD',lang=document.documentElement.lang;
  const message=lang==='es'?'Pago seguro con Stripe: '+amount+'. ¿Continuar al pago?':lang==='uk'?'Безпечна оплата Stripe: '+amount+'. Продовжити оплату?':'Secure Stripe checkout: '+amount+'. Continue to payment?';
  if(typeof confirmAction!=='function'||!await confirmAction(message)||!isCurrent())return false;
  if(Number.isSafeInteger(directLessonId)&&directLessonId>0&&Number.isSafeInteger(Number(result.attempt_id))&&Number(result.attempt_id)>0){try{sessionStorage.setItem('legwork_direct_payment_'+Number(result.attempt_id),String(directLessonId))}catch{}}
  location.assign(url.href);return true;
 }
 if(result?.url!=='https://secure.wayforpay.com/pay' ||!result.fields||typeof result.fields!=='object'||Array.isArray(result.fields)||result.provider!=='WayForPay'||!Number.isSafeInteger(result.price?.uah_kopecks)||result.price.uah_kopecks<100||result.price.currency!=='UAH'||!/^\d+\.\d{2}$/.test(result.price.rate_uah_per_usd||''))throw Error('Payment gateway response is invalid');
 const amount=(result.price.uah_kopecks/100).toFixed(2);
 const rate=result.price.rate_uah_per_usd;
 const message=document.documentElement.lang==='es'?'Pago seguro con WayForPay: '+amount+' UAH al tipo de cambio de la tienda '+rate+' UAH por USD. ¿Continuar al pago?':document.documentElement.lang==='uk'?'Безпечна оплата WayForPay: '+amount+' UAH за курсом магазину '+rate+' UAH за USD. Продовжити оплату?':'Secure WayForPay checkout: '+amount+' UAH at store rate '+rate+' UAH per USD. Continue to payment?';
 if(typeof confirmAction!=='function'||!await confirmAction(message)||!isCurrent())return false;
 const form=document.createElement('form');form.method='POST';form.action=result.url;form.acceptCharset='UTF-8';form.style.display='none';
 for(const [name,value] of Object.entries(result.fields)){
  for(const item of Array.isArray(value)?value:[value]){
   const input=document.createElement('input');input.type='hidden';input.name=name;input.value=String(item);form.append(input);
  }
 }
 if(Number.isSafeInteger(directLessonId)&&directLessonId>0&&Number.isSafeInteger(Number(result.attempt_id))&&Number(result.attempt_id)>0){try{sessionStorage.setItem('legwork_direct_payment_'+Number(result.attempt_id),String(directLessonId))}catch{}}
 document.body.append(form);
 form.submit();
 return true;
}
// Only resolved schoolPublicLinks entries are supplied by the app. Never
// invent a contact address, a refund policy, or a new payment action.
function paymentSupportMarkup(links,lang){
 const loc=(en,es,uk)=>lang==='uk'?uk:lang==='es'?es:en;
 const relevant=links.filter(link=>link.key==='school_contact'||link.key==='school_refunds');
 const anchors=relevant.map(({url,label,internal})=>'<a href="'+escapeHtml(url)+'"'+(internal?'':' target="_blank" rel="noopener noreferrer"')+'>'+escapeHtml(label)+'</a>').join(' · ');
 const missing=relevant.some(link=>link.key==='school_contact')?'':loc('No school contact link is currently available here. Do not make a second payment until the status is resolved.','No hay un enlace de contacto de la escuela disponible aquí. No hagas un segundo pago hasta que se resuelva el estado.','Посилання для зв’язку зі школою наразі тут недоступне. Не сплачуйте повторно, доки не буде з’ясовано статус.');
 return (anchors?'<p class="description">'+anchors+'</p>':'')+(missing?'<p class="description">'+escapeHtml(missing)+'</p>':'');
}
export async function renderPaymentStatus(id,{api,layout,notice,t=(en,es)=>document.documentElement.lang==='es'?es:en,schoolLinks=()=>[],isCurrent=()=>true,polls=12}){
 const r=await api('/payments/status/'+encodeURIComponent(id));if(!isCurrent())return;
 const p=r.payment;
 if(!p||Number(p.id)!==id||!Number.isSafeInteger(p.usd_cents)||!Number.isSafeInteger(p.uah_kopecks)||!['approved','declined','review_required','pending','cancelled'].includes(p.status))throw Error('Payment status is unavailable');
 const paid=p.status==='approved',review=p.status==='review_required',pending=p.status==='pending';
 if(paid)document.dispatchEvent(new CustomEvent('legwork-ux-metric',{detail:'payment_confirmed_view'}));
 let lessonId=null;try{const key='legwork_direct_payment_'+id;const value=Number(sessionStorage.getItem(key));if(Number.isSafeInteger(value)&&value>0)lessonId=value;if(paid||['declined','cancelled'].includes(p.status))sessionStorage.removeItem(key)}catch{}
 if(paid&&lessonId&&!p.includes_mentorship&&isCurrent()){location.replace('#/study/'+lessonId);return}
 const labels={approved:t('Payment confirmed','Pago confirmado'),declined:t('Payment failed','Pago rechazado'),pending:t('Payment pending','Pago pendiente'),review_required:t('Payment under review','Pago en revisión'),cancelled:t('Payment cancelled','Pago cancelado')};
 const explanation=paid?(p.includes_mentorship?t('Your video review request is awaiting the instructor.','Tu solicitud espera la revisión de la profesora.'):t('Your purchased lessons are available in your account.','Tus clases compradas están disponibles en tu cuenta.')):review?t('Do not pay again until the school resolves this payment.','No vuelvas a pagar hasta que la escuela resuelva este pago.'):pending?t('Access is granted only after verified payment confirmation. Do not submit another payment while this one is pending.','El acceso se activa tras la confirmación verificada. No vuelvas a pagar mientras esté pendiente.'):t('No new access has been granted by this payment.','Este pago no ha concedido nuevo acceso.');
 const statusIcon=icon(paid?'check':pending||review?'clock':'x',28);
 const button=(tab,label,primary=false)=>'<button class="btn '+(primary?'btn-red':'btn-outline')+'" data-payment-account="'+tab+'">'+escapeHtml(label)+'</button>';
 layout('<section class="commerce-checkout payment-result-page"><div class="payment-result checkout-surface"><span class="payment-result-icon '+(paid?'is-success':review||pending?'is-pending':'is-error')+'">'+statusIcon+'</span><h1>'+escapeHtml(labels[p.status])+'</h1><p>'+escapeHtml(explanation)+'</p>'+(review||pending?paymentSupportMarkup(schoolLinks(),document.documentElement.lang):'')+'<dl class="checkout-totals"><div><dt>'+escapeHtml(t('Payment','Pago'))+'</dt><dd>#'+p.id+'</dd></div><div><dt>'+escapeHtml(t('Payment method','Método de pago'))+'</dt><dd>'+escapeHtml(p.provider)+'</dd></div><div><dt>'+escapeHtml(t('Amount','Importe'))+'</dt><dd>'+(p.usd_cents/100).toFixed(2)+' USD</dd></div><div><dt>'+escapeHtml((paid?t('Paid','Pagado'):t('Payment amount','Importe del pago')))+'</dt><dd>'+(p.currency==='USD'?(p.usd_cents/100).toFixed(2)+' USD':(p.uah_kopecks/100).toFixed(2)+' UAH')+'</dd></div></dl><div class="payment-result-actions">'+(paid?button(p.includes_mentorship?'reviews':'lessons',p.includes_mentorship?t('View mentorship','Ver mentoría'):t('Start learning','Empezar a estudiar'),true):'')+(pending||review?'<button data-payment-refresh="'+p.id+'" class="btn btn-red">'+escapeHtml(t('Check status again','Comprobar estado'))+'</button>':'')+button('orders',t('View order details','Ver detalles del pedido'),!paid&&!pending&&!review)+(!paid&&!pending&&!review?button('explore',t('Continue shopping','Seguir comprando')):'')+'</div></div></section>');
 if(pending&&lessonId&&polls>0){const hash=location.hash;setTimeout(()=>{if(isCurrent()&&location.hash===hash)renderPaymentStatus(id,{api,layout,notice,t,schoolLinks,isCurrent,polls:polls-1}).catch(()=>{})},2500)}
}
export function paymentHistoryMarkup(attempts,config,schoolLinks=[]){
 const lang=document.documentElement.lang,loc=(en,es,uk)=>lang==='uk'?uk:lang==='es'?es:en;
 if(!attempts.length)return '<p class="description">'+loc('No online payment attempts yet.','Todavía no hay intentos de pago online.','Поки немає спроб онлайн-оплати.')+'</p>';
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
 const labels={approved:loc('Confirmed','Confirmado','Підтверджено'),declined:loc('Declined','Rechazado','Відхилено'),pending:loc('Pending','Pendiente','Очікує'),review_required:loc('Under review','En revisión','На перевірці'),cancelled:loc('Cancelled','Cancelado','Скасовано')};
 return '<div class="stack">'+attempts.map(a=>{
  const resumable=a.status==='pending'&&a.order_epoch>0&&Date.now()/1000-a.order_epoch<(a.provider==='stripe'?79200:86400);
  const guidance=a.status==='review_required'?loc('Do not pay again until the school reviews this payment.','No vuelvas a pagar hasta que la escuela revise el pago.','Не сплачуйте повторно, доки школа не перевірить платіж.'):a.status==='pending'&&!resumable?loc('The payment page has expired. Contact the school before paying again.','La página de pago ha caducado. Contacta con la escuela antes de volver a pagar.','Термін дії сторінки оплати вичерпано. Зверніться до школи, перш ніж сплачувати повторно.'):a.status==='pending'?loc('Do not start another payment while this one is pending.','No inicies otro pago mientras este esté pendiente.','Не починайте іншу оплату, поки цей платіж очікує підтвердження.'):'';
  return '<div class="item-row row"><div><b>'+ loc('Payment #','Pago #','Платіж №')+Number(a.id)+'</b><p class="meta">'+(a.usd_cents/100).toFixed(2)+' USD · '+esc(labels[a.status]||a.status)+'</p>'+(guidance?'<p class="description">'+esc(guidance)+'</p>'+paymentSupportMarkup(schoolLinks,lang):'')+'</div><div class="row"><a class="btn btn-small btn-outline" href="#/payment/'+Number(a.id)+'">'+loc('View status','Ver estado','Переглянути статус')+'</a>'+(resumable&&config?.enabled?'<button type="button" class="btn btn-small btn-red" data-resume-payment="'+Number(a.id)+'">'+loc('Continue payment','Continuar pago','Продовжити оплату')+'</button>':'')+'</div></div>';
 }).join('')+'</div>';
}
export function orderSelectionMarkup(orders,config,attempts=[],describeOrder=o=>o.kind+' #'+o.item_id){
 const spanish=document.documentElement.lang==='es';
 const waiting=orders.filter(o=>o.status==='pending');
 const blocked=new Map();
 for(const attempt of attempts.filter(a=>['pending','review_required'].includes(a.status)))for(const id of attempt.order_ids||[])blocked.set(id,attempt.status==='review_required'||blocked.get(id)==='review_required'?'review_required':'pending');
 const payable=waiting.filter(o=>!blocked.has(o.id)&&Number.isSafeInteger(o.amount)&&o.amount>0);
 if(!waiting.length)return '<p class="description">'+(spanish?'No hay compras pendientes.':'No pending purchases.')+'</p>';
 const explain=config?.enabled&&config.currency==='USD'?'<p class="description">'+(spanish?'Pago seguro en USD con Stripe.':'Secure checkout in USD with Stripe.')+'</p>':config?.enabled?'<p class="description">'+(spanish?'WayForPay cobra en UAH con el cambio de la tienda: 1 USD = ':'Checkout uses WayForPay in UAH at the displayed store conversion rate: 1 USD = ')+escapeHtml(config.rate_uah_per_usd)+(spanish?' UAH. Confirmarás el total antes de continuar al pago seguro.':' UAH. The final amount is confirmed before you leave for the secure payment page.')+'</p>':'<p class="notice">'+(spanish?'El pago online aún no está configurado. Puedes consultar tus pedidos, pero no se cobrará ninguna tarjeta.':'Online checkout is not configured yet. You can review your purchase requests here, but no card will be charged.')+'</p>';
 return '<div class="payment-order-list">'+waiting.map(o=>{const status=blocked.get(o.id),label=status==='review_required'?(spanish?'EN REVISIÓN':'UNDER REVIEW'):status==='pending'?(spanish?'PAGO EN CURSO':'PAYMENT IN PROGRESS'):o.amount===0?(spanish?'CONTACTA CON LA ESCUELA':'CONTACT SCHOOL'):(spanish?'PENDIENTE':'PENDING');return '<label class="item-row payment-order"><input type="checkbox" data-pay-order value="'+o.id+'" data-pay-amount="'+o.amount+'" '+(config?.enabled&&!status&&Number.isSafeInteger(o.amount)&&o.amount>0?'':'disabled')+'><span>'+escapeHtml(describeOrder(o))+' · '+(o.amount/100).toFixed(2)+' USD · '+escapeHtml(o.plan||'self')+'</span><span class="badge-label">'+label+'</span></label>'}).join('')+'</div>'+explain+(config?.enabled&&payable.length?'<div class="payment-selection-summary" data-payment-currency="'+escapeHtml(config.currency||'UAH')+'" data-payment-rate="'+escapeHtml(config.rate_uah_per_usd)+'"><p id="paymentSelectionTotal" role="status" aria-live="polite">'+(spanish?'Selecciona los pedidos que deseas pagar.':'Select the orders you want to pay.')+'</p><button class="btn btn-red" id="beginPayment" type="button" disabled>PAY SELECTED ORDERS SECURELY ↗</button></div>':'');
}

/** Informative estimate only; final amount is recalculated and signed on server. */
export function updatePaymentSelection(root=document){
 const summary=root.querySelector('.payment-selection-summary');
 if(!summary)return;
 const inputs=[...root.querySelectorAll('[data-pay-order]:checked:not(:disabled)')];
 const cents=inputs.reduce((sum,input)=>sum+Number(input.dataset.payAmount),0);
 if(summary.dataset.paymentCurrency==='USD'){
  const valid=inputs.length>0&&Number.isSafeInteger(cents)&&cents>=50&&cents<=99999999;
  const spanish=document.documentElement.lang==='es';summary.querySelector('#beginPayment').disabled=!valid;
  summary.querySelector('#paymentSelectionTotal').textContent=valid?(spanish?'Total: ':'Total: ')+(cents/100).toFixed(2)+' USD':spanish?'Selecciona los pedidos que deseas pagar.':'Select the orders you want to pay.';return;
 }
 const rawRate=summary.dataset.paymentRate;
 const rate=/^\d+\.\d{2}$/.test(rawRate)?Number(rawRate.replace('.','')):0;
 const valid=inputs.length>0&&Number.isSafeInteger(cents)&&cents>0&&Number.isSafeInteger(rate)&&rate>0;
 const kop=valid?Number((BigInt(cents)*BigInt(rate)+50n)/100n):0;
 const spanish=document.documentElement.lang==='es';
 summary.querySelector('#beginPayment').disabled=!valid||!Number.isSafeInteger(kop)||kop<100||kop>1000000000;
 summary.querySelector('#paymentSelectionTotal').textContent=valid?(spanish?'Total estimado: ':'Estimated total: ')+(cents/100).toFixed(2)+' USD · '+(kop/100).toFixed(2)+' UAH':spanish?'Selecciona los pedidos que deseas pagar.':'Select the orders you want to pay.';
}
