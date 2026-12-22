/* OpenMandi JS SDK • MIT • no runtime dependencies */
(function (root, build) {
  const api = build();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.OpenMandi = api;
})(globalThis, function () {
  'use strict';
  const fields = ['state','district','market','commodity','variety','grade','arrival_date','min_price','modal_price','max_price'];
  const resource = 'https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070';
  const key = s => s.toLowerCase().replace(/_x0020_|[^a-z0-9]/g, '');
  const clean = x => String(x ?? '').trim().replace(/\s+/g,' ');
  function csv(s) {
    let data=[], row=[], field='', quoted=false, endQuote=false;
    for (let i=0; i<=s.length; i++) {
      const c=s[i] ?? '\n';
      if (quoted) {
        if(c!=='"') field+=c;
        else if(s[i+1]==='"'){field+='"'; i++;}
        else { quoted=false; endQuote=true; }
      } else if (c===',' || c==='\n' || c==='\r') {
        row.push(field); field=''; endQuote=false;
        if(row.length>200) throw Error('Too many columns');
        if (c!==',') {
          if (row.some(x=>x.trim())) data.push(row);
          if (data.length>50001) throw Error('Maximum 50,000 records');
          row=[];
          if(c==='\r' && s[i+1]==='\n') i++;
        }
      } else if (c==='"' && !field && !endQuote) quoted=true;
      else if (c==='"' || endQuote) throw Error('Malformed CSV');
      else field+=c;
    }
    if (quoted) throw Error('Unclosed CSV field');
    const header=data.shift()||[];
    if(new Set(header.map(key)).size!==header.length) throw Error('Duplicate headers');
    return data.map(r=>r.length===header.length ? Object.fromEntries(header.map((k,i)=>[k,r[i]])) : null);
  }
  function normalize(row) {
    if(!row || typeof row!=='object' || Array.isArray(row)) throw Error('Malformed record');
    const r=Object.create(null);
    for(const [k,v] of Object.entries(row)) {
      const name=key(k);
      if(name in r) throw Error('Duplicate headers');
      if(v!=null && typeof v!=='string' && typeof v!=='number') throw Error('Invalid field type');
      r[name]=clean(v);
    }
    const out=Object.fromEntries(fields.map(f=>[f,r[key(f)]||'']));
    if(!out.state || !out.market || !out.commodity) throw Error('Missing state, market or commodity');
    if(Object.values(out).some(x=>x.length>150)) throw Error('Field too long');
    const d=out.arrival_date.replace(/^(\d\d)[/-](\d\d)[/-](\d{4})$/,'$3-$2-$1');
    if(!/^[1-9]\d{3}-\d\d-\d\d$/.test(d) || !Number.isFinite(Date.parse(d)) || new Date(d).toISOString().slice(0,10)!==d) throw Error('Invalid date');
    out.arrival_date=d;
    for (const f of fields.slice(-3)) {
      if(!/^\d+(\.\d+)?$/.test(out[f]) || !(+out[f]>0 && +out[f]<1e8)) throw Error('Invalid price');
      out[f]=Number(out[f]);
    }
    if(out.min_price>out.modal_price || out.modal_price>out.max_price) throw Error('Inconsistent price range');
    return out;
  }
  const seriesKey=r=>JSON.stringify(fields.slice(0,6).map(k=>r[k]));
  function parse(input) {
    if(typeof input==='string'){
      const s=input.trim();
      input=/^[\[{]/.test(s)? JSON.parse(s):csv(s);
    }
    if(input?.status!=null && !['200','ok','success'].includes(String(input.status).toLowerCase())) throw Error('Data source returned an error');
    const records=Array.isArray(input)?input:input?.records;
    if (!Array.isArray(records)||records.length>50000) throw Error('Expected up to 50,000 records');
    const rows=[], issues=[], seen=new Map();
    records.forEach((item,i)=>{
      try {
        const row=normalize(item), id=seriesKey(row)+row.arrival_date;
        if(seen.has(id)) throw Error(seen.get(id)===JSON.stringify(row)?'Duplicate record':'Conflicting prices for same series and day');
        seen.set(id,JSON.stringify(row)); rows.push(row);
      } catch(e) {issues.push({record:i+1,reason:e.message});}
    });
    return {rows:rows.sort((a,b)=>a.arrival_date.localeCompare(b.arrival_date)),issues};
  }
  function toCSV(rows) {
    const encode=x=>'"'+String(x??'').replace(/^([\s]*[=+@-])/,"'$1").replace(/"/g,'""')+'"';
    return [fields.join(','),...rows.map(row=>fields.map(k=>encode(row[k])).join(','))].join('\r\n');
  }
  // Rupees per quintal times kg gives paise. Round only once per lot.
  function bagValue(price,kg,bags=1) {
    if(![price,kg].every(x=>Number.isFinite(x) && x>0 && x<1e8) ||
       !Number.isSafeInteger(bags) || bags<1) throw Error('Invalid price, weight or bag count');
    let paise=BigInt(bags), divisor=1n;
    for (const value of [price,kg]) {
      const [base,exp='0']=String(value).split('e');
      const [whole,fraction='']=base.split('.');
      paise*=BigInt(whole+fraction);
      divisor*=10n**BigInt(fraction.length-Number(exp));
    }
    const result=(paise*2n+divisor)/(2n*divisor);
    if(result>BigInt(Number.MAX_SAFE_INTEGER)) throw Error('Amount outside supported range');
    return Number(result)/100;
  }
  async function fetchPage({apiKey,state,market,commodity,limit=500,offset=0,signal}={}) {
    if(!apiKey?.trim() || !Number.isInteger(limit) || limit<1 || limit>500 || !Number.isInteger(offset) || offset<0) throw Error('Check key or page size');
    const query=new URLSearchParams({'api-key':apiKey.trim(),format:'json',offset,limit});
    for(const [k,v] of Object.entries({state,market,commodity})) if(v) query.set('filters['+k+']',v);
    let body,status;
    try {
      const res=await fetch(resource+'?'+query,{signal,redirect:'error',referrerPolicy:'no-referrer',cache:'no-store'});
      status=res.status;
      if(res.ok) body=await res.json();
    } catch {}
    if(!status) throw Error('Network unavailable or browser blocked request');
    if(status===401||status===403) throw Error('Access denied');
    if(status===429) throw Error('Rate limited');
    if(!Array.isArray(body?.records)) throw Error('Invalid response');
    return {...parse(body),received:body.records.length,total:body.total??null};
  }
  return Object.freeze({parse, normalize, seriesKey, bagValue, toCSV, fetchPage, resource});
});
