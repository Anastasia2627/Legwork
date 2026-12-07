/**
 * Browser-side handoff to WayForPay. This module never sees the merchant secret.
 * User return is informative; ONLY the signed webhook grants purchased content.
 */
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
export async function beginCheckout(orderIds,{api,isCurrent=()=>true}){
 const result=await api('/payments/checkout','POST',{order_ids:orderIds,language:document.documentElement.lang});
 return isCurrent()&&submitHostedPayment(result);
}
export async function resumeCheckout(attemptId,{api,isCurrent=()=>true}){
 const result=await api('/payments/continue','POST',{attempt_id:attemptId,language:document.documentElement.lang});
 return isCurrent()&&submitHostedPayment(result);
}
function submitHostedPayment(result){
 if(result?.url!=='https://secure.wayforpay.com/pay'||!result.fields||typeof result.fields!=='object'||Array.isArray(result.fields)||result.provider!=='WayForPay'||!Number.isSafeInteger(result.price?.uah_kopecks)||result.price.uah_kopecks<100||result.price.currency!=='UAH'||!/^\d+\.\d{2}$/.test(result.price.rate_uah_per_usd||''))throw Error('Payment gateway response is invalid');
 const amount=(result.price.uah_kopecks/100).toFixed(2);
 const rate=result.price.rate_uah_per_usd;
 if(!window.confirm(document.documentElement.lang==='es'?'Pago seguro con WayForPay: '+amount+' UAH al tipo de cambio de la tienda '+rate+' UAH por USD. ¿Continuar al pago?':'Secure WayForPay checkout: '+amount+' UAH at store rate '+rate+' UAH per USD. Continue to payment?'))return false;
 const form=document.createElement('form');form.method='POST';form.action=result.url;form.acceptCharset='UTF-8';form.style.display='none';
 for(const [name,value] of Object.entries(result.fields)){
  for(const item of Array.isArray(value)?value:[value]){
   const input=document.createElement('input');input.type='hidden';input.name=name;input.value=String(item);form.append(input);
  }
 }
 document.body.append(form);
 form.submit();
 return true;
}
export async function renderPaymentStatus(id,{api,layout,notice,isCurrent=()=>true}){
 const r=await api('/payments/status/'+encodeURIComponent(id));
 if(!isCurrent())return;
 const p=r.payment;
 if(!p||Number(p.id)!==id||!Number.isSafeInteger(p.uah_kopecks)||!['approved','declined','review_required','pending'].includes(p.status))throw Error('Payment status is unavailable');
 const paid=p.status==='approved',review=p.status==='review_required';
 const spanish=document.documentElement.lang==='es';
 const title=paid?(spanish?'Pago confirmado':'Payment confirmed'):review?(spanish?'El pago necesita asistencia':'Payment needs assistance'):p.status==='declined'?(spanish?'Pago rechazado':'Payment declined'):(spanish?'Esperando confirmación del pago':'Waiting for payment confirmation');
 const explanation=paid?(p.includes_mentorship?(spanish?'El pago está confirmado. Tu solicitud de mentoría espera la revisión de la profesora. Consulta el estado en tu cuenta.':'Payment confirmed. Your mentorship request is now awaiting the instructor. Track the response in your account.'):(spanish?'Tus clases ya están disponibles en tu cuenta.':'Your lesson access has been updated in your account.')):review?(spanish?'Este pago necesita revisión manual. No vuelvas a pagar hasta que soporte responda.':'The payment needs manual reconciliation. Please do not pay again until support responds.'):p.status==='declined'?(spanish?'El pago no se aceptó. El pedido no se ha activado.':'The payment was not accepted. Your order has not been granted.'):(spanish?'Volver de la página de pago no significa que se haya confirmado. El acceso se activa únicamente tras recibir la confirmación verificada del banco.':'Returning from the payment page is not proof of payment. Access appears only after the bank sends a verified confirmation.');
 const color=paid?'payment-success':review?'payment-warning':'';
 layout('<section class="section muted-section"><div class="section-inner payment-page '+color+'"><p class="eyebrow">SECURE CHECKOUT · LEGWORK</p><h1>'+escapeHtml(title)+'</h1><p class="description">'+escapeHtml(explanation)+'</p><div class="price-card"><h3>Payment #'+p.id+'</h3><p>Provider: '+escapeHtml(p.provider)+'</p><p>Amount: '+(p.uah_kopecks/100).toFixed(2)+' ₴</p><p>Status: <b>'+escapeHtml(p.status.toUpperCase())+'</b></p><p class="meta">Reference: '+escapeHtml(p.reference)+'</p></div><div class="row" style="margin-top:30px"><button id="refreshPayment" data-payment-refresh="'+p.id+'" class="btn btn-outline">CHECK STATUS AGAIN</button><a class="btn btn-red" href="#/account">MY ACCOUNT ↗</a></div></div></section>');
}
export function paymentHistoryMarkup(attempts,config){
 const spanish=document.documentElement.lang==='es';
 if(!attempts.length)return '<p class="description">'+(spanish?'Todavía no hay intentos de pago online.':'No online payment attempts yet.')+'</p>';
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
 const labels={approved:spanish?'CONFIRMADO':'CONFIRMED',declined:spanish?'RECHAZADO':'DECLINED',pending:spanish?'PENDIENTE':'PENDING',review_required:spanish?'EN REVISIÓN':'UNDER REVIEW'};
 return '<div class="stack">'+attempts.map(a=>{
  const resumable=a.status==='pending'&&a.order_epoch>0&&Date.now()/1000-a.order_epoch<86400;
  const guidance=a.status==='review_required'?(spanish?'No vuelvas a pagar hasta que la escuela revise el pago.':'Do not pay again until the school reviews this payment.'):a.status==='pending'&&!resumable?(spanish?'La página de pago ha caducado. Contacta con la escuela antes de volver a pagar.':'The payment page has expired. Contact the school before paying again.'):'';
  return '<div class="item-row row"><div><b>'+ (spanish?'Pago #':'Payment #')+Number(a.id)+'</b><p class="meta">'+(a.uah_kopecks/100).toFixed(2)+' UAH · '+esc(labels[a.status]||a.status)+'</p>'+(guidance?'<p class="description">'+esc(guidance)+'</p>':'')+'</div><div class="row"><a class="btn btn-small btn-outline" href="#/payment/'+Number(a.id)+'">'+(spanish?'VER ESTADO':'VIEW STATUS')+'</a>'+(resumable&&config?.enabled?'<button type="button" class="btn btn-small btn-red" data-resume-payment="'+Number(a.id)+'">'+(spanish?'CONTINUAR PAGO':'CONTINUE PAYMENT')+'</button>':'')+'</div></div>';
 }).join('')+'</div>';
}
export function orderSelectionMarkup(orders,config,attempts=[],describeOrder=o=>o.kind+' #'+o.item_id){
 const spanish=document.documentElement.lang==='es';
 const waiting=orders.filter(o=>o.status==='pending');
 const blocked=new Map();
 for(const attempt of attempts.filter(a=>['pending','review_required'].includes(a.status)))for(const id of attempt.order_ids||[])blocked.set(id,attempt.status==='review_required'||blocked.get(id)==='review_required'?'review_required':'pending');
 const payable=waiting.filter(o=>!blocked.has(o.id)&&Number.isSafeInteger(o.amount)&&o.amount>0);
 if(!waiting.length)return '<p class="description">'+(spanish?'No hay compras pendientes.':'No pending purchases.')+'</p>';
 const explain=config?.enabled?'<p class="description">'+(spanish?'WayForPay cobra en UAH con el cambio de la tienda: 1 USD = ':'Checkout uses WayForPay in UAH at the displayed store conversion rate: 1 USD = ')+escapeHtml(config.rate_uah_per_usd)+(spanish?' UAH. Confirmarás el total antes de continuar al pago seguro.':' UAH. The final amount is confirmed before you leave for the secure payment page.')+'</p>':'<p class="notice">'+(spanish?'El pago online aún no está configurado. Puedes consultar tus pedidos, pero no se cobrará ninguna tarjeta.':'Online checkout is not configured yet. You can review your purchase requests here, but no card will be charged.')+'</p>';
 return '<div class="payment-order-list">'+waiting.map(o=>{const status=blocked.get(o.id),label=status==='review_required'?(spanish?'EN REVISIÓN':'UNDER REVIEW'):status==='pending'?(spanish?'PAGO EN CURSO':'PAYMENT IN PROGRESS'):o.amount===0?(spanish?'CONTACTA CON LA ESCUELA':'CONTACT SCHOOL'):(spanish?'PENDIENTE':'PENDING');return '<label class="item-row payment-order"><input type="checkbox" data-pay-order value="'+o.id+'" data-pay-amount="'+o.amount+'" '+(config?.enabled&&!status&&Number.isSafeInteger(o.amount)&&o.amount>0?'':'disabled')+'><span>'+escapeHtml(describeOrder(o))+' · '+(o.amount/100).toFixed(2)+' USD · '+escapeHtml(o.plan||'self')+'</span><span class="badge-label">'+label+'</span></label>'}).join('')+'</div>'+explain+(config?.enabled&&payable.length?'<div class="payment-selection-summary" data-payment-rate="'+escapeHtml(config.rate_uah_per_usd)+'"><p id="paymentSelectionTotal" role="status" aria-live="polite">'+(spanish?'Selecciona los pedidos que deseas pagar.':'Select the orders you want to pay.')+'</p><button class="btn btn-red" id="beginPayment" type="button" disabled>PAY SELECTED ORDERS SECURELY ↗</button></div>':'');
}

