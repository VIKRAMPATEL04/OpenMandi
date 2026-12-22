const {test}=require('node:test');
const assert=require('node:assert/strict');
const sdk=require('..');
const file=require('node:fs').readFileSync('examples/prices.csv','utf8');
const {rows}=sdk.parse(file);
const row=rows[0];
test('date and price normalization',()=>{
  assert.equal(rows.length,4);
  assert.equal(row.arrival_date,'2026-12-18');
  assert.equal(row.modal_price,6350);
});
test('BOM, spaces and quoted commas',()=>{
  const r={...row,variety:'G20, "bold"'};
  assert.deepEqual(sdk.parse('\uFEFF'+sdk.toCSV([r]).replace('modal_price','Modal Price')).rows,[r]);
});
test('impossible date and range',()=>{
  const result=sdk.parse([{...row,arrival_date:'31/02/2026'},{...row,max_price:1},row]);
  assert.deepEqual(result.issues.map(x=>x.record),[1,2]);
});
test('report conflicts without averaging grades',()=>{
  const result=sdk.parse({records:[row,row,{...row,modal_price:6340},{...row,grade:'A'}]});
  assert.equal(result.rows.length,2);
  assert.match(result.issues[1].reason,/Conflicting/);
});
test('malformed input',()=>{
  assert.throws(()=>sdk.parse('state,market\n"a,b'));
  assert.throws(()=>sdk.parse({records:[],status:'fail'}));
  assert.throws(()=>sdk.parse('state,State'));
});
test('bag calculations',()=>{
  assert.equal(sdk.bagValue(6470,35),2264.5);
  assert.equal(sdk.bagValue(5930,85),5040.5);
  assert.throws(()=>sdk.bagValue(0,35));
});
test('spreadsheet text neutralized',()=>assert.ok(sdk.toCSV([{...row,market:'=1+1'}]).includes("'=1+1")));
test('mock data.gov.in response, filtered page',async t=>{
  t.mock.method(globalThis,'fetch',async url=>{
    const u=new URL(url);assert.equal(u.searchParams.get('filters[market]'),'Tharad');
    return {ok:true,json:async()=>({records:[row],total:5})};
  });
  assert.equal((await sdk.fetchPage({apiKey:'example',market:'Tharad'})).total,5);
});
