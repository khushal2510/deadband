/* ---------- Ex i loop calculator: page wiring ---------- */
(function(){
  var X=window.ExLoop,box=$("#lpBox");if(!X||!box)return;
  var GN=X.GN,devs=[],repOn=false,ifr=null,last=null,isSample=false;
  makeTabs($("#exTabs"),function(k){$$("[data-sp]",$('[data-topic="ex"]')).forEach(function(p){p.hidden=p.dataset.sp!==k})});

  function g(id){return $("#"+id)}
  function n(id){var v=parseFloat(g(id).value);return isFinite(v)?v:NaN}
  function setv(id,v){g(id).value=(v==null||(typeof v==="number"&&!isFinite(v)))?"":v}
  var TXT=["Proj","Doc","Rev","Tag","Svc","By","Area"];

  /* ----- devices ----- */
  function fld(i,k,label,type,v,w){return '<label class="f">'+label+'<input data-k="'+k+'" data-i="'+i+'" type="'+type+'"'+(type==="number"?' step="any"':'')+' value="'+(v==null||(typeof v==="number"&&!isFinite(v))?"":esc(v))+'"'+(w?' style="'+w+'"':'')+'></label>'}
  function sel(i,k,label,opts,v){return '<label class="f">'+label+'<select data-k="'+k+'" data-i="'+i+'">'+opts.map(function(o){return '<option value="'+o[0]+'"'+(String(o[0])===String(v)?" selected":"")+'>'+o[1]+'</option>'}).join("")+'</select></label>'}
  function drawDevs(){
    g("lpDevs").innerHTML=devs.map(function(d,i){
      var simple=d.kind==="simple";
      return '<div class="lp-dev" style="border:1px solid var(--line); border-radius:12px; padding:12px; display:grid; gap:10px">'+
        '<div style="display:flex; justify-content:space-between; align-items:center; gap:10px"><b>Device '+(i+1)+'</b>'+(devs.length>1?'<button type="button" class="btn sm ghost" data-rm="'+i+'">Remove</button>':'')+'</div>'+
        '<div class="row">'+fld(i,"tag","Tag","text",d.tag)+fld(i,"name","Description","text",d.name)+
        sel(i,"kind","Type",[["active","Certified apparatus"],["simple","Simple apparatus"]],d.kind)+
        (simple?'':sel(i,"lvl","Protection",[["ia","Ex ia"],["ib","Ex ib"],["ic","Ex ic"]],d.lvl)+sel(i,"grp","Gas group",[[1,"IIA"],[2,"IIB"],[3,"IIC"]],d.grp))+
        sel(i,"t","Temperature class",["T1","T2","T3","T4","T5","T6"].map(function(x){return [x,x+" ("+({T1:450,T2:300,T3:200,T4:135,T5:100,T6:85})[x]+" °C)"]}),d.t)+'</div>'+
        '<div class="row">'+(simple?'':fld(i,"ui","Ui (V)","number",d.ui)+fld(i,"ii","Ii (mA)","number",d.ii)+fld(i,"pi","Pi (W)","number",d.pi))+
        fld(i,"ci","Ci (nF)","number",d.ci)+fld(i,"li","Li (µH)","number",d.li)+
        (simple?'':fld(i,"ta","Max ambient on certificate (°C)","number",d.ta))+fld(i,"vmin","Vmin or drop (V)","number",d.vmin)+'</div>'+
        (simple?'<p class="note" style="margin:0">Simple apparatus has no Ui, Ii or Pi. Enter its assessed temperature class (IEC 60079-11, 5.6 and 5.7) and any Ci and Li it has.</p>':'')+
      '</div>'}).join("");
  }
  function newDev(){return {tag:"",name:"",kind:"active",lvl:"ia",grp:3,t:"T4",ta:NaN,ui:NaN,ii:NaN,pi:NaN,ci:NaN,li:NaN,vmin:NaN}}
  function readDevs(){
    $$(".lp-dev",g("lpDevs")).forEach(function(c,i){
      $$("[data-k]",c).forEach(function(e){var k=e.dataset.k,v=e.value;
        devs[i][k]=(k==="tag"||k==="name"||k==="kind"||k==="lvl"||k==="t")?v:(k==="grp"?+v:(parseFloat(v)))});
    });
  }

  /* ----- state ----- */
  function gasOf(){
    var v=g("lpGas").value;
    if(v==="other")return {name:g("lpOName").value||"Other gas",grp:+g("lpOGrp").value,ait:n("lpOAit")};
    var p=v.split("|");return {name:p[0],grp:+p[1],ait:+p[2]};
  }
  function state(){
    readDevs();
    return {meta:{proj:g("lpProj").value,doc:g("lpDoc").value,rev:g("lpRev").value,tag:g("lpTag").value,svc:g("lpSvc").value,by:g("lpBy").value,date:g("lpDate").value,area:g("lpArea").value},
      zone:+g("lpZone").value,gas:gasOf(),ta:n("lpTa"),margin:n("lpMargin")||0,
      src:{name:g("lpAName").value,cert:g("lpACert").value,lvl:g("lpALvl").value,lin:g("lpALin").value,uo:n("lpUo"),io:n("lpIo"),po:n("lpPo"),co:n("lpCo"),lo:n("lpLo"),cog:+g("lpCoG").value,lr:n("lpLR"),um:n("lpUm"),vsafe:n("lpVsafe"),mode:g("lpMode").value,rend:n("lpRend"),vwork:n("lpVwork"),vfld:n("lpVfld")},
      devs:devs.map(function(d){return Object.assign({},d)}),
      cab:{spec:g("lpSpec").value,mode:g("lpCabMode").value,len:n("lpLen"),cc:n("lpCc"),lc:n("lpLc"),lr:n("lpLRc"),rc:n("lpRc")},
      bud:{on:g("lpBud").checked,vsmin:n("lpVsmin"),vsmax:n("lpVsmax"),imax:n("lpImax"),rload:n("lpRload"),hart:g("lpHart").checked}};
  }
  function load(s){
    TXT.forEach(function(k){var m={Proj:"proj",Doc:"doc",Rev:"rev",Tag:"tag",Svc:"svc",By:"by",Area:"area"}[k];setv("lp"+k,s.meta[m])});
    setv("lpDate",s.meta.date||new Date().toISOString().slice(0,10));
    setv("lpZone",s.zone);
    var key=s.gas?s.gas.name+"|"+s.gas.grp+"|"+s.gas.ait:"";var has=$$("#lpGas option").some(function(o){return o.value===key});
    if(has){setv("lpGas",key)}else{setv("lpGas","other");setv("lpOName",s.gas.name);setv("lpOGrp",s.gas.grp);setv("lpOAit",s.gas.ait)}
    setv("lpTa",s.ta);setv("lpMargin",s.margin);
    var a=s.src;setv("lpAName",a.name);setv("lpACert",a.cert);setv("lpALvl",a.lvl);setv("lpALin",a.lin);setv("lpUo",a.uo);setv("lpIo",a.io);setv("lpPo",a.po);setv("lpCo",a.co);setv("lpLo",a.lo);setv("lpCoG",a.cog);setv("lpLR",a.lr);setv("lpUm",a.um);setv("lpVsafe",a.vsafe);setv("lpMode",a.mode);setv("lpRend",a.rend);setv("lpVwork",a.vwork);setv("lpVfld",a.vfld);
    var c=s.cab;setv("lpSpec",c.spec);setv("lpCabMode",c.mode);setv("lpLen",c.len);setv("lpCc",c.cc);setv("lpLc",c.lc);setv("lpLRc",c.lr);setv("lpRc",c.rc);
    var b=s.bud;g("lpBud").checked=b.on;setv("lpVsmin",b.vsmin);setv("lpVsmax",b.vsmax);setv("lpImax",b.imax);setv("lpRload",b.rload);g("lpHart").checked=b.hart;
    devs=s.devs.map(function(d){return Object.assign(newDev(),d)});drawDevs();run();
  }
  function blank(){
    var e={meta:{proj:"",doc:"",rev:"",tag:"",svc:"",by:"",date:"",area:""},zone:1,gas:{name:"Ethylene",grp:2,ait:425},ta:NaN,margin:0,
      src:{name:"",cert:"",lvl:"ia",lin:"linear",uo:NaN,io:NaN,po:NaN,co:NaN,lo:NaN,cog:3,lr:NaN,um:NaN,vsafe:NaN,mode:"zener",rend:NaN,vwork:NaN,vfld:NaN},
      devs:[newDev()],cab:{spec:"",mode:"datasheet",len:NaN,cc:NaN,lc:NaN,lr:NaN,rc:NaN},bud:{on:true,vsmin:NaN,vsmax:NaN,imax:20,rload:NaN,hart:false}};
    load(e);
  }

  /* ----- run ----- */
  var GROUPS={A:"Area, protection level and temperature",B:"Entity parameters",C:"Capacitance, inductance and cable length",D:"Associated apparatus ratings",E:"Loop voltage"};
  var LBL={pass:"PASS",fail:"FAIL",review:"REVIEW",info:"INFO",na:"N/A"};
  function missing(s){
    var m=[],a=s.src,c=s.cab;
    [["Uo",a.uo],["Io",a.io],["Po",a.po],["Co",a.co],["Lo",a.lo]].forEach(function(r){if(!isFinite(r[1]))m.push(r[0])});
    if(!isFinite(c.len))m.push("cable length");
    if(c.mode==="datasheet"){if(!isFinite(c.cc))m.push("Cc");if(!isFinite(c.lc))m.push("Lc");if(!isFinite(c.lr))m.push("Lc/Rc")}
    if(!isFinite(s.ta))m.push("max ambient");
    if(!isFinite(s.gas.ait))m.push("AIT");
    if(a.mode==="zener"&&s.bud.on){if(!isFinite(a.rend))m.push("barrier resistance");if(!isFinite(s.bud.rload))m.push("load resistor");if(!isFinite(s.bud.vsmin))m.push("supply minimum");if(!isFinite(s.bud.imax))m.push("loop current")}
    if(a.mode==="iso"&&s.bud.on){if(!isFinite(a.vfld))m.push("isolator field voltage");if(!isFinite(s.bud.imax))m.push("loop current")}
    return m;
  }
  function run(){
    var mode=g("lpMode").value,cm=g("lpCabMode").value;
    $$("[data-m]",box).forEach(function(e){e.hidden=e.dataset.m!==mode});
    g("lpOther").hidden=g("lpGas").value!=="other";
    g("lpBudBox").style.display=g("lpBud").checked?"":"none";
    var D=X.DEF;
    if(cm==="default"){setv("lpCc",D.cc);setv("lpLc",D.lc);setv("lpLRc",D.lr)}
    ["lpCc","lpLc","lpLRc"].forEach(function(id){g(id).disabled=cm==="default"});
    var s=state(),mi=missing(s),V=g("lpVerdict"),R=g("lpRows");
    if(mi.length){
      last=null;R.innerHTML="";V.style.background="var(--surface-2)";
      V.innerHTML='<b>Enter the remaining values</b><span class="muted">Missing: '+esc(mi.join(", "))+'</span>';
      g("lpPrint").disabled=g("lpDl").disabled=true;if(repOn)g("lpRepBox").hidden=true;return;
    }
    var r=X.calc(s);last={s:s,r:r};
    var vt={pass:["var(--ok-soft)","var(--ok)","ACCEPTABLE","All "+r.pass+" checks pass."],review:["var(--warn-soft)","var(--warn)","ACCEPTABLE SUBJECT TO REVIEW",r.pass+" pass, "+r.review+" to confirm."],fail:["var(--bad-soft)","var(--bad)","NOT ACCEPTABLE",r.fails+" failed, "+r.pass+" pass"+(r.review?", "+r.review+" to confirm":"")+"."]}[r.verdict];
    V.style.background=vt[0];
    var c=r.calc,extra=isFinite(c.Lmax)?" Maximum cable length "+Math.max(0,Math.round(c.Lmax))+" m.":"";
    V.innerHTML='<b style="color:'+vt[1]+'; font-size:1.1rem">'+vt[2]+'</b><span>'+esc(vt[3]+extra)+'</span>';
    var h="",cur="";
    r.checks.forEach(function(x){
      if(x.g!==cur){cur=x.g;h+='<tr><td colspan="5" style="background:var(--surface-2)"><b>'+GROUPS[cur]+'</b></td></tr>'}
      var cls=x.s==="pass"?"ok":(x.s==="fail"?"bad":(x.s==="review"?"warn":""));
      h+='<tr><td><b>'+esc(x.t)+'</b></td><td style="font-size:.84rem">'+esc(x.rule)+'</td><td class="mono" style="font-size:.84rem">'+esc(x.v)+(x.n?'<div class="muted" style="font-family:var(--font-body); margin-top:4px">'+esc(x.n)+'</div>':'')+'</td><td class="mono" style="font-size:.84rem; white-space:nowrap">'+esc(x.m)+'</td><td><span class="pill '+cls+'">'+LBL[x.s]+'</span></td></tr>';
    });
    R.innerHTML=h;
    g("lpPrint").disabled=g("lpDl").disabled=false;
    if(repOn)draw();
  }

  /* ----- report ----- */
  function draw(){
    if(!last)return;
    var s=last.s,html=X.doc(s,last.r,{sample:isSample});
    if(!ifr){ifr=document.createElement("iframe");ifr.title="Report preview";ifr.style.cssText="width:100%;min-height:600px;border:1px solid var(--line);border-radius:10px;background:#fff";g("lpSheet").appendChild(ifr);
      ifr.addEventListener("load",function(){try{ifr.style.height=(ifr.contentDocument.documentElement.scrollHeight+20)+"px"}catch(e){}})}
    ifr.srcdoc=html;g("lpRepBox").hidden=false;
  }
  g("lpGen").addEventListener("click",function(){run();if(!last)return;repOn=true;draw();g("lpRepBox").scrollIntoView({behavior:"smooth",block:"start"})});
  g("lpPrint").addEventListener("click",function(){
    if(!last)return;repOn=true;draw();
    setTimeout(function(){try{ifr.contentWindow.focus();ifr.contentWindow.print()}catch(e){window.print()}},500);
  });
  g("lpDl").addEventListener("click",function(){
    if(!last)return;
    var html=X.doc(last.s,last.r,{}),b=new Blob([html],{type:"text/html"}),a=document.createElement("a");
    a.href=URL.createObjectURL(b);a.download="IS-loop-"+((last.s.meta.tag||"report").replace(/[^\w\-]+/g,"_"))+".html";document.body.appendChild(a);a.click();
    setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},500);
  });

  /* ----- events ----- */
  box.addEventListener("input",function(e){if(e.target.closest("#lpDevs")||e.target.closest("[id^=lp]"))run()});
  box.addEventListener("change",function(e){
    if(e.target.dataset&&e.target.dataset.k==="kind"){readDevs();drawDevs()}
    run();
  });
  g("lpDevs").addEventListener("click",function(e){var b=e.target.closest("[data-rm]");if(!b)return;readDevs();devs.splice(+b.dataset.rm,1);drawDevs();run()});
  g("lpAdd").addEventListener("click",function(){readDevs();if(devs.length>=6)return;devs.push(newDev());drawDevs();run()});
  g("lpSample").addEventListener("click",function(){var s=JSON.parse(JSON.stringify(X.SAMPLE),function(k,v){return v===null?NaN:v});s.meta.date=new Date().toISOString().slice(0,10);load(s);isSample=true;if(repOn)draw()});
  g("lpClear").addEventListener("click",function(){blank();isSample=false;repOn=false;g("lpRepBox").hidden=true});
  /* sample flag follows the sample values until the user edits a field */
  box.addEventListener("input",function(){isSample=false},true);

  var s0=JSON.parse(JSON.stringify(X.SAMPLE),function(k,v){return v===null?NaN:v});s0.meta.date=new Date().toISOString().slice(0,10);load(s0);isSample=true;
})();