/** Informative estimate only; final amount is recalculated and signed on server. */
export function updatePaymentSelection(root=document){
 const summary=root.querySelector('.payment-selection-summary');
 if(!summary)return;
 const inputs=[...root.querySelectorAll('[data-pay-order]:checked:not(:disabled)')];
 const cents=inputs.reduce((sum,input)=>sum+Number(input.dataset.payAmount),0);
 const rawRate=summary.dataset.paymentRate;
 const rate=/^\d+\.\d{2}$/.test(rawRate)?Number(rawRate.replace('.','')):0;
 const valid=inputs.length>0&&Number.isSafeInteger(cents)&&cents>0&&Number.isSafeInteger(rate)&&rate>0;
 const kop=valid?Number((BigInt(cents)*BigInt(rate)+50n)/100n):0;
 const spanish=document.documentElement.lang==='es';
 summary.querySelector('#beginPayment').disabled=!valid||!Number.isSafeInteger(kop)||kop<100||kop>1000000000;
 summary.querySelector('#paymentSelectionTotal').textContent=valid?(spanish?'Total estimado: ':'Estimated total: ')+(cents/100).toFixed(2)+' USD · '+(kop/100).toFixed(2)+' UAH':spanish?'Selecciona los pedidos que deseas pagar.':'Select the orders you want to pay.';
}
