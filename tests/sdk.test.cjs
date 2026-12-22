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
    return {status:200,ok:true,json:async()=>({records:[row],total:5})};
  });
  assert.equal((await sdk.fetchPage({apiKey:'example',market:'Tharad'})).total,5);
});
test('round half a paisa up and round the whole lot only once',()=>{
  assert.equal(sdk.bagValue(5000.11,50),2500.06);
  assert.equal(sdk.bagValue(5000.11,50,2),5000.11);
  assert.throws(()=>sdk.bagValue(6000,50,1.5));
  assert.equal(sdk.bagValue(0.0000001,20),0);
});
test('report API access errors without logging request details',async t=>{
  const mock=t.mock.method(globalThis,'fetch',async()=>({status:403,ok:false}));
  await assert.rejects(sdk.fetchPage({apiKey:'NO-LOG'}),{message:'Access denied'});
  mock.mock.mockImplementation(async()=>({status:429,ok:false}));
  await assert.rejects(sdk.fetchPage({apiKey:'NO-LOG'}),{message:'Rate limited'});
  mock.mock.mockImplementation(async()=>{throw Error('NO-LOG')});
  await assert.rejects(sdk.fetchPage({apiKey:'NO-LOG'}),{message:'Network unavailable or browser blocked request'});
});
