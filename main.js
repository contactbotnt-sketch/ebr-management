const API='/.netlify/functions/ebr';
const ADMIN_USERS=['hriju','arindam','abhishek'];
const ADMIN_PASS='EBR@2026';
const ADMIN_DETAILS={
  hriju:{name:'Hriju Dhibar',signature:'images/signatures/hriju.png'},
  arindam:{name:'Arindam Majhi',signature:'images/signatures/arindam.png'},
  abhishek:{name:'Abhishek',signature:'images/signatures/abhishek.png'}
};
function adminDisplay(){return (ADMIN_DETAILS[ADMIN]||{name:ADMIN,signature:''})}
function rupee(n){return '₹'+Number(n||0).toLocaleString('en-IN')}

let ADMIN=localStorage.getItem('ebrAdmin')||'';
let ALL=[];

const LS_RIDES='ebr_local_rides_v3';
const LS_RIDERS='ebr_local_riders_v3';
function el(id){return document.getElementById(id)}
function esc(s){return String(s??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]))}
function money(n){return Number(n||0)}
function getJSON(k,d){try{return JSON.parse(localStorage.getItem(k)||JSON.stringify(d))}catch(e){return d}}
function setJSON(k,v){localStorage.setItem(k,JSON.stringify(v))}
function cleanPhone(p){return String(p||'').replace(/\D/g,'').replace(/^91/,'')}
async function api(data,timeoutMs=9000){
  const ctrl=new AbortController();
  const t=setTimeout(()=>ctrl.abort(),timeoutMs);
  try{
    const r=await fetch(API,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data),signal:ctrl.signal});
    let out={};
    try{out=await r.json()}catch(e){out={ok:false,error:'Server returned invalid response'}}
    if(!r.ok) out.ok=false;
    return out;
  }catch(e){return {ok:false,offline:true,error:e.name==='AbortError'?'Netlify function timeout':e.message}}
  finally{clearTimeout(t)}
}
function saveLocalRide(ride){const rides=getJSON(LS_RIDES,[]);const i=rides.findIndex(r=>r.id===ride.id);if(i>=0)rides[i]=ride;else rides.unshift(ride);setJSON(LS_RIDES,rides)}
function saveLocalRider(rider){const map=getJSON(LS_RIDERS,{});if(!map[rider.rideId])map[rider.rideId]=[];const i=map[rider.rideId].findIndex(r=>r.uniqueNo===rider.uniqueNo);if(i>=0)map[rider.rideId][i]=rider;else map[rider.rideId].push(rider);setJSON(LS_RIDERS,map)}
function getLocalRiders(rideId){return (getJSON(LS_RIDERS,{})[rideId]||[])}
function mergeById(a,b,key='id'){const m=new Map();[...a,...b].forEach(x=>x&&m.set(x[key],x));return [...m.values()]}

function show(){
  if(ADMIN){
    el('loginBox').classList.add('hide');
    el('app').classList.remove('hide');
    el('who').textContent=ADMIN;
    loadRides();
  }else{
    el('loginBox').classList.remove('hide');
    el('app').classList.add('hide');
  }
}
function doLogin(){
  const username=el('admin').value.trim().toLowerCase();
  const password=el('pass').value.trim();
  if(ADMIN_USERS.includes(username) && password===ADMIN_PASS){
    ADMIN=username;
    localStorage.setItem('ebrAdmin',ADMIN);
    el('loginMsg').textContent='';
    show();
    return;
  }
  el('loginMsg').textContent='Login failed';
}
function setupLoginEnter(){
  ['admin','pass'].forEach(id=>{const x=el(id); if(x) x.addEventListener('keydown',e=>{if(e.key==='Enter')doLogin()})});
}
function logout(){localStorage.removeItem('ebrAdmin');ADMIN='';show()}

