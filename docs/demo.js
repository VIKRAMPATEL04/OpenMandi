// Reproducible, fictional observations. Never mixed with imported records.
function sampleRows(){
  const data=[];
  const crops=[['Groundnut','G20',6470,0.055],['Mustard','Black',5930,-0.035],['Castor Seed','Local',6880,0.039],['Cumin','FAQ',22450,0.048]];
  const sites=[['Gujarat','Banaskantha','Tharad'],['Gujarat','Banaskantha','Deesa'],['Gujarat','Mehsana','Unjha'],['Rajasthan','Jalore','Sanchore']];
  let seed=105;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  sites.forEach(([state,district,market],m)=>crops.forEach(([commodity,variety,base,drift],j)=>{
    let price=base+[0,55,-65,105][m];
    for(let i=0;i<90;i++){
      const d=new Date(Date.UTC(2026,11,21-i));
      if(d.getUTCDay()===0) continue;
      const move= i===0 ? [120,-65,90,340][j]+m*15 : Math.round(base*(drift/26+(rand()-.49)*.033)/5)*5;
      const range=Math.round(base*(.017+rand()*.025)/5)*5;
      data.push({state,district,market,commodity,variety,grade:'FAQ',arrival_date:d.toISOString().slice(0,10),min_price:price-range,modal_price:price,max_price:price+range-20});
      price-=move;
    }
  }));
  return OpenMandi.parse(data).rows;
}
