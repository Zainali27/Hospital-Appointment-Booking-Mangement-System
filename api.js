/* Yahya Hospital - tiny API client. Every call returns {ok:true,...} or {ok:false,msg:"..."}. */
async function api(method,url,body){
 try{
  const r=await fetch(url,{method,headers:body?{"Content-Type":"application/json"}:{},body:body?JSON.stringify(body):undefined,credentials:"same-origin"});
  return await r.json();
 }catch(e){
  return {ok:false,msg:"Cannot reach the server. Check that it is running and try again."};
 }
}
