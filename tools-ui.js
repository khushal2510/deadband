/* ---------- Project tools: page UI, charts, reports ---------- */
(function(){
  var X=window.DBT,F=X.f,H=X.has,NaNv=NaN;
  var MAIN=document.getElementById("toolsRoot");if(!MAIN)return;

  /* ---------- small helpers ---------- */
  function n(x){var v=parseFloat(x);return isFinite(v)?v:NaN}
  function sel(a){return a.map(function(o){return [o,o]})}
  var SVGW=520,SVGH=270,ML=56,MR=16,MT=16,MB=40;
  function scale(a,b,p0,p1){return function(x){return p0+(x-a)/((b-a)||1)*(p1-p0)}}
  function ticks(a,b,k){var st=(b-a)/k,mag=Math.pow(10,Math.floor(Math.log10(st))),nm=st/mag,u=nm<1.5?1:nm<3.5?2:nm<7.5?5:10,s=u*mag,o=[],t=Math.ceil(a/s)*s;for(;t<=b+s*1e-6;t+=s)o.push(+t.toPrecision(10));return o}
  function chart(o){
    var xs=scale(o.x[0],o.x[1],ML,SVGW-MR),ys=scale(o.y[0],o.y[1],SVGH-MB,MT),h='<svg class="chart" viewBox="0 0 '+SVGW+' '+SVGH+'" role="img" aria-label="'+esc(o.alt||"Chart")+'">';
    ticks(o.y[0],o.y[1],5).forEach(function(t){h+='<line x1="'+ML+'" x2="'+(SVGW-MR)+'" y1="'+ys(t)+'" y2="'+ys(t)+'" stroke="var(--line)" stroke-width="1"/><text x="'+(ML-6)+'" y="'+(ys(t)+4)+'" text-anchor="end">'+esc(o.yf?o.yf(t):F(t,3))+'</text>'});
    ticks(o.x[0],o.x[1],6).forEach(function(t){h+='<text x="'+xs(t)+'" y="'+(SVGH-MB+16)+'" text-anchor="middle">'+esc(F(t,3))+'</text>'});
    h+='<line x1="'+ML+'" x2="'+(SVGW-MR)+'" y1="'+(SVGH-MB)+'" y2="'+(SVGH-MB)+'" stroke="var(--muted)"/><line x1="'+ML+'" x2="'+ML+'" y1="'+MT+'" y2="'+(SVGH-MB)+'" stroke="var(--muted)"/>';
    h+='<text x="'+((ML+SVGW-MR)/2)+'" y="'+(SVGH-6)+'" text-anchor="middle">'+esc(o.xl||"")+'</text><text x="12" y="'+((MT+SVGH-MB)/2)+'" text-anchor="middle" transform="rotate(-90 12 '+((MT+SVGH-MB)/2)+')">'+esc(o.yl||"")+'</text>';
    (o.h||[]).forEach(function(l){if(l.y<o.y[0]||l.y>o.y[1])return;h+='<line x1="'+ML+'" x2="'+(SVGW-MR)+'" y1="'+ys(l.y)+'" y2="'+ys(l.y)+'" stroke="'+(l.c||"var(--warn)")+'" stroke-dasharray="5 4" stroke-width="1.5"/><text x="'+(SVGW-MR-4)+'" y="'+(ys(l.y)-5)+'" text-anchor="end" style="fill:'+(l.c||"var(--warn)")+'">'+esc(l.t)+'</text>'});
    (o.v||[]).forEach(function(l){if(l.x<o.x[0]||l.x>o.x[1])return;h+='<line y1="'+MT+'" y2="'+(SVGH-MB)+'" x1="'+xs(l.x)+'" x2="'+xs(l.x)+'" stroke="'+(l.c||"var(--warn)")+'" stroke-dasharray="5 4" stroke-width="1.5"/><text x="'+(xs(l.x)+4)+'" y="'+(MT+11)+'" style="fill:'+(l.c||"var(--warn)")+'">'+esc(l.t)+'</text>'});
    (o.lines||[]).forEach(function(l){var d=l.pts.map(function(p,i){return (i?"L":"M")+xs(p[0]).toFixed(1)+" "+ys(Math.min(o.y[1],Math.max(o.y[0],p[1]))).toFixed(1)}).join(" ");h+='<path d="'+d+'" fill="none" stroke="'+(l.c||"var(--accent)")+'" stroke-width="2.2"'+(l.dash?' stroke-dasharray="'+l.dash+'"':'')+'/>';if(l.t){var q=l.pts[l.pts.length-1];h+='<text x="'+(xs(q[0])-4)+'" y="'+(ys(Math.min(o.y[1],q[1]))-6)+'" text-anchor="end" style="fill:'+(l.c||"var(--accent)")+'">'+esc(l.t)+'</text>'}});
    (o.m||[]).forEach(function(m){if(m.x<o.x[0]||m.x>o.x[1]||m.y<o.y[0]||m.y>o.y[1])return;h+='<circle cx="'+xs(m.x)+'" cy="'+ys(m.y)+'" r="6" fill="'+(m.c||"var(--bad)")+'" stroke="var(--surface)" stroke-width="2"/><text x="'+(xs(m.x)+9)+'" y="'+(ys(m.y)+4)+'" style="fill:var(--ink)">'+esc(m.t||"")+'</text>'});
    return h+'</svg>';
  }
  function bars(rows,unit){ /* rows: [label,value,limit,txt] */
    return '<div class="stackg" style="gap:12px">'+rows.map(function(r){
      var pc=r[2]>0?Math.min(130,r[1]/r[2]*100):0,bad=r[2]>0&&r[1]>r[2];
      return '<div><div style="display:flex;justify-content:space-between;gap:10px;font-size:.88rem"><span>'+esc(r[0])+'</span><span class="mono">'+esc(r[3]||(F(r[1],2)+" / "+F(r[2],2)+" "+(unit||"")))+'</span></div><div class="meter"><i style="width:'+Math.min(100,pc).toFixed(1)+'%;'+(bad?'background:var(--bad)':'')+'"></i></div></div>'}).join("")+'</div>';
  }

  /* ---------- tool definitions ---------- */
  var KU=function(v){return X.CVK[v.u||"SI"]};
  var VALVE={key:"valve",label:"Control valve",title:"Control valve sizing and actuator check",
    layout:"side",ch:"Reading a Cv sizing",lh:"Capacity against your cases",
    intro:"Up to three cases, one valve. Enter the process data and the valve's rated Cv, and see where each case lands.",
    concept:["Cv is the number of US gallons of water per minute, at 60 °F, that pass the valve with a 1 psi drop. Kv is the same thing in m³/h and bar, and Kv = 0.865 Cv. Sizing comes down to working out the Cv each case needs and checking that the valve can pass it.","On a liquid, raising ΔP stops raising the flow once ΔP reaches FL² (P1 − FF·Pv). That is choked flow, and beyond it the liquid flashes or cavitates. On gas the equivalent is x = ΔP/P1 reaching Fk·xT, where the expansion factor Y has fallen to 0.667.","A valve smaller than the line sits between reducers, and they add loss. The piping geometry factor Fp drops below 1 and the Cv needed goes up. Fp itself depends on Cv, so the calculation is iterated.","Process gives minimum, normal and maximum cases. Each one should fall inside the controllable range of the valve without choking or flashing, and the vendor confirms the sizing in their own software. This is the first pass before that."],
    groups:[
      {h:"Valve and service",f:[
        {id:"tag",l:"Valve tag",t:"t",v:"FV-2101"},{id:"u",l:"Units",t:"s",o:[["SI","SI: bar a, m³/h, kg/h, mm, °C"],["US","US: psia, gpm, lb/h, in, °F"]],v:"SI"},
        {id:"svc",l:"Service",t:"s",o:[["liquid","Liquid"],["gas","Gas or steam"]],v:"liquid"},
        {id:"d",l:function(v){return "Valve size d ("+KU(v).Lu+")"},v:100},{id:"D1",l:function(v){return "Inlet pipe D1 ("+KU(v).Lu+")"},v:150},{id:"D2",l:function(v){return "Outlet pipe D2 ("+KU(v).Lu+")"},v:150},
        {id:"cvr",l:"Rated Cv, fully open",v:250},{id:"fl",l:"FL, liquid pressure recovery",v:0.9},{id:"xt",only:"gas",l:"xT, gas pressure drop ratio",v:0.7}]},
      {h:"Fluid",f:[
        {id:"gf",only:"liquid",l:"Liquid specific gravity",v:0.85},{id:"pc",only:"liquid",l:function(v){return "Critical pressure Pc ("+KU(v).Pu+")"},v:30},
        {id:"M",only:"gas",l:"Gas molecular weight",v:NaNv},{id:"k",only:"gas",l:"Gas k (Cp/Cv)",v:NaNv},{id:"Z",only:"gas",l:"Gas compressibility Z",v:NaNv},
        {id:"basis",only:"gas",l:"Gas flow given as",t:"s",o:[["mass","Mass flow"],["std","Standard volume (15 °C, or 60 °F)"],["norm","Normal volume (0 °C, SI only)"]],v:"mass"}]},
      {h:"Case 1 · normal",f:caseF(1,"Normal",150,18,12,40,2)},{h:"Case 2 · maximum",f:caseF(2,"Maximum",200,18,10,40,2)},{h:"Case 3 · minimum",f:caseF(3,"Minimum",40,18,16,40,2)},
      {h:"Actuator thrust check (data from the valve datasheet)",f:[
        {id:"sdp",l:function(v){return "Shutoff ΔP ("+KU(v).Pu+")"},v:18},{id:"sa",l:function(v){return "Unbalanced area ("+KU(v).Au+")"},v:20},{id:"seat",l:function(v){return "Seat load ("+KU(v).Ff+")"},v:800},{id:"fric",l:function(v){return "Packing friction ("+KU(v).Ff+")"},v:500},{id:"avail",l:function(v){return "Actuator thrust available ("+KU(v).Ff+")"},v:6000}]}],
    run:X.valve,
    chart:function(r,v){
      var c=null,i;for(i=1;i<=3;i++){if(H(v["p1"+i])&&H(v["p2"+i])&&H(v["q"+i])){c=X.valveCurve(v,i);break}}
      if(!c)return "";
      var ymax=0;c.pts.forEach(function(p){ymax=Math.max(ymax,p[1])});if(c.op)ymax=Math.max(ymax,c.op[1]);
      return chart({alt:"Valve capacity curve",x:[0,c.pts[c.pts.length-1][0]],y:[0,ymax*1.15],xl:c.xl,yl:c.yl,lines:[{pts:c.pts,t:"rated Cv"}],v:[{x:c.lim,t:c.kind==="liquid"?"choke ΔPmax":"critical x"}],m:c.op?[{x:c.op[0],y:c.op[1],t:"case "+i,c:"var(--bad)"}]:[]});
    },
    note:"The curve is the capacity of the valve at its rated Cv (fully open). A case point below the curve means the valve can pass it. A case to the right of the dashed line is choked.",
    refs:"IEC 60534-2-1 and ISA-75.01 equations and constants as printed in the Fisher Control Valve Handbook. Cv = q/(N1 Fp) √(Gf/ΔP). Gas: Cv = w/(N8 Fp P1 Y) √(T1 Z/(x M)).",
    sample:null};
  function caseF(i,nm,q,p1,p2,t,pv){return [{id:"n"+i,l:"Case name",t:"t",v:nm},{id:"q"+i,l:function(v){return "Flow ("+(v.svc==="gas"?(v.basis==="mass"?KU(v).Mu:v.basis==="norm"?"Nm³/h":(v.u==="US"?"scfh":"Sm³/h")):KU(v).Fu)+")"},v:q},{id:"p1"+i,l:function(v){return "P1 inlet ("+KU(v).Pu+")"},v:p1},{id:"p2"+i,l:function(v){return "P2 outlet ("+KU(v).Pu+")"},v:p2},{id:"t"+i,only:"gas",l:function(v){return "Gas temperature ("+KU(v).Tu+")"},v:NaNv},{id:"pv"+i,only:"liquid",l:function(v){return "Liquid vapour pressure Pv ("+KU(v).Pu+")"},v:pv}]}

  var TW={key:"thermowell",label:"Thermowell",title:"Thermowell calculation review",
    layout:"flip",ch:"Why the well breaks",lh:"Velocity against frequency",
    intro:"A thermowell in a fast line can shake itself apart at the root. Enter the vendor's frequency and stress figures and check them against the process velocity.",
    concept:["Flow past the stem sheds vortices at fs = Ns·V/B, with V the flow velocity and B the tip diameter. When fs gets close to the natural frequency of the well, fnc, the well resonates and fatigues at the root. A cracked well means a hydrocarbon leak.","The ASME PTC 19.3 TW example works to fs ≤ 0.4·fnc, with Ns = 0.22 above Re 5 × 10⁵. The same vortices also push the well in line with the flow at twice that frequency, and the velocity where this meets fnc is V_IR = fnc·B/(2·Ns).","Allowable stress is Sf × FT × FE, where FT is the modulus at temperature over the reference modulus and FE the environment factor. Operating pressure must stay under the lesser of the shank and tip ratings.","fnc depends on the geometry, the mounting and the mass, so the calculation comes from the vendor. The review against the process data is yours, and if it fails the levers are insertion length, diameter and taper."],
    groups:[
      {h:"Process and well",f:[{id:"tag",l:"Thermowell tag",t:"t",v:"TW-3301"},{id:"V",l:"Design velocity V (m/s)",v:89.916},{id:"rho",l:"Fluid density (kg/m³)",v:7.993},{id:"mu",l:"Dynamic viscosity (mPa·s)",v:0.017098},{id:"B",l:"Tip diameter B (mm)",v:25.4},{id:"ns",l:"Strouhal number, blank to use 0.22 for Re > 5×10⁵",v:NaNv}]},
      {h:"From the vendor calculation report",f:[{id:"fnc",l:"Natural frequency of the mounted well, fnc (Hz)",v:2176},{id:"sf",l:"Fatigue endurance limit Sf (MPa)",v:20.684},{id:"et",l:"Elastic modulus at temperature (GPa)",v:189.6},{id:"eref",l:"Reference elastic modulus (GPa)",v:202},{id:"fe",l:"Environment factor FE",v:1},{id:"dyn",l:"Combined cyclic stress at the design velocity (MPa)",v:2.4},{id:"pc",l:"Shank pressure rating Pc (MPa)",v:64.73},{id:"pt",l:"Tip pressure rating Pt (MPa)",v:549},{id:"pop",l:"Operating pressure (MPa)",v:1.62}]}],
    run:X.thermowell,
    chart:function(r,v){
      if(!r||r.miss||!H(r.Ns))return "";
      var vmax=Math.max(v.V,r.VIR)*1.25,Bm=v.B/1000,pts=[],p2=[],k;
      for(k=0;k<=40;k++){var V=vmax*k/40;pts.push([V,r.Ns*V/Bm]);p2.push([V,2*r.Ns*V/Bm])}
      return chart({alt:"Vortex shedding frequency against velocity",x:[0,vmax],y:[0,v.fnc*1.3],xl:"Flow velocity (m/s)",yl:"Frequency (Hz)",
        lines:[{pts:pts,t:"fs",c:"var(--accent)"},{pts:p2,t:"2 fs (in-line)",c:"var(--muted)",dash:"4 3"}],
        h:[{y:v.fnc,t:"fnc",c:"var(--bad)"},{y:0.4*v.fnc,t:"0.4 fnc limit",c:"var(--warn)"}],v:[{x:r.Vlim,t:"V limit",c:"var(--warn)"}],m:[{x:v.V,y:r.fs,t:"design V",c:v.V<=r.Vlim?"var(--ok)":"var(--bad)"}]});
    },
    note:"Keep the dot under the 0.4 fnc line. Where the 2 fs line crosses fnc is the in-line resonance velocity.",
    refs:"ASME PTC 19.3 TW worked example: fs = Ns V / B, Ns = 0.22 for Re > 5×10⁵, limit fs ≤ 0.4 fnc, V_IR = fnc B/(2 Ns), fatigue limit = Sf FT FE.",sample:null};

  var FLOW={key:"flow",label:"DP flow",title:"Orifice flow and measurement uncertainty",
    layout:"top",ch:"Notes on the budget",lh:"Where the uncertainty comes from",
    intro:"Mass flow from a differential pressure element, and the uncertainty budget behind the number.",
    concept:["qm = C / √(1 − β⁴) × ε × (π/4) d² × √(2 Δp ρ1). C is the discharge coefficient, ε the expansibility (1 on liquids), β = d/D and ρ1 the density at the upstream tap.","The terms combine as a root sum of squares, each weighted by how it enters the equation. The bore d counts twice and D counts 2β⁴/(1 − β⁴). Δp and ρ count half each, since both sit under the square root. The bars show each term's share of the total.","A transmitter's error is quoted against its span. At a quarter of maximum flow the Δp is one sixteenth of maximum, so the same error is 16 times larger as a share of the reading. Through the square root that is 8 times larger in the flow.","ISO 5167-2 covers pipes of 50 to 1000 mm, β from 0.10 to 0.75, d of 12.5 mm or more and a minimum pipe Reynolds number.","Fiscal and allocation meters need a documented uncertainty, checked against the contract or the regulator's limit. When the budget fails, the usual levers are the Δp span, β, or more transmitters."],
    groups:[
      {h:"Primary element and fluid",f:[{id:"tag",l:"Meter tag",t:"t",v:"FE-4101"},{id:"D",l:"Pipe internal diameter D (mm)",v:200},{id:"d",l:"Bore d (mm)",v:100},{id:"C",l:"Discharge coefficient C (from the flow computer or vendor)",v:0.6},{id:"eps",l:"Expansibility ε (1 for liquid)",v:0.99},{id:"dp",l:"Differential pressure (mbar)",v:250},{id:"rho",l:"Density at upstream tap (kg/m³)",v:10},{id:"mu",l:"Dynamic viscosity (mPa·s)",v:0.012}]},
      {h:"Uncertainties, each at the same confidence level (% of value)",f:[{id:"uC",l:"Discharge coefficient C",v:0.5},{id:"uE",l:"Expansibility ε",v:0.3},{id:"uD",l:"Pipe diameter D",v:0.4},{id:"ud",l:"Bore d",v:0.1},{id:"uRho",l:"Density",v:0.5},{id:"acc",l:"Δp transmitter accuracy (% of span)",v:0.1},{id:"span",l:"Δp transmitter span (mbar)",v:500},{id:"target",l:"Required flow uncertainty (%)",v:2}]}],
    run:X.flow,
    chart:function(r){
      if(!r||r.miss)return "";
      return '<div class="label" style="margin-bottom:10px">Share of the variance</div>'+bars(r.terms.map(function(t){return [t[0],t[2],100,F(t[2],0)+" %  ("+F(t[1],2)+" %)"]}),"%");
    },
    note:"Longer bar, bigger share of the total. In brackets, that term's size as a percentage of the flow.",
    refs:"ISO 5167-2 flow equation and limits of use. Root sum of squares propagation of the flow equation.",sample:null};

  var SUBF=function(i,nm,a,ty,du,dd,s,b,bd,ti,mt,ptc,lt){return {h:i+" · "+nm,f:[
    {id:"a"+i,l:"Architecture",t:"s",o:sel(["1oo1","1oo2","2oo2","2oo3"]),v:a},{id:"ty"+i,l:"Element type",t:"s",o:[["A","Type A (simple)"],["B","Type B (complex)"]],v:ty},
    {id:"du"+i,l:"λDU dangerous undetected (FIT)",v:du},{id:"dd"+i,l:"λDD dangerous detected (FIT)",v:dd},{id:"s"+i,l:"λS safe (FIT)",v:s},
    {id:"b"+i,l:"β, common cause of DU (%)",v:b},{id:"bd"+i,l:"βD, common cause of DD (%)",v:bd},{id:"ti"+i,l:"Proof test interval (years)",v:ti},{id:"mttr"+i,l:"MTTR (hours)",v:mt},{id:"ptc"+i,l:"Proof test coverage (%)",v:ptc},{id:"lt"+i,l:"Lifetime (years), used when coverage < 100 %",v:lt}]}};
  var SIF={key:"sif",label:"SIF verification",title:"SIF verification report",
    layout:"fold",ch:"Background: PFDavg, proof tests, architecture",lh:"One channel between proof tests",
    intro:"Sensor, logic solver and final element, each with its own failure data. The total is compared with the SIL you need.",
    concept:["On a low demand function PFDavg sets the SIL: SIL 1 is 10⁻² to 10⁻¹, SIL 2 is 10⁻³ to 10⁻², SIL 3 is 10⁻⁴ to 10⁻³ (IEC 61508-1). The three subsystem figures add.","A dangerous undetected failure sits there until a proof test finds it, so the risk climbs and drops back at each test. If the test is imperfect, what it misses keeps building. The chart draws one channel to show it.","A redundant pair fails together only through common cause, and β is the share of failures that hit both channels. That is why 1oo2 does not simply square the single-channel figure.","PFDavg alone is not enough. Each subsystem also has an architectural limit from its safe failure fraction and hardware fault tolerance (IEC 61508-2, Route 1H).","Failure rates come from the certificate or the vendor's safety manual. The final element is often the weak one, and the options then are partial stroke testing, a shorter test interval or redundant valves."],
    groups:[SUBF(1,"Sensor","1oo2","B",100,400,300,5,2,1,8,100,15),SUBF(2,"Logic solver","1oo1","B",5,400,100,2,1,1,8,100,15),SUBF(3,"Final element","1oo1","A",150,450,400,2,1,1,8,90,20),
      {h:"Target",f:[{id:"tag",l:"Function tag",t:"t",v:"SIF-101 high-high level"},{id:"target",l:"Target SIL",t:"s",o:[["1","SIL 1"],["2","SIL 2"],["3","SIL 3"]],v:"2"},{id:"cs",l:"Subsystem shown in the sawtooth chart",t:"s",o:[["1","Sensor"],["2","Logic solver"],["3","Final element"]],v:"3"}]}],
    run:function(v){v=Object.assign({},v);v.target=n(v.target);return X.sif(v)},
    chart:function(r,v){
      var i=v.cs||"3",du=v["du"+i]*1e-9,ti=v["ti"+i]*8760,ptc=(H(v["ptc"+i])?v["ptc"+i]:100)/100,lt=H(v["lt"+i])?v["lt"+i]*8760:ti*5;
      if(!(du>0&&ti>0))return "";
      if(ptc>=1)lt=ti*5;
      var T=Math.max(ti*2,Math.min(lt,ti*8)),pts=[],pm=0,avg=0,j,nT=Math.ceil(T/ti);
      for(j=0;j<nT;j++){var t0=j*ti,t1=Math.min((j+1)*ti,T),p0=du*(1-ptc)*t0,p1=du*(ptc*(t1-t0)+(1-ptc)*t1);pts.push([t0/8760,p0]);pts.push([t1/8760,p1]);pm=Math.max(pm,p1);avg+=(p0+p1)/2*(t1-t0)}
      avg/=T;
      return chart({alt:"PFD against time for one channel",x:[0,T/8760],y:[0,pm*1.2],xl:"Time (years)",yl:"PFD of one channel",yf:function(t){return String(+t.toPrecision(2))},lines:[{pts:pts,t:"PFD(t)"}],h:[{y:avg,t:"average "+F(avg,4),c:"var(--warn)"}]});
    },
    note:"One channel, first-order: PFD(t) = λDU × [PTC × time since test + (1 − PTC) × time in service]. Each tick down is a proof test.",
    refs:"IEC 61508-6 PFDavg (tCE, tGE, β, βD). IEC 61508-2 route 1H. IEC 61508-1 SIL bands. Spurious trip rates are first-order approximations.",sample:null};

  var FG={key:"fg",label:"F&G voting",title:"Fire and gas detector voting",
    layout:"flip",ch:"Voting and nuisance trips",lh:"PFD by voting scheme",
    intro:"Pick a voting scheme for the detector group and see what it does to PFDavg and to spurious trips.",
    concept:["1oo2 gives the lowest PFD because either detector can trip the function, but it doubles the spurious trip rate. 2oo3 keeps the PFD low and spurious trips rare, since one failed detector cannot trip on its own.","Failure rates should come from the detector's safety manual or certificate. A short proof test interval counts for a lot on gas detectors, because calibration and bump tests are what find the undetected failures.","The voting and the SIL target come from the project's safety requirements. How many detectors are needed and where they go comes from the fire and gas mapping study. The logic solver and final elements are verified in the SIF tool."],
    groups:[{h:"Detector group",f:[{id:"tag",l:"Detector group tag",t:"t",v:"GD-501 compressor shelter"},{id:"arch",l:"Voting selected",t:"s",o:sel(["1oo1","1oo2","2oo2","2oo3"]),v:"2oo3"},{id:"ty",l:"Element type",t:"s",o:[["A","Type A (simple)"],["B","Type B (complex)"]],v:"B"},
      {id:"du",l:"λDU (FIT)",v:200},{id:"dd",l:"λDD (FIT)",v:800},{id:"s",l:"λS (FIT)",v:500},{id:"b",l:"β (%)",v:5},{id:"bd",l:"βD (%)",v:2},{id:"ti",l:"Proof test interval (years)",v:0.5},{id:"mttr",l:"MTTR (hours)",v:8},{id:"ptc",l:"Proof test coverage (%)",v:100},{id:"lt",l:"Lifetime (years)",v:15},{id:"target",l:"Target SIL",t:"s",o:[["1","SIL 1"],["2","SIL 2"],["3","SIL 3"]],v:"2"}]}],
    run:function(v){v=Object.assign({},v);v.target=n(v.target);return X.fg(v)},
    chart:function(r){
      if(!r||r.miss)return "";
      var mx=Math.max.apply(null,r.rows.map(function(x){return x.pfd}));
      return '<div class="label" style="margin-bottom:10px">PFDavg and spurious trips per year</div>'+bars(r.rows.map(function(x){return [x.arch+(x.arch===r.sel.arch?"  (selected)":""),Math.max(0.02,100*(Math.log10(Math.max(x.pfd,1e-7))+7)/6),100,"PFD "+F(x.pfd,6)+" · STR "+F(x.strY,5)+"/y"]}),"");
    },
    note:"Shorter is safer. The spurious trip rate is in the figure beside each bar.",
    refs:"IEC 61508-6 PFDavg formulas for a detector group.",sample:null};

  var CABLE={key:"cable",label:"Cable, power, heat",title:"Cable voltage drop, 24 V DC power and cabinet heat",
    layout:"side",ch:"The three calculations",lh:"Against the limits",
    intro:"Voltage at the end of a long cable, the size of the 24 V supply, and whether the cabinet needs cooling.",
    concept:["The current goes out and back, so the drop is I × 2 × L × R. Copper resistance moves with temperature, R(T) = R20 × [1 + α (T − 20)], taking the IEC 60228 maximum at 20 °C. The load sees less than the supply gives.","Supplies are sized for the full load plus whatever spare capacity the project asks for. In a 1+1 pair each supply has to carry everything alone, and what a supply wastes ends up as heat in the cabinet.","Natural convection takes away Q = k·A·ΔT, with k = 5.5 W/m²K for painted sheet steel. If the heat inside is more than the surface passes at the allowed rise, the enclosure needs cooling."],
    groups:[
      {h:"Feeder and voltage drop",f:[{id:"tag",l:"Circuit or cabinet tag",t:"t",v:"JB-01 feeder"},{id:"vs",l:"Source voltage (V)",v:24},{id:"I",l:"Load current (A)",v:0.5},{id:"len",l:"One-way length (m)",v:100},
        {id:"cs",l:"Conductor size, IEC 60228 maximum R at 20 °C",t:"s",o:Object.keys(X.R20).map(function(k){return [k,k+" mm² · "+X.R20[k]+" Ω/km"]}),v:"1.5"},{id:"r20",l:"Datasheet R at 20 °C (Ω/km), overrides the table",v:NaNv},{id:"tc",l:"Conductor temperature (°C)",v:20},{id:"alpha",l:"Temperature coefficient (per K), copper",v:0.00393},{id:"vmin",l:"Minimum voltage the load needs (V)",v:18}]},
      {h:"Power supply (a load group is quantity × watts)",f:[
        {id:"ln1",l:"Group 1 quantity",v:20},{id:"lw1",l:"Group 1 watts each",v:10},{id:"ln2",l:"Group 2 quantity",v:10},{id:"lw2",l:"Group 2 watts each",v:5},{id:"ln3",l:"Group 3 quantity",v:NaNv},{id:"lw3",l:"Group 3 watts each",v:NaNv},{id:"ln4",l:"Group 4 quantity",v:NaNv},{id:"lw4",l:"Group 4 watts each",v:NaNv},
        {id:"eta",l:"Supply efficiency (%)",v:90},{id:"spare",l:"Spare capacity required (%)",v:25},{id:"psu",l:"Installed supply rating (W)",v:480},{id:"red",l:"Supplies",t:"s",o:[["yes","1+1 redundant"],["no","Single"]],v:"yes"}]},
      {h:"Enclosure heat",f:[{id:"hw1",l:"Other dissipation 1 (W)",v:30},{id:"hw2",l:"Other dissipation 2 (W)",v:NaNv},{id:"hw3",l:"Other dissipation 3 (W)",v:NaNv},{id:"hw4",l:"Other dissipation 4 (W)",v:NaNv},
        {id:"area",l:"Effective surface area A (m²)",v:2.2},{id:"k",l:"Heat transfer coefficient k (W/m²K), 5.5 for painted sheet steel",v:5.5},{id:"tmax",l:"Maximum internal temperature (°C)",v:55},{id:"tamb",l:"Maximum ambient temperature (°C)",v:40}]}],
    run:X.cable,
    chart:function(r,v){
      if(!r||r.miss)return "";
      var rows=[];
      if(r.kv.some(function(k){return k[0]==="Voltage at load"})){var vl=n(r.kv.filter(function(k){return k[0]==="Voltage at load"})[0][1]);rows.push(["Voltage at the load vs source",vl,v.vs,F(vl,2)+" V of "+F(v.vs,1)+" V"]);if(H(v.vmin))rows.push(["Load minimum vs voltage at the load",v.vmin,vl,F(v.vmin,1)+" V needed"])}
      if(r.P>0&&H(v.psu))rows.push(["Load with spare vs installed supply",r.P*(1+(v.spare||0)/100),v.psu,F(r.P*(1+(v.spare||0)/100),0)+" W of "+F(v.psu,0)+" W"]);
      if(H(v.area)&&H(v.k)&&H(v.tmax)&&H(v.tamb))rows.push(["Heat vs natural dissipation at Tmax",r.g,v.k*v.area*(v.tmax-v.tamb),F(r.g,0)+" W of "+F(v.k*v.area*(v.tmax-v.tamb),0)+" W"]);
      return '<div class="label" style="margin-bottom:10px">Used against the limit</div>'+bars(rows,"");
    },
    note:"A full bar is the limit and a red bar is over it. On the load minimum, a shorter bar means more margin.",
    refs:"IEC 60228 maximum conductor resistance at 20 °C. Natural convection Q = k A ΔT with k = 5.5 W/m²K for painted sheet steel (Rittal).",sample:null};

  var FISCO={key:"fisco",label:"Fieldbus segment",title:"FISCO fieldbus segment check",
    layout:"top",ch:"What FISCO fixes",lh:"Margin on each limit",
    intro:"A Foundation Fieldbus segment against the FISCO limits, including the voltage left at the last device.",
    concept:["With the entity concept you add up every device and every metre of cable. FISCO instead fixes limits for the supply, the devices and the cable, so each part is checked on its own and any combination inside the limits is accepted.","Supply: Uo 14 to 17.5 V, Io up to 380 mA and Po up to 5.32 W as upper limits, the permitted current at a given Uo being lower and set by the gas group. Each device must accept those (Ui, Ii and Pi at least as high) with Ci up to 5 nF and Li up to 10 µH. Cable: loop resistance 15 to 150 Ω/km, inductance 0.4 to 1 mH/km, capacitance 80 to 200 nF/km.","All the device current flows down the trunk, so the last device sees the supply voltage less the cable drop. That has to stay above its minimum.","Trunk length is limited to 1 900 m for IIB and 1 000 m for IIC, and a spur to 30 m with a possible change to 60 m (FieldComm guide). The page picks the trunk limit from the gas group you select, and you can override it. Use the edition of IEC 60079-27 that the project names."],
    groups:[
      {h:"Supply (from the certificate)",f:[{id:"tag",l:"Segment tag",t:"t",v:"FF-SEG-01"},{id:"uo",l:"Uo (V)",v:15},{id:"io",l:"Io (mA)",v:300},{id:"po",l:"Po (W)",v:4.5},{id:"grp",l:"Gas group of the area",t:"s",o:[["IIC","IIC"],["IIB","IIB"]],v:"IIB"},{id:"vsup",l:"Supply voltage under full load (V)",v:13}]},
      {h:"Devices (the worst value of any device)",f:[{id:"n",l:"Number of devices",v:8},{id:"ui",l:"Lowest Ui (V)",v:17.5},{id:"ii",l:"Lowest Ii (mA)",v:380},{id:"pi",l:"Lowest Pi (W)",v:5.32},{id:"ci",l:"Highest Ci (nF)",v:3},{id:"li",l:"Highest Li (µH)",v:5},{id:"isum",l:"Total device current (mA)",v:120},{id:"vdev",l:"Lowest device minimum voltage (V)",v:9}]},
      {h:"Cable and termination",f:[{id:"rc",l:"Loop resistance R' (Ω/km)",v:44},{id:"lc",l:"Loop inductance L' (mH/km)",v:0.65},{id:"cc",l:"Capacitance C' (nF/km)",v:150},{id:"trunk",l:"Trunk length (m)",v:600},{id:"spur",l:"Longest spur (m)",v:25},{id:"splice",l:"Splices (m)",v:NaNv},{id:"tlim",l:"Trunk limit override (m), blank = by gas group",v:NaNv},{id:"slim",l:"Spur limit used (m)",v:30},{id:"tr",l:"Terminator resistance (Ω)",v:100},{id:"tcp",l:"Terminator capacitance (µF)",v:1}]}],
    run:X.fisco,
    chart:function(r,v){
      if(!r||r.miss)return "";
      var rows=[["Trunk length",v.trunk,v.tlim||1000,F(v.trunk,0)+" m of "+F(v.tlim||1000,0)+" m"],["Longest spur",v.spur,v.slim||30,F(v.spur,0)+" m of "+F(v.slim||30,0)+" m"],["Devices",v.n,32,F(v.n,0)+" of 32"]];
      if(H(v.isum))rows.push(["Device current vs supply Io",v.isum,v.io,F(v.isum,0)+" mA of "+F(v.io,0)+" mA"]);
      var vl=r.kv.filter(function(k){return k[0]==="Voltage at the last device"})[0];
      if(vl&&H(v.vdev))rows.push(["Device minimum vs voltage at last device",v.vdev,n(vl[1]),F(v.vdev,1)+" V needed, "+vl[1]+" V available"]);
      return '<div class="label" style="margin-bottom:10px">Used against the limit</div>'+bars(rows,"");
    },
    note:"A full bar is the limit and a red bar is over it.",
    refs:"FieldComm Group guide to intrinsically safe systems (FISCO): Tables 3.1.2.1 and 3.3.1.1. IEC 60079-27:2008 for the supply, device and terminator requirements.",sample:null};

  var SOUR={key:"sour",label:"Sour service",title:"Sour service screening (ISO 15156)",
    layout:"fold",ch:"What the screen does, and what it leaves out",lh:"pH₂S against pressure",
    intro:"Is this service sour? Total pressure and H₂S content in, partial pressure and the answer out.",
    concept:["Wet H₂S cracks steel under stress, and the harder materials go first. Diaphragm seals, tubing, valve trim, bolting and transmitter bodies that touch the process are in scope along with the piping.","pH₂S is the total absolute pressure times the H₂S mole fraction. At 0.3 kPa (0.05 psi) or more, ISO 15156-2 calls for SSC-resistant steels (7.1.2). Below it is region 0 (7.2.1.3), where normally no precautions are needed for the selection of steels.","Above the threshold the SSC region (1, 2 or 3) depends on pH and pH₂S, and the materials and hardness limits come from ISO 15156-2 and -3. This page does not read those figures. It tells you when to go to them.","The H₂S content comes from the process data sheet. Every wetted part then needs a material certificate and a compliance statement to ISO 15156, and the purchase specification has to carry the requirement."],
    groups:[{h:"Service",f:[{id:"tag",l:"Line or vessel tag",t:"t",v:"Inlet separator gas"},{id:"p",l:"Total absolute pressure",v:25},{id:"pu",l:"Pressure unit",t:"s",o:[["bar","bar abs"],["kpa","kPa abs"],["psi","psia"]],v:"bar"},{id:"y",l:"H₂S in the gas phase",v:200},{id:"yu",l:"H₂S unit",t:"s",o:[["ppm","ppm (mol)"],["mol","mol %"],["frac","mole fraction"]],v:"ppm"}]}],
    run:X.sour,
    chart:function(r,v){
      if(!r||r.miss)return "";
      var pmax=Math.max(r.pk*1.6,10),pts=[[0,0],[pmax,pmax*r.frac]],ymax=Math.max(pmax*r.frac,0.6)*1.1;
      return chart({alt:"H2S partial pressure against total pressure",x:[0,pmax],y:[0,ymax],xl:"Total pressure (kPa abs)",yl:"pH₂S (kPa)",lines:[{pts:pts,t:"this gas",c:"var(--accent)"}],h:[{y:0.3,t:"0.3 kPa sour threshold",c:"var(--bad)"}],m:[{x:r.pk,y:r.pH,t:"operating",c:r.pH>=0.3?"var(--bad)":"var(--ok)"}]});
    },
    note:"The line is this gas at any pressure. Where it crosses the red line the service becomes sour.",
    refs:"ISO 15156-2: 7.1.2 (0.3 kPa, 0.05 psi) and 7.2.1.3 (region 0).",sample:null};

  var TOOLS=[VALVE,TW,FLOW,SIF,FG,CABLE,FISCO,SOUR];

  /* ---------- generic tool renderer ---------- */
  var GN={A:"Sizing and limits",B:"Further checks",C:"Other checks",D:"Supply and loop",E:"Termination"};
  var GNAMES={valve:{A:"Required Cv",B:"Choking and flashing",C:"Flow regime",D:"Actuator"},thermowell:{A:"Frequency",B:"Stress",C:"Pressure"},flow:{A:"Limits of use",B:"Uncertainty"},sif:{A:"PFDavg",B:"Architecture",C:"Spurious trips"},fg:{A:"Voting",B:"Architecture",C:"Scope"},cable:{A:"Feeder",B:"Power supply",C:"Enclosure"},fisco:{A:"Supply and devices",B:"Devices and cable",C:"Lengths",D:"Current and voltage",E:"Termination"},sour:{A:"Screening"}};
  var REP_CSS="@page{size:A4;margin:14mm}*{box-sizing:border-box}body{margin:0;font:10.5pt/1.45 'Segoe UI',Arial,sans-serif;color:#111;background:#fff}.rp{max-width:190mm;margin:0 auto;padding:6mm 0}.rp h1{font:600 17pt/1.2 Georgia,serif;margin:0 0 2mm}.rp h2{font:600 11pt/1.3 Arial,sans-serif;margin:6mm 0 2mm;padding-bottom:1mm;border-bottom:1.5px solid #111;break-after:avoid}.rp table{width:100%;border-collapse:collapse;margin:1mm 0 2mm}.rp td,.rp th{border:1px solid #888;padding:1.4mm 2mm;vertical-align:top;text-align:left;font-size:9.2pt}.rp th{background:#eee;font-weight:600}.rp .k{width:30%;background:#f5f5f5;font-weight:600}.rp .m{font-family:Consolas,monospace;font-size:8.8pt}.rp .sub{color:#444;font-size:9pt;margin:0 0 3mm}.rp .tag{display:inline-block;font:600 8pt Consolas,monospace;padding:.5mm 2mm;border-radius:2mm;border:1px solid}.rp .pass{color:#176b3a;background:#e1f3e8;border-color:#176b3a}.rp .fail{color:#a12418;background:#fbe3df;border-color:#a12418}.rp .review{color:#7a5200;background:#faefd0;border-color:#7a5200}.rp .info,.rp .na{color:#444;background:#eee;border-color:#888}.rp .verdict{border:2px solid;border-radius:2mm;padding:3mm 4mm;margin:2mm 0 3mm;font-weight:600}.rp .verdict.pass{border-color:#176b3a;background:#e1f3e8}.rp .verdict.fail{border-color:#a12418;background:#fbe3df}.rp .verdict.review{border-color:#7a5200;background:#faefd0}.rp .small{font-size:8.6pt;color:#333}.rp .sig td{height:11mm}.rp tr{break-inside:avoid}.rp .sample{border:1.5px dashed #a12418;color:#a12418;padding:2mm 3mm;font-weight:600;margin:0 0 3mm;font-size:9.2pt}";
  function E(s){return esc(s==null?"":s)}
  function labelOf(fd,v){return typeof fd.l==="function"?fd.l(v):fd.l}
  function valuesOf(T){var v={};T.groups.forEach(function(g){g.f.forEach(function(fd){var e=document.getElementById(T.key+"_"+fd.id);if(!e)return;v[fd.id]=(fd.t==="t"||fd.t==="s")?e.value:n(e.value)})});return v}
  function setBlank(T){T.groups.forEach(function(g){g.f.forEach(function(fd){var e=document.getElementById(T.key+"_"+fd.id);if(!e)return;if(fd.t==="s")e.selectedIndex=0;else e.value=""})})}
  function setSample(T){T.groups.forEach(function(g){g.f.forEach(function(fd){var e=document.getElementById(T.key+"_"+fd.id);if(!e)return;e.value=(fd.v==null||(typeof fd.v==="number"&&!isFinite(fd.v)))?"":fd.v})})}
  function reportDoc(T,v,r,sample,date){
    var names=GNAMES[T.key]||{},h='<div class="rp">';
    if(sample)h+='<div class="sample">SAMPLE REPORT. The equipment and values are illustrative and are not taken from real data sheets or certificates. Replace them with project data before use.</div>';
    h+='<h1>'+E(T.title)+'</h1><p class="sub">Deadband project tools · oil and gas instrumentation and control</p>';
    h+='<table><tr><td class="k">Tag</td><td>'+E(v.tag||"–")+'</td></tr><tr><td class="k">Date</td><td>'+E(date)+'</td></tr><tr><td class="k">Prepared by</td><td>'+E(document.getElementById("rp_by").value||"–")+'</td></tr><tr><td class="k">Document no. / revision</td><td>'+E(document.getElementById("rp_doc").value||"–")+'</td></tr></table>';
    var vt={pass:"RESULT: ACCEPTABLE. All checks pass.",review:"RESULT: ACCEPTABLE SUBJECT TO REVIEW. "+r.review+" item"+(r.review>1?"s need":" needs")+" confirmation.",fail:"RESULT: NOT ACCEPTABLE. "+r.fails+" check"+(r.fails>1?"s":"")+" failed."}[r.verdict];
    h+='<div class="verdict '+r.verdict+'">'+E(vt)+'</div>';
    h+='<h2>Input data</h2><table>';
    T.groups.forEach(function(g){var rows=g.f.filter(function(fd){if(fd.id==="tag"||(fd.only&&fd.only!==v.svc))return false;var x=v[fd.id];return (fd.t==="s"||fd.t==="t")?(x!=null&&x!==""):H(x)});if(!rows.length)return;
      h+='<tr><th colspan="2">'+E(g.h)+'</th></tr>'+rows.map(function(fd){var val=v[fd.id];if(fd.t==="s"){var o=fd.o.filter(function(o){return String(o[0])===String(val)})[0];val=o?o[1]:val}else if(typeof val==="number")val=F(val,4);return '<tr><td class="k">'+E(labelOf(fd,v))+'</td><td class="m">'+E(val)+'</td></tr>'}).join("")});
    h+='</table>';
    if(r.kv.length)h+='<h2>Key results</h2><table>'+r.kv.map(function(k){return '<tr><td class="k">'+E(k[0])+'</td><td class="m">'+E(k[1])+'</td></tr>'}).join("")+'</table>';
    var gs=[];r.checks.forEach(function(c){if(gs.indexOf(c.g)<0)gs.push(c.g)});
    gs.forEach(function(g,i){h+='<h2>'+(i+1)+'. '+E(names[g]||GN[g]||g)+'</h2><table><tr><th style="width:24%">Check</th><th style="width:27%">Rule</th><th>Values</th><th style="width:14%">Margin</th><th style="width:10%">Result</th></tr>'+
      r.checks.filter(function(c){return c.g===g}).map(function(c){return '<tr><td>'+E(c.t)+'</td><td class="small">'+E(c.rule)+'</td><td class="m">'+E(c.v)+(c.n?'<div class="small" style="font-family:Arial,sans-serif;margin-top:1mm">'+E(c.n)+'</div>':'')+'</td><td class="m">'+E(c.m)+'</td><td><span class="tag '+c.s+'">'+({pass:"PASS",fail:"FAIL",review:"REVIEW",info:"INFO",na:"N/A"})[c.s]+'</span></td></tr>'}).join("")+'</table>'});
    h+='<h2>Basis</h2><p class="small">'+E(T.refs)+'</p>';
    h+='<h2>Approval</h2><table class="sig"><tr><th>Role</th><th>Name</th><th>Signature</th><th>Date</th></tr><tr><td>Prepared</td><td>'+E(document.getElementById("rp_by").value)+'</td><td></td><td></td></tr><tr><td>Checked</td><td></td><td></td><td></td></tr><tr><td>Approved</td><td></td><td></td><td></td></tr></table>';
    h+='<p class="small">This calculation supports design review. It does not replace the vendor data, certificates, the full text of the standards or the verification by a competent person. Use the editions named in the project specification.</p></div>';
    return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+E(T.title)+' '+E(v.tag||"")+'</title><style>'+REP_CSS+'</style></head><body>'+h+'</body></html>';
  }
  var LBL={pass:"PASS",fail:"FAIL",review:"REVIEW",info:"INFO",na:"N/A"};
  function buildTool(T){
    var box=document.getElementById("tp-"+T.key),k=T.key;
    var fieldHTML=function(fd){
      var id=k+"_"+fd.id,l=typeof fd.l==="function"?fd.l({}):fd.l,wide=fd.t==="t";
      if(fd.t==="s")return '<label class="f" data-only="'+(fd.only||"")+'" for="'+id+'"><span data-lf="'+fd.id+'">'+esc(l)+'</span><select id="'+id+'">'+fd.o.map(function(o){return '<option value="'+esc(o[0])+'"'+(String(o[0])===String(fd.v)?" selected":"")+'>'+esc(o[1])+'</option>'}).join("")+'</select></label>';
      return '<label class="f" data-only="'+(fd.only||"")+'" for="'+id+'"><span data-lf="'+fd.id+'">'+esc(l)+'</span><input id="'+id+'" type="'+(fd.t==="t"?"text":"number")+'"'+(fd.t==="t"?"":' step="any"')+' value="'+(fd.v==null||(typeof fd.v==="number"&&!isFinite(fd.v))?"":esc(fd.v))+'"></label>'};
    var lay=T.layout||"side",paras=T.concept.map(function(c){return c}),
      kvH='<div id="'+k+'_kv" class="stackg" style="margin-top:12px;gap:6px"></div>',
      chartH='<div id="'+k+'_chart" style="margin-top:10px"></div><p class="muted" style="font-size:.86rem;margin:10px 0 0">'+esc(T.note)+'</p>',
      cB='<div class="block"><h3>'+esc(T.ch)+'</h3><div class="stackg" style="margin-top:10px;font-size:.94rem">'+paras.map(function(c){return '<p style="margin:0">'+c+'</p>'}).join("")+'</div></div>',
      lB='<div class="block"><h3>'+esc(T.lh)+'</h3>'+chartH+kvH+'</div>',
      wide='<div class="block"><h3>'+esc(T.lh)+'</h3><div style="display:flex;flex-wrap:wrap;gap:24px;align-items:flex-start;margin-top:4px"><div style="flex:2 1 380px;min-width:0">'+chartH+'</div><div style="flex:1 1 240px;min-width:0">'+kvH+'</div></div></div>',
      top=wide+'<div class="block" style="margin-top:16px"><h3>'+esc(T.ch)+'</h3><div style="columns:2 300px;column-gap:32px;font-size:.94rem;margin-top:10px">'+paras.map(function(c){return '<p style="margin:0 0 10px;break-inside:avoid">'+c+'</p>'}).join("")+'</div></div>',
      fold=wide+'<details class="block" style="margin-top:16px"><summary style="cursor:pointer;font-weight:600">'+esc(T.ch)+'</summary><div class="stackg" style="margin-top:12px;font-size:.94rem;max-width:760px">'+paras.map(function(c){return '<p style="margin:0">'+c+'</p>'}).join("")+'</div></details>',
      lead=lay==="flip"?'<div class="two">'+lB+cB+'</div>':lay==="top"?top:lay==="fold"?fold:'<div class="two">'+cB+lB+'</div>';
    box.innerHTML='<h3 class="tt">'+esc(T.title)+'</h3><p class="intro">'+esc(T.intro)+'</p>'+lead+
      T.groups.map(function(g){return '<div class="block" style="margin-top:16px"><h3>'+esc(g.h)+'</h3><div class="row" style="margin-top:12px;flex-wrap:wrap;align-items:end">'+g.f.map(fieldHTML).join("")+'</div></div>'}).join("")+
      '<div class="block" style="margin-top:16px"><h3>Result</h3><div id="'+k+'_v" class="out" aria-live="polite" style="margin:12px 0"></div><div class="tablewrap"><table><thead><tr><th>Check</th><th>Rule</th><th>Values</th><th>Margin</th><th>Result</th></tr></thead><tbody id="'+k+'_rows"></tbody></table></div>'+
      '<div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:16px"><button type="button" class="btn" id="'+k+'_gen">Generate report</button><button type="button" class="btn ghost" id="'+k+'_prt" disabled>Print or save as PDF</button><button type="button" class="btn ghost" id="'+k+'_dl" disabled>Download report (.html)</button><button type="button" class="btn sm ghost" id="'+k+'_smp">Load sample values</button><button type="button" class="btn sm ghost" id="'+k+'_clr">Clear all fields</button></div>'+
      '<p class="src">'+esc(T.refs)+'</p></div>'+
      '<div class="block" id="'+k+'_repbox" style="margin-top:16px" hidden><h3>Report preview</h3><div id="'+k+'_sheet"></div></div>';
    var last=null,isSample=true,ifr=null,repOn=false;
    function run(){
      var v=valuesOf(T);
      T.groups.forEach(function(g){g.f.forEach(function(fd){if(typeof fd.l==="function"){var e=box.querySelector('[data-lf="'+fd.id+'"]');if(e)e.textContent=fd.l(v)}})});
      $$('[data-only]',box).forEach(function(e){e.hidden=!!e.dataset.only&&e.dataset.only!==v.svc});
      var r;try{r=T.run(v)}catch(e){r={miss:["valid numbers"]}}
      var V=document.getElementById(k+"_v"),R=document.getElementById(k+"_rows"),C=document.getElementById(k+"_chart"),KV=document.getElementById(k+"_kv");
      if(r.miss){last=null;R.innerHTML="";V.style.background="var(--surface-2)";V.innerHTML='<b>Enter the remaining values</b><span class="muted">Missing: '+esc(r.miss.join(", "))+'</span>';C.innerHTML="";KV.innerHTML="";document.getElementById(k+"_prt").disabled=document.getElementById(k+"_dl").disabled=true;return}
      last={v:v,r:r};
      var vt={pass:["var(--ok-soft)","var(--ok)","ACCEPTABLE",r.pass+" checks pass."],review:["var(--warn-soft)","var(--warn)","ACCEPTABLE SUBJECT TO REVIEW",r.pass+" pass, "+r.review+" to confirm."],fail:["var(--bad-soft)","var(--bad)","NOT ACCEPTABLE",r.fails+" failed, "+r.pass+" pass"+(r.review?", "+r.review+" to confirm":"")+"."]}[r.verdict];
      V.style.background=vt[0];V.innerHTML='<b style="color:'+vt[1]+';font-size:1.1rem">'+vt[2]+'</b><span>'+esc(vt[3])+'</span>';
      var names=GNAMES[k]||{},cur="",h="";
      r.checks.forEach(function(c){if(c.g!==cur){cur=c.g;h+='<tr><td colspan="5" style="background:var(--surface-2)"><b>'+esc(names[cur]||GN[cur]||cur)+'</b></td></tr>'}
        var cl=c.s==="pass"?"ok":c.s==="fail"?"bad":c.s==="review"?"warn":"";
        h+='<tr><td><b>'+esc(c.t)+'</b></td><td style="font-size:.84rem">'+esc(c.rule)+'</td><td class="mono" style="font-size:.84rem">'+esc(c.v)+(c.n?'<div class="muted" style="font-family:var(--font-body);margin-top:4px">'+esc(c.n)+'</div>':'')+'</td><td class="mono" style="font-size:.84rem;white-space:nowrap">'+esc(c.m)+'</td><td><span class="pill '+cl+'">'+LBL[c.s]+'</span></td></tr>'});
      R.innerHTML=h;
      C.innerHTML=T.chart?T.chart(r,v):"";
      KV.innerHTML=r.kv.map(function(x){return '<div style="display:flex;justify-content:space-between;gap:12px;font-size:.9rem"><span class="muted">'+esc(x[0])+'</span><span class="mono">'+esc(x[1])+'</span></div>'}).join("");
      document.getElementById(k+"_prt").disabled=document.getElementById(k+"_dl").disabled=false;
      if(repOn)draw();
    }
    function html(){var d=document.getElementById("rp_date").value||new Date().toISOString().slice(0,10);return reportDoc(T,last.v,last.r,isSample,d)}
    function draw(){
      if(!last)return;
      if(!ifr){ifr=document.createElement("iframe");ifr.title="Report preview";ifr.style.cssText="width:100%;min-height:600px;border:1px solid var(--line);border-radius:10px;background:#fff";document.getElementById(k+"_sheet").appendChild(ifr);
        ifr.addEventListener("load",function(){try{ifr.style.height=(ifr.contentDocument.documentElement.scrollHeight+20)+"px"}catch(e){}})}
      ifr.srcdoc=html();document.getElementById(k+"_repbox").hidden=false;
    }
    box.addEventListener("input",function(e){if(!e.target.closest(".block"))return;if(e.target.id&&e.target.id.indexOf(k+"_")===0){isSample=false}run()});
    box.addEventListener("change",function(e){if(e.target.id&&e.target.id.indexOf(k+"_")===0)isSample=false;run()});
    document.getElementById(k+"_gen").addEventListener("click",function(){run();if(!last)return;repOn=true;draw();document.getElementById(k+"_repbox").scrollIntoView({behavior:"smooth",block:"start"})});
    document.getElementById(k+"_prt").addEventListener("click",function(){if(!last)return;repOn=true;draw();setTimeout(function(){try{ifr.contentWindow.focus();ifr.contentWindow.print()}catch(e){window.print()}},500)});
    document.getElementById(k+"_dl").addEventListener("click",function(){if(!last)return;var b=new Blob([html()],{type:"text/html"}),a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=k+"-"+((last.v.tag||"report").replace(/[^\w\-]+/g,"_"))+".html";document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},500)});
    document.getElementById(k+"_smp").addEventListener("click",function(){setSample(T);isSample=true;run()});
    document.getElementById(k+"_clr").addEventListener("click",function(){setBlank(T);isSample=false;repOn=false;document.getElementById(k+"_repbox").hidden=true;run()});
    run();
  }

TOOLS.forEach(buildTool);
  window.__toolsReady=true;
})();
