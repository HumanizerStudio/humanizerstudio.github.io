/* AI Humanizer Studio V1.0.1 — independent browser DSP.
   Local-only processing. FFT analysis + 4x oversampled linked true-peak limiter. */
(() => {
"use strict";
const $ = id => document.getElementById(id);
let ctx=null, sourceBuffer=null, renderedBuffer=null, sourceNode=null;
let startedAt=0, playbackOffset=0, isPlaying=false, raf=0, bypass=false;
const ids=["eqLow","eqMid","eqHigh","monoLow","monoHigh","width","punch","deess","clip","dechirp","soft","life","warm","exciter","hiss","fadeIn","fadeOut","trim","ceiling"];
const defaults={eqLow:0,eqMid:0,eqHigh:0,monoLow:120,monoHigh:12000,width:100,punch:12,deess:15,clip:8,dechirp:8,soft:12,life:10,warm:8,exciter:5,hiss:0,fadeIn:0,fadeOut:0,trim:-1,ceiling:-1};
const outputFmt={eqLow:v=>`${v} dB`,eqMid:v=>`${v} dB`,eqHigh:v=>`${v} dB`,monoLow:v=>`${v} Hz`,monoHigh:v=>`${(v/1000).toFixed(1)} kHz`,width:v=>`${v}%`,punch:v=>`${v}%`,deess:v=>`${v}%`,clip:v=>`${v}%`,dechirp:v=>`${v}%`,soft:v=>`${v}%`,life:v=>`${v}%`,warm:v=>`${v}%`,exciter:v=>`${v}%`,hiss:v=>`${v}%`,fadeIn:v=>`${Number(v).toFixed(1)} s`,fadeOut:v=>`${Number(v).toFixed(1)} s`,trim:v=>`${Number(v).toFixed(1)} dB`,ceiling:v=>`${Number(v).toFixed(1)} dBTP`};
function settings(){const s={};ids.forEach(k=>s[k]=Number($(k).value));["eqOn","stereoOn","punchOn","refineOn","analogOn","finishOn","limiterOn"].forEach(k=>s[k]=$(k).checked);s.hardware=$("hardware").value;return s}
function updateLabels(){ids.forEach(k=>{const out=$(k+"Out");if(out)out.textContent=outputFmt[k]($(k).value)})}
ids.forEach(k=>$(k).addEventListener("input",updateLabels));updateLabels();
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const db=x=>20*Math.log10(Math.max(1e-12,x));
const fmtTime=t=>{t=Math.max(0,Math.floor(t));return `${String(Math.floor(t/60)).padStart(2,"0")}:${String(t%60).padStart(2,"0")}`};
function ensureContext(){if(!ctx)ctx=new(window.AudioContext||window.webkitAudioContext)();if(ctx.state==="suspended")ctx.resume();return ctx}

/* 4x inter-sample peak estimate using cubic interpolation (Catmull-Rom). */
function estimateTruePeak(channels){
 let peak=0;const n=channels[0].length;
 for(const d of channels){for(let i=0;i<n;i++){
  const p0=d[Math.max(0,i-1)],p1=d[i],p2=d[Math.min(n-1,i+1)],p3=d[Math.min(n-1,i+2)];
  peak=Math.max(peak,Math.abs(p1));
  for(const t of [.25,.5,.75]){
   const t2=t*t,t3=t2*t;
   const y=.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t2+(-p0+3*p1-3*p2+p3)*t3);
   peak=Math.max(peak,Math.abs(y));
  }
 }}return peak;
}

/* Radix-2 FFT, Hann-windowed mono excerpt, 8192 points. */
function fft(re,im){
 const n=re.length;
 for(let i=1,j=0;i<n;i++){let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]]}}
 for(let len=2;len<=n;len<<=1){const ang=-2*Math.PI/len,wlenR=Math.cos(ang),wlenI=Math.sin(ang);for(let i=0;i<n;i+=len){let wr=1,wi=0;for(let j=0;j<len/2;j++){const u=i+j,v=i+j+len/2,tr=re[v]*wr-im[v]*wi,ti=re[v]*wi+im[v]*wr;re[v]=re[u]-tr;im[v]=im[u]-ti;re[u]+=tr;im[u]+=ti;const nr=wr*wlenR-wi*wlenI;wi=wr*wlenI+wi*wlenR;wr=nr}}}
}
function spectralMetrics(buf){
 const N=8192,monoN=buf.length,start=Math.max(0,Math.min(monoN-N,Math.floor((monoN-N)/2))),L=buf.getChannelData(0),R=buf.numberOfChannels>1?buf.getChannelData(1):L;
 const re=new Float64Array(N),im=new Float64Array(N);
 for(let i=0;i<N;i++){const j=start+i,x=j<monoN?(L[j]+R[j])*.5:0,w=.5-.5*Math.cos(2*Math.PI*i/(N-1));re[i]=x*w}
 fft(re,im);let sum=0,weighted=0,high=0,logSum=0,count=0;
 for(let k=1;k<N/2;k++){const mag=Math.hypot(re[k],im[k]),freq=k*buf.sampleRate/N,p=mag*mag;if(!Number.isFinite(p)||p<1e-24)continue;sum+=p;weighted+=freq*p;if(freq>=8000)high+=p;logSum+=Math.log(Math.max(mag,1e-12));count++}
 let arithmetic=0;for(let k=1;k<N/2;k++)arithmetic+=Math.hypot(re[k],im[k]);arithmetic/=Math.max(1,N/2-1);
 const geometric=Math.exp(logSum/Math.max(1,count)),flatness=geometric/Math.max(1e-12,arithmetic);
 return {centroid:weighted/Math.max(sum,1e-12),highRatio:high/Math.max(sum,1e-12),flatness:clamp(flatness,0,1)};
}
function analyze(buf){
 const L=buf.getChannelData(0),R=buf.numberOfChannels>1?buf.getChannelData(1):L,N=L.length,step=Math.max(1,Math.floor(N/300000));
 let peak=0,sum=0,cross=0,ll=0,rr=0,count=0;
 for(let i=0;i<N;i+=step){const l=L[i],r=R[i];peak=Math.max(peak,Math.abs(l),Math.abs(r));sum+=(l*l+r*r)*.5;cross+=l*r;ll+=l*l;rr+=r*r;count++}
 const channels=buf.numberOfChannels>1?[L,R]:[L],rms=Math.sqrt(sum/Math.max(1,count));
 const spec=spectralMetrics(buf),truePeak=estimateTruePeak(channels);
 return {peak,rms,corr:cross/Math.sqrt(Math.max(1e-20,ll*rr)),truePeak,spec,duration:buf.duration,sampleRate:buf.sampleRate,channels:buf.numberOfChannels};
}
function setAnalysis(a){
 $("peakVal").textContent=db(a.peak).toFixed(1);$("truePeakVal").textContent=db(a.truePeak).toFixed(1);
 $("rmsVal").textContent=db(a.rms).toFixed(1);$("stereoVal").textContent=clamp(a.corr,-1,1).toFixed(2);
 $("brightVal").textContent=Math.round(a.spec.centroid).toLocaleString();$("highBandVal").textContent=(a.spec.highRatio*100).toFixed(1)+"%";$("flatnessVal").textContent=a.spec.flatness.toFixed(2);
 const notes=[];if(a.corr<.15)notes.push("Stereo correlation is low; check mono compatibility.");if(a.corr>.97)notes.push("The mix is close to mono.");if(db(a.truePeak)>-1)notes.push("Estimated true peak is close to full scale; the limiter is enabled at a conservative ceiling.");
 if(a.spec.centroid>6500||a.spec.highRatio>.18)notes.push("High-frequency energy is prominent; audition gentle de-essing and softening.");
 if(a.spec.flatness>.35)notes.push("The spectrum is relatively noise-like or dense; avoid excessive excitation.");if(!notes.length)notes.push("No extreme issue detected by the analyzer. Use adaptive settings as a starting point and trust your ears.");
 $("analysisNote").textContent=notes.join(" ");$("engineState").textContent="ANALYZED";
}
function adaptive(a){
 const s={...defaults};
 if(a.corr<.55){s.width=90;s.monoLow=130}
 if(a.spec.centroid>6500||a.spec.highRatio>.18){s.eqHigh=-1.1;s.deess=22;s.soft=15;s.monoHigh=11500}
 if(a.spec.centroid<2800){s.eqHigh=.6;s.exciter=7}
 if(db(a.truePeak)>-1)s.trim=-1.5;
 if(a.rms<.12)s.punch=15;
 Object.entries(s).forEach(([k,v])=>{if($(k))$(k).value=v});updateLabels();
 $("analysisNote").textContent+=" Adaptive values loaded; all controls remain editable.";
}
function drawWave(buf){
 const c=$("waveform"),g=c.getContext("2d"),w=c.width,h=c.height;g.clearRect(0,0,w,h);g.fillStyle="#11161b";g.fillRect(0,0,w,h);g.strokeStyle="#28323b";g.beginPath();g.moveTo(0,h/2);g.lineTo(w,h/2);g.stroke();
 const data=buf.getChannelData(0),step=Math.max(1,Math.floor(data.length/w));g.strokeStyle="#b8f36b";g.globalAlpha=.85;g.lineWidth=1;
 for(let x=0;x<w;x++){let mn=1,mx=-1;for(let j=0;j<step;j++){const v=data[x*step+j]||0;mn=Math.min(mn,v);mx=Math.max(mx,v)}g.beginPath();g.moveTo(x,h/2-mx*h*.43);g.lineTo(x,h/2-mn*h*.43);g.stroke()}g.globalAlpha=1;$("waveEmpty").style.display="none";
}
function currentBuffer(){return bypass?sourceBuffer:(renderedBuffer||sourceBuffer)}
function haltNode(){if(sourceNode){sourceNode.onended=null;try{sourceNode.stop()}catch{}sourceNode.disconnect();sourceNode=null}}
function stop(){haltNode();isPlaying=false;playbackOffset=0;cancelAnimationFrame(raf);$("playBtn").textContent="▶ Play";$("progressBar").style.width="0%";const b=currentBuffer();$("timeReadout").textContent=`00:00 / ${fmtTime(b?.duration||0)}`}
function pause(){if(!isPlaying)return;playbackOffset=Math.min(currentBuffer().duration,playbackOffset+ctx.currentTime-startedAt);haltNode();isPlaying=false;cancelAnimationFrame(raf);$("playBtn").textContent="▶ Resume"}
function play(){
 const b=currentBuffer();if(!b)return;const c=ensureContext();haltNode();sourceNode=c.createBufferSource();sourceNode.buffer=b;sourceNode.connect(c.destination);const offset=clamp(playbackOffset,0,Math.max(0,b.duration-.001));sourceNode.start(0,offset);startedAt=c.currentTime;isPlaying=true;$("playBtn").textContent="Ⅱ Pause";
 sourceNode.onended=()=>{if(isPlaying){isPlaying=false;playbackOffset=0;$("playBtn").textContent="▶ Play"}};
 tick();
}
function tick(){if(!isPlaying)return;const b=currentBuffer(),t=playbackOffset+ctx.currentTime-startedAt,p=clamp(t/b.duration,0,1);$("progressBar").style.width=(p*100)+"%";$("timeReadout").textContent=`${fmtTime(t)} / ${fmtTime(b.duration)}`;raf=requestAnimationFrame(tick)}
function biquad(data,sr,type,freq,Q,gainDb){
 const A=Math.pow(10,gainDb/40),w=2*Math.PI*freq/sr,c=Math.cos(w),sn=Math.sin(w),alpha=sn/(2*Q);let b0,b1,b2,a0,a1,a2;
 if(type==="peaking"){b0=1+alpha*A;b1=-2*c;b2=1-alpha*A;a0=1+alpha/A;a1=-2*c;a2=1-alpha/A}
 else if(type==="lowshelf"){const beta=2*Math.sqrt(A)*alpha;b0=A*((A+1)-(A-1)*c+beta);b1=2*A*((A-1)-(A+1)*c);b2=A*((A+1)-(A-1)*c-beta);a0=(A+1)+(A-1)*c+beta;a1=-2*((A-1)+(A+1)*c);a2=(A+1)+(A-1)*c-beta}
 else{const beta=2*Math.sqrt(A)*alpha;b0=A*((A+1)+(A-1)*c+beta);b1=-2*A*((A-1)+(A+1)*c);b2=A*((A+1)+(A-1)*c-beta);a0=(A+1)-(A-1)*c+beta;a1=2*((A-1)-(A+1)*c);a2=(A+1)-(A-1)*c-beta}
 b0/=a0;b1/=a0;b2/=a0;a1/=a0;a2/=a0;let x1=0,x2=0,y1=0,y2=0;
 for(let i=0;i<data.length;i++){const x=data[i],y=b0*x+b1*x1+b2*x2-a1*y1-a2*y2;data[i]=y;x2=x1;x1=x;y2=y1;y1=y}
}
function onePole(data,sr,cutoff){const rc=1/(2*Math.PI*cutoff),dt=1/sr,alpha=dt/(rc+dt);let y=0;for(let i=0;i<data.length;i++){y+=alpha*(data[i]-y);data[i]=y}}
function saturate(x,drive,kind){if(drive<=0)return x;const z=x*(1+drive*7);if(kind==="tube")return Math.tanh(z*.9)*.9;if(kind==="tape")return z/(1+Math.abs(z)*.65);if(kind==="console")return Math.atan(z*1.15)/1.15;return Math.tanh(z)}
function applyTruePeakLimiter(data,sr,ceilingDb){
 const n=data[0].length,look=Math.max(1,Math.ceil(sr*.005)),release=Math.exp(-1/(.080*sr)),ceiling=Math.pow(10,ceilingDb/20),peak=new Float32Array(n);
 // Linked stereo detector; four reconstructed points per sample interval.
 for(let i=0;i<n;i++){let p=0;for(const d of data){const p0=d[Math.max(0,i-1)],p1=d[i],p2=d[Math.min(n-1,i+1)],p3=d[Math.min(n-1,i+2)];p=Math.max(p,Math.abs(p1));for(const t of [.25,.5,.75]){const t2=t*t,t3=t2*t,y=.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t2+(-p0+3*p1-3*p2+p3)*t3);p=Math.max(p,Math.abs(y))}}peak[i]=p}
 // Reverse monotonic deque gives maximum detector level in the 5 ms lookahead window.
 const deque=new Int32Array(n+1),futureMax=new Float32Array(n);let head=0,tail=0;
 for(let i=n-1;i>=0;i--){while(head<tail&&deque[head]>i+look)head++;while(head<tail&&peak[deque[tail-1]]<=peak[i])tail--;if(head===tail)tail=head;deque[tail++]=i;futureMax[i]=peak[deque[head]]}
 // Forward gain smoothing: attack is immediate, release recovers after the transient.
 let gain=1;
 for(let i=0;i<n;i++){const target=Math.min(1,ceiling/Math.max(futureMax[i],1e-12));if(target<gain)gain=target;else gain=target+(gain-target)*release;for(const d of data)d[i]=clamp(d[i]*gain,-ceiling,ceiling)}
}
function processBuffer(input,s){
 const sr=input.sampleRate,n=input.length,ch=Math.min(2,input.numberOfChannels),out=new AudioBuffer({length:n,numberOfChannels:ch,sampleRate:sr}),data=[];
 for(let c=0;c<ch;c++)data.push(new Float32Array(input.getChannelData(c)));
 if(s.eqOn)for(const d of data){if(Math.abs(s.eqLow)>.01)biquad(d,sr,"lowshelf",110,.707,s.eqLow);if(Math.abs(s.eqMid)>.01)biquad(d,sr,"peaking",2800,.8,s.eqMid);if(Math.abs(s.eqHigh)>.01)biquad(d,sr,"highshelf",8500,.707,s.eqHigh)}
 if(s.refineOn&&s.soft+s.deess>0)for(const d of data){const low=new Float32Array(d);onePole(low,sr,5200);let env=0;for(let i=0;i<n;i++){const high=d[i]-low[i];env=env*.995+Math.abs(high)*.005;const reduction=clamp((env-.018)*s.deess*.018+s.soft*.001,0,.55);d[i]=low[i]+high*(1-reduction)}}
 if(s.refineOn&&s.dechirp>0)for(const d of data){const original=new Float32Array(d),depth=s.dechirp/100;for(let i=0;i<n;i++){const ms=1.7+.35*Math.sin(2*Math.PI*i/sr*.23),delay=Math.max(1,Math.floor(ms*sr/1000));d[i]=original[i]*(1-depth*.22)-original[Math.max(0,i-delay)]*depth*.12}}
 if(s.punchOn&&s.punch>0)for(const d of data){let fast=0,slow=0;const amount=s.punch/100;for(let i=0;i<n;i++){const a=Math.abs(d[i]);fast=fast*.72+a*.28;slow=slow*.992+a*.008;d[i]+=Math.sign(d[i])*Math.max(0,fast-slow*1.08)*amount*1.7}}
 if(s.analogOn)for(const d of data){const life=s.life/100,warm=s.warm/100,exc=s.exciter/100,low=new Float32Array(d);onePole(low,sr,220);for(let i=0;i<n;i++){let x=saturate(d[i],life*.22,"tape");x=saturate(x,warm*.35,"tube");x+=Math.tanh((x-low[i])*3)*exc*.10;d[i]=x}}
 if(ch===2&&s.stereoOn){const l=data[0],r=data[1],lowL=new Float32Array(l),lowR=new Float32Array(r),hiL=new Float32Array(l),hiR=new Float32Array(r);onePole(lowL,sr,s.monoLow);onePole(lowR,sr,s.monoLow);onePole(hiL,sr,s.monoHigh);onePole(hiR,sr,s.monoHigh);const width=s.width/100,lowMono=.9,highMono=clamp((s.monoHigh-6000)/12000,0,.9);for(let i=0;i<n;i++){const mid=(l[i]+r[i])*.5,side=(l[i]-r[i])*.5*width,lowSide=(lowL[i]-lowR[i])*.5*width,highSide=(side-(hiL[i]-hiR[i])*.5*width);const sideOut=side-lowSide*lowMono-highSide*highMono;l[i]=mid+sideOut;r[i]=mid-sideOut}}
 if(s.finishOn&&s.hiss>0){let seed=0x12345678;const rand=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296*2-1};for(let i=0;i<n;i++){const noise=rand()*s.hiss*.00045*(.55+.45*Math.sin(2*Math.PI*i/sr*.17));for(let c=0;c<ch;c++)data[c][i]+=noise}}
 const trim=Math.pow(10,s.trim/20),fadeIn=s.finishOn?s.fadeIn:0,fadeOut=s.finishOn?s.fadeOut:0;
 for(let c=0;c<ch;c++){const d=data[c];for(let i=0;i<n;i++){let gain=1,t=i/sr;if(fadeIn>0&&t<fadeIn)gain*=t/fadeIn;if(fadeOut>0&&t>input.duration-fadeOut)gain*=clamp((input.duration-t)/fadeOut,0,1);let x=d[i]*trim*gain;if(s.punchOn&&s.clip>0)x=saturate(x,s.clip/100,s.hardware==="off"?"soft":s.hardware);else if(s.hardware!=="off")x=saturate(x,.035,s.hardware);d[i]=x}}
 if(s.limiterOn)applyTruePeakLimiter(data,sr,s.ceiling);
 for(let c=0;c<ch;c++)out.copyToChannel(data[c],c);return out;
}
async function render(){if(!sourceBuffer)return;stop();$("applyBtn").disabled=true;$("renderStatus").textContent="Rendering audio locally…";$("engineState").textContent="PROCESSING";await new Promise(r=>setTimeout(r,20));try{renderedBuffer=processBuffer(sourceBuffer,settings());$("renderStatus").innerHTML='<span class="dot"></span> Render complete · 4× true-peak limiter '+(settings().limiterOn?"enabled":"bypassed");$("exportBtn").disabled=false;$("playBtn").disabled=false;$("bypassBtn").disabled=false;bypass=false;$("bypassBtn").textContent="◎ Compare: Processed";drawWave(renderedBuffer)}catch(e){console.error(e);$("renderStatus").textContent="Render failed: "+e.message}finally{$("applyBtn").disabled=false;$("engineState").textContent="READY"}}
function wavBlob(buf,bits){const ch=buf.numberOfChannels,n=buf.length,sr=buf.sampleRate,float=bits===32,bytes=bits/8,block=ch*bytes,view=new DataView(new ArrayBuffer(44+n*block));let o=0;const str=s=>{for(let i=0;i<s.length;i++)view.setUint8(o++,s.charCodeAt(i))};str("RIFF");view.setUint32(o,36+n*block,true);o+=4;str("WAVE");str("fmt ");view.setUint32(o,16,true);o+=4;view.setUint16(o,float?3:1,true);o+=2;view.setUint16(o,ch,true);o+=2;view.setUint32(o,sr,true);o+=4;view.setUint32(o,sr*block,true);o+=4;view.setUint16(o,block,true);o+=2;view.setUint16(o,bits,true);o+=2;str("data");view.setUint32(o,n*block,true);o+=4;const channels=Array.from({length:ch},(_,c)=>buf.getChannelData(c));for(let i=0;i<n;i++)for(let c=0;c<ch;c++){const x=clamp(channels[c][i],-1,1);if(float){view.setFloat32(o,x,true);o+=4}else if(bits===16){view.setInt16(o,x<0?x*32768:x*32767,true);o+=2}else{const v=x<0?x*8388608:x*8388607;view.setUint8(o,v&255);view.setUint8(o+1,(v>>8)&255);view.setUint8(o+2,(v>>16)&255);o+=3}}return new Blob([view],{type:"audio/wav"})}
async function loadFile(file){if(!file)return;if(file.size>800*1024*1024){alert("This browser build limits source files to 800 MB. Try a shorter or lower sample-rate render.");return}try{const c=ensureContext(),arrayBuffer=await file.arrayBuffer(),buf=await c.decodeAudioData(arrayBuffer);if(buf.numberOfChannels>2){alert("V1.0.1 supports mono or stereo source audio. Please export a stereo WAV and import it again.");return}sourceBuffer=buf;renderedBuffer=null;stop();$("fileStatus").textContent="SOURCE LOADED";$("trackMeta").innerHTML=`<span>${file.name.replace(/[<>]/g,"")}</span><span>${buf.numberOfChannels} ch · ${buf.sampleRate} Hz</span><span>${fmtTime(buf.duration)} · ${(file.size/1048576).toFixed(1)} MB</span>`;$("playBtn").disabled=false;$("stopBtn").disabled=false;$("analyzeBtn").disabled=false;$("applyBtn").disabled=false;$("exportBtn").disabled=true;$("bypassBtn").disabled=false;$("renderStatus").textContent="Source loaded · analyze and render";drawWave(buf);const a=analyze(buf);setAnalysis(a);adaptive(a)}catch(e){console.error(e);alert("Could not decode this audio file: "+e.message)}}
$("fileInput").addEventListener("change",e=>loadFile(e.target.files[0]));
const dz=$("dropzone");["dragenter","dragover"].forEach(ev=>dz.addEventListener(ev,e=>{e.preventDefault();dz.classList.add("drag")}));["dragleave","drop"].forEach(ev=>dz.addEventListener(ev,e=>{e.preventDefault();dz.classList.remove("drag")}));dz.addEventListener("drop",e=>loadFile(e.dataTransfer.files[0]));
$("analyzeBtn").onclick=()=>{if(sourceBuffer){const a=analyze(sourceBuffer);setAnalysis(a);adaptive(a)}};
$("applyBtn").onclick=render;
$("playBtn").onclick=()=>{if(isPlaying)pause();else play()};
$("stopBtn").onclick=stop;
$("bypassBtn").onclick=()=>{if(!sourceBuffer)return;const wasPlaying=isPlaying;if(wasPlaying)pause();bypass=!bypass;$("bypassBtn").textContent=bypass?"◎ Compare: Original":"◎ Compare: Processed";if(wasPlaying)play()};
$("exportBtn").onclick=()=>{if(!renderedBuffer)return;const bits=Number($("bitDepth").value),blob=wavBlob(renderedBuffer,bits),a=document.createElement("a"),url=URL.createObjectURL(blob);a.href=url;a.download=`AI-Humanizer-Studio-V1.0.1-Master-${bits}bit.wav`;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);$("renderStatus").textContent=`Exported ${bits}-bit WAV`};
$("resetBtn").onclick=()=>{Object.entries(defaults).forEach(([k,v])=>$(k).value=v);["eqOn","stereoOn","punchOn","refineOn","analogOn","finishOn","limiterOn"].forEach(k=>$(k).checked=true);$("hardware").value="soft";updateLabels();renderedBuffer=null;$("exportBtn").disabled=true;$("renderStatus").textContent="Settings reset · render to create a new master"};
window.addEventListener("beforeunload",()=>{stop();if(ctx)ctx.close()});
})();