const API='/.netlify/functions/ebr';let RIDE=null;
const LS_RIDES='ebr_local_rides_v3';const LS_RIDERS='ebr_local_riders_v3';
function getJSON(k,d){try{return JSON.parse(localStorage.getItem(k)||JSON.stringify(d))}catch(e){return d}}
function setJSON(k,v){localStorage.setItem(k,JSON.stringify(v))}
function saveLocalRide(ride){const rides=getJSON(LS_RIDES,[]);const i=rides.findIndex(r=>r.id===ride.id);if(i>=0)rides[i]=ride;else rides.unshift(ride);setJSON(LS_RIDES,rides)}
function saveLocalRider(rider){const map=getJSON(LS_RIDERS,{});if(!map[rider.rideId])map[rider.rideId]=[];const i=map[rider.rideId].findIndex(r=>r.uniqueNo===rider.uniqueNo);if(i>=0)map[rider.rideId][i]=rider;else map[rider.rideId].push(rider);setJSON(LS_RIDERS,map)}
async function api(data,timeoutMs=12000){const ctrl=new AbortController();const t=setTimeout(()=>ctrl.abort(),timeoutMs);try{const r=await fetch(API,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data),signal:ctrl.signal});let out={};try{out=await r.json()}catch(e){out={ok:false,error:'Server returned invalid response'}}if(!r.ok)out.ok=false;return out}catch(e){return {ok:false,offline:true,error:e.name==='AbortError'?'Netlify function timeout':e.message}}finally{clearTimeout(t)}}
function decodeRideData(){try{const d=new URLSearchParams(location.search).get('data');if(!d)return null;return JSON.parse(decodeURIComponent(escape(atob(decodeURIComponent(d)))))}catch(e){return null}}
function compressImage(file,max=1100,quality=.72){return new Promise((resolve,reject)=>{const img=new Image();const rd=new FileReader();rd.onload=()=>{img.onload=()=>{let w=img.width,h=img.height;if(w>h&&w>max){h=Math.round(h*max/w);w=max}else if(h>max){w=Math.round(w*max/h);h=max}const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(img,0,0,w,h);resolve(c.toDataURL('image/jpeg',quality))};img.onerror=reject;img.src=rd.result};rd.onerror=reject;rd.readAsDataURL(file)})}
async function readProof(){const f=proof.files[0];if(!f)return '';return await compressImage(f)}
async function init(){
 const rideId=new URLSearchParams(location.search).get('ride');
 if(!rideId){rideBox.innerHTML='<h2>Invalid or expired ride link</h2>';return}
 let res=await api({action:'getRide',rideId});
 if(res.ok){RIDE=res.ride;saveLocalRide(RIDE)}else{RIDE=decodeRideData() || getJSON(LS_RIDES,[]).find(r=>r.id===rideId)}
 if(!RIDE){rideBox.innerHTML='<h2>Invalid or expired ride link</h2><p>Please ask admin for the latest registration link.</p>';return}
 rideBox.innerHTML=`<h2>${RIDE.name}</h2><p>${RIDE.startDate} to ${RIDE.endDate}</p><p>Price ₹${RIDE.price} | Minimum Payment ₹${RIDE.minPayment}</p>${RIDE.qrImage?`<img class="proof" src="${RIDE.qrImage}">`:''}<p><b>Payment QR:</b> ${RIDE.qrText||'Please pay using the QR/details shared by admin, then upload screenshot.'}</p>`;
 form.classList.remove('hide');paid.min=RIDE.minPayment||0;paid.value=RIDE.minPayment||'';
}
form.onsubmit=async e=>{
 e.preventDefault();
 if(!proof.files[0]){alert('Payment screenshot mandatory');return}
 if(Number(paid.value||0)<Number(RIDE.minPayment||0)){alert('Minimum payment is ₹'+RIDE.minPayment);return}
 const btn=form.querySelector('button[type="submit"]');btn.disabled=true;btn.textContent='Submitting...';
 const fd=new FormData(form);const rider=Object.fromEntries(fd.entries());rider.paymentProof=await readProof();
 let res=await api({action:'register',rideId:RIDE.id,rider});
 let r=null;
 if(res.ok){r=res.rider}else{
   const localMap=getJSON(LS_RIDERS,{});const count=(localMap[RIDE.id]||[]).length+1;
   r={...rider,rideId:RIDE.id,rideName:RIDE.name,uniqueNo:`${RIDE.id}-${String(count).padStart(4,'0')}`,paid:Number(rider.paid||0),due:Math.max(Number(RIDE.price||0)-Number(rider.paid||0),0),createdAt:new Date().toISOString(),saveNote:'Local backup. Permanent save failed: '+(res.error||'Netlify function error')};
 }
 saveLocalRider(r);
 form.classList.add('hide');
 const msg=encodeURIComponent(`EBR Ride Registration\nUnique No: ${r.uniqueNo}\nName: ${r.name}\nMobile: ${r.mobile}\nRide: ${r.rideName}\nPaid: ₹${r.paid}`);
 done.innerHTML=`<div class="card"><h2>Registration Successful</h2><h1 class="green">${r.uniqueNo}</h1><p>Save this unique number. Click below and send details to admin.</p>${r.saveNote?`<p class="muted">${r.saveNote}</p>`:''}<a class="btn" href="https://wa.me/91${RIDE.wa1}?text=${msg}">Share to Hriju</a><a class="btn" href="https://wa.me/91${RIDE.wa2}?text=${msg}">Share to Arindam</a></div>`;
}
init();
