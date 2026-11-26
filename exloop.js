/* ---------- Ex i loop calculator + report ----------
   Rules implemented (all from the sources named in the report):
   - Entity concept: Uo<=Ui, Io<=Ii, Po<=Pi for every apparatus in the loop (IEC 60079-11 / -14 / -25).
   - Co >= sum(Ci) + Cc*length, Lo >= sum(Li) + Lc*length, using the Co/Lo of the gas group.
   - 1 % rule: if sum(Ci) > 1 % of Co AND sum(Li) > 1 % of Lo, Co and Lo are halved (linear source only).
   - If sum(Li) <= 1 % of Lo, the cable L/R ratio may replace the lumped Lc check (Lc/Rc <= Lo/Ro).
   - Unknown cable: 200 pF/m, 1 uH/m, 30 uH/ohm (IEC 60079-14 default).
   - Level of protection vs zone: ia 0/1/2, ib 1/2, ic 2.
   - 4-20 mA budget: Vsupply >= Vmin + I x (R barrier + R cable + R load); HART needs >= 230 ohm. */
(function(root){
  var GN={1:"IIA",2:"IIB",3:"IIC"},TMAX={T1:450,T2:300,T3:200,T4:135,T5:100,T6:85};
  var LV={ia:[0,1,2],ib:[1,2],ic:[2]};
  var GASES=[["Methane",1,537],["Propane",1,470],["Ethylene",2,425],["Hydrogen",3,560],["Acetylene",3,305]];
  var DEF={cc:200,lc:1,lr:30};
  function num(x){var v=parseFloat(x);return isFinite(v)?v:NaN}
  function has(x){return isFinite(x)}
  function f(x,d){if(!isFinite(x))return "–";d=d==null?2:d;var s=(+x).toFixed(d);if(s.indexOf(".")>-1)s=s.replace(/0+$/,"").replace(/\.$/,"");return s}
  function sg(x,d){return (x>=0?"+":"−")+f(Math.abs(x),d)}
  function pct(a,b){return b>0?f(a/b*100,0)+" %":"–"}

  function calc(s){
    var C=[],A=s.src,D=s.devs,K=s.cab,B=s.bud,z=+s.zone,gas=s.gas;
    function add(g,t,rule,v,m,st,n){C.push({g:g,t:t,rule:rule,v:v,m:m||"",s:st,n:n||""})}
    var act=D.filter(function(d){return d.kind==="active"});
    var SCi=0,SLi=0;D.forEach(function(d){SCi+=has(d.ci)?d.ci:0;SLi+=has(d.li)?d.li:0});
    var len=has(K.len)?K.len:0;
    var cc=K.mode==="default"?DEF.cc:K.cc,lc=K.mode==="default"?DEF.lc:K.lc,lr=K.mode==="default"?DEF.lr:K.lr;
    var Ccab=cc*len/1000,Lcab=lc*len;
    var Co=A.co*1000,Lo=A.lo*1000;                      /* nF, uH */
    var lin=A.lin==="linear";
    var c1=SCi>0.01*Co,l1=SLi>0.01*Lo,half=lin&&c1&&l1;
    var CoE=half?Co/2:Co,LoE=half?Lo/2:Lo;
    var calc_={SCi:SCi,SLi:SLi,Ccab:Ccab,Lcab:Lcab,Co:Co,Lo:Lo,CoE:CoE,LoE:LoE,half:half,cc:cc,lc:lc,lr:lr};

    /* A. category, group, temperature */
    var okA=LV[A.lvl].indexOf(z)>-1;
    add("A","Associated apparatus level of protection","[Ex "+A.lvl+"] permitted in Zone "+z+" (ia: 0,1,2 · ib: 1,2 · ic: 2)","[Ex "+A.lvl+"] / Zone "+z,"",okA?"pass":"fail");
    add("A","Gas group of Co / Lo values","Group of the Co/Lo set ≥ gas group","Co/Lo for "+GN[A.cog]+" · gas "+gas.name+" ("+GN[gas.grp]+")","",A.cog>=gas.grp?"pass":"fail","Use the Co and Lo printed on the certificate for the gas group of the area.");
    D.forEach(function(d,i){
      var nm=d.tag||("Device "+(i+1));
      if(d.kind==="active"){
        add("A",nm+": level of protection","Ex "+d.lvl+" permitted in Zone "+z,"Ex "+d.lvl+" / Zone "+z,"",LV[d.lvl].indexOf(z)>-1?"pass":"fail");
        add("A",nm+": gas group","Device group ≥ gas group","Ex "+GN[d.grp]+" · gas "+GN[gas.grp],"",d.grp>=gas.grp?"pass":"fail");
      }else{
        add("A",nm+": simple apparatus","Takes the level of protection of the circuit; no Ui / Ii / Pi","simple apparatus","","na","Confirm it meets the simple apparatus definition in IEC 60079-11 and that it is installed as the standard requires.");
      }
      var tm=TMAX[d.t],lim=gas.ait-(has(s.margin)?s.margin:0);
      add("A",nm+": temperature class","Max surface temperature < AIT"+(s.margin>0?" − margin":""),d.t+" = "+tm+" °C vs "+f(lim,0)+" °C","",tm<lim?"pass":"fail",d.kind==="simple"?"Temperature class of a simple apparatus must be assessed (IEC 60079-11, 5.6 and 5.7). Enter the assessed class.":"");
      if(d.kind==="active"){
        if(has(d.ta)) add("A",nm+": ambient rating","Site max ambient ≤ rating on certificate",f(s.ta,0)+" °C vs "+f(d.ta,0)+" °C","",s.ta<=d.ta?"pass":"fail");
        else add("A",nm+": ambient rating","Site max ambient ≤ rating on certificate","rating not entered","","review","Enter the maximum ambient temperature from the certificate for the chosen temperature class.");
      }
    });

    /* B. entity */
    act.forEach(function(d,i){
      var nm=d.tag||"Device";
      [["Uo ≤ Ui","V",A.uo,d.ui],["Io ≤ Ii","mA",A.io,d.ii],["Po ≤ Pi","W",A.po,d.pi]].forEach(function(r){
        var nmx=nm+": "+r[0];
        if(!has(r[3])||!has(r[2])){add("B",nmx,r[0],"value missing","","review","Enter the parameter from the certificate.");return}
        add("B",nmx,r[0],f(r[2],3)+" "+r[1]+" vs "+f(r[3],3)+" "+r[1],sg(r[3]-r[2],3)+" "+r[1],r[2]<=r[3]?"pass":"fail");
      });
    });
    if(!act.length)add("B","Entity check","Uo ≤ Ui, Io ≤ Ii, Po ≤ Pi","no certified apparatus in loop","","na");

    /* C. capacitance and inductance */
    add("C","1 % test of lumped values","ΣCi > 1 % Co and ΣLi > 1 % Lo → Co, Lo halved","ΣCi "+f(SCi,2)+" nF vs "+f(Co*0.01,2)+" nF ("+(c1?">":"≤")+" 1 %) · ΣLi "+f(SLi,1)+" µH vs "+f(Lo*0.01,1)+" µH ("+(l1?">":"≤")+" 1 %)","","info",half?"Both exceed 1 %: Co and Lo reduced to 50 % for this loop.":(c1&&l1?"Source is non-linear: the 50 % rule is not applied here, check the certificate.":"No reduction required."));
    var capOK=CoE>=SCi+Ccab;
    var capSt=capOK?"pass":"fail",capN=half?"Co halved (1 % rule).":"";
    if(!lin&&c1&&l1){capSt=capOK?"review":"fail";capN="Non-linear source and both lumped values exceed 1 %: the 50 % rule is for linear sources. Confirm the allowed Co/Lo combination on the certificate or control drawing."}
    add("C","Capacitance","Co"+(half?"/2":"")+" ≥ ΣCi + Cc × length",f(CoE,1)+" nF vs "+f(SCi,2)+" + "+f(Ccab,1)+" = "+f(SCi+Ccab,1)+" nF",sg(CoE-SCi-Ccab,1)+" nF ("+pct(CoE-SCi-Ccab,CoE)+")",capSt,capN);
    var indOK=LoE>=SLi+Lcab,lrOK=has(A.lr)&&has(lr)&&lr<=A.lr&&SLi<=0.01*Lo,indSt=indOK?"pass":(lrOK?"pass":"fail"),indN=half?"Lo halved (1 % rule).":"";
    if(!lin&&c1&&l1){indSt=(indOK||lrOK)?"review":"fail";indN="Non-linear source and both lumped values exceed 1 %: confirm the allowed combination on the certificate."}
    add("C","Inductance","Lo"+(half?"/2":"")+" ≥ ΣLi + Lc × length",f(LoE,0)+" µH vs "+f(SLi,1)+" + "+f(Lcab,1)+" = "+f(SLi+Lcab,1)+" µH",(indOK?sg(LoE-SLi-Lcab,0)+" µH ("+pct(LoE-SLi-Lcab,LoE)+")":sg(LoE-SLi-Lcab,0)+" µH"),indSt,(!indOK&&lrOK?"Lumped check fails but ΣLi ≤ 1 % of Lo and cable L/R ≤ source L/R, so the L/R rule is satisfied. ":"")+indN);
    if(has(A.lr)){
      add("C","Cable L/R ratio","ΣLi ≤ 1 % Lo and Lc/Rc ≤ Lo/Ro",f(lr,1)+" µH/Ω vs "+f(A.lr,1)+" µH/Ω · ΣLi "+(SLi<=0.01*Lo?"≤":">")+" 1 % Lo","",(SLi<=0.01*Lo&&lr<=A.lr)?"pass":"info",(SLi<=0.01*Lo?"":"L/R route not available because ΣLi exceeds 1 % of Lo. The lumped check decides."));
    }
    var LmaxC=(CoE-SCi)/(cc/1000),LmaxL=lrOK?Infinity:(LoE-SLi)/lc;
    var Lmax=Math.min(LmaxC,LmaxL);
    add("C","Maximum cable length","length ≤ min( (Co − ΣCi)/Cc , (Lo − ΣLi)/Lc )",f(len,0)+" m vs "+(isFinite(Lmax)?f(Math.max(0,Lmax),0)+" m (C: "+f(Math.max(0,LmaxC),0)+" m"+(isFinite(LmaxL)?", L: "+f(Math.max(0,LmaxL),0)+" m":", L: not limiting")+")":"no limit"),"",len<=Lmax?"pass":"fail");
    calc_.Lmax=Lmax;calc_.LmaxC=LmaxC;calc_.LmaxL=LmaxL;

    /* D. associated apparatus supply side */
    if(has(A.um)&&has(A.vsafe)) add("D","Um of associated apparatus","Um ≥ highest voltage on safe-area terminals",f(A.um,0)+" V vs "+f(A.vsafe,0)+" V","",A.um>=A.vsafe?"pass":"fail");
    else add("D","Um of associated apparatus","Um ≥ highest voltage on safe-area terminals","not entered","","review");
    if(A.mode==="zener"&&has(A.vwork)&&B.on&&has(B.vsmax)) add("D","Zener barrier working voltage","Supply max ≤ barrier max working voltage",f(B.vsmax,2)+" V vs "+f(A.vwork,2)+" V",sg(A.vwork-B.vsmax,2)+" V",B.vsmax<=A.vwork?"pass":"fail","Above the working voltage the Zener diodes conduct and the fuse can blow.");

    /* E. loop voltage budget */
    if(B.on){
      var rc=has(K.rc)?K.rc*len/1000:NaN,I=B.imax/1000,SV=0;D.forEach(function(d){SV+=has(d.vmin)?d.vmin:0});
      calc_.rcable=rc;calc_.SV=SV;
      if(!has(rc)){add("E","Loop voltage budget","Vavail ≥ Σ Vmin","cable resistance not entered","","review","Enter the loop resistance of the cable in Ω/km.")}
      else if(A.mode==="zener"){
        var Rs=A.rend+rc+B.rload,Vd=I*Rs,Va=B.vsmin-Vd;
        calc_.Rs=Rs;calc_.Vd=Vd;calc_.Va=Va;
        add("E","Voltage at field devices","Vs,min − I × (Rbarrier + Rcable + Rload)",f(B.vsmin,2)+" − "+f(B.imax,1)+" mA × ("+f(A.rend,0)+" + "+f(rc,1)+" + "+f(B.rload,0)+") Ω = "+f(Va,2)+" V","","info");
        add("E","Loop voltage budget","Voltage at devices ≥ Σ Vmin",f(Va,2)+" V vs "+f(SV,2)+" V",sg(Va-SV,2)+" V",Va>=SV?"pass":"fail","Worst case: minimum supply and "+f(B.imax,1)+" mA. Use the high alarm current if the project loop basis requires it.");
        if(B.hart) add("E","HART loop resistance","Rbarrier + Rcable + Rload ≥ 230 Ω",f(Rs,0)+" Ω","",Rs>=230?"pass":"fail","HART needs at least 230 Ω of loop resistance (typically 250 Ω).");
      }else{
        var Vi=A.vfld-I*rc;calc_.Va=Vi;
        add("E","Loop voltage budget","Vfield,min − I × Rcable ≥ Σ Vmin",f(A.vfld,2)+" − "+f(B.imax,1)+" mA × "+f(rc,1)+" Ω = "+f(Vi,2)+" V vs "+f(SV,2)+" V",sg(Vi-SV,2)+" V",Vi>=SV?"pass":"fail","Vfield,min is the datasheet voltage available at the field terminals at this current.");
        if(B.hart) add("E","HART loop resistance","Provided by the isolator / input","not calculated","","review","The isolator or input card supplies the loop resistance. Confirm it meets HART on the datasheet.");
      }
    }
    var fails=C.filter(function(c){return c.s==="fail"}).length,rev=C.filter(function(c){return c.s==="review"}).length;
    var verdict=fails?"fail":(rev?"review":"pass");
    return {checks:C,calc:calc_,fails:fails,review:rev,verdict:verdict,pass:C.filter(function(c){return c.s==="pass"}).length};
  }

  /* ---------- report ---------- */
  function E(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
  var CSS="@page{size:A4;margin:14mm}*{box-sizing:border-box}body{margin:0;font:10.5pt/1.45 'Segoe UI',Arial,sans-serif;color:#111;background:#fff}.rp{max-width:190mm;margin:0 auto;padding:6mm 0}"+
  ".rp h1{font:600 17pt/1.2 Georgia,serif;margin:0 0 2mm}.rp h2{font:600 11pt/1.3 Arial,sans-serif;margin:6mm 0 2mm;padding-bottom:1mm;border-bottom:1.5px solid #111}"+
  ".rp table{width:100%;border-collapse:collapse;margin:1mm 0 2mm}.rp td,.rp th{border:1px solid #888;padding:1.4mm 2mm;vertical-align:top;text-align:left;font-size:9.2pt}.rp th{background:#eee;font-weight:600}"+
  ".rp .k{width:34mm;background:#f5f5f5;font-weight:600}.rp .m{font-family:Consolas,'DM Mono',monospace;font-size:8.8pt}.rp .sub{color:#444;font-size:9pt;margin:0 0 3mm}"+
  ".rp .tag{display:inline-block;font:600 8pt Consolas,monospace;padding:.5mm 2mm;border-radius:2mm;border:1px solid}.rp .pass{color:#176b3a;background:#e1f3e8;border-color:#176b3a}.rp .fail{color:#a12418;background:#fbe3df;border-color:#a12418}.rp .review{color:#7a5200;background:#faefd0;border-color:#7a5200}.rp .info,.rp .na{color:#444;background:#eee;border-color:#888}"+
  ".rp .verdict{border:2px solid;border-radius:2mm;padding:3mm 4mm;margin:2mm 0 3mm;font-weight:600}.rp .verdict.pass{border-color:#176b3a;background:#e1f3e8}.rp .verdict.fail{border-color:#a12418;background:#fbe3df}.rp .verdict.review{border-color:#7a5200;background:#faefd0}"+
  ".rp .small{font-size:8.6pt;color:#333}.rp .sig td{height:11mm}.rp tr{break-inside:avoid}.rp h2{break-after:avoid}.rp .sample{border:1.5px dashed #a12418;color:#a12418;padding:2mm 3mm;font-weight:600;margin:0 0 3mm;font-size:9.2pt}";
  function row(k,v){return '<tr><td class="k">'+E(k)+'</td><td>'+(v===""||v==null?"–":E(v))+'</td></tr>'}
  function st(s){return '<span class="tag '+s+'">'+({pass:"PASS",fail:"FAIL",review:"REVIEW",info:"INFO",na:"N/A"})[s]+'</span>'}

  function report(s,r,meta){
    meta=meta||{};var A=s.src,K=s.cab,B=s.bud,c=r.calc,D=s.devs,gas=s.gas;
    var vt={pass:"RESULT: ACCEPTABLE. All checks in this calculation pass.",review:"RESULT: ACCEPTABLE SUBJECT TO REVIEW. All calculated checks pass, "+r.review+" item"+(r.review>1?"s need":" needs")+" confirmation before approval.",fail:"RESULT: NOT ACCEPTABLE. "+r.fails+" check"+(r.fails>1?"s":"")+" failed. Change the equipment, cable or length and recalculate."}[r.verdict];
    var h='<div class="rp">';
    if(meta.sample)h+='<div class="sample">SAMPLE REPORT. Equipment names and values are illustrative and are not taken from real certificates. Replace them with certified data before use.</div>';
    h+='<h1>Intrinsic Safety Loop Calculation</h1><p class="sub">Ex i entity and cable verification for a single loop, gas atmosphere</p>';
    h+='<table>'+row("Project",s.meta.proj)+row("Document no. / revision",(s.meta.doc||"–")+" / "+(s.meta.rev||"–"))+row("Loop tag",s.meta.tag)+row("Service",s.meta.svc)+row("Date",s.meta.date)+row("Prepared by",s.meta.by)+'</table>';
    h+='<div class="verdict '+r.verdict+'">'+E(vt)+'</div>';
    h+='<h2>1. Basis</h2><table>'+row("Method","Entity concept: every apparatus is compared with the associated apparatus, and the cable capacitance and inductance are added to the lumped values of the field devices.")+
      row("References","IEC 60079-11 (intrinsic safety “i”), IEC 60079-14 (electrical installations design, selection and erection), IEC 60079-25 (intrinsically safe electrical systems), IEC 60079-20-1 (gas group and ignition temperature data).")+
      row("Rules applied","Uo ≤ Ui, Io ≤ Ii, Po ≤ Pi. Co ≥ ΣCi + Cc·l. Lo ≥ ΣLi + Lc·l. If ΣCi > 1 % of Co and ΣLi > 1 % of Lo on a linear source, Co and Lo are halved. Level of protection against zone: ia Zones 0, 1, 2; ib Zones 1, 2; ic Zone 2.")+'</table>';
    h+='<h2>2. Hazardous area</h2><table>'+row("Area / location",s.meta.area)+row("Zone",s.zone)+row("Gas",gas.name+" (Group "+GN[gas.grp]+", auto-ignition temperature "+f(gas.ait,0)+" °C)")+row("Max ambient temperature",f(s.ta,0)+" °C")+row("Margin on AIT",f(s.margin||0,0)+" K")+'</table>';
    h+='<h2>3. Associated apparatus (safe area)</h2><table>'+row("Description",A.name)+row("Certificate / marking",(A.cert||"–")+" · [Ex "+A.lvl+"]")+row("Source characteristic",A.lin==="linear"?"Linear":"Non-linear (trapezoidal / rectangular)")+
      '<tr><td class="k">Output parameters</td><td class="m">Uo '+f(A.uo,2)+' V · Io '+f(A.io,2)+' mA · Po '+f(A.po,3)+' W · Co '+f(A.co,4)+' µF · Lo '+f(A.lo,3)+' mH (Group '+GN[A.cog]+')'+(has(A.lr)?' · Lo/Ro '+f(A.lr,1)+' µH/Ω':'')+'</td></tr>'+
      row("Um",has(A.um)?f(A.um,0)+" V":"–")+row("Supply side",A.mode==="zener"?("Zener barrier, end-to-end resistance "+f(A.rend,0)+" Ω, max working voltage "+(has(A.vwork)?f(A.vwork,2)+" V":"–")):("Galvanic isolator, minimum voltage at field terminals "+f(A.vfld,2)+" V at the loop current"))+'</table>';
    h+='<h2>4. Field devices</h2><table><tr><th>Tag / description</th><th>Type</th><th>Marking</th><th>Ui V</th><th>Ii mA</th><th>Pi W</th><th>Ci nF</th><th>Li µH</th><th>Ta max</th><th>Vmin V</th></tr>'+
      D.map(function(d){return '<tr><td>'+E((d.tag||"–")+(d.name?" · "+d.name:""))+'</td><td>'+(d.kind==="active"?"Certified":"Simple apparatus")+'</td><td class="m">'+(d.kind==="active"?"Ex "+d.lvl+" "+GN[d.grp]+" ":"")+d.t+'</td><td class="m">'+(d.kind==="active"?f(d.ui,2):"–")+'</td><td class="m">'+(d.kind==="active"?f(d.ii,1):"–")+'</td><td class="m">'+(d.kind==="active"?f(d.pi,3):"–")+'</td><td class="m">'+f(d.ci||0,2)+'</td><td class="m">'+f(d.li||0,1)+'</td><td class="m">'+(has(d.ta)?f(d.ta,0)+" °C":"–")+'</td><td class="m">'+(has(d.vmin)?f(d.vmin,2):"–")+'</td></tr>'}).join("")+'</table>';
    h+='<h2>5. Cable</h2><table>'+row("Cable",K.spec)+row("Length",f(K.len,0)+" m")+row("Parameters source",K.mode==="default"?"IEC 60079-14 default values (cable data not available)":"Cable manufacturer / measured data")+
      '<tr><td class="k">Parameters</td><td class="m">Cc '+f(c.cc,1)+' pF/m · Lc '+f(c.lc,2)+' µH/m · Lc/Rc '+f(c.lr,1)+' µH/Ω'+(has(K.rc)?' · loop resistance '+f(K.rc,1)+' Ω/km':'')+'</td></tr>'+
      '<tr><td class="k">Totals</td><td class="m">Cc·l = '+f(c.Ccab,2)+' nF · Lc·l = '+f(c.Lcab,1)+' µH · ΣCi = '+f(c.SCi,2)+' nF · ΣLi = '+f(c.SLi,1)+' µH</td></tr></table>';
    var grp={A:"6. Area, protection level and temperature",B:"7. Entity parameters",C:"8. Capacitance, inductance and cable length",D:"9. Associated apparatus ratings",E:"10. Loop voltage budget"};
    ["A","B","C","D","E"].forEach(function(g){
      var rows=r.checks.filter(function(x){return x.g===g});if(!rows.length)return;
      h+='<h2>'+grp[g]+'</h2><table><tr><th style="width:27%">Check</th><th style="width:25%">Rule</th><th>Values</th><th style="width:15%">Margin</th><th style="width:11%">Result</th></tr>'+
        rows.map(function(x){return '<tr><td>'+E(x.t)+'</td><td class="small">'+E(x.rule)+'</td><td class="m">'+E(x.v)+(x.n?'<div class="small" style="font-family:Arial,sans-serif;margin-top:1mm">'+E(x.n)+'</div>':'')+'</td><td class="m">'+E(x.m)+'</td><td>'+st(x.s)+'</td></tr>'}).join("")+'</table>';
    });
    if(B.on&&c.Va!=null&&A.mode==="zener"){
      h+='<table><tr><th colspan="2">Voltage budget at '+f(B.imax,1)+' mA, worst case</th></tr>'+row("Supply minimum",f(B.vsmin,2)+" V")+row("Drop in barrier ("+f(A.rend,0)+" Ω)",f(B.imax/1000*A.rend,2)+" V")+row("Drop in cable ("+f(c.rcable,1)+" Ω)",f(B.imax/1000*c.rcable,2)+" V")+row("Drop in load ("+f(B.rload,0)+" Ω)",f(B.imax/1000*B.rload,2)+" V")+row("Voltage at devices",f(c.Va,2)+" V")+row("Required by devices (Σ Vmin)",f(c.SV,2)+" V")+'</table>';
    }
    h+='<h2>'+(B.on?"11":"10")+'. Conclusion</h2><div class="verdict '+r.verdict+'">'+E(vt)+'</div>';
    h+='<p class="small">Checks: '+r.pass+' pass, '+r.fails+' fail, '+r.review+' review.'+(isFinite(c.Lmax)?' Maximum permitted cable length for this configuration: '+f(Math.max(0,c.Lmax),0)+' m.':'')+'</p>';
    h+='<h2>'+(B.on?"12":"11")+'. To confirm outside this calculation</h2><table>'+
      ["Parameters entered above match the current certificates and control drawings of every item.","Each certificate is for the same gas group, temperature class and ambient range as used here.","Cable type, screen earthing and segregation of intrinsically safe circuits follow IEC 60079-14 and the project specification.","Intrinsically safe earthing, where the barrier needs it, is installed and recorded.","Marking of associated apparatus, devices and terminals is checked on site."].map(function(t){return '<tr><td style="width:7mm">☐</td><td>'+E(t)+'</td></tr>'}).join("")+'</table>';
    h+='<h2>Approval</h2><table class="sig"><tr><th>Role</th><th>Name</th><th>Signature</th><th>Date</th></tr><tr><td>Prepared</td><td>'+E(s.meta.by||"")+'</td><td></td><td></td></tr><tr><td>Checked</td><td></td><td></td><td></td></tr><tr><td>Approved</td><td></td><td></td><td></td></tr></table>';
    h+='<p class="small">This calculation supports the verification of an intrinsically safe loop. It does not replace the certificates, control drawings or the verification by a competent person required by IEC 60079-14. Use the certified parameters and the editions of the standards named in the project specification.</p></div>';
    return h;
  }
  function doc(s,r,meta){return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>IS loop calculation '+E(s.meta.tag||"")+'</title><style>'+CSS+'</style></head><body>'+report(s,r,meta)+'</body></html>'}

  var SAMPLE={meta:{proj:"Sample project, gas compression unit",doc:"EX-IS-0001",rev:"A",tag:"PT-1201",svc:"Suction pressure, 4–20 mA HART",area:"Compressor shelter, Zone 1, IIB T4",by:"",date:""},
    zone:1,gas:{name:"Ethylene",grp:2,ait:425},ta:45,margin:0,
    src:{name:"Zener barrier 28 V / 93 mA (generic)",cert:"per certificate",lvl:"ia",lin:"linear",uo:28,io:93,po:0.65,co:0.083,lo:3.9,cog:3,lr:NaN,um:250,vsafe:250,mode:"zener",rend:340,vwork:25.5,vfld:NaN},
    devs:[{tag:"PT-1201",name:"Pressure transmitter (generic)",kind:"active",lvl:"ia",grp:3,t:"T4",ta:70,ui:30,ii:100,pi:0.75,ci:5,li:10,vmin:10.5},
          {tag:"PI-1201",name:"Loop indicator (generic)",kind:"active",lvl:"ia",grp:3,t:"T4",ta:70,ui:30,ii:100,pi:0.75,ci:1,li:20,vmin:1}],
    cab:{spec:"2-core screened instrument cable, 1.0 mm²",mode:"default",len:300,cc:200,lc:1,lr:30,rc:36.2},
    bud:{on:true,vsmin:24,vsmax:25,imax:20,rload:250,hart:true}};

  var API={calc:calc,report:report,doc:doc,SAMPLE:SAMPLE,GASES:GASES,DEF:DEF,GN:GN};
  if(typeof module!=="undefined"&&module.exports){module.exports=API}else{root.ExLoop=API}
})(typeof window!=="undefined"?window:this);
