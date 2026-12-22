const dialog=$('modal');
function popup(title,html){
  dialog.innerHTML=`<div class="panelHead"><h2>${title}</h2><button data-action="close" aria-label="Close">${icon('close',23)}</button></div>${html}`;
  if(!dialog.open)dialog.showModal();
}
function importer(){
  popup(tr('Import data|डेटा लाएँ|ડેટા લાવો'),`<p>${tr('Open an AGMARKNET CSV or JSON file. Imported data stays in this tab until reset or reload.|AGMARKNET की CSV या JSON फ़ाइल खोलें। डेटा इसी टैब में रीसेट या रीलोड तक रहेगा।|AGMARKNET ની CSV કે JSON ફાઇલ ખોલો. ડેટા આ ટૅબમાં રીસેટ કે રીલોડ સુધી રહેશે.')}</p>
  <label class="drop">${icon('upload',26)}<strong>${tr('Choose file|फ़ाइल चुनें|ફાઇલ પસંદ કરો')}</strong>CSV / JSON · 10 MB<input id="file" type="file" accept=".csv,.json"></label>
  <div class="links"><button data-action="template">${icon('save',15)} ${tr('Sample CSV|नमूना CSV|નમૂના CSV')}</button><a target="_blank" rel="noopener noreferrer" href="https://data.gov.in/resource/current-daily-price-various-commodities-various-markets-mandi">data.gov.in ↗</a></div>
  <details><summary>${tr('Connect with API key|API key से जोड़ें|API key વડે જોડો')}</summary><p>${tr('One page of up to 500 observations. Your key goes directly to api.data.gov.in in the request URL. It is not saved here. Use CSV if your browser blocks the request.|अधिकतम 500 रिकॉर्ड। कुंजी सीधे api.data.gov.in के URL में जाएगी। यह यहाँ सेव नहीं होती। त्रुटि पर CSV लें।|વધુમાં વધુ 500 નોંધ. કી સીધી api.data.gov.in ના URL માં જશે. અહીં સેવ થતી નથી. ભૂલ થાય તો CSV લો.')}</p>
  <form id="connect" autocomplete="off"><input aria-label="API key" type="password" required placeholder="data.gov.in API key" id="token"><input aria-label="State" id="state" value="Gujarat" required><input aria-label="Market" id="market" placeholder="Market" value="Tharad" required><button class="primary">${tr('Fetch prices|भाव लाएँ|ભાવ લાવો')}</button>
  <button class="secondary" type="submit" id="checkKey" formnovalidate>${tr('Check API|API जाँचें|API તપાસો')}</button>
  <p>${tr('Check API requests one unfiltered record and leaves the dashboard unchanged. Enter the key again to fetch your market.|जाँच में एक रिकॉर्ड लिया जाता है। डैशबोर्ड नहीं बदलेगा। अपनी मंडी के भाव के लिए कुंजी दोबारा भरें।|તપાસમાં એક નોંધ લેવાય છે. ડેશબોર્ડ બદલાશે નહીં. બજારના ભાવ મેળવવા કી ફરી દાખલ કરો.')}</p></form></details>
  <p id="msg" role="status"></p>`);
  const target=$('msg');
  function accept(result,origin){
    if(!dialog.open||$('msg')!==target)return;
    const {rows,issues,received,total}=result;
    if(!rows.length){
      target.textContent=tr('No valid records. Check date, prices and column names.|कोई सही रिकॉर्ड नहीं मिला। तारीख, भाव व कॉलम जाँचें।|યોગ્ય નોંધ નથી. તારીખ, ભાવ અને કૉલમ ચકાસો.')+' '+(issues[0]?.reason||'');return;
    }
    dialog.close();
    load(rows,origin,issues,rows.length+' '+tr('loaded|सही|માન્ય')+(origin===2?' · '+received+' / '+(total??'?'):''));
  }
  $('file').onchange=async e=>{
    const file=e.target.files[0]; if(!file)return;
    try{
      if(file.size>10*1024*1024) throw Error('10 MB maximum');
      const raw=await file.text();
      accept(sdk.parse(raw),raw.split(/\r?\n/,1)[0].includes('data_origin')&&raw.includes(',SAMPLE')?3:1);
    }catch{target.textContent=tr('Check the file format and 10 MB limit.|फ़ाइल का प्रारूप और 10 MB सीमा जाँचें।|ફાઇલનું સ્વરૂપ અને 10 MB મર્યાદા ચકાસો.');}
    e.target.value='';
  };
  $('connect').onsubmit=async e=>{
    e.preventDefault();
    const checking=e.submitter?.id==='checkKey';
    const apiKey=$('token').value.trim();
    const state=$('state').value.trim(),market=$('market').value.trim();
    if(!apiKey||(!checking&&(!state||!market))){
      target.textContent=tr('Enter the required fields.|ज़रूरी जानकारी भरें।|જરૂરી માહિતી ભરો.');return;
    }
    const buttons=e.target.querySelectorAll('button');
    buttons.forEach(b=>b.disabled=true);
    const file=$('file');file.disabled=true;
    $('token').value='';
    target.textContent=tr('Contacting data.gov.in…|डेटा की जाँच हो रही है…|ડેટા તપાસી રહ્યા છીએ…');
    target.style.color='';
    try{
      const result=await sdk.fetchPage({apiKey,signal:AbortSignal.timeout(18000),...(checking?{limit:1}:{state,market})});
      if(checking){
        if(!result.rows.length){
          target.textContent=tr('API responded without a valid record.|API से मान्य रिकॉर्ड नहीं मिला।|API માંથી માન્ય નોંધ મળી નથી.');return;
        }
        const r=result.rows[0];
        target.style.color='var(--green)';
        target.textContent=tr('API check passed|API जाँच सफल|API તપાસ સફળ')+' · '+r.market+' · '+date(r.arrival_date);
      }else accept(result,2);
    }catch(err){
      const msg={
        'Access denied':'Access denied. Check your key.|अनुमति नहीं मिली। कुंजी जाँचें।|મંજૂરી મળી નથી. કી તપાસો.',
        'Rate limited':'Request limit reached. Try later.|सीमा पूरी हुई। बाद में कोशिश करें।|મર્યાદા પૂરી થઈ. પછી પ્રયાસ કરો.',
        'Network unavailable or browser blocked request':'Network or browser blocked the request. Try CSV.|कनेक्शन या ब्राउज़र में समस्या है। CSV खोलें।|નેટવર્ક અથવા બ્રાઉઝરની સમસ્યા છે. CSV ખોલો.'
      };
      target.textContent=tr(msg[err.message]||'Could not read prices. Check key or use CSV.|कुंजी जाँचें या CSV खोलें।|કી ચકાસો અથવા CSV ખોલો.');
    }finally{buttons.forEach(b=>b.disabled=false);file.disabled=false;}
  };
}
function download(rows,name){
  const data=sdk.toCSV(rows);
  const csv=name.startsWith('SAMPLE')?data.split('\r\n').map((r,i)=>r+(i?',SAMPLE':',data_origin')).join('\r\n'):data;
  const href=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');
  a.href=href;a.download='OpenMandi-'+name+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(href),4000);
}
let toastTimer;
function toast(s){$('toast').textContent=s;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').textContent='',2400);}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-action]');if(!b)return;
  const i=Number(b.dataset.i);
  switch(b.dataset.action){
    case 'close':dialog.close();break;
    case 'home':watch=false;render();break;
    case 'watch':watch=true;render();break;
    case 'import':importer();break;
    case 'reset':load(sampleRows(),0);break;
    case 'report':popup(tr('Import report|रिपोर्ट|રિપોર્ટ'),`<p>${esc(total)} · ${issues.length} ${tr('skipped|छूटीं|છોડેલી')}</p><p>${tr('First valid row per series and date retained. Up to 100 issues shown.|हर दिन का पहला सही रिकॉर्ड रखा है। अधिकतम 100 त्रुटियाँ।|દરેક દિવસની પ્રથમ માન્ય નોંધ રાખી છે. વધુમાં વધુ 100 ભૂલો.')}</p>${issues.slice(0,100).map(j=>`<p>#${j.record} · ${esc(j.reason)}</p>`).join('')}`);break;
    case 'export':download(groups.flat(),(source===1||source===2?'market':'SAMPLE')+'-'+sites[market].row.market.replace(/[^a-z0-9_-]/gi,'_'));break;
    case 'template':download(sampleRows().slice(0,32),'SAMPLE');break;
    case 'more':limit+=12;render();break;
    case 'star':{
      const k=sdk.seriesKey(shown[i][0]);stars.has(k)?stars.delete(k):stars.add(k);
      try{localStorage.setItem('openmandi.watch',JSON.stringify([...stars]));}catch{toast(tr('Session only|केवल इस सत्र में|માત્ર આ સત્ર માટે'));}
      render();break;
    }
    case 'choose':choose(shown[i]);render();if(innerWidth<760)$('trend').scrollIntoView({block:'start'});break;
    case 'days':period=i;trend();break;
    case 'switch':{
      market=i;watch=false;
      const {state,district,market:name}=sites[i].row;
      selection=sdk.seriesKey({...current[0],state,district,market:name});
      limit=Math.max(12,[...sites[i].series.keys()].indexOf(selection)+1);
      render();window.scrollTo(0,0);break;
    }
    case 'dev':popup('OpenMandi SDK',`<p>v0.1.1 · MIT · JavaScript / Python</p>
      <p>Read AGMARKNET prices in rupees per quintal. Keep market, variety, grade and date together. Try the local SDK from the project root.</p>
      <strong>Node.js</strong><pre>const om = require('./docs/openmandi');
const fs = require('node:fs');
const csv = fs.readFileSync(
  'examples/prices.csv', 'utf8'
);
const {rows, issues} = om.parse(csv);
console.log(om.bagValue(
  rows[0].modal_price, 35
));</pre><strong>Python</strong>
      <pre>from openmandi import read, bag_value
rows, issues = read("examples/prices.csv")
print(bag_value(rows[0]["modal_price"], 35))</pre>
      <p>CSV / JSON · YYYY-MM-DD or DD/MM/YYYY · ₹ per 100 kg. Keep API keys private. Independent of the Government of India.</p><button class="primary" data-action="template">${icon('save')} Sample CSV</button>`);break;
  }
});
dialog.addEventListener('close',()=>{if(!dialog.open)dialog.innerHTML='';});
document.addEventListener('change',e=>{
  if(e.target.id==='site'){market=+e.target.value;limit=12;selection='';render();}
  if(e.target.id==='lang'){lang=+e.target.value;render();}
});
let resize;
window.addEventListener('resize',()=>{clearTimeout(resize);resize=setTimeout(()=>{if($('trend'))trend();},120);});
load(sampleRows(),0);
