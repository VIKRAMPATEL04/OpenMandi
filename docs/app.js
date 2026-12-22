'use strict';
const $=id=>document.getElementById(id);
const sdk=OpenMandi;
const paths={
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  star:'M12 2l3.1 6.5 7.1 1-5.1 5 1.2 7-6.3-3.3-6.3 3.3 1.2-7-5.1-5 7.1-1z',
  code:'M7 6l-6 6 6 6M17 6l6 6-6 6M14 3l-4 18',
  globe:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20',
  down:'M6 9l6 6 6-6',upload:'M3 15v5h18v-5M12 16V3M6 9l6-6 6 6',close:'M5 5l14 14M19 5 5 19',
  save:'M3 15v5h18v-5M12 3v13M6 10l6 6 6-6',
  pin:'M20 10q0 5-8 12-8-7-8-12a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  cal:'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4',
  up:'M5 19 19 5M5 5h14v14',fall:'M5 5l14 14M5 19h14V5',
  calc:'M5 2h14a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1M8 7h8M8 12h.1m3.9 0h.1m3.9 0h.1M8 17h.1m3.9 0h.1m3.9-5v5',
  trend:'M2 18l7-8 5 4 8-10M15 4h7v7',chart:'M3 3v18h18M8 16v-4M13 16V5M18 16V9',
  leaf:'M3 21l13-14M6 18Q-3 4 21 3q0 22-15 15',swap:'M3 8h18l-5-5M21 16H3l5 5',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 11v6M12 7v.2'
};
const icon=(n,w=18)=>`<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[n]}"/></svg>`;
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
let lang=0,watch=false,period=30,source=0,market=0,selection='',kg=35,bags=1,issues=[],total='';
let stars=new Set();
try{stars=new Set(JSON.parse(localStorage.getItem('openmandi.watch')||'[]'));}catch{}
const tr=s=>s.split('|')[lang]||s.split('|')[0];
const crops=['Groundnut|मूंगफली|મગફળી','Mustard|सरसों|રાયડો','Castor Seed|अरंडी|દિવેલા','Cumin|जीरा|જીરું'];
const cropIndex=r=>[/^groundnut/i,/^mustard/i,/^castor/i,/^(cumin|jeera)/i].findIndex(x=>x.test(r.commodity));
const cropName=r=>esc(crops.find(c=>c.split('|')[0].toLowerCase()===r.commodity.toLowerCase())?.split('|')[lang]||r.commodity);
const siteName=r=>esc(tr(({Tharad:'Tharad|थराद|થરાદ',Deesa:'Deesa|डीसा|ડીસા',Unjha:'Unjha|ऊंझा|ઊંઝા',Sanchore:'Sanchore|सांचौर|સાંચોર'})[r.market]||'')||r.market);
const info=r=>esc([r.variety,r.grade===r.variety?'':r.grade].filter(Boolean).join(' · ')||'—');
const date=(x,year=true)=>new Date(x+'T00:00:00Z').toLocaleDateString(['en-GB','hi-IN','gu-IN'][lang],{day:'numeric',month:'short',year:year?'numeric':undefined,timeZone:'UTC'});
const money=x=>'₹'+x.toLocaleString('en-IN',{minimumFractionDigits:Number.isInteger(x)?0:2,maximumFractionDigits:2});
const perQ=()=>tr('quintal|क्विंटल|ક્વિન્ટલ');
const sourceName=()=>tr(['Sample data|नमूना डेटा|નમૂના ડેટા','Imported file|अपनी फ़ाइल|પોતાની ફાઇલ','data.gov.in','Sample CSV|नमूना CSV|નમૂના CSV'][source]);
const picture=r=>cropIndex(r)<0?`<span class="crop alt">${icon('leaf',29)}</span>`:`<span class="crop img${cropIndex(r)}"></span>`;
const logo=`<span class="logo"><img alt="" src="assets/mark.svg" width="39" height="39">OpenMandi</span>`;
const marketKey=r=>JSON.stringify([r.state,r.district,r.market]);
let sites=[],groups=[],shown=[],current,limit=12;
function load(rows,origin,errors=[],more=''){
  const m=new Map();
  for(const row of rows){
    const id=marketKey(row), key=sdk.seriesKey(row);
    if(!m.has(id)) m.set(id,{row,series:new Map()});
    const map=m.get(id).series;
    if(!map.has(key)) map.set(key,[]);
    map.get(key).push(row);
  }
  sites=Array.from(m.values()); market=0; watch=false; selection=''; source=origin; issues=errors;total=more; limit=12;
  render();
}
function diff(a,b){
  if(!a||!b) return '<span class="muted">—</span>';
  const n=(a.modal_price/b.modal_price-1)*100;
  return `<span class="diff ${n<0?'red':''}">${n?icon(n<0?'fall':'up',14):''}${Math.abs(n).toFixed(2)}%</span>`;
}
function spark(arr,i){
  if(arr.length<2)return '';
  const nums=arr.slice(-24).map(r=>r.modal_price), lo=Math.min(...nums), hi=Math.max(...nums),last=nums.at(-1);
  const line=nums.map((n,j)=>`${j*110/(nums.length-1)},${34-29*(n-lo)/(hi-lo||1)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 110 42" aria-hidden="true" style="color:${last<nums.at(-2)?'#de6255':'#0ca575'}"><defs><linearGradient id="s${i}" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".22"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><polygon points="0,42 ${line} 110,42" fill="url(#s${i})"/><polyline points="${line}" stroke="currentColor" stroke-linejoin="round" stroke-width="2" fill="none"/></svg>`;
}
function choose(arr){
  const r=arr.at(-1),key=sdk.seriesKey(r);
  if(key!==selection){kg=[35,85,75,55][cropIndex(r)]||100;bags=1;}
  selection=key;current=arr;
}
function render(){
  document.documentElement.lang=['en','hi','gu'][lang];
  const site=sites[market], r=site.row;
  groups=Array.from(site.series.values());
  shown=groups.filter(a=>!watch || stars.has(sdk.seriesKey(a[0])));
  if(shown.length) choose(shown.find(a=>sdk.seriesKey(a[0])===selection)||shown[0]);
  const latest=groups.reduce((d,a)=>a.at(-1).arrival_date>d?a.at(-1).arrival_date:d,'');
  $('top').innerHTML=`${logo}<nav>
    <button data-action="home" class="${watch?'':'active'}">${icon('grid',16)}${tr('Overview|बाज़ार|બજાર')}</button>
    <button data-action="watch" class="${watch?'active':''}">${icon('star',17)}${tr('Watchlist|पसंदीदा|મનપસંદ')}</button>
    <button data-action="dev">${icon('code',18)}${tr('Developers|डेवलपर्स|ડેવલપર્સ')}</button></nav>
    <div class="actions"><label class="picker language">${icon('globe')}<b>${['EN','हिं','ગુ'][lang]}</b>${icon('down',14)}<select aria-label="Language" id="lang">${['English','हिन्दी','ગુજરાતી'].map((l,i)=>`<option value="${i}" ${i===lang?'selected':''}>${l}</option>`).join('')}</select></label>
    <button data-action="import" class="primary">${icon('upload',17)}${tr('Import data|डेटा लाएँ|ડેટા લાવો')}</button></div>`;
  $('main').innerHTML=`<section class="hero">
    <div class="kicker"><i></i>${sourceName()} <span></span> ${icon('cal',15)} ${date(latest)}</div>
    <h1><label class="picker">${siteName(r)}${source?'':' APMC'}${icon('down',26)}<select id="site" aria-label="Market">${sites.map(({row:x},i)=>`<option value="${i}" ${market===i?'selected':''}>${siteName(x)} · ${esc([x.district,x.state].filter(Boolean).join(', '))}</option>`).join('')}</select></label></h1>
    <div class="location">${icon('pin',17)} ${esc([r.district,r.state].filter(Boolean).join(', '))} <em></em> ${groups.length} ${tr('listings|भाव|ભાવ')}</div>
    <button class="glass" data-action="export">${icon('save',17)}${tr('Export CSV|CSV डाउनलोड|CSV ડાઉનલોડ')}</button>
  </section>
  ${source?`<div class="notice">${icon('info')}<button data-action="report">${esc(total)} · ${issues.length} ${tr('skipped · View report|छूटीं · रिपोर्ट देखें|છોડેલી · રિપોર્ટ જુઓ')}</button><button data-action="reset">${tr('Reset demo|नमूना दिखाएँ|નમૂનો જુઓ')}</button></div>`:''}
  <div class="sectionhead"><h2>${watch?tr('Watchlist|पसंदीदा|મનપસંદ'):tr('Market snapshot|मंडी भाव|બજાર ભાવ')}</h2><span>${tr('Modal prices|मॉडल भाव|મોડલ ભાવ')} · ₹ / ${perQ()}</span></div>
  <div class="cards">${shown.slice(0,limit).map((a,i)=>{
    const x=a.at(-1),k=sdk.seriesKey(x),fav=stars.has(k);
    return `<article class="card ${k===selection?'chosen':''}">
      <button class="select" data-action="choose" data-i="${i}" aria-pressed="${k===selection}">
        <span class="cropTitle">${picture(x)}<span><strong>${cropName(x)}</strong><small>${source?info(x)+' • '+date(x.arrival_date,false):info(x)}</small></span></span>
        <span class="quote">${money(x.modal_price)}</span>
        <span class="change">${diff(x,a.at(-2))} ${a.length>1?tr('vs prev.|पिछला|પાછલું'):''}</span>${spark(a,i)}
      </button>
      <button class="favorite ${fav?'on':''}" data-i="${i}" data-action="star" aria-pressed="${fav}" aria-label="${tr('Watchlist|पसंदीदा|મનપસંદ')} · ${cropName(x)}">${icon('star',19)}</button>
    </article>`;
  }).join('')}</div>
  ${shown.length>limit?`<button class="secondary more" data-action="more">${tr('Show more|और देखें|વધુ જુઓ')}</button>`:''}
  ${shown.length?'<div class="workspace"><section id="trend" class="panel"></section><section id="calc" class="panel"></section></div><section id="table" class="panel"></section>':`<div class="panel empty">${icon('star',30)}<p>${tr('Star a crop in this market to follow it here.|यहाँ देखने के लिए मंडी में फसल पर तारा लगाएँ।|અહીં જોવા માટે પાક પર તારો લગાવો.')}</p><button class="primary" data-action="home">${tr('Overview|बाज़ार|બજાર')}</button></div>`}`;
  if(shown.length){trend();calculator();table();}
  $('footer').innerHTML=`${logo}<p>${tr('Independent open source project. Check dates and grades before trading.|स्वतंत्र ओपन सोर्स प्रोजेक्ट। सौदे से पहले तारीख और ग्रेड जाँचें।|સ્વતંત્ર ઓપન સોર્સ પ્રોજેક્ટ. સોદા પહેલાં તારીખ અને ગ્રેડ ચકાસો.')}<br>${source===1||source===2?tr('Reported prices may be delayed.|भाव देरी से आ सकते हैं।|ભાવ મોડા આવી શકે છે.'):tr('Fictional prices for demonstration only.|सभी नमूना भाव काल्पनिक हैं।|બધા નમૂના ભાવ કાલ્પનિક છે.')}</p><button data-action="dev">${icon('code')} SDK v0.1.1</button>`;
}
function trend(){
  const x=current.at(-1);
  const rows=current.filter(r=>Date.parse(x.arrival_date)-Date.parse(r.arrival_date)<period*86400000);
  const start=rows[0],change=x.modal_price-start.modal_price;
  $('trend').innerHTML=`<div class="panelHead"><h2>${icon('trend',21)} ${tr('Price trend|भाव का रुझान|ભાવનું વલણ')}</h2><div class="period">${[7,30,90].map(n=>`<button data-action="days" data-i="${n}" class="${n===period?'active':''}">${n}D</button>`).join('')}</div></div>
    <div class="legend">${cropName(x)} · ${info(x)} · ₹ / ${perQ()}</div>
    <div class="headline">${money(x.modal_price)} ${rows.length>1?diff(x,start):''}<small>${rows.length>1?(change<0?'−':'+')+money(Math.abs(change)):''}</small></div>
    <div id="graph"></div><div class="range">${date(start.arrival_date)} — ${date(x.arrival_date)} <span>${rows.length} ${tr('observations|भाव|નોંધ')}</span></div>`;
  const g=$('graph');
  if(rows.length<2){g.innerHTML=`<p>${tr('Only one observation in this period.|अवधि में एक ही भाव उपलब्ध है।|આ સમયગાળામાં એક જ ભાવ છે.')}</p>`;return;}
  const nums=rows.map(r=>r.modal_price),max=Math.max(...nums),min=Math.min(...nums);
  const scale=max-min>=250?50:max-min>=50?10:1;
  const step=Math.max(1,Math.ceil((max-min)/3/scale)*scale);
  const bottom=Math.max(0,Math.round((min+max)/(2*step))*step-step*2);
  const w=Math.max(236,g.clientWidth),h=183,left=w<390?68:80,right=w-10;
  const t0=Date.parse(start.arrival_date), span=Date.parse(x.arrival_date)-t0;
  const X=i=>left+(right-left)*(Date.parse(rows[i].arrival_date)-t0)/span;
  const Y=n=>10+h*(1-(n-bottom)/(step*4));
  const line=nums.map((n,i)=>X(i)+','+Y(n)).join(' ');
  const color=change<0?'#ce574b':'#008966';
  g.innerHTML=`<svg viewBox="0 0 ${w} 230" role="img" aria-label="${cropName(x)} ${money(start.modal_price)} → ${money(x.modal_price)}">
    <defs><linearGradient id="area" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".23"/><stop offset="1" stop-color="${color}" stop-opacity=".01"/></linearGradient></defs>
    ${[0,1,2,3,4].map(i=>{const n=bottom+i*step,y=Y(n);return `<path d="M${left} ${y}H${right}" stroke="#dce6e0" stroke-dasharray="4 4"/><text x="0" y="${y+4}">${money(n)}</text>`}).join('')}
    <polygon points="${left},193 ${line} ${right},193" fill="url(#area)"/>
    <polyline points="${line}" fill="none" stroke="${color}" stroke-width="2.8" stroke-linejoin="round"/>
    ${rows.map((r,i)=>`<circle cx="${X(i)}" cy="${Y(nums[i])}" r="${rows.length>35?1.4:2.3}" fill="${color}"/>`).join('')}
    <circle cx="${right}" cy="${Y(nums.at(-1))}" r="8" fill="${color}" opacity=".17"/><circle cx="${right}" cy="${Y(nums.at(-1))}" r="4.5" fill="${color}" stroke="white" stroke-width="1.5"/>
    ${Array.from({length:Math.min(w<450?3:6,rows.length)},(_,i)=>{const count=Math.min(w<450?3:6,rows.length)-1,xx=left+(right-left)*i/count;return `<text x="${xx}" y="219" text-anchor="${i===0?'start':i===count?'end':'middle'}">${date(new Date(t0+Math.round((span/86400000)*i/count)*86400000).toISOString().slice(0,10),false)}</text>`}).join('')}
    <path id="cross" stroke="${color}" stroke-dasharray="3 3"/></svg><div id="tip" hidden></div>`;
  g.onpointermove=e=>{
    const px=e.clientX-g.getBoundingClientRect().left;
    let i=0;
    nums.forEach((_,j)=>{if(Math.abs(px-X(j))<Math.abs(px-X(i)))i=j;});
    $('cross').setAttribute('d',`M${X(i)} 0V193`);
    $('tip').textContent=date(rows[i].arrival_date,false)+' · '+money(nums[i]);
    $('tip').hidden=false;$('tip').style.left=Math.max(0,Math.min(w-150,X(i)-60))+'px';
  };
  g.onpointerleave=()=>{$('tip').hidden=true;$('cross').removeAttribute('d');};
}
function calculator(){
  const r=current.at(-1);
  $('calc').innerHTML=`<div class="panelHead"><h2>${icon('calc',21)} ${tr('Bag calculator|बोरी का हिसाब|બોરીનો હિસાબ')}</h2></div>
  <div class="selected">${picture(r)}<div><strong>${cropName(r)}</strong><small>${money(r.modal_price)} / ${perQ()} · ${date(r.arrival_date,false)}</small></div></div>
  <div class="inputs"><label>${tr('Weight per bag|प्रति बोरी वज़न|બોરી દીઠ વજન')}<span><input type="number" id="kg" value="${kg}" min=".01" max="1000" step=".01"> kg</span></label>
  <label>${tr('Bags|बोरियाँ|બોરીઓ')}<span><input id="bags" type="number" value="${bags}" min="1" max="1000000"></span></label></div>
  <div id="sum" aria-live="polite"></div><small>${tr('Gross value before fees and deductions.|खर्च और कटौती से पहले की रकम।|ખર્ચ અને કપાત પહેલાંની રકમ.')}</small>`;
  $('kg').oninput=$('bags').oninput=compute;
  compute();
}
function compute(){
  kg=+$('kg').value;bags=+$('bags').value;
  if(!kg||!bags||!$('kg').checkValidity()||!$('bags').checkValidity()){
    $('sum').textContent=tr('Enter a valid weight and whole bag count.|सही वज़न और पूरी बोरी संख्या डालें।|સાચું વજન અને પૂર્ણ સંખ્યા દાખલ કરો.');return;
  }
  const p=current.at(-1).modal_price;
  let amount;
  try{amount=sdk.bagValue(p,kg,bags);}
  catch{$('sum').textContent=tr('Amount too large|रकम बहुत बड़ी है|રકમ ખૂબ મોટી છે');return;}
  $('sum').innerHTML=`<div>${tr('Estimated value|अनुमानित रकम|અંદાજિત રકમ')}<b>${(bags*kg).toLocaleString('en-IN',{maximumFractionDigits:2})} kg</b></div><strong>${money(amount)}</strong>${money(sdk.bagValue(p,kg))} / ${tr('bag|बोरी|બોરી')}`;
}
function table(){
  const x=current.at(-1);
  const arr=sites.map((s,i)=>({i,r:s.series.get(sdk.seriesKey({...x,state:s.row.state,market:s.row.market,district:s.row.district}))?.at(-1)})).filter(v=>v.r);
  $('table').innerHTML=`<div class="panelHead"><h2>${icon('swap',20)} ${tr('Compare markets|मंडी तुलना|બજાર સરખામણી')}</h2><small>${cropName(x)} · ${info(x)} · ₹ / ${perQ()}</small></div><div class="scroll"><table><thead><tr>${['Market|मंडी|બજાર','Reported|तारीख|તારીખ','Minimum|न्यूनतम|લઘુતમ','Modal|मॉडल|મોડલ','Maximum|अधिकतम|મહત્તમ'].map(t=>`<th>${tr(t)}</th>`).join('')}</tr></thead>
  <tbody>${arr.map(({i,r})=>`<tr><td><button data-action="switch" data-i="${i}">${siteName(r)} ${icon('up',14)}</button> <small>${esc([r.district,r.state].filter(Boolean).join(', '))}</small></td><td>${date(r.arrival_date)}</td><td>${money(r.min_price)}</td><td><b>${money(r.modal_price)}</b></td><td>${money(r.max_price)}</td></tr>`).join('')}</tbody></table></div>`;
}
