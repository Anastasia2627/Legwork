// Isolated test-only fetch stub; refuses any unknown Stripe network request.
const realFetch=globalThis.fetch;const sessions=new Map();let next=0;
globalThis.fetch=async(address,options={})=>{
 const url=new URL(typeof address==='string'?address:address.url||address);
 if(url.hostname!=='api.stripe.com')return realFetch(address,options);
 if(options.headers?.Authorization!=='Bearer rk_test_fixture_never_live_123')throw Error('Unexpected Stripe key in test');
 if(url.pathname==='/v1/checkout/sessions'&&options.method==='POST'){
  const body=new URLSearchParams(options.body),ref=body.get('client_reference_id');
  if(options.headers['Idempotency-Key']!==ref||body.get('mode')!=='payment'||body.get('line_items[0][price_data][currency]')!=='usd'||body.get('metadata[legwork_reference]')!==ref||body.get('payment_intent_data[metadata][legwork_reference]')!==ref||body.get('payment_method_types[0]')!=='card')throw Error('Wrong checkout payload');
  let session=[...sessions.values()].find(s=>s.client_reference_id===ref);
  if(!session){const id='cs_test_mock_'+(++next);session={id,livemode:false,mode:'payment',currency:'usd',amount_total:Number(body.get('line_items[0][price_data][unit_amount]')),client_reference_id:ref,metadata:{legwork_reference:ref},status:'open',payment_status:'unpaid',url:'https://checkout.stripe.com/c/pay/'+id};sessions.set(id,session)}
  return Response.json(session);
 }
 if(url.pathname.startsWith('/v1/checkout/sessions/')&&options.method==='GET'){
  const id=url.pathname.split('/').pop(),session=sessions.get(id);if(!session)return Response.json({}, {status:404});
  // The integration test controls authoritative provider state via a local test-only file.
  const {readFileSync}=await import('node:fs');let state;try{state=JSON.parse(readFileSync(process.env.MOCK_STRIPE_STATE,'utf8'))[id]}catch{}
  if(!state)return Response.json(session);
  if(state==='expired')return Response.json({...session,status:'expired',url:null});
  const intent='pi_mock_'+id.split('_').pop();return Response.json({...session,status:'complete',payment_status:'paid',url:null,amount_total:state==='wrongAmount'?session.amount_total+1:session.amount_total,payment_intent:{id:intent,status:'succeeded',currency:'usd',amount_received:session.amount_total,metadata:session.metadata,latest_charge:{paid:true,amount_refunded:state==='refunded'?session.amount_total:0,disputed:state==='disputed'}}});
 }
 throw Error('Unexpected Stripe API network request');
};
