(()=>{
  const sdk=window.qcSupabase;
  const id=new URLSearchParams(location.search).get('id');
  if(!sdk||!id)return;
  let resolveEvent;
  const eventSession=new Promise(resolve=>{resolveEvent=resolve;});
  const listener=sdk.auth.onAuthStateChange((event,session)=>{
    if(event==='INITIAL_SESSION'||event==='SIGNED_IN'||event==='SIGNED_OUT')
      resolveEvent({data:{session:event==='SIGNED_OUT'?null:session},error:null});
  });
  let timer;
  const session=Promise.race([Promise.resolve().then(()=>sdk.auth.getSession()),eventSession,
    new Promise(resolve=>{timer=setTimeout(()=>resolve(null),2500);})])
    .finally(()=>{clearTimeout(timer);listener?.data?.subscription?.unsubscribe();});
  window.qcDetailPrime={id,promise:session.then(reply=>{
    if(reply?.error||!reply?.data?.session?.user?.id)return null;
    return sdk.from('jc_detail_prediction_snapshots').select('jc_match_id,payload,generated_at').eq('jc_match_id',id).maybeSingle();
  }).catch(()=>null)};
})();
