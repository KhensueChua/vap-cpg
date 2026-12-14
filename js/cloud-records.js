// Cloud records; only the selected case ID is stored in sessionStorage.
window.initCloudRecords = async function(client,user) {
 const key='vap:selected:'+user.id;
 let selected=sessionStorage.getItem(key), rows=[];
 const unpack=r=>({...r.payload,patientId:r.id,ownerId:r.owner_id,revision:r.revision});
 async function refresh(){const {data,error}=await client.from('vap_cases').select('id,owner_id,payload,revision').order('created_at',{ascending:false});if(error)throw error;rows=data.map(unpack);if(!rows.some(r=>r.patientId===selected))selected=null;}
 await refresh();
 window.vapUserId=user.id;
 window.vapStorage={getItem:k=>k==='vapPatients'?JSON.stringify(rows):k==='currentPatientId'?selected:null,setItem:(k,v)=>{if(k!=='currentPatientId')throw Error('Use cloud record operations');selected=v;sessionStorage.setItem(key,v);},removeItem:k=>{if(k==='currentPatientId'){selected=null;sessionStorage.removeItem(key);}}};
 let busy=false;
 window.saveCloudCase=async function(record){if(busy)throw Error('Another save is in progress.');busy=true;try{const old=rows.find(r=>r.patientId===record.patientId);const {patientId,ownerId,revision,...payload}=record;let query;if(old){if(old.ownerId!==user.id)throw Error('Read-only case');query=client.from('vap_cases').update({payload,revision:old.revision+1}).eq('id',patientId).eq('revision',old.revision);}else{query=client.from('vap_cases').insert({id:patientId,owner_id:user.id,payload});}const {data,error}=await query.select('id,owner_id,payload,revision').single();if(error)throw Error('Save failed or case changed elsewhere. Reload before retrying. '+error.message);rows=rows.filter(r=>r.patientId!==patientId);rows.unshift(unpack(data));}finally{busy=false;}};
 window.deleteCloudCase=async function(id){if(busy)throw Error('Another operation is in progress.');busy=true;try{const old=rows.find(r=>r.patientId===id);if(old?.ownerId!==user.id)throw Error('Read-only case');const {data,error}=await client.from('vap_cases').delete().eq('id',id).eq('revision',old.revision).select('id').single();if(error||!data)throw Error('Delete failed or case changed. Reload and retry.');rows=rows.filter(r=>r.patientId!==id);}finally{busy=false;}};
};