function readFile(id){return new Promise(res=>{const f=el(id).files[0];if(!f)return res('');const rd=new FileReader();rd.onload=()=>res(rd.result);rd.readAsDataURL(f)})}
async function createRide(){
  el('createMsg').textContent='Saving ride...';
  if(!ADMIN){el('createMsg').textContent='Please login again.';return}
  if(!el('rname').value.trim()){el('createMsg').textContent='Ride name required';return}
  const img=await readFile('qrimg');
  const id='EBR'+Math.floor(100000000+Math.random()*900000000);
  const ride={
    id,name:el('rname').value.trim(),startDate:el('sdate').value,endDate:el('edate').value,
    price:Number(el('price').value||0),minPayment:Number(el('minpay').value||0),seats:Number(el('seats').value||0),
    wa1:cleanPhone(el('wa1').value)||'9647937666',wa2:cleanPhone(el('wa2').value)||'9143037792',
    qrText:el('qrtext').value,qrImage:img,createdBy:ADMIN,createdAt:new Date().toISOString()
  };
  saveLocalRide(ride);
  const res=await api({action:'createRide',admin:ADMIN,ride});
  el('createMsg').textContent=res.ok?'Ride created and saved permanently.':'Ride created locally. Permanent save needs Netlify Functions working: '+(res.error||'function error');
  ['rname','sdate','edate','price','minpay','seats','qrtext','qrimg'].forEach(id=>el(id).value='');
  loadRides();
}
async function loadRides(){
  const box=el('rides'); box.innerHTML='<p>Loading rides...</p>'; ALL=[];
  const remote=await api({action:'listRides'});
  const local=getJSON(LS_RIDES,[]);
  const rides=mergeById(remote.ok?(remote.rides||[]):[],local,'id');
  if(!rides.length){box.innerHTML='<p>No ride created yet.</p>';return}
  box.innerHTML='';
  for(const ride of rides){
    const rr=await api({action:'listRiders',rideId:ride.id});
    const riders=mergeById(rr.ok?(rr.riders||[]):[],getLocalRiders(ride.id),'uniqueNo');
    riders.forEach(saveLocalRider); ALL.push(...riders);
    const data=encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(ride)))));
    const link=location.origin+location.pathname.replace(/index\.html$/,'')+'register.html?ride='+encodeURIComponent(ride.id)+'&data='+data;
    const jsRide=JSON.stringify(ride).replace(/'/g,'&#39;');
    let rows=riders.map(x=>`<tr><td>${esc(x.uniqueNo)}</td><td>${esc(x.name)}</td><td>${esc(x.mobile)}</td><td>₹${esc(x.paid)}</td><td>₹${esc(x.due)}</td><td><button onclick='viewRider(${JSON.stringify(x).replace(/'/g,"&#39;")})'>Details</button><button class="btn2" onclick='bill(${JSON.stringify(x).replace(/'/g,"&#39;")})'>Bill</button></td></tr>`).join('');
    box.innerHTML+=`<div class="card"><h2>${esc(ride.name)}</h2><p>${esc(ride.startDate)} to ${esc(ride.endDate)} | Price ₹${esc(ride.price)} | Minimum ₹${esc(ride.minPayment)} | Seats ${esc(ride.seats)}</p><p><b>Registered: ${riders.length}</b> | <b>Collection: ₹${riders.reduce((a,b)=>a+money(b.paid),0)}</b></p><p class="green" style="word-break:break-all">${esc(link)}</p><button onclick="navigator.clipboard.writeText('${link}')">Copy Registration Link</button><button class="btn2" onclick='viewRide(${jsRide})'>View Details</button><table><tr><th>Unique No</th><th>Name</th><th>Mobile</th><th>Paid</th><th>Due</th><th>Action</th></tr>${rows}</table></div>`;
  }
}
function viewRide(ride){el('searchResult').innerHTML=`<div class="card"><h2>${esc(ride.name)}</h2><p><b>Ride ID:</b> ${esc(ride.id)}<br><b>Date:</b> ${esc(ride.startDate)} to ${esc(ride.endDate)}<br><b>Price:</b> ₹${esc(ride.price)}<br><b>Minimum:</b> ₹${esc(ride.minPayment)}<br><b>Seats:</b> ${esc(ride.seats)}</p></div>`;}
function riderHtml(r){return `<div class="card"><h2>${esc(r.uniqueNo)}</h2><p><b>Name:</b> ${esc(r.name)}<br><b>Mobile:</b> ${esc(r.mobile)}<br><b>Address:</b> ${esc(r.address)}<br><b>Blood:</b> ${esc(r.blood)}<br><b>Bike:</b> ${esc(r.bike)}<br><b>Bike No:</b> ${esc(r.bikeNo)}<br><b>License:</b> ${esc(r.license)}<br><b>Aadhaar:</b> ${esc(r.aadhaar)}<br><b>Emergency:</b> ${esc(r.emergencyName)} - ${esc(r.emergencyPhone)}<br><b>Pillion:</b> ${esc(r.pillion)} ${esc(r.pillionName||'')} ${esc(r.pillionMobile||'')} ${esc(r.pillionBlood||'')}<br><b>Ride:</b> ${esc(r.rideName)}<br><b>Paid:</b> ₹${esc(r.paid)} | <b>Due:</b> ₹${esc(r.due)}</p>${r.paymentProof?`<h3>Payment Screenshot</h3><img class="proof" src="${r.paymentProof}">`:''}<br><button class="btn2" onclick='bill(${JSON.stringify(r).replace(/'/g,"&#39;")})'>Open Bill</button></div>`}
function viewRider(r){el('searchResult').innerHTML=riderHtml(r);el('searchResult').scrollIntoView({behavior:'smooth'})}
async function searchRider(){
  const no=el('searchNo').value.trim().toUpperCase(); el('searchResult').innerHTML='<p>Searching...</p>';
  const res=await api({action:'searchRider',uniqueNo:no});
  let rider=res.ok?res.rider:null;
  if(!rider){const map=getJSON(LS_RIDERS,{});Object.values(map).flat().some(r=>{if(r.uniqueNo===no){rider=r;return true}})}
  el('searchResult').innerHTML=rider?riderHtml(rider):'<p>No rider found</p>';
}

