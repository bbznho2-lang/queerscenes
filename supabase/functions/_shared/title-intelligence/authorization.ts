type CallerClient={rpc:(name:string,args?:Record<string,unknown>)=>PromiseLike<{data:unknown;error:unknown}>};
export async function canUseTitleIntelligence(client:CallerClient,id:string){
 const role=await client.rpc('has_role',{_user_id:id,_role:'admin'});
 if(role.error||role.data!==true)return false;
 const pin=await client.rpc('admin_pin_verified');
 return !pin.error&&pin.data===true;
}
