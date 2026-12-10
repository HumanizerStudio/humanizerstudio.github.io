(()=>{"use strict";
const $=id=>document.getElementById(id),S={tracks:[],mode:"full",rendered:null,url:null,audio:new Audio(),busy:false};
const ctx=new(window.AudioContext||window.webkitAudioContext)();
const ids=["dyn","sat","wow","noise","width","hp"];
const defaults={dyn:6,sat:6,wow:0,noise:0,width:100,hp:20};
const fmt=t=>{if(!isFinite(t))return"00:00";return`${String(Math.floor(t/60)).padStart(2,"0")}:${String(Math.floor(t%60)).padStart(2,"0")}`};
const db=x=>x>0?(20*Math.log10(x)).toFixed(1)+" dB":"-∞ dB";
const msg=(s,c="")=>{$("status").textContent=s;$("status").className=c};
const tick=()=>new Promise(r=>setTimeout(r,0));
function params(){return {...Object.fromEntries(ids.map(k=>[k,+$(k).value])),adaptive:$("adaptive").checked};}
function labels(){ids.forEach(k=>{$(k+"Val").value=({dyn:$("dyn").value+"%",sat:$("sat").value+"%",wow:$("wow").value+"%",noise:$("noise").value+"%",width:$("width").value+"%",hp:$("hp").value+" Hz"})[k]});}
ids.forEach(k=>$(k).addEventListener("input",labels));labels();
function esc(s){return s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function stats(buf){let peak=0,sum=0,n=0;for(let c=0;c<buf.numberOfChannels;c++){const a=buf.getChannelData(c);for(let i=0;i<a.length;i++){const x=a[i];peak=Math.max(peak,Math.abs(x));sum+=x*x;n++;}}const rms=Math.sqrt(sum/Math.max(1,n));return{peak,rms,lufs:rms?20*Math.log10(rms)-.7:-Infinity};}
function truePeakEstimate(buf){let p=0;for(let c=0;c<buf.numberOfChannels;c++){const a=buf.getChannelData(c);let prev=a[0]||0;for(let i=1;i<a.length;i++){const x=a[i];p=Math.max(p,Math.abs(x));for(let k=1;k<4;k++)p=Math.max(p,Math.abs(prev+(x-prev)*k/4));prev=x;}}return p;}
function renderStats(buf,input=false){const s=stats(buf),tp=db(truePeakEstimate(buf));if(input){$("inLufs").textContent=Number.isFinite(s.lufs)?s.lufs.toFixed(1):"—";$("duration").textContent=fmt(buf.duration);$("rate").textContent=(buf.sampleRate/1000).toFixed(1)+" kHz";}else{$("outLufs").textContent=Number.isFinite(s.lufs)?s.lufs.toFixed(1):"—";$("peak").textContent=tp;$("rms").textContent=db(s.rms);}}
function waveform(buf){const c=$("wave"),g=c.getContext("2d"),w=c.width,h=c.height,mid=h/2;g.clearRect(0,0,w,h);g.fillStyle="#0c131d";g.fillRect(0,0,w,h);g.strokeStyle="#263447";for(let y=0;y<5;y++){g.beginPath();g.moveTo(0,y*h/4);g.lineTo(w,y*h/4);g.stroke();}const a=buf.getChannelData(0),step=Math.max(1,Math.floor(a.length/w));g.strokeStyle="#b1f17e";g.beginPath();for(let x=0;x<w;x++){let mn=1,mx=-1;for(let j=0;j<step&&x*step+j<a.length;j++){let v=a[x*step+j];mn=Math.min(mn,v);mx=Math.max(mx,v);}g.moveTo(x,mid+mn*mid*.85);g.lineTo(x,mid+mx*mid*.85);}g.stroke();$("waveEmpty").hidden=true;}
function renderTrackUI(){ $("trackCount").textContent=S.tracks.length;$("tracks").innerHTML="";if(!S.tracks.length){$("tracks").innerHTML='<p class="empty">No tracks loaded.</p>';return;}S.tracks.forEach((t,i)=>{const d=document.createElement("div");d.className="track";d.innerHTML=`<span class="glyph">♫</span><span class="name"><strong title="${esc(t.name)}">${esc(t.name)}</strong><small>${fmt(t.buffer.duration)} · ${t.buffer.numberOfChannels}ch</small></span><button aria-label="Remove track">×</button>`;d.querySelector("button").onclick=()=>{S.tracks.splice(i,1);refresh();};$("tracks").append(d);});}
function renderMixer(){const el=$("mixer");el.innerHTML="";if(!S.tracks.length){el.innerHTML='<p class="empty">Import multiple files to build a stem mix.</p>';return;}S.tracks.forEach((t,i)=>{const d=document.createElement("div");d.className="mixrow";d.innerHTML=`<div class="mixname"><b title="${esc(t.name)}">${esc(t.name)}</b><small>${fmt(t.buffer.duration)}</small></div><output id="gain${i}">${t.gain.toFixed(1)} dB</output><label>LEVEL<input aria-label="Track level" data-i="${i}" data-k="gain" type="range" min="-36" max="6" step=".1" value="${t.gain}"></label><label>PAN<input aria-label="Track pan" data-i="${i}" data-k="pan" type="range" min="-100" max="100" value="${t.pan}"></label><button class="${t.mute?"on":""}" data-i="${i}" data-k="mute">M</button><button class="${t.solo?"on":""}" data-i="${i}" data-k="solo">S</button>`;el.append(d);});el.querySelectorAll("input").forEach(x=>x.oninput=()=>{const t=S.tracks[+x.dataset.i];t[x.dataset.k]=+x.value;if(x.dataset.k==="gain")$("gain"+x.dataset.i).value=t.gain.toFixed(1)+" dB";});el.querySelectorAll("button").forEach(x=>x.onclick=()=>{const t=S.tracks[+x.dataset.i];t[x.dataset.k]=!t[x.dataset.k];renderMixer();});}
function refresh(){renderTrackUI();renderMixer();const has=S.tracks.length>0;$("render").disabled=!has||S.busy;$("play").disabled=!has;$("stop").disabled=!has;$("seek").disabled=!has;$("sessionTitle").textContent=has?S.tracks[0].name:"New session";$("sessionInfo").textContent=has?`${S.tracks.length} source file(s) · ${S.mode==="full"?"full mix":"multistem mixer"}`:"Import audio to begin.";if(has){waveform(S.tracks[0].buffer);renderStats(S.tracks[0].buffer,true);preview(S.tracks[0].buffer);}else{$("waveEmpty").hidden=false;["inLufs","outLufs","peak","rms","duration","rate","naturalScore","scoreQuality","scoreNatural","scoreProduction","scoreTechnical","diagDynamics","diagBrightness","diagTransients","diagStereo"].forEach(k=>$(k).textContent="—");$("scoreLabel").textContent="Render audio to calculate";stop();}S.rendered=null;$("export").disabled=true;}
async function addFiles(list){for(const f of [...list]){try{const b=await ctx.decodeAudioData(await f.arrayBuffer());S.tracks.push({name:f.name,buffer:b,gain:0,pan:0,mute:false,solo:false});}catch(e){msg(`Could not decode ${f.name}; codec may not be supported by this browser.`,"err");}}refresh();if(S.tracks.length)msg("Audio imported. Adjust stem levels and DSP, then render.","ok");}
$("files").onchange=e=>addFiles(e.target.files);const drop=$("drop");["dragover","dragenter"].forEach(k=>drop.addEventListener(k,e=>{e.preventDefault();drop.classList.add("drag")}));["dragleave","drop"].forEach(k=>drop.addEventListener(k,e=>{e.preventDefault();drop.classList.remove("drag")}));drop.ondrop=e=>addFiles(e.dataTransfer.files);
$("clear").onclick=()=>{S.tracks=[];refresh();stop();msg("Session cleared.");};
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>{document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("selected",x===b));S.mode=b.dataset.mode;$("sessionInfo").textContent=S.tracks.length?`${S.tracks.length} source file(s) · ${S.mode==="full"?"full mix":"multistem mixer"}`:"Import audio to begin.";});
function stop(){S.audio.pause();S.audio.currentTime=0;$("play").textContent="▶";$("seek").value=0;}
function preview(buf){stop();const blob=new Blob([wav(buf,16,false)],{type:"audio/wav"});if(S.url)URL.revokeObjectURL(S.url);S.url=URL.createObjectURL(blob);S.audio.src=S.url;$("currentTime").textContent="00:00";$("totalTime").textContent=fmt(buf.duration);}
$("play").onclick=async()=>{if(!S.audio.src)return;if(ctx.state==="suspended")await ctx.resume();if(S.audio.paused){await S.audio.play();$("play").textContent="Ⅱ";}else{S.audio.pause();$("play").textContent="▶";}};
$("stop").onclick=stop;S.audio.ontimeupdate=()=>{$("seek").value=S.audio.duration?S.audio.currentTime/S.audio.duration*1000:0;$("currentTime").textContent=fmt(S.audio.currentTime);};S.audio.onended=()=>$("play").textContent="▶";$("seek").oninput=()=>{if(S.audio.duration)S.audio.currentTime=+$("seek").value/1000*S.audio.duration;};
$("reset").onclick=()=>{Object.entries(defaults).forEach(([k,v])=>$(k).value=v);labels();};
function progress(p,t){$("progress").hidden=false;$("bar").style.width=p+"%";$("progressPct").textContent=Math.round(p)+"%";$("progressText").textContent=t;}
function mixStems(){const active=S.tracks.some(t=>t.solo)?S.tracks.map(t=>t.solo&&!t.mute):S.tracks.map(t=>!t.mute);const sr=S.tracks[0].buffer.sampleRate,ch=2,len=Math.max(...S.tracks.map(t=>t.buffer.length));if(S.tracks.some(t=>t.buffer.sampleRate!==sr))throw Error("Stem sample rates differ. Convert all stems to the same sample rate before mixing.");const out=new AudioBuffer({length:len,numberOfChannels:ch,sampleRate:sr}),L=out.getChannelData(0),R=out.getChannelData(1);S.tracks.forEach((t,j)=>{if(!active[j])return;const b=t.buffer,g=Math.pow(10,t.gain/20),pan=t.pan/100,gl=g*Math.sqrt((1-pan)/2)*Math.SQRT2,gr=g*Math.sqrt((1+pan)/2)*Math.SQRT2,a=b.getChannelData(0),z=b.numberOfChannels>1?b.getChannelData(1):a;for(let i=0;i<b.length;i++){L[i]+=a[i]*gl;R[i]+=z[i]*gr;}});return out;}
function softSat(x,drive){if(drive<=1)return x;return Math.tanh(x*drive)/Math.tanh(drive);}
function processDSP(buf,p,cb){
  let arrays=Array.from({length:buf.numberOfChannels},(_,c)=>new Float32Array(buf.getChannelData(c)));
  const sr=buf.sampleRate,n=buf.length,ch=buf.numberOfChannels;
  let sum=0,peak=0;
  arrays.forEach(x=>{for(let i=0;i<x.length;i++){const v=x[i];sum+=v*v;peak=Math.max(peak,Math.abs(v));}});
  const rms=Math.sqrt(sum/Math.max(1,n*ch)),crest=rms>0?20*Math.log10(peak/rms):0;
  const adaptive=p.adaptive!==false,dynScale=adaptive?(crest<7?.55:crest>18?1.08:.82):1,satScale=adaptive?(crest<7?.55:crest>16?.78:1):1;
  if(p.hp>20){
    const w=2*Math.PI*p.hp/sr,cs=Math.cos(w),sn=Math.sin(w),alpha=sn/Math.SQRT2/2,a0=1+alpha;
    const b0=(1+cs)/2/a0,b1=-(1+cs)/a0,b2=b0,a1=-2*cs/a0,a2=(1-alpha)/a0;
    arrays=arrays.map(x=>{let y=new Float32Array(n),x1=0,x2=0,y1=0,y2=0;for(let i=0;i<n;i++){let v=b0*x[i]+b1*x1+b2*x2-a1*y1-a2*y2;y[i]=v;x2=x1;x1=x[i];y2=y1;y1=v;}return y;});
  }cb(12,"Source-aware filtering…");
  const satAmount=p.sat*satScale;
  if(satAmount>0){const drive=1+satAmount/18;arrays=arrays.map(x=>{const y=new Float32Array(n);let prev=x[0]||0;for(let i=0;i<n;i++){const cur=x[i];let acc=0;for(let k=1;k<=4;k++){const v=prev+(cur-prev)*k/4;acc+=Math.tanh(v*drive)/Math.tanh(drive);}y[i]=acc/4;prev=cur;}return y;});}
  cb(27,"Low-alias harmonic color…");
  const dynAmount=Math.min(.18,(p.dyn/100)*dynScale*.45);
  if(dynAmount>0){const attack=Math.exp(-1/(sr*.003)),release=Math.exp(-1/(sr*.075));arrays=arrays.map(x=>{const y=new Float32Array(n);let env=0;for(let i=0;i<n;i++){const v=x[i],rect=Math.abs(v);env=rect>env?attack*env+(1-attack)*rect:release*env+(1-release)*rect;const transient=v-env;y[i]=v+Math.max(-.18,Math.min(.18,transient))*dynAmount;}return y;});}
  cb(43,"Adaptive micro-dynamics…");
  if(p.wow>0){const depth=p.wow/20*.00012;arrays=arrays.map(x=>{const y=new Float32Array(n);for(let i=0;i<n;i++){const t=i/sr,mod=.72*Math.sin(2*Math.PI*.27*t)+.28*Math.sin(2*Math.PI*4.7*t),pos=Math.max(0,Math.min(n-1,i+mod*depth*sr)),lo=pos|0,hi=Math.min(n-1,lo+1),f=pos-lo;y[i]=x[lo]*(1-f)+x[hi]*f;}return y;});}
  cb(54,"Subtle modulation…");
  if(p.noise>0){let seed=0x7a31d1;const rnd=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296*2-1;},amp=p.noise/20*.000035;arrays=arrays.map(x=>{const y=new Float32Array(n);for(let i=0;i<n;i++)y[i]=x[i]+rnd()*amp;return y;});}
  cb(63,"Optional texture…");
  if(ch>=2&&p.width!==100){const w=Math.max(.75,Math.min(1.2,p.width/100)),L=arrays[0],R=arrays[1];for(let i=0;i<n;i++){const m=(L[i]+R[i])*.5,s=(L[i]-R[i])*.5*w;L[i]=m+s;R[i]=m-s;}}
  cb(70,"Stereo integrity…");
  const out=new AudioBuffer({length:n,numberOfChannels:ch,sampleRate:sr});arrays.forEach((x,c)=>out.copyToChannel(x,c));cb(74,"Measuring output…");return out;
}
// BS.1770-inspired K weighting, 400ms blocks, 75% overlap and relative gate.
// Browser-side approximate implementation; filter coefficients are derived per sample rate.
function kWeightedLufs(buf){const sr=buf.sampleRate,block=Math.max(1,Math.floor(sr*.4)),hop=Math.max(1,Math.floor(block*.25)),channels=buf.numberOfChannels;let filtered=[];
 for(let c=0;c<channels;c++){const x=buf.getChannelData(c),y=new Float64Array(x.length);let x1=0,x2=0,y1=0,y2=0;const f=1681.974450955533, q=.7071752369554196, K=Math.tan(Math.PI*f/sr),Vh=Math.pow(10,3.999843853973347/20),Vb=Math.pow(10,3.999843853973347/20),a0=1+K/q+K*K,b0=(Vh+Vb*K/q+K*K)/a0,b1=2*(K*K-Vh)/a0,b2=(Vh-Vb*K/q+K*K)/a0,a1=2*(K*K-1)/a0,a2=(1-K/q+K*K)/a0;for(let i=0;i<x.length;i++){const v=b0*x[i]+b1*x1+b2*x2-a1*y1-a2*y2;y[i]=v;x2=x1;x1=x[i];y2=y1;y1=v;}filtered.push(y);}
 const weights=channels===1?[1]:channels===2?[1,1]:[1,1,1,0,1.41,1.41],energies=[];for(let start=0;start+block<=buf.length;start+=hop){let e=0;for(let c=0;c<channels;c++){let s=0,a=filtered[c];for(let i=start;i<start+block;i++)s+=a[i]*a[i];e+=(weights[c]||1)*s/block;}energies.push(e);}
 if(!energies.length)return -Infinity;const lufs=e=>-.691+10*Math.log10(Math.max(e,1e-15));let gated=energies.filter(e=>lufs(e)>-70);if(!gated.length)return -Infinity;let mean=gated.reduce((a,b)=>a+b,0)/gated.length,relative=lufs(mean)-10;gated=gated.filter(e=>lufs(e)>Math.max(-70,relative));if(!gated.length)return -Infinity;mean=gated.reduce((a,b)=>a+b,0)/gated.length;return lufs(mean);
}

