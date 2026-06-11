const { getStore } = require('@netlify/blobs');

const ADMIN_USERS = ['hriju','arindam','abhishek'];
const ADMIN_PASS = 'EBR@2026';

function json(status, data){ return { statusCode: status, headers:{'content-type':'application/json','access-control-allow-origin':'*','access-control-allow-headers':'content-type'}, body: JSON.stringify(data) }; }
function key(prefix,id){ return `${prefix}:${id}`; }
function safeId(s){ return String(s||'').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,80); }
function uid(){ return 'EBR' + Math.floor(100000000 + Math.random()*900000000); }

exports.handler = async (event) => {
  if(event.httpMethod === 'OPTIONS') return json(200,{ok:true});
  const store = getStore('ebr-management');
  let body = {};
  try{ body = event.body ? JSON.parse(event.body) : {}; }catch(e){ return json(400,{ok:false,error:'Invalid JSON'}); }
  const action = body.action;

  try{
    if(action === 'login'){
      const username = String(body.username||'').toLowerCase().trim();
      const password = String(body.password||'');
      if(ADMIN_USERS.includes(username) && password === ADMIN_PASS) return json(200,{ok:true,admin:username});
      return json(401,{ok:false,error:'Invalid admin or password'});
    }

    if(action === 'createRide'){
      const admin = String(body.admin||'').toLowerCase();
      if(!ADMIN_USERS.includes(admin)) return json(401,{ok:false,error:'Admin login required'});
      const ride = body.ride || {};
      const rideId = safeId(ride.id || uid());
      const finalRide = {
        id: rideId,
        name: ride.name || 'Untitled Ride',
        startDate: ride.startDate || '',
        endDate: ride.endDate || '',
        price: Number(ride.price||0),
        minPayment: Number(ride.minPayment||0),
        seats: Number(ride.seats||0),
        qrText: ride.qrText || '',
        qrImage: ride.qrImage || '',
        wa1: ride.wa1 || '9647937666',
        wa2: ride.wa2 || '9143037792',
        createdBy: admin,
        createdAt: new Date().toISOString()
      };
      await store.setJSON(key('ride', rideId), finalRide);
      let rideList = await store.get('ride:list',{type:'json'}).catch(()=>[]) || [];
      if(!rideList.includes(rideId)) rideList.unshift(rideId);
      await store.setJSON('ride:list', rideList);
      return json(200,{ok:true,ride:finalRide});
    }

    if(action === 'listRides'){
      const ids = await store.get('ride:list',{type:'json'}).catch(()=>[]) || [];
      const rides = [];
      for(const id of ids){ const r = await store.get(key('ride',id),{type:'json'}).catch(()=>null); if(r) rides.push(r); }
      return json(200,{ok:true,rides});
    }

    if(action === 'getRide'){
      const rideId = safeId(body.rideId);
      const ride = await store.get(key('ride',rideId),{type:'json'}).catch(()=>null);
      if(!ride) return json(404,{ok:false,error:'Invalid or expired ride link'});
      return json(200,{ok:true,ride});
    }

    if(action === 'register'){
      const rideId = safeId(body.rideId);
      const ride = await store.get(key('ride',rideId),{type:'json'}).catch(()=>null);
      if(!ride) return json(404,{ok:false,error:'Invalid or expired ride link'});
      const form = body.rider || {};
      if(!form.paymentProof) return json(400,{ok:false,error:'Payment screenshot is mandatory'});
      const listKey = key('riders', rideId);
      const riders = await store.get(listKey,{type:'json'}).catch(()=>[]) || [];
      const uniqueNo = `${rideId}-${String(riders.length+1).padStart(4,'0')}`;
      const rider = {
        uniqueNo, rideId, rideName: ride.name,
        name: form.name || '', mobile: form.mobile || '', address: form.address || '',
        blood: form.blood || '', bike: form.bike || '', bikeNo: form.bikeNo || '',
        license: form.license || '', aadhaar: form.aadhaar || '', emergencyName: form.emergencyName || '', emergencyPhone: form.emergencyPhone || '',
        pillion: form.pillion || 'No', pillionName: form.pillionName || '', pillionMobile: form.pillionMobile || '', pillionBlood: form.pillionBlood || '',
        paid: Number(form.paid||0), due: Math.max(Number(ride.price||0)-Number(form.paid||0),0),
        paymentProof: form.paymentProof, createdAt: new Date().toISOString()
      };
      riders.push(rider);
      await store.setJSON(listKey, riders);
      await store.setJSON(key('rider', uniqueNo), rider);
      return json(200,{ok:true,rider});
    }

    if(action === 'listRiders'){
      const rideId = safeId(body.rideId);
      const riders = await store.get(key('riders',rideId),{type:'json'}).catch(()=>[]) || [];
      return json(200,{ok:true,riders});
    }

    if(action === 'searchRider'){
      const uniqueNo = safeId(body.uniqueNo);
      const rider = await store.get(key('rider',uniqueNo),{type:'json'}).catch(()=>null);
      if(!rider) return json(404,{ok:false,error:'No rider found'});
      return json(200,{ok:true,rider});
    }

    return json(400,{ok:false,error:'Unknown action'});
  }catch(err){
    return json(500,{ok:false,error:err.message});
  }
};
