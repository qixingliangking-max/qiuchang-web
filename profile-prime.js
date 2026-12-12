(function(){
  const client=window.qcSupabase;
  if(!client||!document.getElementById('profileRoot'))return;
  client.auth.getSession().then(({data,error})=>{
    const user=data?.session?.user;
    if(error||!user||window.qcProfileEarlyRequests)return;
    const profile=Promise.resolve(client.from('profiles').select('email,nickname,role,status').eq('id',user.id).single()).catch(error=>({data:null,error}));
    const subscription=Promise.resolve(client.from('subscriptions').select('plan,expires_at,status').eq('user_id',user.id).eq('status','active').gt('expires_at',new Date().toISOString()).order('expires_at',{ascending:false}).limit(1)).catch(error=>({data:null,error}));
    window.qcProfileEarlyRequests={userId:user.id,profile,subscription};
  }).catch(()=>{});
})();