/* ---------- Project tools: calculation engines (pure functions) ----------
   Sources:
   - Control valve: IEC 60534-2-1 / ISA-75.01 equations and constants as printed in the Fisher Control Valve Handbook catalogue 12, section 2.
   - Thermowell: ASME PTC 19.3 TW worked example (Strouhal frequency, frequency limit, in-line resonance velocity, fatigue limit, pressure).
   - Flow: ISO 5167 mass flow equation, root-sum-square uncertainty propagation, ISO 5167-2 limits of use.
   - SIF: IEC 61508-6 PFDavg formulas (tCE, tGE, beta, betaD), IEC 61508-2 route 1H table, IEC 61508-1 SIL bands.
   - Cable: IEC 60228 maximum resistance at 20 °C. Enclosure: natural convection Q = k A dT, k = 5.5 W/m2K sheet steel (Rittal).
   - FISCO: FieldComm intrinsically safe systems guide, IEC 60079-27 limits as quoted there.
   - Sour: ISO 15156-2 clause 7.1.2 (pH2S 0.3 kPa / 0.05 psi). */
(function(root){
  function has(x){return typeof x==="number"&&isFinite(x)}
  function f(x,d){if(!has(x))return "–";d=d==null?2:d;var a=Math.abs(x);if(a!==0&&(a<1e-3||a>=1e7)){return x.toExponential(2).replace("e+","e")}var s=x.toFixed(d);if(s.indexOf(".")>-1)s=s.replace(/0+$/,"").replace(/\.$/,"");return s}
  function sg(x,d){return (x>=0?"+":"−")+f(Math.abs(x),d)}
  function chk(C,g,t,rule,v,m,s,n){C.push({g:g,t:t,rule:rule,v:v,m:m||"",s:s,n:n||""})}
  function out(C,kv,extra){var fails=0,rev=0,pass=0;C.forEach(function(c){if(c.s==="fail")fails++;else if(c.s==="review")rev++;else if(c.s==="pass")pass++});
    var o={checks:C,kv:kv||[],fails:fails,review:rev,pass:pass,verdict:fails?"fail":(rev?"review":"pass")};for(var k in extra)o[k]=extra[k];return o}
  function miss(v,list){var m=[];list.forEach(function(k){if(!has(v[k[0]]))m.push(k[1])});return m}

  /* ================= 1. CONTROL VALVE ================= */
  var CVK={SI:{N1:0.865,N2:0.00214,N5:0.00241,N8:94.8,Tk:273.15,Pu:"bar a",Fu:"m³/h",Mu:"kg/h",Lu:"mm",Tu:"°C",Au:"cm²",Ff:"N"},
           US:{N1:1,N2:890,N5:1000,N8:19.3,Tk:459.67,Pu:"psia",Fu:"gpm",Mu:"lb/h",Lu:"in",Tu:"°F",Au:"in²",Ff:"lbf"}};
  function valveGeom(v){
    var d=v.d,D1=has(v.D1)?v.D1:d,D2=has(v.D2)?v.D2:d,red=(D1!==d||D2!==d);
    var K1=red?0.5*Math.pow(1-d*d/(D1*D1),2):0,K2=red?Math.pow(1-d*d/(D2*D2),2):0,KB1=red?1-Math.pow(d/D1,4):0,KB2=red?1-Math.pow(d/D2,4):0;
    return {d:d,D1:D1,D2:D2,red:red,K1:K1,K2:K2,KB1:KB1,KB2:KB2,sK:K1+K2+KB1-KB2,sK1:K1+KB1};
  }
  function valveCase(v,i){
    var q=v["q"+i],p1=v["p1"+i],p2=v["p2"+i],T=v["t"+i];
    if(!(has(q)&&has(p1)&&has(p2)))return null;
    var K=CVK[v.u],G=valveGeom(v),dP=p1-p2,FL=v.fl,r={i:i,q:q,p1:p1,p2:p2,dP:dP,G:G},Cv,Fp=1,it;
    if(dP<=0){r.err="P1 must be higher than P2";return r}
    function fp(c){return G.red?1/Math.sqrt(1+(G.sK/K.N2)*Math.pow(c/(G.d*G.d),2)):1}
    if(v.svc==="liquid"){
      var pv=v["pv"+i]||0,FF=has(v.pc)&&v.pc>0?0.96-0.28*Math.sqrt(Math.max(0,pv)/v.pc):0.96;
      r.FF=FF;
      var dPm0=FL*FL*(p1-FF*pv);Cv=q/K.N1*Math.sqrt(v.gf/Math.min(dP,dPm0));
      var dPm=dPm0,FLP=FL;
      for(it=0;it<80;it++){
        Fp=fp(Cv);
        FLP=G.red?1/Math.sqrt((G.sK1/K.N2)*Math.pow(Cv/(G.d*G.d),2)+1/(FL*FL)):FL;
        dPm=G.red?Math.pow(FLP/Fp,2)*(p1-FF*pv):FL*FL*(p1-FF*pv);
        var n=q/(K.N1*Fp)*Math.sqrt(v.gf/Math.min(dP,dPm));
        if(Math.abs(n-Cv)<1e-9*Math.max(1,Cv)){Cv=n;break}Cv=n;
      }
      r.cv=Cv;r.fp=Fp;r.dPmax=dPm;r.choked=dP>=dPm;r.flash=p2<pv;r.pv=pv;r.FLP=FLP;
    }else{
      var Tk=T+K.Tk,w=q;
      if(v.basis==="std"){w=v.u==="SI"?q*v.M/23.645:q*v.M/379.5}
      else if(v.basis==="norm"){w=q*v.M/22.414}
      r.w=w;r.T1=Tk;
      var Fk=v.k/1.4,x=dP/p1,xTP=v.xt,Y;
      Cv=w/(K.N8*p1*0.667)*Math.sqrt(Tk*v.Z/(Math.min(x,Fk*v.xt)*v.M));
      for(it=0;it<80;it++){
        Fp=fp(Cv);
        xTP=G.red?(v.xt/(Fp*Fp))/(1+v.xt*G.sK1/K.N5*Math.pow(Cv/(G.d*G.d),2)):v.xt;
        var xs=Math.min(x,Fk*xTP);Y=1-xs/(3*Fk*xTP);
        var n2=w/(K.N8*Fp*p1*Y)*Math.sqrt(Tk*v.Z/(xs*v.M));
        if(Math.abs(n2-Cv)<1e-9*Math.max(1,Cv)){Cv=n2;break}Cv=n2;
      }
      r.cv=Cv;r.fp=Fp;r.Y=Y;r.x=x;r.xmax=Fk*xTP;r.choked=x>=Fk*xTP;r.xTP=xTP;r.Fk=Fk;
    }
    r.pct=has(v.cvr)&&v.cvr>0?Cv/v.cvr*100:NaN;
    return r;
  }
  function valve(v){
    var C=[],K=CVK[v.u],kv=[],m=miss(v,[["d","valve size"],["cvr","rated Cv"],["fl","FL"]]);
    if(v.svc==="liquid"){if(!has(v.gf))m.push("specific gravity")}
    else{["xt","k","M","Z"].forEach(function(k){if(!has(v[k]))m.push({xt:"xT",k:"k (Cp/Cv)",M:"molecular weight",Z:"Z"}[k])})}
    var cases=[1,2,3].map(function(i){return valveCase(v,i)}).filter(Boolean);
    if(!cases.length)m.push("at least one flow case (flow, P1, P2"+(v.svc==="gas"?", T":"")+")");
    if(m.length)return {miss:m};
    cases.forEach(function(r){
      var nm="Case "+r.i+(v["n"+r.i]?" ("+v["n"+r.i]+")":"");
      if(r.err){chk(C,"A",nm,"P1 > P2","P1 "+f(r.p1)+" ≤ P2 "+f(r.p2),"","fail");return}
      chk(C,"A",nm+": required Cv","Cv required ≤ rated Cv of the valve",f(r.cv,1)+" vs "+f(v.cvr,1)+" ("+f(r.pct,0)+" % of rated)",sg(v.cvr-r.cv,1),r.cv<=v.cvr?"pass":"fail","Convert the rated-Cv percentage to travel with the vendor's flow characteristic for this trim.");
      if(r.G.red)chk(C,"A",nm+": piping geometry factor Fp","Fp = [1 + ΣK/N2 (Cv/d²)²]^-1/2","Fp "+f(r.fp,3)+" · ΣK "+f(r.G.sK,3),"","info","Fp is below 1 because reducers add loss. The calculation iterates Cv and Fp.");
      if(v.svc==="liquid"){
        chk(C,"B",nm+": choked flow","ΔP < ΔPmax = (FLP/Fp)² (P1 − FF Pv)",f(r.dP,2)+" "+K.Pu+" vs ΔPmax "+f(r.dPmax,2)+" "+K.Pu,sg(r.dPmax-r.dP,2),r.choked?"review":"pass",r.choked?"Flow is choked. Sizing used ΔPmax. The liquid will cavitate or flash, so check trim, materials and noise with the vendor.":"");
        if(r.flash)chk(C,"B",nm+": flashing","P2 ≥ Pv (no flashing)",f(r.p2,2)+" vs Pv "+f(r.pv,2)+" "+K.Pu,"","review","P2 is below the vapour pressure, so the liquid flashes downstream. Check erosion and downstream line size.");
      }else{
        chk(C,"B",nm+": critical gas flow","x = ΔP/P1 < Fk·xTP",f(r.x,3)+" vs "+f(r.xmax,3),sg(r.xmax-r.x,3),r.choked?"review":"pass",r.choked?"Critical flow. Sizing used x = Fk·xTP (Y = 0.667). Flow no longer depends on P2. Check noise (IEC 60534-8-3) and velocity with the vendor.":"Y = "+f(r.Y,3)+", Fk = "+f(r.Fk,3));
      }
    });
    chk(C,"C","Flow regime","Equations valid for fully turbulent flow","not checked","","info","For viscous liquids check the valve Reynolds number and apply the Reynolds factor FR (IEC 60534-2-1) or use the vendor sizing tool.");
    if(has(v.sdp)&&has(v.sa)&&has(v.avail)){
      var req=v.sdp*v.sa*(v.u==="SI"?10:1)+(v.seat||0)+(v.fric||0);
      chk(C,"D","Actuator thrust","Available thrust ≥ ΔP × unbalanced area + seat load + friction",f(v.avail,0)+" vs "+f(req,0)+" "+K.Ff,sg(v.avail-req,0)+" ("+f((v.avail/req-1)*100,0)+" %)",v.avail>=req?"pass":"fail","Use the unbalanced area, seat load and friction from the valve datasheet. Apply the safety factor your project specification requires.");
    }
    cases.forEach(function(r){if(!r.err){kv.push(["Case "+r.i+" required Cv",f(r.cv,1)]);kv.push(["Case "+r.i+" % of rated",f(r.pct,0)+" %"])}});
    return out(C,kv,{cases:cases,K:K});
  }

  function valveCurve(v,i){
    var K=CVK[v.u],G=valveGeom(v),cv=v.cvr,p1=v["p1"+i],pts=[],op=null,r=valveCase(v,i);
    function fp(c){return G.red?1/Math.sqrt(1+(G.sK/K.N2)*Math.pow(c/(G.d*G.d),2)):1}
    var Fp=fp(cv),n=60,k;
    if(v.svc==="liquid"){
      var pv=v["pv"+i]||0,FF=has(v.pc)&&v.pc>0?0.96-0.28*Math.sqrt(Math.max(0,pv)/v.pc):0.96,FLP=G.red?1/Math.sqrt((G.sK1/K.N2)*Math.pow(cv/(G.d*G.d),2)+1/(v.fl*v.fl)):v.fl;
      var dPm=G.red?Math.pow(FLP/Fp,2)*(p1-FF*pv):v.fl*v.fl*(p1-FF*pv),xmax=p1;
      for(k=0;k<=n;k++){var dP=xmax*k/n;pts.push([dP,K.N1*Fp*cv*Math.sqrt(Math.min(dP,dPm)/v.gf)])}
      if(r&&!r.err)op=[r.dP,r.q];
      return {pts:pts,op:op,lim:dPm,xl:"ΔP across the valve ("+K.Pu+")",yl:"Flow ("+K.Fu+")",kind:"liquid"};
    }
    var Fk=v.k/1.4,xTP=G.red?(v.xt/(Fp*Fp))/(1+v.xt*G.sK1/K.N5*Math.pow(cv/(G.d*G.d),2)):v.xt,Tk=(v["t"+i]||0)+K.Tk;
    for(k=0;k<=n;k++){var x=1.3*Fk*xTP*k/n,xs=Math.min(x,Fk*xTP),Y=1-xs/(3*Fk*xTP);pts.push([x,K.N8*Fp*cv*p1*Y*Math.sqrt(xs*v.M/(Tk*v.Z))])}
    if(r&&!r.err)op=[r.x,r.w];
    return {pts:pts,op:op,lim:Fk*xTP,xl:"x = ΔP / P1",yl:"Mass flow ("+K.Mu+")",kind:"gas"};
  }

  /* ================= 2. THERMOWELL (ASME PTC 19.3 TW review) ================= */
  function thermowell(v){
    var C=[],m=miss(v,[["V","process velocity"],["rho","fluid density"],["mu","viscosity"],["B","tip diameter B"],["fnc","natural frequency fnc"]]);
    if(m.length)return {miss:m};
    var Bm=v.B/1000,Re=v.rho*v.V*Bm/(v.mu/1000),Ns=has(v.ns)?v.ns:(Re>5e5?0.22:NaN);
    var kv=[["Reynolds number",f(Re,0)]];
    if(!has(Ns)){chk(C,"A","Strouhal number","Ns = 0.22 for Re > 5×10⁵; below that read Ns from the standard","Re "+f(Re,0),"","review","Enter the Strouhal number from the standard's figure for this Reynolds number.");return out(C,kv,{Re:Re})}
    var fs=Ns*v.V/Bm,r=fs/v.fnc,Vlim=0.4*v.fnc*Bm/Ns,VIR=v.fnc*Bm/(2*Ns);
    chk(C,"A","Strouhal frequency","fs = Ns × V / B","Re "+f(Re,0)+" · Ns "+f(Ns,2)+" · fs "+f(fs,1)+" Hz","","info",has(v.ns)?"Ns entered by the user.":"Re > 5×10⁵, so Ns = 0.22.");
    chk(C,"A","Frequency limit","fs ≤ 0.4 × fnc (most stringent limit, Re > 10⁵)",f(fs,1)+" Hz vs "+f(0.4*v.fnc,1)+" Hz (fs/fnc = "+f(r,3)+")",sg(0.4*v.fnc-fs,1)+" Hz",Re<=1e5?"review":(fs<=0.4*v.fnc?"pass":"fail"),Re<=1e5?"Re ≤ 10⁵: the frequency limits differ. Confirm against the standard.":"The limit velocity for this thermowell is "+f(Vlim,1)+" m/s.");
    chk(C,"A","In-line resonance velocity","V < V_IR = fnc × B / (2 Ns)",f(v.V,1)+" m/s vs "+f(VIR,1)+" m/s",sg(VIR-v.V,1)+" m/s",v.V<VIR?"pass":"review",v.V<VIR?"At V_IR the in-line frequency 2fs reaches fnc. Check the cyclic stress at V_IR if the process can reach it.":"Process velocity reaches the in-line resonance velocity. Check the cyclic stress condition.");
    if(has(v.sf)&&has(v.et)&&has(v.eref)){
      var FT=v.et/v.eref,FE=has(v.fe)?v.fe:1,lim=v.sf*FT*FE;
      chk(C,"B","Fatigue limit","Allowable = Sf × FT × FE, FT = E(T) / E(ref)",f(v.sf,1)+" × "+f(FT,4)+" × "+f(FE,2)+" = "+f(lim,2)+" MPa","","info");
      if(has(v.dyn))chk(C,"B","Dynamic stress","Combined cyclic stress ≤ allowable fatigue limit",f(v.dyn,2)+" MPa vs "+f(lim,2)+" MPa",sg(lim-v.dyn,2)+" MPa",v.dyn<=lim?"pass":"fail","Take the cyclic stress from the vendor's ASME PTC 19.3 TW report for the design velocity.");
      else chk(C,"B","Dynamic stress","Combined cyclic stress ≤ allowable fatigue limit","not entered","","review","Enter the combined cyclic stress from the vendor report.");
    }
    if(has(v.pc)&&has(v.pt)&&has(v.pop)){
      var pr=Math.min(v.pc,v.pt);
      chk(C,"C","Pressure rating","Operating pressure ≤ lesser of shank (Pc) and tip (Pt) rating",f(v.pop,2)+" MPa vs "+f(pr,2)+" MPa",sg(pr-v.pop,2)+" MPa",v.pop<=pr?"pass":"fail");
    }
    kv.push(["fs",f(fs,1)+" Hz"],["fs / fnc",f(r,3)],["Max velocity (0.4 fnc)",f(Vlim,1)+" m/s"],["In-line resonance velocity",f(VIR,1)+" m/s"]);
    return out(C,kv,{Re:Re,Ns:Ns,fs:fs,Vlim:Vlim,VIR:VIR,r:r});
  }

  /* ================= 3. DP FLOW + UNCERTAINTY ================= */
  function flow(v){
    var C=[],m=miss(v,[["D","pipe diameter D"],["d","bore d"],["C","discharge coefficient C"],["eps","expansibility ε"],["dp","differential pressure"],["rho","density"]]);
    if(m.length)return {miss:m};
    var beta=v.d/v.D,b4=Math.pow(beta,4),dpPa=v.dp*100,d=v.d/1000;
    var qm=v.C/Math.sqrt(1-b4)*v.eps*Math.PI/4*d*d*Math.sqrt(2*dpPa*v.rho),qh=qm*3600;
    var kv=[["β = d/D",f(beta,4)],["Mass flow",f(qh,1)+" kg/h"],["Volume flow at flowing conditions",f(qh/v.rho,2)+" m³/h"]];
    chk(C,"A","Diameter ratio β","0.10 ≤ β ≤ 0.75 (ISO 5167-2)",f(beta,3),"",beta>=0.1&&beta<=0.75?"pass":"fail");
    chk(C,"A","Bore d","d ≥ 12.5 mm (ISO 5167-2)",f(v.d,2)+" mm","",v.d>=12.5?"pass":"fail");
    chk(C,"A","Pipe diameter D","50 mm ≤ D ≤ 1000 mm (ISO 5167-2)",f(v.D,1)+" mm","",v.D>=50&&v.D<=1000?"pass":"fail");
    if(has(v.mu)){var Re=4*qm/(Math.PI*(v.D/1000)*(v.mu/1000));kv.push(["Pipe Reynolds number",f(Re,0)]);chk(C,"A","Pipe Reynolds number","ReD ≥ 5 000 (scope limit); the minimum for the tap type and β is in ISO 5167-2",f(Re,0),"",Re>=5000?"pass":"fail","Check the tap-specific ReD limit in the standard for your β.")}
    var u={C:v.uC||0,e:v.uE||0,D:v.uD||0,d:v.ud||0,dp:0,rho:v.uRho||0};
    if(has(v.span)&&has(v.acc))u.dp=v.acc*v.span/v.dp;
    var terms=[["Discharge coefficient C",u.C],["Expansibility ε",u.e],["Pipe diameter D",2*b4/(1-b4)*u.D],["Bore d",2/(1-b4)*u.d],["Differential pressure",0.5*u.dp],["Density",0.5*u.rho]];
    var ss=0;terms.forEach(function(t){ss+=t[1]*t[1]});var U=Math.sqrt(ss);
    terms.forEach(function(t){t.push(ss>0?t[1]*t[1]/ss*100:0)});
    kv.push(["Flow uncertainty",f(U,2)+" %"]);
    chk(C,"B","Flow uncertainty","u(qm) = √[ uC² + uε² + (2β⁴/(1−β⁴) uD)² + (2/(1−β⁴) ud)² + ¼ u(Δp)² + ¼ u(ρ)² ]",f(U,2)+" % ("+f(qh*U/100,1)+" kg/h)","",has(v.target)?(U<=v.target?"pass":"fail"):"info",has(v.target)?"Target "+f(v.target,2)+" %.":"Enter a target uncertainty to get a pass or fail.");
    chk(C,"B","Differential pressure term","u(Δp) = accuracy × span / Δp",f(u.dp,2)+" % at "+f(v.dp,1)+" mbar","","info","A transmitter span much larger than the operating Δp inflates this term. Consider a smaller span or multiple transmitters.");
    return out(C,kv,{qm:qh,beta:beta,terms:terms,U:U});
  }

  /* ================= 4/6. SIF verification engine ================= */
  var HFT={"1oo1":0,"1oo2":1,"2oo2":0,"2oo3":1};
  var SILA=[[1,2,3],[2,3,4],[3,4,4],[3,4,4]],SILB=[[0,1,2],[1,2,3],[2,3,4],[3,4,4]];
  function sil(p){return p>=1e-1?0:p>=1e-2?1:p>=1e-3?2:p>=1e-4?3:4}
  function subsys(s){
    var du=s.du*1e-9,dd=s.dd*1e-9,ls=s.s*1e-9,B=s.b/100,BD=has(s.bd)?s.bd/100:0,M=has(s.mttr)?s.mttr:0;
    var T=s.ti*8760,ptc=has(s.ptc)?s.ptc/100:1;
    if(ptc<1)T=ptc*T+(1-ptc)*(has(s.lt)?s.lt:s.ti)*8760;
    var D=du+dd,tCE=D>0?(du/D)*(T/2+M)+(dd/D)*M:0,tGE=D>0?(du/D)*(T/3+M)+(dd/D)*M:0;
    var ind=Math.pow((1-BD)*dd+(1-B)*du,2),ccf=BD*dd*M+B*du*(T/2+M),pfd;
    if(s.arch==="1oo1")pfd=D*tCE;else if(s.arch==="1oo2")pfd=2*ind*tCE*tGE+ccf;else if(s.arch==="2oo2")pfd=2*D*tCE;else pfd=6*ind*tCE*tGE+ccf;
    var sff=(ls+dd+du)>0?(ls+dd)/(ls+dd+du):NaN,str;
    if(s.arch==="1oo1")str=ls;else if(s.arch==="1oo2")str=2*ls;else if(s.arch==="2oo2")str=2*ls*ls*M;else str=6*ls*ls*M;
    var h=HFT[s.arch],row=sff<0.6?0:sff<0.9?1:sff<0.99?2:3,maxsil=(s.type==="B"?SILB:SILA)[row][h];
    return {pfd:pfd,sff:sff,hft:h,maxsil:maxsil,str:str,strY:str*8760,T:T,ptc:ptc};
  }
  function sif(v){
    var C=[],names=["Sensor","Logic solver","Final element"],tot=0,rs=[],m=[];
    for(var i=1;i<=3;i++){
      var s={arch:v["a"+i],type:v["ty"+i],du:v["du"+i],dd:v["dd"+i],s:v["s"+i],b:v["b"+i],bd:v["bd"+i],ti:v["ti"+i],mttr:v["mttr"+i],ptc:v["ptc"+i],lt:v["lt"+i]};
      if(!(has(s.du)&&has(s.dd)&&has(s.s)&&has(s.b)&&has(s.ti)))m.push(names[i-1]+" data");
      if(!m.length)rs.push(subsys(s));
    }
    if(m.length)return {miss:m};
    rs.forEach(function(r,i){tot+=r.pfd});
    var band=sil(tot),tgt=v.target,minArch=Math.min.apply(null,rs.map(function(r){return r.maxsil}));
    var kv=[["Total PFDavg",f(tot,6)],["RRF",tot>0?f(1/tot,0):"∞"],["SIL band","SIL "+band],["Spurious trip rate",f(rs.reduce(function(a,r){return a+r.strY},0),4)+" /year"]];
    rs.forEach(function(r,i){
      var nm=names[i];
      chk(C,"A",nm+": PFDavg","IEC 61508-6 "+v["a"+(i+1)]+" formula (tCE, tGE, β, βD)",f(r.pfd,6)+" ("+f(tot>0?r.pfd/tot*100:0,0)+" % of total)","","info",r.ptc<1?"Imperfect proof test: equivalent interval T = PTC·TI + (1−PTC)·LT = "+f(r.T/8760,2)+" years.":"");
      chk(C,"B",nm+": architectural constraint","Route 1H: SFF "+f(r.sff*100,1)+" %, HFT "+r.hft+", type "+v["ty"+(i+1)],"max SIL "+(r.maxsil||"not allowed"),"",has(tgt)?(r.maxsil>=tgt?"pass":"fail"):"info","");
      chk(C,"C",nm+": spurious trip rate",(v["a"+(i+1)]==="1oo1"?"λS":v["a"+(i+1)]==="1oo2"?"2 λS":v["a"+(i+1)]==="2oo2"?"2 λS² MTTR":"6 λS² MTTR"),f(r.strY,5)+" /year · MTTFspurious "+(r.strY>0?f(1/r.strY,1)+" years":"∞"),"","info","First-order approximation for the voting architecture.");
      if(r.ptc<1&&v["a"+(i+1)]!=="1oo1")chk(C,"A",nm+": imperfect proof test","Redundant architecture with PTC < 100 %","equivalent interval method","","review","For redundant channels the equivalent-interval treatment is an approximation. Confirm with the vendor's SIL report or a Markov model.");
    });
    chk(C,"A","Total PFDavg","Σ PFDavg of sensor, logic solver and final element (IEC 61511 low demand)",f(tot,6)+" → SIL "+band,"",has(tgt)?(band>=tgt?"pass":"fail"):"info",has(tgt)?"Target SIL "+tgt+".":"Enter a target SIL to get a pass or fail.");
    if(has(tgt))chk(C,"B","Architecture for the whole function","Lowest max SIL of the subsystems ≥ target",minArch+" vs "+tgt,"",minArch>=tgt?"pass":"fail","Route 1H table from IEC 61508-2. IEC 61511-1 has its own rules for field devices (prior use), so confirm the route accepted on the project.");
    return out(C,kv,{rs:rs,tot:tot,band:band,names:names});
  }
  function fgvote(v){
    var rows=["1oo1","1oo2","2oo2","2oo3"].map(function(a){
      var r=subsys({arch:a,type:v.ty,du:v.du,dd:v.dd,s:v.s,b:v.b,bd:v.bd,ti:v.ti,mttr:v.mttr,ptc:v.ptc,lt:v.lt});r.arch=a;return r});
    return rows;
  }
  function fg(v){
    var m=miss(v,[["du","λDU"],["dd","λDD"],["s","λS"],["b","β"],["ti","test interval"]]);if(m.length)return {miss:m};
    var C=[],rows=fgvote(v),sel=rows.filter(function(r){return r.arch===v.arch})[0],tgt=v.target;
    var kv=[["Selected voting",v.arch],["Detector group PFDavg",f(sel.pfd,6)],["SIL band","SIL "+sil(sel.pfd)],["Spurious trip rate",f(sel.strY,5)+" /year"]];
    rows.forEach(function(r){chk(C,"A","Voting "+r.arch,"IEC 61508-6 formula for the detector group","PFDavg "+f(r.pfd,6)+" · SIL "+sil(r.pfd)+" · STR "+f(r.strY,5)+" /year","",r.arch===v.arch&&has(tgt)?(sil(r.pfd)>=tgt?"pass":"fail"):"info",r.arch===v.arch?"Selected voting.":"")});
    chk(C,"B","Architectural constraint (selected)","Route 1H: SFF "+f(sel.sff*100,1)+" %, HFT "+sel.hft+", type "+v.ty,"max SIL "+(sel.maxsil||"not allowed"),"",has(tgt)?(sel.maxsil>=tgt?"pass":"fail"):"info","");
    chk(C,"C","Scope","Detector group only","coverage, detector placement and final elements are outside this check","","info","Gas and flame detector placement is set by the area coverage study. Add the logic solver and final elements in the SIF verification tool.");
    return out(C,kv,{rows:rows,sel:sel});
  }

  /* ================= 7. CABLE, POWER, HEAT ================= */
  var R20={"0.5":36.0,"0.75":24.5,"1":18.1,"1.5":12.1,"2.5":7.41,"4":4.61,"6":3.08,"10":1.83,"16":1.15};
  function cable(v){
    var C=[],kv=[],any=false;
    if(has(v.vs)&&has(v.I)&&has(v.len)&&(has(v.r20)||R20[v.cs])){
      any=true;
      var r20=has(v.r20)?v.r20:R20[v.cs],al=has(v.alpha)?v.alpha:0.00393,T=has(v.tc)?v.tc:20,rt=r20*(1+al*(T-20)),vd=v.I*2*v.len*rt/1000,vl=v.vs-vd;
      kv.push(["Conductor resistance at "+f(T,0)+" °C",f(rt,3)+" Ω/km"],["Voltage drop (go and return)",f(vd,3)+" V"],["Voltage at load",f(vl,2)+" V"]);
      chk(C,"A","Feeder voltage drop","Vdrop = I × 2 × L × R(T);  R(T) = R20 [1 + α (T − 20)]",f(v.I,3)+" A × 2 × "+f(v.len,0)+" m × "+f(rt,3)+" Ω/km = "+f(vd,3)+" V","","info","R20 from "+(has(v.r20)?"the cable datasheet":"IEC 60228, maximum value at 20 °C")+". α = "+f(al,5)+" per K (copper).");
      if(has(v.vmin))chk(C,"A","Voltage at the load","Vsource − Vdrop ≥ Vmin of the load",f(vl,2)+" V vs "+f(v.vmin,2)+" V",sg(vl-v.vmin,2)+" V",vl>=v.vmin?"pass":"fail");
      else chk(C,"A","Voltage at the load","Vsource − Vdrop ≥ Vmin of the load","Vmin not entered","","review");
    }
    var P=0,g=0;
    for(var i=1;i<=4;i++){if(has(v["lw"+i])&&has(v["ln"+i]))P+=v["lw"+i]*v["ln"+i];if(has(v["hw"+i]))g+=v["hw"+i]}
    if(P>0&&has(v.eta)){
      any=true;var eta=v.eta/100,spare=has(v.spare)?v.spare/100:0,req=P*(1+spare),loss=P/eta-P;
      kv.push(["Connected load",f(P,1)+" W"],["PSU rating needed",f(req,1)+" W"],["PSU loss at this load",f(loss,1)+" W"]);
      chk(C,"B","Power supply sizing","Rated output ≥ Σ load × (1 + spare)",f(req,1)+" W required"+(has(v.psu)?" vs "+f(v.psu,0)+" W installed":""),has(v.psu)?sg(v.psu-req,1)+" W":"",has(v.psu)?(v.psu>=req?"pass":"fail"):"info",v.red==="yes"?"1+1 redundancy: each supply must carry the full load alone.":"Single supply.");
      chk(C,"B","PSU heat loss","Ploss = Pout (1/η − 1)",f(loss,1)+" W at η = "+f(v.eta,0)+" %","","info");
      g+=loss;
    }
    if(has(v.area)&&has(v.k)&&has(v.tmax)&&has(v.tamb)){
      any=true;var cap=v.k*v.area*(v.tmax-v.tamb),dT=g/(v.k*v.area),ti=v.tamb+dT;
      kv.push(["Heat to remove",f(g,1)+" W"],["Natural dissipation to Tmax",f(cap,1)+" W"],["Internal temperature",f(ti,1)+" °C"]);
      chk(C,"C","Enclosure temperature","Qs = k × A × ΔT;  ΔT = Pv / (k A)",f(g,1)+" W → ΔT "+f(dT,1)+" K → "+f(ti,1)+" °C vs Tmax "+f(v.tmax,0)+" °C",sg(v.tmax-ti,1)+" K",ti<=v.tmax?"pass":"fail",ti<=v.tmax?"":"Additional cooling needed: "+f(g-cap,0)+" W at Tamb "+f(v.tamb,0)+" °C.");
      chk(C,"C","Heat balance","Extra cooling = Pv − k A (Tmax − Tamb)",(g>cap?f(g-cap,1)+" W of extra cooling":"none needed, "+f(cap-g,1)+" W of natural margin"),"","info","k = 5.5 W/m²K for painted sheet steel. A is the effective surface area from IEC 60890 or the enclosure datasheet. Natural convection works only when the ambient is below the internal temperature.");
    }
    if(!any)return {miss:["feeder data, load list or enclosure data"]};
    return out(C,kv,{P:P,g:g});
  }

  /* ================= 8. FISCO segment ================= */
  function fisco(v){
    var m=miss(v,[["uo","supply Uo"],["io","supply Io"],["po","supply Po"],["ui","device Ui (lowest)"],["ii","device Ii (lowest)"],["pi","device Pi (lowest)"],["n","device count"],["rc","cable R'"],["lc","cable L'"],["cc","cable C'"],["trunk","trunk length"],["spur","longest spur"]]);
    if(m.length)return {miss:m};
    var C=[],kv=[],ttl=v.trunk,spl=v.splice||0;
    chk(C,"A","Supply voltage Uo","14 V ≤ Uo ≤ 17.5 V",f(v.uo,2)+" V","",v.uo>=14&&v.uo<=17.5?"pass":"fail");
    chk(C,"A","Supply current Io","Io ≤ 380 mA, and within the IEC 60079-11 limit for the gas group at this Uo",f(v.io,0)+" mA","",v.io<=380?"review":"fail","380 mA is only the upper limit. The permitted Io at a given Uo is lower and depends on the gas group (IEC 60079-27, Table 1 for rectangular supplies). Confirm it on the supply certificate.");
    chk(C,"A","Supply power Po","Po ≤ 5.32 W (Ex ia and ib)",f(v.po,3)+" W","",v.po<=5.32?"pass":"fail");
    chk(C,"A","Uo ≤ Ui, every device","Ui(lowest) ≥ Uo",f(v.ui,2)+" V vs "+f(v.uo,2)+" V","",v.ui>=v.uo?"pass":"fail","FISCO devices are certified for group IIC with Ui ≥ 17.5 V, Ii ≥ 380 mA and Pi ≥ 5.32 W (IEC 60079-27). A device with lower values can still be accepted by the entity comparison here, but it is not a FISCO device.");
    chk(C,"A","Io ≤ Ii, every device","Ii(lowest) ≥ Io",f(v.ii,0)+" mA vs "+f(v.io,0)+" mA","",v.ii>=v.io?"pass":"fail");
    chk(C,"A","Po ≤ Pi, every device","Pi(lowest) ≥ Po",f(v.pi,3)+" W vs "+f(v.po,3)+" W","",v.pi>=v.po?"pass":"fail");
    if(has(v.ci)&&has(v.li)){
      chk(C,"B","Device Ci","Ci ≤ 5 nF",f(v.ci,2)+" nF","",v.ci<=5?"pass":"fail");
      chk(C,"B","Device Li","Li ≤ 10 µH",f(v.li,2)+" µH","",v.li<=10?"pass":"fail");
    }else chk(C,"B","Device Ci and Li","Ci ≤ 5 nF, Li ≤ 10 µH","not entered","","review","Enter the highest Ci and Li of any device.");
    chk(C,"B","Cable loop resistance R'","15 to 150 Ω/km",f(v.rc,1)+" Ω/km","",v.rc>=15&&v.rc<=150?"pass":"fail");
    chk(C,"B","Cable loop inductance L'","0.4 to 1 mH/km",f(v.lc,2)+" mH/km","",v.lc>=0.4&&v.lc<=1?"pass":"fail");
    chk(C,"B","Cable capacitance C'","80 to 200 nF/km",f(v.cc,0)+" nF/km","",v.cc>=80&&v.cc<=200?"pass":"fail","The guide notes this lower limit may change to 45 nF/km. Check the edition of IEC 60079-27 on your project.");
    var iib=v.grp==="IIB",tl=has(v.tlim)?v.tlim:(iib?1900:1000),sl=has(v.slim)?v.slim:30;
    chk(C,"C","Trunk length","Trunk ≤ "+f(tl,0)+" m",f(ttl,0)+" m","",ttl<=tl?"pass":"fail","The FieldComm guide gives 1 900 m for IIB and 1 000 m for IIC, both limited by the fieldbus specification. The limit used is the override you entered, otherwise the value for the gas group selected ("+(iib?"IIB":"IIC")+").");
    chk(C,"C","Spur length","Spur ≤ "+f(sl,0)+" m",f(v.spur,0)+" m","",v.spur<=sl?"pass":"fail","The guide lists 30 m and notes a possible change to 60 m. The value used here is the one you set above, 30 m by default.");
    chk(C,"C","Device count","≤ 32 field devices per segment",f(v.n,0),"",v.n<=32?"pass":"fail");
    if(has(v.isum)){
      chk(C,"D","Segment current","Σ device current ≤ supply Io",f(v.isum,0)+" mA vs "+f(v.io,0)+" mA",sg(v.io-v.isum,0)+" mA",v.isum<=v.io?"pass":"fail");
      if(has(v.vsup)&&has(v.vdev)){
        var rtot=v.rc*(ttl+(v.spur||0)+spl)/1000,vd=v.isum/1000*rtot,vl=v.vsup-vd;
        kv.push(["Cable loop resistance",f(rtot,1)+" Ω"],["Voltage at the last device",f(vl,2)+" V"]);
        chk(C,"D","Voltage at the last device","Vsupply − I × R(cable) ≥ Vmin of the device",f(v.vsup,2)+" − "+f(v.isum,0)+" mA × "+f(rtot,1)+" Ω = "+f(vl,2)+" V vs "+f(v.vdev,2)+" V",sg(vl-v.vdev,2)+" V",vl>=v.vdev?"pass":"fail","Worst case: all devices at the far end. Use the supply voltage under full load and the device minimum from its datasheet.");
      }
    }
    chk(C,"E","Termination","Terminator 90 to 102 Ω and 0.8 to 1.2 µF at each end",has(v.tr)&&has(v.tcp)?f(v.tr,0)+" Ω · "+f(v.tcp,2)+" µF":"not entered","",has(v.tr)&&has(v.tcp)?(v.tr>=90&&v.tr<=102&&v.tcp>=0.8&&v.tcp<=1.2?"pass":"fail"):"review","These are the FieldComm guide values. IEC 60079-27 itself requires a resistor of at least 90 Ω in series with a capacitor of at most 2.2 µF, including tolerances.");
    return out(C,kv,{});
  }

  /* ================= 9. SOUR service screening ================= */
  function sour(v){
    var m=miss(v,[["p","total pressure"],["y","H2S content"]]);if(m.length)return {miss:m};
    var pk=v.pu==="bar"?v.p*100:v.pu==="psi"?v.p*6.894757:v.p,frac=v.yu==="ppm"?v.y*1e-6:v.yu==="mol"?v.y/100:v.y;
    var pH=pk*frac,psi=pH/6.894757,C=[];
    var kv=[["Total pressure",f(pk,1)+" kPa abs"],["H₂S partial pressure",f(pH,4)+" kPa ("+f(psi,5)+" psi)"],["Threshold",f(0.3,1)+" kPa (0.05 psi)"]];
    chk(C,"A","H₂S partial pressure","pH₂S = P(total, absolute) × mole fraction H₂S",f(pH,4)+" kPa vs 0.3 kPa","",pH>=0.3?"review":"pass",pH>=0.3?"pH₂S ≥ 0.3 kPa (0.05 psi): SSC-resistant materials shall be selected per ISO 15156 (ISO 15156-2, 7.1.2). The SSC region (1 to 3) and the material limits depend on pH and pH₂S, so take them from the figure and tables in the standard.":"pH₂S < 0.3 kPa is SSC region 0: normally no precautions are required for the selection of steels (ISO 15156-2, 7.2.1.3). Other cracking and corrosion mechanisms still apply.");
    chk(C,"A","Basis","Use the gas phase at the operating pressure","","","info","For a liquid system use the H₂S content of the gas phase in equilibrium at the operating pressure and temperature, as the process data sheet states it.");
    var yth=0.3/pk;kv.push(["H₂S content at the threshold",f(yth*1e6,1)+" ppm (mol)"]);
    return out(C,kv,{pk:pk,pH:pH,frac:frac,yth:yth});
  }

  var API={valveCurve:valveCurve,valve:valve,thermowell:thermowell,flow:flow,sif:sif,fg:fg,cable:cable,fisco:fisco,sour:sour,subsys:subsys,sil:sil,R20:R20,f:f,sg:sg,has:has,CVK:CVK};
  if(typeof module!=="undefined"&&module.exports)module.exports=API;else root.DBT=API;
})(typeof window!=="undefined"?window:this);