function naturalSoundScore(buf){
  const s=stats(buf),tp=peak4(buf),tpDb=tp>0?20*Math.log10(tp):-120;
  const sr=buf.sampleRate,n=buf.length,ch=buf.numberOfChannels;
  let corr=1,sideEnergy=0,midEnergy=0;
  if(ch>=2){const l=buf.getChannelData(0),r=buf.getChannelData(1);let xy=0,xx=0,yy=0;const step=Math.max(1,Math.floor(n/150000));for(let i=0;i<n;i+=step){const x=l[i],y=r[i],m=(x+y)*.5,d=(x-y)*.5;xy+=x*y;xx+=x*x;yy+=y*y;midEnergy+=m*m;sideEnergy+=d*d;}corr=xx&&yy?xy/Math.sqrt(xx*yy):1;}
  // Short-term RMS variability and transient crest estimates over 50 ms windows.
  const win=Math.max(256,Math.floor(sr*.05)),rmsWindows=[],peakWindows=[];
  for(let c=0;c<ch;c++){const x=buf.getChannelData(c);for(let st=0;st+win<=n;st+=win){let e=0,p=0;for(let i=st;i<st+win;i++){const v=x[i];e+=v*v;p=Math.max(p,Math.abs(v));}rmsWindows.push(Math.sqrt(e/win));peakWindows.push(p);}}
  const active=rmsWindows.filter(v=>v>1e-5),mean=active.length?active.reduce((x,y)=>x+y,0)/active.length:0;
  const variance=active.length?active.reduce((q,v)=>q+(v-mean)**2,0)/active.length:0;
  const shortTermCv=mean?Math.sqrt(variance)/mean:0;
  const crest=s.rms>0?20*Math.log10(tp/s.rms):0;
  const transientRatio=active.length?peakWindows.reduce((q,v)=>q+v,0)/Math.max(1,active.length)/(mean||1):0;
  // Spectral brightness from sampled zero-crossing-free spectral centroid approximation using Goertzel bins.
  const mono=new Float32Array(Math.min(n,Math.floor(sr*8))),take=mono.length;
  for(let i=0;i<take;i++){let v=0;for(let c=0;c<ch;c++)v+=buf.getChannelData(c)[i]/ch;mono[i]=v;}
  function bandPower(freq){const w=2*Math.PI*freq/sr,co=2*Math.cos(w);let q0=0,q1=0,q2=0;for(let i=0;i<take;i++){q0=mono[i]+co*q1-q2;q2=q1;q1=q0;}return Math.max(0,q1*q1+q2*q2-co*q1*q2);}
  const freqs=[80,160,315,630,1000,2000,4000,8000,12000].filter(f=>f<sr*.48);
  let totalP=0,weighted=0;freqs.forEach(f=>{const p=bandPower(f);totalP+=p;weighted+=p*f;});
  const centroid=totalP?weighted/totalP:0;
  let clipped=0,count=0;for(let c=0;c<ch;c++){const x=buf.getChannelData(c),step=Math.max(1,Math.floor(n/200000));for(let i=0;i<n;i+=step){count++;if(Math.abs(x[i])>=.999)clipped++;}}
  const clipPct=count?clipped/count*100:0,lufs=kWeightedLufs(buf);
  const peakScore=tpDb<=-1?100:tpDb<=-.3?88:tpDb<0?60:0;
  const clipScore=clipPct===0?100:clipPct<.005?85:clipPct<.05?55:0;
  const dynamicsScore=crest>=7&&crest<=18?90:crest>=5&&crest<7?78:crest>18&&crest<=22?78:crest>=3&&crest<5?55:crest>22?55:35;
  const variationScore=shortTermCv>=.25&&shortTermCv<=1.8?85:shortTermCv>=.12&&shortTermCv<.25?72:shortTermCv>1.8&&shortTermCv<2.5?65:50;
  const transientScore=transientRatio>=2&&transientRatio<=8?85:transientRatio>1.3&&transientRatio<12?70:50;
  const stereoScore=ch===1?70:(corr>=-.05?90:corr>=-.25?65:35);
  const loudScore=Number.isFinite(lufs)?(lufs>-8?45:lufs>-10?70:lufs>-26?88:70):50;
  const quality=Math.round(dynamicsScore*.25+peakScore*.20+clipScore*.25+loudScore*.15+stereoScore*.15);
  const natural=Math.round(variationScore*.4+transientScore*.35+stereoScore*.25);
  const production=Math.round(loudScore*.25+dynamicsScore*.25+stereoScore*.2+clipScore*.15+peakScore*.15);
  const technical=Math.round(peakScore*.3+clipScore*.35+stereoScore*.2+(Number.isFinite(lufs)?90:40)*.15);
  const total=Math.round(quality*.35+natural*.30+production*.20+technical*.15);
  return {total,quality,natural,production,technical,crest:crest.toFixed(1),tp:tpDb.toFixed(1),corr:corr.toFixed(2),side:((midEnergy+sideEnergy)?sideEnergy/(midEnergy+sideEnergy)*100:0).toFixed(1),clip:clipPct.toFixed(4),lufs:Number.isFinite(lufs)?lufs.toFixed(1):"—",cv:shortTermCv.toFixed(2),transient:transientRatio.toFixed(2),centroid:Math.round(centroid)};
}
function showNaturalSoundScore(buf){
  const q=naturalSoundScore(buf);
  $("naturalScore").textContent=q.total;
  $("scoreQuality").textContent=q.quality+"/100";
  $("scoreNatural").textContent=q.natural+"/100";
  $("scoreProduction").textContent=q.production+"/100";
  $("scoreTechnical").textContent=q.technical+"/100";
  $("diagDynamics").textContent=q.cv+" CV · "+q.crest+" dB crest";
  $("diagBrightness").textContent=q.centroid+" Hz";
  $("diagTransients").textContent=q.transient+" peak/RMS";
  $("diagStereo").textContent=q.side+"% side energy · "+q.corr+" corr";
  $("scoreLabel").textContent=q.total>=90?"Strong measured indicators":q.total>=75?"Generally healthy — review details":q.total>=60?"Several areas deserve listening review":"Technical or balance issues detected";
}
$("exportReport").onclick=()=>{
  const report={application:"AI Humanizer Studio V1.3",generatedAt:new Date().toISOString(),notice:"This report documents technical audio measurements and user attestations. It is not an AI-authorship certificate and does not predict distributor screening outcomes.",checks:{originalHumanVocalsRetained:$("provVocal").checked,dawSessionsStemsAndExportHistoryRetained:$("provProject").checked,sourceMaterialAndDistributionRightsReviewed:$("provRights").checked},audioMetrics:S.rendered?naturalSoundScore(S.rendered):null};
  const blob=new Blob([JSON.stringify(report,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),link=document.createElement("a");link.href=url;link.download="ai-humanizer-production-report.json";link.click();URL.revokeObjectURL(url);$("reportStatus").textContent="Production report exported.";
};

function peak4(buf){let peak=0;for(let c=0;c<buf.numberOfChannels;c++){const a=buf.getChannelData(c);for(let i=0;i<a.length;i++){const v=a[i];peak=Math.max(peak,Math.abs(v));if(i){const p=a[i-1];for(let k=1;k<4;k++)peak=Math.max(peak,Math.abs(p+(v-p)*k/4));}}}return peak;}
function master(buf){let target=$("target").value,ceiling=Math.pow(10,(+$("ceiling").value)/20),lufs=kWeightedLufs(buf),gain=1;if(target!=="off"&&Number.isFinite(lufs))gain=Math.pow(10,(+target-lufs)/20);let tp=peak4(buf),maxGain=tp>0?ceiling/tp:1;gain=Math.min(gain,maxGain);const out=new AudioBuffer({length:buf.length,numberOfChannels:buf.numberOfChannels,sampleRate:buf.sampleRate});for(let c=0;c<buf.numberOfChannels;c++){const src=buf.getChannelData(c),dst=out.getChannelData(c);for(let i=0;i<src.length;i++)dst[i]=src[i]*gain;}return out;}
function toMono(buf){const o=new AudioBuffer({length:buf.length,numberOfChannels:1,sampleRate:buf.sampleRate}),a=o.getChannelData(0);for(let c=0;c<buf.numberOfChannels;c++){const x=buf.getChannelData(c);for(let i=0;i<a.length;i++)a[i]+=x[i]/buf.numberOfChannels;}return o;}
function ditherSample(x,bits,rand){const scale=Math.pow(2,bits-1);return Math.max(-1,Math.min(1,x+(rand()-rand())/scale));}
function wav(buf,bits,dither){const ch=buf.numberOfChannels,sr=buf.sampleRate,n=buf.length,float=bits===32,bytes=float?4:bits/8,block=ch*bytes,size=n*block,ab=new ArrayBuffer(44+size),v=new DataView(ab),str=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i));};str(0,"RIFF");v.setUint32(4,36+size,true);str(8,"WAVE");str(12,"fmt ");v.setUint32(16,16,true);v.setUint16(20,float?3:1,true);v.setUint16(22,ch,true);v.setUint32(24,sr,true);v.setUint32(28,sr*block,true);v.setUint16(32,block,true);v.setUint16(34,bits,true);str(36,"data");v.setUint32(40,size,true);let o=44,seed=0x9812;const rnd=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};for(let i=0;i<n;i++)for(let c=0;c<ch;c++){let x=buf.getChannelData(c)[i];if(!float&&dither)x=ditherSample(x,bits,rnd);if(float){v.setFloat32(o,x,true);o+=4;}else if(bits===16){v.setInt16(o,x<0?x*32768:x*32767,true);o+=2;}else{let q=Math.round(x<0?x*8388608:x*8388607);v.setUint8(o,q&255);v.setUint8(o+1,(q>>8)&255);v.setUint8(o+2,(q>>16)&255);o+=3;}}return ab;}
async function render(){if(S.busy||!S.tracks.length)return;S.busy=true;$("render").disabled=true;$("export").disabled=true;try{progress(2,"Preparing stems…");await tick();let source;if(S.mode==="full"){source=S.tracks[0].buffer;}else{source=mixStems();}progress(8,"Running DSP chain…");await tick();let processed=processDSP(source,params(),progress);await tick();progress(76,"Mastering and loudness control…");await tick();processed=master(processed);if($("channels").value==="mono"&&processed.numberOfChannels>1)processed=toMono(processed);S.rendered=processed;renderStats(processed,false);showNaturalSoundScore(processed);$("outLufs").textContent=kWeightedLufs(processed).toFixed(1);$("peak").textContent=db(peak4(processed));preview(processed);$("export").disabled=false;waveform(processed);progress(100,"Render complete");msg("Master rendered. Audition it, then export WAV.","ok");}catch(e){console.error(e);msg(e.message||"Render failed.","err");}finally{S.busy=false;$("render").disabled=!S.tracks.length;}}
$("render").onclick=render;$("export").onclick=()=>{if(!S.rendered)return;const bits=+$("format").value,blob=new Blob([wav(S.rendered,bits,$("dither").checked)],{type:"audio/wav"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=`AI-Humanizer-Studio-master-${bits}bit.wav`;a.click();setTimeout(()=>URL.revokeObjectURL(url),4000);};
window.addEventListener("beforeunload",()=>{if(S.url)URL.revokeObjectURL(S.url);});
})();