function bill(r){
  window.CURRENT_BILL_RIDER=r;
  const a=adminDisplay();
  const total=money(r.total)||money(r.ridePrice)||money(r.price)||money(r.packageFee)||money(r.fullPrice)||money(r.paid)+money(r.due);
  const paid=money(r.paid)||money(r.advance)||0;
  const due=(r.due!==undefined&&r.due!==null&&r.due!=='')?money(r.due):Math.max(total-paid,0);
  const today=new Date().toLocaleDateString('en-IN');
  el('billArea').innerHTML=`
  <div class="bill-actions noPrint"><button onclick="downloadBillPDF('${esc((r.name||'Ride-Bill')).replace(/\s+/g,'-')}-EBR-Bill.pdf')">Download PDF</button><button class="btn2" onclick="window.print()">Print</button></div>
  <div id="professionalBill" class="pro-bill">
    <div class="pro-bill-head">
      <div class="pro-brand">
        <img src="images/logo.png" class="pro-logo-img" alt="EBR Logo">
        <div>
          <h2>Explorer বাঙালি Riders</h2>
          <p>EBR Ride Payment Receipt</p>
          <p>Ride Name: <b>${esc(r.rideName||'-')}</b></p>
        </div>
      </div>
      <div class="pro-bill-title">
        <h1>PAYMENT BILL</h1>
        <p>Bill No: <b>${esc(r.uniqueNo||'')}</b></p>
        <p>Date: <b>${today}</b></p>
      </div>
    </div>
    <div class="pro-section-title">RIDER DETAILS</div>
    <div class="pro-info-grid">
      <div class="pro-info"><b>Rider Name</b><span>${esc(r.name||'-')}</span></div>
      <div class="pro-info"><b>Mobile Number</b><span>${esc(r.mobile||'-')}</span></div>
      <div class="pro-info"><b>Address</b><span>${esc(r.address||'-')}</span></div>
      <div class="pro-info"><b>Blood Group</b><span>${esc(r.blood||'-')}</span></div>
      <div class="pro-info"><b>Bike</b><span>${esc(r.bike||'-')} ${esc(r.bikeNo||'')}</span></div>
      <div class="pro-info"><b>License Number</b><span>${esc(r.license||'-')}</span></div>
    </div>
    <div class="pro-section-title">RIDE DETAILS</div>
    <div class="pro-info-grid">
      <div class="pro-info"><b>Ride Name</b><span>${esc(r.rideName||'-')}</span></div>
      <div class="pro-info"><b>Unique Registration No</b><span>${esc(r.uniqueNo||'-')}</span></div>
      <div class="pro-info"><b>Payment Mode</b><span>${esc(r.paymentMode||'UPI / Cash')}</span></div>
      <div class="pro-info"><b>Received By</b><span>${esc(a.name)}</span></div>
    </div>
    <div class="pro-section-title">PAYMENT SUMMARY</div>
    <table><tr><th>Description</th><th>Amount</th></tr><tr><td>Package / Ride Fee</td><td>${rupee(total)}</td></tr><tr><td>Advance Paid</td><td>${rupee(paid)}</td></tr></table>
    <div class="pro-amount-box"><table class="pro-amount-table"><tr><td>Total Amount</td><td>${rupee(total)}</td></tr><tr><td>Paid Amount</td><td>${rupee(paid)}</td></tr><tr class="due"><td>Due Amount</td><td>${rupee(due)}</td></tr></table></div>
    <div class="pro-note"><b>Remarks:</b> Payment received for ride registration. Please keep this bill for payment confirmation.</div>
    <div class="pro-sign-row">
      <div><p style="font-size:13px;color:#374151;line-height:1.5"><b>Declaration:</b> This receipt is computer generated by Explorer বাঙালি Riders.</p></div>
      <div class="pro-sig-box"><img class="pro-sig-img" src="${esc(a.signature)}" alt="Admin Signature"><div class="pro-sig-line">Authorised Signature</div><div style="font-size:12px;margin-top:4px;color:#6b7280">${esc(a.name)}</div></div>
    </div>
    <div class="pro-footer">Thank you for riding with Explorer বাঙালি Riders</div>
  </div>`;
  el('billArea').scrollIntoView({behavior:'smooth'});
}

