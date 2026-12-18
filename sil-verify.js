/* ---------- SIL calculation and verification (IEC 61511-1 / IEC 61508-2, -6) ----------
   No default values: every figure comes from the SIF's own SIL study inputs. */
var SILV=(function(){
  var NEED={"1oo1":1,"1oo2":2,"2oo2":2,"2oo3":3,"1oo3":3},HFT={"1oo1":0,"1oo2":1,"2oo2":0,"2oo3":1,"1oo3":2};
  /* IEC 61508-2 route 1H, rows SFF <60 / 60-<90 / 90-<99 / >=99, columns HFT 0,1,2 */
  var TA=[[1,2,3],[2,3,4],[3,4,4],[3,4,4]],TB=[[0,1,2],[1,2,3],[2,3,4],[3,4,4]];
  function band(x,high){var t=high?[1e-5,1e-6,1e-7,1e-8]:[1e-1,1e-2,1e-3,1e-4],s=0;for(var i=0;i<4;i++)if(x<t[i])s=i+1;return s}
  /* g: {arch,b,bd (%),t1,t2 (years),mrt,mttr (hours),dev:[{type,s,dd,du (FIT),ptc (%),sc}]} */
  function group(g,high,route){
    var s=0,dd=0,du=0,dut=0,anyB=false;
    g.dev.forEach(function(d){
      s+=d.s*1e-9;dd+=d.dd*1e-9;du+=d.du*1e-9;dut+=d.du*1e-9*d.ptc/100;if(d.type==="B")anyB=true;
    });
    /* Route 1H: SFF of the subsystem (all devices in one channel); Type B if any element is Type B */
    var sff0=(s+dd+du)>0?(s+dd)/(s+dd+du):0,row=sff0<0.6?0:sff0<0.9?1:sff0<0.99?2:3,r1h=(anyB?TB:TA)[row][HFT[g.arch]];
    var dun=du-dut,D=du+dd,red=g.arch!=="1oo1",B=red?g.b/100:0,BD=red?g.bd/100:0;
    var T1=g.t1*8760,T2=(dun>0?g.t2:g.t1)*8760,M=g.mrt,R=g.mttr;
    function down(k){return D>0?(dut*(T1/k+M)+dun*(T2/k+M)+dd*R)/D:0}
    var tCE=down(2),tGE=down(3),tG2E=down(4);
    var lost=dut*(T1/2+M)+dun*(T2/2+M),ccfD=BD*dd*R+B*lost,ind=(1-BD)*dd+(1-B)*du,indU=(1-B)*du,v;
    if(!high){
      if(g.arch==="1oo1")v=D*tCE;
      else if(g.arch==="1oo2")v=2*ind*ind*tCE*tGE+ccfD;
      else if(g.arch==="2oo2")v=2*D*tCE;
      else if(g.arch==="2oo3")v=6*ind*ind*tCE*tGE+ccfD;
      else v=6*ind*ind*ind*tCE*tGE*tG2E+ccfD;
    }else{
      if(g.arch==="1oo1")v=du;
      else if(g.arch==="1oo2")v=2*ind*indU*tCE+B*du;
      else if(g.arch==="2oo2")v=2*du;
      else if(g.arch==="2oo3")v=6*ind*indU*tCE+B*du;
      else v=6*ind*ind*indU*tCE*tGE+B*du;
    }
    var h=HFT[g.arch],t6=h>=2?4:h===1?3:(high?1:2);
    return {v:v,sff:(s+dd+du)>0?(s+dd)/(s+dd+du):NaN,hft:h,arch:route==="1h"?r1h:t6,lamT:D*T2,t1ok:T1>=10*M};
  }
  function verify(st){
    var high=st.mode==="continuous"||st.demand>1,rs=st.groups.map(function(g){return group(g,high,st.route)});
    var tot=rs.reduce(function(a,r){return a+r.v},0),mSil=band(tot,high);
    var aSil=Math.min.apply(null,rs.map(function(r){return r.arch}));
    var sc=4,prior=false;st.groups.forEach(function(g){g.dev.forEach(function(d){if(d.sc==="prior")prior=true;else sc=Math.min(sc,+d.sc)})});
    var achieved=Math.min(mSil,aSil,sc),fails=[];
    if(mSil<st.sil)fails.push((high?"PFH":"PFDavg")+" is outside the SIL "+st.sil+" band");
    if(!(tot<=st.req))fails.push((high?"PFH":"PFDavg")+" does not meet the SRS target "+st.req);
    if(aSil<st.sil)fails.push("architectural constraint (hardware fault tolerance) not met");
    if(sc<st.sil)fails.push("systematic capability of at least one device is below SIL "+st.sil);
    return {high:high,rs:rs,tot:tot,mSil:mSil,aSil:aSil,sc:sc,prior:prior,achieved:achieved,fails:fails};
  }
  return {group:group,verify:verify,band:band,NEED:NEED,HFT:HFT};
})();
if(typeof module!=="undefined")module.exports=SILV;

if(typeof document!=="undefined")(function(){
  var host=document.getElementById("silVerify");if(!host)return;
  var ASSUME=[
    "Failure rates are constant over the mission time, and their source is credible, traceable, documented and relevant to this operating environment.",
    "The failure data and its confidence level satisfy the requirements of IEC 61511-1 11.4.9 (or IEC 61508-2 7.4.4 for Route 1H) for the route selected above.",
    "Proof tests follow a written procedure at the stated interval, all channels of a group are tested at that time, and the stated coverage is justified. Tested items are as good as new after test or repair.",
    "Repairs are completed within the stated MRT and MTTR, and compensating measures apply whenever the SIF is bypassed, under test or degraded.",
    "Diagnostic-detected dangerous failures are acted on: the process is made or kept safe until repair. For high demand or continuous mode this action is fast enough for the credit taken.",
    "β and βD have been evaluated for this installation and this voting arrangement (IEC 61508-6, Annex D).",
    "The groups entered are in series, cover every element needed to perform the SIF, and the SIF is independent of the initiating cause and of other protection layers credited in LOPA.",
    "Loss of power or air takes the SIF to its safe state. Where it does not, the utility has been entered as a group."];
  var seq=0;
  function num(id,label,ph){return '<label class="f" for="'+id+'">'+label+'<input type="number" min="0" step="any" id="'+id+'" data-k="'+ph+'"></label>'}
  function txt(k,label){var id="sv"+(++seq);return '<label class="f" for="'+id+'">'+label+'<input type="text" id="'+id+'" data-k="'+k+'"></label>'}
  function pick(k,label,opts){var id="sv"+(++seq);return '<label class="f" for="'+id+'">'+label+'<select id="'+id+'" data-k="'+k+'"><option value="">Select</option>'+opts.map(function(o){return '<option value="'+o[0]+'">'+o[1]+'</option>'}).join("")+'</select></label>'}
  function n(k,label){return num("sv"+(++seq),label,k)}
  var BOX='style="border:1px solid var(--line); border-radius:12px; padding:12px; display:grid; gap:10px"';
  function device(){return '<div data-dev '+BOX+'><div class="row">'+txt("name","Device (tag, make, model)")+txt("src","Data source / certificate no.")+
    pick("type","Element type",[["A","Type A"],["B","Type B"]])+pick("sc","Systematic capability",[["1","SC 1"],["2","SC 2"],["3","SC 3"],["4","SC 4"],["prior","Prior use (61511-1 11.5.3)"]])+
    n("s","λS safe (FIT)")+n("dd","λDD (FIT)")+n("du","λDU (FIT)")+n("ptc","Proof test coverage (%)")+
    '</div><button type="button" class="btn ghost sm" data-act="deldev" style="justify-self:start">Remove device</button></div>'}
  function group(){return '<div data-group '+BOX+'><div class="row">'+txt("gname","Subsystem")+
    pick("arch","Voting",["1oo1","1oo2","2oo2","2oo3","1oo3"].map(function(a){return [a,a]}))+
    n("b","β (%)")+n("bd","βD (%)")+n("t1","Proof test interval T1 (years)")+n("t2","Mission time T2 (years)")+n("mrt","MRT (hours)")+n("mttr","MTTR (hours)")+
    '</div><div class="label">Devices in ONE channel</div><div data-devs class="stackg">'+device()+'</div>'+
    '<div style="display:flex; gap:8px; flex-wrap:wrap"><button type="button" class="btn ghost sm" data-act="adddev">Add device in channel</button><button type="button" class="btn ghost sm" data-act="delgroup">Remove group</button></div></div>'}

  host.innerHTML='<style>#silVerify .stackg,#silVerify [data-group],#silVerify [data-dev]{grid-template-columns:minmax(0,1fr)}#silVerify label>span{min-width:0}</style><h3>SIL calculation and verification</h3>'+
    '<p class="muted" style="font-size:.9rem; margin:4px 0 14px">For one SIF, using the data of its SIL study. Nothing is pre-filled and nothing is assumed: the result appears only when every required entry is made. Redundant channels in a group are taken as identical.</p>'+
    '<div class="stackg"><h4>1. SIF and target, from the SRS and LOPA</h4><div class="row" id="svHead">'+
      txt("tag","SIF tag")+txt("ref","SRS / LOPA reference")+pick("sil","Target SIL",[["1","SIL 1"],["2","SIL 2"],["3","SIL 3"]])+
      pick("mode","Type of function",[["demand","Demand mode"],["continuous","Continuous mode"]])+n("demand","Demand rate (per year)")+n("req","Required PFDavg or PFH (max)")+
      pick("route","Architectural constraint route",[["t6","IEC 61511-1 11.4.5 to 11.4.9 (Table 6, minimum HFT)"],["1h","IEC 61508-2 Route 1H (SFF and HFT)"]])+
    '</div><p class="muted" style="font-size:.85rem">Demand mode with up to 1 demand per year is low demand (PFDavg). Above 1 per year, or continuous mode, uses PFH per hour.</p>'+
    '<h4>2. Subsystems and failure data</h4><div id="svGroups" class="stackg">'+group()+group()+group()+'</div>'+
    '<button type="button" class="btn ghost sm" id="svAdd" style="justify-self:start">Add subsystem group</button>'+
    '<h4>3. SIL study assumptions (confirm each)</h4><div class="stackg" id="svAss">'+ASSUME.map(function(a,i){return '<label for="svC'+i+'" style="display:flex; gap:10px; font-size:.9rem"><input type="checkbox" id="svC'+i+'"><span>'+a+'</span></label>'}).join("")+'</div>'+
    '<button type="button" class="btn" id="svRun" style="justify-self:start">Calculate and verify</button>'+
    '<div id="svOut" aria-live="polite"></div></div>';
  /* label the three starting groups */
  ["Sensor","Logic solver","Final element"].forEach(function(t,i){$$("[data-k=gname]",host)[i].value=t});

  var out=$("#svOut");
  function stale(){out.innerHTML=""}
  host.addEventListener("input",stale);host.addEventListener("change",stale);
  host.addEventListener("click",function(e){
    var b=e.target.closest("button");if(!b)return;var a=b.dataset.act,g=b.closest("[data-group]");
    if(b.id==="svAdd"){$("#svGroups").insertAdjacentHTML("beforeend",group());stale()}
    else if(a==="adddev"){$("[data-devs]",g).insertAdjacentHTML("beforeend",device());stale()}
    else if(a==="deldev"){if($$("[data-dev]",g).length>1)b.closest("[data-dev]").remove();stale()}
    else if(a==="delgroup"){if($$("[data-group]",host).length>1)g.remove();stale()}
    else if(b.id==="svRun")run();
  });

  function read(){
    var err=[];
    function el(box,k){return $('[data-k="'+k+'"]',box)}
    function str(box,k,where){var v=el(box,k).value.trim();if(!v)err.push(where+": "+label(el(box,k)));return v}
    function val(box,k,where,min,max){var e=el(box,k),v=e.value===""?NaN:+e.value;if(!isFinite(v)||v<min||v>max)err.push(where+": "+label(e));return v}
    function label(e){return e.parentNode.firstChild.textContent}
    var H=$("#svHead"),st={tag:str(H,"tag","SIF"),ref:str(H,"ref","SIF"),sil:+str(H,"sil","SIF"),mode:str(H,"mode","SIF"),route:str(H,"route","SIF"),req:val(H,"req","SIF",1e-12,1),groups:[]};
    st.demand=st.mode==="continuous"?0:val(H,"demand","SIF",0,1e9);
    $$("[data-group]",host).forEach(function(box,i){
      var head=box.firstElementChild,w=el(head,"gname").value.trim()||"Group "+(i+1),g={name:str(head,"gname",w),arch:str(head,"arch",w),dev:[]};
      g.t1=val(head,"t1",w,0.001,100);g.mrt=val(head,"mrt",w,0,1e5);g.mttr=val(head,"mttr",w,0,1e5);
      if(g.arch&&g.arch!=="1oo1"){g.b=val(head,"b",w,0.0001,100);g.bd=val(head,"bd",w,0,100)}
      $$("[data-dev]",box).forEach(function(d,j){
        var dw=w+" device "+(j+1);
        g.dev.push({name:str(d,"name",dw),src:str(d,"src",dw),type:str(d,"type",dw),sc:str(d,"sc",dw),s:val(d,"s",dw,0,1e9),dd:val(d,"dd",dw,0,1e9),du:val(d,"du",dw,0,1e9),ptc:val(d,"ptc",dw,0,100)});
      });
      if(g.dev.some(function(d){return d.du>0&&d.ptc<100}))g.t2=val(head,"t2",w,g.t1||0,100);
      st.groups.push(g);
    });
    return {st:st,err:err};
  }

  function run(){
    var r=read();
    if(r.err.length){out.innerHTML='<div class="out"><span class="pill warn">Not calculated</span><div>Missing or out of range:</div><ul class="dots">'+r.err.map(function(x){return "<li>"+esc(x)+"</li>"}).join("")+'</ul></div>';return}
    var st=r.st,v=SILV.verify(st),open=ASSUME.length-$$("#svAss input:checked").length,m=v.high?"PFH (per hour)":"PFDavg";
    if(open)v.fails.push(open+" study assumption(s) not confirmed");
    var ok=!v.fails.length,warn=[];
    v.rs.forEach(function(x,i){var w=st.groups[i].name;
      if(x.lamT>0.1)warn.push(w+": λD × time is above 0.1, so the simplified equations lose accuracy. Use a Markov or fault tree model.");
      if(!x.t1ok)warn.push(w+": proof test interval is less than 10 × MRT, outside the usual assumption of the equations.");});
    if(v.prior)warn.push("At least one device relies on prior use. Attach the IEC 61511-1 11.5.3 justification; the systematic capability result does not cover it.");
    var rows=v.rs.map(function(x,i){var g=st.groups[i];return '<tr><td>'+esc(g.name)+'</td><td class="tagc">'+g.arch+'</td><td class="tagc">'+sci(x.v)+'</td><td>'+(v.tot>0?(x.v/v.tot*100).toFixed(0):0)+'%</td><td>'+(isFinite(x.sff)?(x.sff*100).toFixed(1)+"%":"–")+'</td><td>'+x.hft+'</td><td>'+(x.arch?"SIL "+x.arch:"Not allowed")+'</td></tr>'}).join("");
    function chk(n,res,need,pass){return '<tr><td>'+n+'</td><td class="tagc">'+res+'</td><td>'+need+'</td><td><span class="pill '+(pass?"ok":"bad")+'">'+(pass?"Pass":"Fail")+'</span></td></tr>'}
    var mName=v.high?"PFH":"PFDavg",S=function(s){return s?"SIL "+s:"No SIL"};
    out.innerHTML='<div class="out"><div class="label">'+esc(st.tag)+' · '+esc(st.ref)+' · '+(v.high?"High demand or continuous":"Low demand")+'</div>'+
      '<div class="label">Calculated '+m+'</div><div class="big">'+sci(v.tot)+'</div>'+(v.high?'':'<div>RRF ≈ '+(v.tot>0?Math.round(1/v.tot).toLocaleString():"∞")+'</div>')+
      '<div><span class="pill '+(ok?"ok":"bad")+'">'+(ok?"SIL "+st.sil+" verified"+(v.prior?", subject to prior-use justification":""):"SIL "+st.sil+" NOT verified")+'</span></div>'+
      (ok?'':'<ul class="dots">'+v.fails.map(function(x){return "<li>"+esc(x)+"</li>"}).join("")+'</ul>')+'</div>'+
      '<div class="tablewrap" style="margin-top:12px"><table><thead><tr><th>Check</th><th>Result</th><th>Required</th><th></th></tr></thead><tbody>'+
      chk("Random hardware failures",sci(v.tot)+" ("+S(v.mSil)+" band)","≤ "+sci(st.req)+" and SIL "+st.sil+" band",v.mSil>=st.sil&&v.tot<=st.req)+
      chk("Architectural constraint",S(v.aSil),"SIL "+st.sil+(st.route==="1h"?" (61508-2 Route 1H)":" (61511-1 Table 6)"),v.aSil>=st.sil)+
      chk("Systematic capability",(v.sc<4||!v.prior?"SC "+v.sc:"")+(v.prior?" prior use":""),"SC "+st.sil+" or prior use",v.sc>=st.sil)+
      '</tbody></table></div>'+
      '<div class="tablewrap" style="margin-top:12px"><table><thead><tr><th>Subsystem</th><th>Voting</th><th>'+mName+'</th><th>Share</th><th>SFF</th><th>HFT</th><th>Architecture allows</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
      (warn.length?'<ul class="dots" style="margin-top:12px">'+warn.map(function(x){return "<li>"+esc(x)+"</li>"}).join("")+'</ul>':'');
  }
})();