async function waitForImages(root, timeoutMs=2500){
  const imgs=[...root.querySelectorAll('img')];
  await Promise.all(imgs.map(img=>new Promise(resolve=>{
    if(!img.getAttribute('src')) return resolve();
    if(img.complete) return resolve();
    const t=setTimeout(resolve,timeoutMs);
    img.onload=()=>{clearTimeout(t);resolve()};
    img.onerror=()=>{clearTimeout(t);resolve()};
  })));
}
function makePdfClone(source, hideImages=false){
  const holder=document.createElement('div');
  holder.id='pdfExportHolder';
  holder.style.cssText='position:absolute;left:0;top:0;width:794px;background:#fff;z-index:-1;opacity:1;pointer-events:none;overflow:visible;';
  const clone=source.cloneNode(true);
  clone.id='professionalBillPdfClone';
  clone.style.width='794px';
  clone.style.maxWidth='794px';
  clone.style.margin='0';
  clone.style.padding='12px 14px';
  clone.style.borderRadius='0';
  clone.style.boxShadow='none';
  clone.style.transform='none';
  clone.style.background='#ffffff';
  if(hideImages){
    clone.querySelectorAll('img').forEach(img=>{img.style.visibility='hidden';});
  }
  holder.appendChild(clone);
  document.body.appendChild(holder);
  return {holder,clone};
}
async function renderBillToCanvas(bill, hideImages=false){
  const {holder,clone}=makePdfClone(bill,hideImages);
  try{
    await waitForImages(clone);
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    return await html2canvas(clone,{
      scale:2,
      backgroundColor:'#ffffff',
      useCORS:true,
      allowTaint:false,
      logging:false,
      scrollX:0,
      scrollY:0,
      windowWidth:794,
      windowHeight:1123
    });
  }finally{
    holder.remove();
  }
}
async function pdfLoadImage(src){
  return new Promise((resolve,reject)=>{
    if(!src) return resolve(null);
    const img=new Image();
    img.crossOrigin='anonymous';
    img.onload=()=>resolve(img);
    img.onerror=()=>resolve(null);
    img.src=src;
  });
}
function pdfLine(pdf,x,y,w){pdf.setDrawColor(230,120,0);pdf.setLineWidth(0.5);pdf.line(x,y,x+w,y)}
function pdfText(pdf,text,x,y,maxW,lineH=5){
  const lines=pdf.splitTextToSize(String(text||'-'),maxW);
  pdf.text(lines,x,y);
  return y+(lines.length*lineH);
}
async function downloadBillPDF(fileName){
  const r=window.CURRENT_BILL_RIDER;
  if(!r){alert('Open bill first.');return}
  if(!window.jspdf || !window.jspdf.jsPDF){alert('PDF library loading. Wait 2 seconds and try again.');return}
  const btns=document.querySelectorAll('.bill-actions button');
  const oldText=btns[0]?btns[0].textContent:'';
  btns.forEach(b=>b.disabled=true);
  if(btns[0]) btns[0].textContent='Creating PDF...';
  try{
    const {jsPDF}=window.jspdf;
    const pdf=new jsPDF({orientation:'portrait',unit:'mm',format:'a4',compress:true});
    const a=adminDisplay();
    const total=money(r.total)||money(r.ridePrice)||money(r.price)||money(r.packageFee)||money(r.fullPrice)||money(r.paid)+money(r.due);
    const paid=money(r.paid)||money(r.advance)||0;
    const due=(r.due!==undefined&&r.due!==null&&r.due!=='')?money(r.due):Math.max(total-paid,0);
    const today=new Date().toLocaleDateString('en-IN');
    const left=12, right=198; let y=13;
    pdf.setFillColor(255,145,0); pdf.roundedRect(left,y,18,18,4,4,'F');
    pdf.setFont('helvetica','bold'); pdf.setFontSize(13); pdf.setTextColor(0,0,0); pdf.text('EBR',left+3,y+12);
    try{const logo=await pdfLoadImage('images/logo.png'); if(logo) pdf.addImage(logo,'PNG',left,y,18,18);}catch(e){}
    pdf.setTextColor(20,20,20); pdf.setFontSize(18); pdf.text('Explorer Bangali Riders',34,y+7);
    pdf.setFontSize(9); pdf.setFont('helvetica','normal'); pdf.text('EBR Ride Payment Receipt',34,y+13);
    pdf.setFont('helvetica','bold'); pdf.setFontSize(16); pdf.setTextColor(230,95,0); pdf.text('PAYMENT BILL',right,y+7,{align:'right'});
    pdf.setFontSize(9); pdf.setTextColor(30,30,30); pdf.text('Bill No: '+(r.uniqueNo||'-'),right,y+13,{align:'right'}); pdf.text('Date: '+today,right,y+18,{align:'right'});
    y=38; pdfLine(pdf,left,y,186); y+=8;
    pdf.setFillColor(255,145,0); pdf.roundedRect(left,y-5,186,7,1,1,'F'); pdf.setTextColor(255,255,255); pdf.setFont('helvetica','bold'); pdf.setFontSize(10); pdf.text('RIDER DETAILS',left+3,y); y+=8;
    pdf.setTextColor(30,30,30); pdf.setFontSize(9);
    const rows1=[['Rider Name',r.name],['Mobile Number',r.mobile],['Address',r.address],['Blood Group',r.blood],['Bike',((r.bike||'-')+' '+(r.bikeNo||''))],['License Number',r.license],['Emergency',((r.emergencyName||'')+' '+(r.emergencyPhone||''))],['Pillion',((r.pillion||'No')+' '+(r.pillionName||'')+' '+(r.pillionMobile||''))]];
    for(let i=0;i<rows1.length;i+=2){
      const a1=rows1[i], a2=rows1[i+1];
      pdf.setFont('helvetica','bold'); pdf.text(a1[0]+':',left,y); pdf.setFont('helvetica','normal'); pdfText(pdf,a1[1],left+30,y,58,4);
      if(a2){pdf.setFont('helvetica','bold'); pdf.text(a2[0]+':',108,y); pdf.setFont('helvetica','normal'); pdfText(pdf,a2[1],140,y,55,4);}
      y+=10;
    }
    y+=2; pdf.setFillColor(255,145,0); pdf.roundedRect(left,y-5,186,7,1,1,'F'); pdf.setTextColor(255,255,255); pdf.setFont('helvetica','bold'); pdf.setFontSize(10); pdf.text('RIDE DETAILS',left+3,y); y+=8;
    pdf.setTextColor(30,30,30); pdf.setFontSize(9);
    const rows2=[['Ride Name',r.rideName],['Unique No',r.uniqueNo],['Payment Mode',r.paymentMode||'UPI / Cash'],['Received By',a.name]];
    for(let i=0;i<rows2.length;i+=2){const a1=rows2[i],a2=rows2[i+1]; pdf.setFont('helvetica','bold'); pdf.text(a1[0]+':',left,y); pdf.setFont('helvetica','normal'); pdfText(pdf,a1[1],left+30,y,62,4); pdf.setFont('helvetica','bold'); pdf.text(a2[0]+':',108,y); pdf.setFont('helvetica','normal'); pdfText(pdf,a2[1],140,y,55,4); y+=10;}
    y+=2; pdf.setFillColor(255,145,0); pdf.roundedRect(left,y-5,186,7,1,1,'F'); pdf.setTextColor(255,255,255); pdf.setFont('helvetica','bold'); pdf.setFontSize(10); pdf.text('PAYMENT SUMMARY',left+3,y); y+=10;
    pdf.setTextColor(30,30,30); pdf.setDrawColor(210,210,210);
    pdf.setFont('helvetica','bold'); pdf.text('Description',left+3,y); pdf.text('Amount',right-3,y,{align:'right'}); y+=4; pdf.line(left,y,right,y); y+=7;
    pdf.setFont('helvetica','normal'); pdf.text('Package / Ride Fee',left+3,y); pdf.text('Rs. '+total.toLocaleString('en-IN'),right-3,y,{align:'right'}); y+=8;
    pdf.text('Advance Paid',left+3,y); pdf.text('Rs. '+paid.toLocaleString('en-IN'),right-3,y,{align:'right'}); y+=8;
    pdf.setFont('helvetica','bold'); pdf.setFontSize(12); pdf.setTextColor(190,40,40); pdf.text('Due Amount',left+3,y); pdf.text('Rs. '+due.toLocaleString('en-IN'),right-3,y,{align:'right'}); y+=10;
    pdf.setTextColor(30,30,30); pdf.setFontSize(9); pdf.setFont('helvetica','normal');
    y=pdfText(pdf,'Remarks: Payment received for ride registration. Please keep this bill for payment confirmation.',left,y,185,5)+4;
    pdf.setDrawColor(220,220,220); pdf.line(left,y,right,y); y+=8;
    pdfText(pdf,'Declaration: This receipt is computer generated by Explorer Bangali Riders.',left,y,95,5);
    try{const sig=await pdfLoadImage(a.signature); if(sig) pdf.addImage(sig,'PNG',145,y-4,35,12);}catch(e){}
    pdf.setFont('helvetica','bold'); pdf.text('Authorised Signature',145,y+16);
    pdf.setFont('helvetica','normal'); pdf.text(a.name,145,y+21);
    pdf.setFillColor(17,24,39); pdf.rect(0,286,210,11,'F'); pdf.setTextColor(255,255,255); pdf.setFontSize(9); pdf.text('Thank you for riding with Explorer Bangali Riders',105,293,{align:'center'});
    pdf.save(fileName||((r.uniqueNo||'EBR')+'-Bill.pdf'));
  }catch(e){
    console.error('PDF create error:',e);
    alert('PDF download failed. Use Print button one time, or try from Chrome after uploading to Netlify.');
  }finally{
    btns.forEach(b=>b.disabled=false);
    if(btns[0]) btns[0].textContent=oldText||'Download PDF';
  }
}

function exportCSV(){let csv='Unique No,Name,Mobile,Ride,Paid,Due,Blood,Bike,Bike No,License,Address\n'+ALL.map(r=>[r.uniqueNo,r.name,r.mobile,r.rideName,r.paid,r.due,r.blood,r.bike,r.bikeNo,r.license,r.address].map(v=>'"'+String(v||'').replace(/"/g,'""')+'"').join(',')).join('\n');let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='ebr-riders.csv';a.click()}
window.doLogin=doLogin;window.logout=logout;window.createRide=createRide;window.viewRide=viewRide;window.viewRider=viewRider;window.searchRider=searchRider;window.bill=bill;window.downloadBillPDF=downloadBillPDF;window.exportCSV=exportCSV;setupLoginEnter();show();
