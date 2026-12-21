(function(){
"use strict";

var STORE="gns_room_v1", CATSTORE="gns_cat_v1";
var COLORS=["#2ad6c7","#ff3b6b","#f5b544","#a78bfa","#4a9eff","#3ddc97","#ff8a5c","#e879f9"];

/* القائمة الاحتياطية: الموديلات المجانية الموجودة في OpenRouter وقت بناء الصفحة + الافتراضية */
var FALLBACK=[
 {id:"z-ai/glm-5.3:free",name:"Z.ai: GLM 5.3 (free)",free:true,pin:0,pout:0},
 {id:"google/gemma-4-31b-it:free",name:"Google: Gemma 4 31B (free)",free:true,pin:0,pout:0},
 {id:"google/gemma-4-26b-a4b-it:free",name:"Google: Gemma 4 26B A4B (free)",free:true,pin:0,pout:0},
 {id:"nvidia/nemotron-3-ultra-550b-a55b:free",name:"NVIDIA: Nemotron 3 Ultra (free)",free:true,pin:0,pout:0},
 {id:"nvidia/nemotron-3.5-lightning:free",name:"NVIDIA: Nemotron 3.5 Lightning (free)",free:true,pin:0,pout:0},
 {id:"nvidia/nemotron-3.5-super-vl:free",name:"NVIDIA: Nemotron 3.5 Super VL (free)",free:true,pin:0,pout:0},
 {id:"nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",name:"NVIDIA: Nemotron 3 Nano Omni (free)",free:true,pin:0,pout:0},
 {id:"prime-intellect/intellect-4:free",name:"Prime Intellect: INTELLECT-4 (free)",free:true,pin:0,pout:0},
 {id:"recursive/flint-v1.1:free",name:"Recursive: Flint 1.1 (free)",free:true,pin:0,pout:0},
 {id:"liquid/lfm-3-1.7b:free",name:"LiquidAI: LFM3-1.7B (free)",free:true,pin:0,pout:0},
 {id:"openrouter/free",name:"Free Models Router",free:true,pin:0,pout:0},
 {id:"deepseek/deepseek-v4-flash-0731",name:"DeepSeek: DeepSeek V4 Flash 0731",free:false,pin:0.00000006,pout:0.00000018},
 {id:"anthropic/claude-haiku-5.5",name:"Anthropic: Claude Haiku 5.5",free:false,pin:0.0000001,pout:0.0000005},
 {id:"x-ai/grok-4.3",name:"xAI: Grok 4.3",free:false,pin:0.00000125,pout:0.0000025},
 {id:"google/gemini-4-hydrogen",name:"Google: Gemini 4 Hydrogen",free:false,pin:0.0000015,pout:0.0000075}
];

var defaults={
  key:"", demo:true, rounds:1,
  models:[
    {id:"google/gemini-4-hydrogen",name:"Gemini",on:true,color:COLORS[0]},
    {id:"anthropic/claude-haiku-5.5",name:"Claude",on:true,color:COLORS[1]},
    {id:"x-ai/grok-4.3",name:"Grok",on:true,color:COLORS[2]},
    {id:"deepseek/deepseek-v4-flash-0731",name:"DeepSeek",on:true,color:COLORS[3]}
  ],
  messages:[]
};

function uid(){return Math.random().toString(36).slice(2,9);}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c];});}
function initial(name){var m=String(name).trim().charAt(0);return m||"?";}
function shortId(id){ var p=String(id).split("/"); return p[p.length-1]; }
function hash(s){var h=0;for(var i=0;i<s.length;i++){h=(h*31+s.charCodeAt(i))|0;}return h;}

/* ---------------- state ---------------- */
var S=load();
function migrate(o){
  if(o.ver===2) return o;
  var map={
    "google/gemini-2.5-flash":"google/gemini-4-hydrogen",
    "anthropic/claude-3.7-sonnet":"anthropic/claude-haiku-5.5",
    "x-ai/grok-4":"x-ai/grok-4.3",
    "deepseek/deepseek-v4-flash":"deepseek/deepseek-v4-flash-0731"
  };
  o.models=o.models||[];
  o.models.forEach(function(m){ if(map[m.id]) m.id=map[m.id]; });
  var hasDS=o.models.some(function(m){ return m.id.indexOf("deepseek/deepseek-v4-flash")===0; });
  if(!hasDS) o.models.push({id:"deepseek/deepseek-v4-flash-0731",name:"DeepSeek",on:true,color:COLORS[o.models.length%COLORS.length]});
  o.ver=2;
  return o;
}
function load(){
  try{
    var raw=localStorage.getItem(STORE);
    if(!raw) return JSON.parse(JSON.stringify(defaults));
    var o=JSON.parse(raw);
    o.models=o.models||JSON.parse(JSON.stringify(defaults.models));
    o.messages=o.messages||[];
    if(typeof o.rounds!=="number") o.rounds=1;
    if(typeof o.demo!=="boolean") o.demo=true;
    return migrate(o);
  }catch(e){ return JSON.parse(JSON.stringify(defaults)); }
}
function save(){
  try{ localStorage.setItem(STORE,JSON.stringify({ver:2,key:S.key,demo:S.demo,rounds:S.rounds,drawer:S.drawer,models:S.models,messages:S.messages.slice(-120)})); }catch(e){}
}

/* ---------------- catalog (live from OpenRouter) ---------------- */
var CAT={at:0,models:FALLBACK.slice()};
function loadCat(){
  try{
    var o=JSON.parse(localStorage.getItem(CATSTORE)||"null");
    if(o&&o.models&&o.models.length){ CAT=o; }
  }catch(e){}
}
function catFind(id){
  for(var i=0;i<CAT.models.length;i++){ if(CAT.models[i].id===id) return CAT.models[i]; }
  for(var j=0;j<FALLBACK.length;j++){ if(FALLBACK[j].id===id) return FALLBACK[j]; }
  return null;
}
function priceLabel(m){
  if(!m) return "";
  if(m.free) return "مجاني";
  var pin=(m.pin||0)*1000000, pout=(m.pout||0)*1000000;
  var f=function(n){ return n>=1 ? n.toFixed(2).replace(/\.00$/,"") : n.toFixed(3).replace(/0+$/,"").replace(/\.$/,""); };
  return "$"+f(pin)+" / $"+f(pout)+" لكل مليون";
}
function priceShort(m){
  if(!m) return "";
  if(m.free) return "مجاني";
  var f=function(n){ n=n*1000000; return n>=1 ? n.toFixed(2).replace(/\.00$/,"") : n.toFixed(3).replace(/0+$/,"").replace(/\.$/,""); };
  return "$"+f(m.pin)+" / $"+f(m.pout);
}
var refreshing=false;
async function refreshCat(force){
  if(refreshing) return;
  if(!force && CAT.at && Date.now()-CAT.at < 6*3600*1000 && CAT.models.length>FALLBACK.length) return;
  refreshing=true;
  try{
    var r=await fetch("https://openrouter.ai/api/v1/models");
    if(!r.ok) throw new Error("bad");
    var d=await r.json();
    var arr=(d.data||[]).filter(function(m){
      var om=(m.architecture&&m.architecture.output_modalities)||["text"];
      if(om.indexOf("text")<0) return false;
      if(/lyria/i.test(m.id)) return false;
      if(/^scaledown\//i.test(m.id)) return false;
      if(/^~/.test(m.id)) return false;
      if(/:batch$/.test(m.id)) return false;
      return true;
    }).map(function(m){
      var pin=parseFloat((m.pricing&&m.pricing.prompt)||0)||0;
      var pout=parseFloat((m.pricing&&m.pricing.completion)||0)||0;
      return {id:m.id,name:m.name||m.id,free:(pin===0&&pout===0),pin:pin,pout:pout};
    });
    arr.sort(function(a,b){
      if(a.free!==b.free) return a.free?-1:1;
      if(a.free) return a.name.localeCompare(b.name);
      return a.pin-b.pin;
    });
    if(arr.length){ CAT={at:Date.now(),models:arr}; try{localStorage.setItem(CATSTORE,JSON.stringify(CAT));}catch(e){} }
    $("mStatus").className="status ok";
    $("mStatus").textContent=freeCount()+" موديل مجاني من "+CAT.models.length+" · السعر لكل مليون توكن (دخل / خرج)";
  }catch(e){
    $("mStatus").className="status";
    $("mStatus").textContent="مقدرتش أجيب القائمة الحية دلوقتي — دي آخر قائمة محفوظة.";
  }finally{ refreshing=false; renderMList(); renderPeople(); }
}
function freeCount(){ var n=0; CAT.models.forEach(function(m){ if(m.free) n++; }); return n; }

/* ---------------- render ---------------- */
var $=function(id){return document.getElementById(id);};
var chatEl,peopleEl,inputEl,sendEl,pillEl;
function initRefs(){ chatEl=$("chat"); peopleEl=$("people"); inputEl=$("input"); sendEl=$("btnSend"); pillEl=$("pill"); sheet=$("sheet"); backdrop=$("backdrop"); }

function renderPeople(){
  peopleEl.innerHTML="";
  S.models.forEach(function(m){
    var meta=catFind(m.id);
    var d=document.createElement("div");
    d.className="person"+(m.on?" on":"");
    d.style.setProperty("--c",m.color);
    var cls = meta ? (meta.free?'free':'paid') : '';
    var line = meta ? (meta.free ? 'مجاني' : priceShort(meta)) : shortId(m.id);
    d.innerHTML='<span class="av">'+esc(initial(m.name))+'</span>'+
      '<span class="nm"><b>'+esc(m.name)+'</b><small class="'+cls+'">'+esc(line)+'</small></span>'+
      '<button class="sw" role="switch" aria-checked="'+(m.on?"true":"false")+'" aria-label="'+esc(m.name)+'"></button>';
    d.querySelector(".sw").addEventListener("click",function(){
      m.on=!m.on; save(); renderPeople(); updatePill();
    });
    peopleEl.appendChild(d);
  });
  var add=document.createElement("button");
  add.className="add"; add.id="btnAdd"; add.innerHTML='<span>+</span> ضيف موديل';
  add.addEventListener("click",openSheet);
  peopleEl.appendChild(add);
  var onN=S.models.filter(function(m){return m.on;}).length;
  $("pcount").textContent = onN + " موديل شغال";
  var dots=S.models.slice(0,14).map(function(m){ return '<i class="'+(m.on?"":"off")+'" style="--c:'+m.color+'"></i>'; }).join("");
  if(S.models.length>14) dots+='<i style="--c:#8b867d"></i>';
  $("pdots").innerHTML = dots;
}

function setDrawer(open,persist){
  var panel=$("panel"), tog=$("ptoggle");
  if(open) panel.classList.add("open"); else panel.classList.remove("open");
  tog.setAttribute("aria-expanded", open?"true":"false");
  if(persist){ S.drawer=open?1:0; save(); }
}
function toggleDrawer(){ setDrawer(!$("panel").classList.contains("open"), true); }

function updatePill(){
  var live = S.key && !S.demo;
  pillEl.className="pill "+(live?"live":"demo");
  pillEl.textContent = live ? "متصل" : "تجريبي";
  $("sub").textContent = "محمد + الموديلات · كل واحد يسمع اللي قبله";
}

function bubbleHTML(m){
  if(m.role==="user"){
    return '<div class="msg me"><div class="bubble">'+esc(m.text)+'</div><div class="meta">'+esc(m.time||"")+'</div></div>';
  }
  var model=S.models.filter(function(x){return x.id===m.model;})[0]||{name:m.name||"موديل",color:"#2ad6c7"};
  return '<div class="msg ai'+(m.err?" err":"")+'" style="--c:'+model.color+'">'+
    '<div class="who"><span class="av">'+esc(initial(model.name))+'</span><b>'+esc(model.name)+'</b><small>'+esc(m.model||"")+'</small></div>'+
    '<div class="bubble">'+esc(m.text)+'</div></div>';
}

function renderChat(){
  if(!S.messages.length){
    chatEl.innerHTML='<div class="empty"><b>الأوضة فاضية</b>اكتب أول فكرة تحت، وكل موديل شغال هيرد عليك بالترتيب.<br>وضع التجربة شغال دلوقتي — ردود جاهزة عشان تشوف الشكل.</div>';
    return;
  }
  chatEl.innerHTML=S.messages.map(bubbleHTML).join("");
  scrollBottom();
}
function scrollBottom(){ requestAnimationFrame(function(){ chatEl.scrollTop=chatEl.scrollHeight; }); }

function typingCard(model){
  var d=document.createElement("div");
  d.className="msg ai"; d.style.setProperty("--c",model.color);
  d.innerHTML='<div class="who"><span class="av">'+esc(initial(model.name))+'</span><b>'+esc(model.name)+'</b><small>'+esc(model.id)+'</small></div>'+
    '<div class="bubble"><span class="dots"><i></i><i></i><i></i></span></div>';
  chatEl.appendChild(d); scrollBottom(); return d;
}

/* ---------------- demo engine ---------------- */
var DEMO={
  "google/gemini-4-hydrogen":{
    open:["خليني أبدأ بزاوية عملية:","أنا هبص للموضوع من ناحية التنفيذ:","فكرة حلوة، وأنا هكمّل عليها:"],
    mid:["اللي قبلي ركّز على الأساس — أنا هزوّد الخطوة اللي بعده.","كلام اللي قبلي مظبوط، بس فيه حاجة ناقصة: الجمهور نفسه."],
    body:["اللي فهمته: \"%s\". لو ده الهدف، أنا هقسّمها ٣ خطوات كل واحدة تخلص في يوم: تجهيز، نشر، وقياس.","أنا شايف إن أنسب بداية نسخة بسيطة، وبعدين نزوّد على أساس الأرقام.","خليني أختصر: الفكرة واضحة، والمحتاج ترتيب أولويات. تحب نبدأ بإيه الأسبوع ده؟"],
    close:["رأيي: ابدأ صغير وقيس النتيجة.","لو تحب، أعملك قائمة خطوات مرتّبة."]
  },
  "anthropic/claude-haiku-5.5":{
    open:["قبل ما أرد، خليني أتأكد إني فاهم صح:","أنا هبص للموضوع من ناحية الإحساس والتجربة:","نقطة مهمة قبل أي كلام:"],
    mid:["اللي قبلي قال كلام منطقي، وأنا هختلف معاه في حاجة واحدة بس.","أنا مع اللي قبلي في التنفيذ، بس مش في الترتيب."],
    body:["إنت قلت \"%s\" — ده معناه إن الهدف مش مجرد حاجة تتنشر، ده إحساس كامل. فأنا هبدأ من الفكرة واللون، وبعدها المحتوى.","اللي بيفرق هنا مش عدد الحاجات، ده إن كل حاجة ليها سبب واضح.","لو كل عنصر في مكانه الصح، الناس هتفهم من غير ما تقرا كتير."],
    close:["أقترح نجرّب على مجموعة صغيرة الأول قبل ما نصرف.","لو عايز، أرتّب الأفكار في نقاط قصيرة."]
  },
  "x-ai/grok-4.3":{
    open:["خليني أكون صريح:","أنا هدخل على الموضوع من غير لف:","بسرعة، وبمنطق مختلف شوية:"],
    mid:["اللي قبلي كان مؤدب زيادة — أنا هقولها مباشرة.","كلام اللي قبلي حلو، بس فيه مخاطرة محدش قالها."],
    body:["\"%s\" — أسرع طريق إنك تعمل نسخة شغالة النهارده، وبعدها تحسّن. الكمال بيأجل كل حاجة.","الناس بتحكم في أول ٣ ثواني. لو أول حاجة شافوها مشدّتش، الباقي مش مهم.","لو استنيت كل حاجة تكون جاهزة، مش هتنشر. انشر وهي شغالة."],
    close:["قراري: انشر تجربة، وشوف رد الفعل.","مش لازم تتفق معايا، بس فكر فيها."]
  },
  "deepseek/deepseek-v4-flash-0731":{
    open:["أنا هدخل من ناحية التكلفة والكفاءة:","خليني أفكّها لأرقام:","من غير كلام كتير:"],
    mid:["اللي قبلي كلامه منطقي، بس غالي. أنا هقول النسخة الأرخص.","أنا مع اللي قبلي في الفكرة، ومش معاه في التكلفة."],
    body:["\"%s\" — لو حسبناها، أنا شايف إن ٧٠٪ من الشغل ممكن يتعمل بمحتوى بسيط ومتكرر، و٣٠٪ بس محتاج إنتاج تقيل.","اللي بيوقف الناس عادة مش الفكرة، ده إنهم بيبدأوا بكل حاجة مرة واحدة.","خد أول خطوة بس النهارده، والباقي بكرة."],
    close:["رأيي: قلّل المصاريف، وزوّد التجارب.","لو تحب، أحسبلك السيناريو بالأرقام."]
  }
};
var GENERIC=[
  {open:["خليني أقول حاجة قبل أي رد:","من زاوية تانية:"],mid:["اللي قبلي قال نقطة حلوة، وأنا هبني عليها.","أنا شايف الموضوع غير كده شوية."],body:["اللي فهمته: \"%s\". أنا شايف إن البداية الصح إنك تجرّب أسرع نسخة ممكنة وتشوف النتيجة.","\"%s\" — ده محتاج قرار واضح من الأول: إنت عايز نتيجة سريعة ولا حاجة متقنة؟"],close:["رأيي: جرّب، وشوف.","قولّي لو تحب نفصّلها أكتر."]},
  {open:["نقطة مهمة:","أنا هبص للموضوع من ناحية الناس:"],mid:["كلام اللي قبلي فيه جزء صح، بس مش كله.","أنا مع اللي قبلي، بس هضيف حاجة."],body:["إنت قلت \"%s\" — أهم حاجة إن الناس تفهم الفكرة في أول سطر.","اللي بيفرق مش الشكل، ده الوضوح."],close:["أقترح نبدأ بحاجة واحدة بس.","لو عايز، أرتّبها في نقاط."]},
  {open:["بصراحة:","بسرعة:"],mid:["اللي قبلي لفّ كتير — أنا هختصر.","أنا شايف عكس اللي قبلي في نقطة واحدة."],body:["\"%s\" — التنفيذ أهم من الكلام. اعملها النهارده.","لو مستني الظروف تبقى مثالية، مش هتعملها."],close:["قراري: ابدأ.","فكر فيها."]}
];
function personaFor(id){
  if(DEMO[id]) return DEMO[id];
  return GENERIC[Math.abs(hash(id))%GENERIC.length];
}
function demoReply(model,userText,prevText,round){
  var p=personaFor(model.id);
  var pick=function(a,i){return a[(i+round)%a.length];};
  var i=Math.abs(hash(model.id+userText))%3;
  var short=userText.replace(/\s+/g," ").slice(0,60);
  var out=[];
  out.push(round===0?pick(p.open,i):pick(p.open,(i+1)%3));
  if(prevText) out.push(pick(p.mid,(i+round)%3));
  out.push(pick(p.body,i).replace("%s",short));
  out.push(pick(p.close,i));
  return out.join(" ");
}

/* ---------------- sending ---------------- */
var busy=false, abortCtl=null;
function setBusy(b){
  busy=b;
  sendEl.disabled=false;
  if(b){ sendEl.classList.add("stop"); sendEl.innerHTML='<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>'; }
  else { sendEl.classList.remove("stop"); sendEl.innerHTML='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3.4 20.4 21 12 3.4 3.6 3.4 10.1 15 12 3.4 13.9z"/></svg>'; }
}
function nowTime(){
  var d=new Date();
  return String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0");
}
function historyFor(){
  return S.messages.filter(function(m){return !m.err;}).map(function(m){
    if(m.role==="user") return {role:"user",content:m.text};
    return {role:"assistant",content:"["+(m.name||m.model)+"] "+m.text};
  });
}
async function realReply(model,sys,hist){
  var r=await fetch("https://openrouter.ai/api/v1/chat/completions",{
    method:"POST",
    headers:{"Content-Type":"application/json","Authorization":"Bearer "+S.key,"HTTP-Referer":location.origin,"X-Title":"GeNiuS Ideas Room"},
    body:JSON.stringify({model:model.id,temperature:0.7,messages:[{role:"system",content:sys}].concat(hist)}),
    signal:abortCtl?abortCtl.signal:undefined
  });
  if(!r.ok){
    var t="";
    try{ var j=await r.json(); t=(j.error&&(j.error.message||j.error))||""; }catch(e){}
    if(r.status===401) throw new Error("المفتاح مرفوض من OpenRouter. راجع المفتاح في الإعدادات.");
    if(r.status===402) throw new Error("رصيد OpenRouter خلص. اشحن الحساب أو اختار موديل مجاني.");
    if(r.status===429) throw new Error("طلبات كتير في وقت واحد. استنى ثانية وجرّب تاني.");
    if(r.status===404) throw new Error("الموديل ده مش متاح على OpenRouter دلوقتي. غيّره من الإعدادات.");
    throw new Error("OpenRouter رجّع خطأ ("+r.status+"). "+(t||""));
  }
  var d=await r.json();
  var txt=d&&d.choices&&d.choices[0]&&d.choices[0].message&&d.choices[0].message.content;
  if(!txt) throw new Error("الموديل رجّع رد فاضي.");
  return String(txt).trim();
}
async function run(){
  if(busy) return;
  var text=inputEl.value.trim();
  if(!text) return;
  var active=S.models.filter(function(m){return m.on;});
  if(!active.length){ alert("فعّل موديل واحد على الأقل"); return; }

  inputEl.value=""; inputEl.style.height="auto";
  S.messages.push({role:"user",text:text,time:nowTime()});
  save(); renderChat();

  setBusy(true); abortCtl=new AbortController();
  try{
    for(var round=0; round<S.rounds; round++){
      for(var k=0;k<active.length;k++){
        if(!busy) break;
        var model=active[k];
        var card=typingCard(model);
        var out="";
        try{
          if(S.demo || !S.key){
            await sleep(600+Math.random()*700);
            var prev=S.messages.filter(function(m){return m.role==="ai"&&!m.err;}).slice(-1)[0];
            out=demoReply(model,text,prev?prev.text:"",round);
          }else{
            var sys="إنت "+model.name+" في أوضة أفكار جماعية. محمد بيسأل، وإنت وأكتر من موديل بتردوا ورا بعض. "+
              "شوف كل اللي اتقال قبل كده وكمّل عليه، ومتكررش كلام اللي قبلك. اتكلم عربي مصري بسيط ومباشر، من غير مقدمات ولا مبالغة. "+
              "خليك مختصر: ٢-٤ جمل، ولو عندك اعتراض على موديل تاني قوله بالاسم.";
            out=await realReply(model,sys,historyFor());
          }
          card.remove();
          S.messages.push({role:"ai",model:model.id,name:model.name,text:out});
          save(); renderChat();
        }catch(e){
          card.remove();
          S.messages.push({role:"ai",model:model.id,name:model.name,text:(e&&e.message)||"حصل خطأ في الرد.",err:true});
          save(); renderChat();
          if(e&&e.name==="AbortError"){ setBusy(false); return; }
        }
        await sleep(120);
      }
    }
  } finally { setBusy(false); abortCtl=null; save(); }
}
function sleep(ms){return new Promise(function(r){setTimeout(r,ms);});}

/* ---------------- settings ---------------- */
var sheet,backdrop;
function openSheet(){
  sheet.classList.add("on"); backdrop.classList.add("on"); sheet.setAttribute("aria-hidden","false");
  refreshKeyStatus(); renderMList(); refreshCat(false);
}
function closeSheet(){ sheet.classList.remove("on"); backdrop.classList.remove("on"); sheet.setAttribute("aria-hidden","true"); }

function refreshKeyStatus(){
  var st=$("keyStatus");
  var k=S.key||"";
  $("keyInput").value=k;
  if(!k){ st.className="status"; st.textContent="مفيش مفتاح — الأوضة شغالة بوضع التجربة."; return; }
  st.className="status ok";
  st.textContent="مفتاح محفوظ على الجهاز ("+k.slice(0,7)+"…"+k.slice(-4)+")"+(S.demo?" — بس وضع التجربة شغال، اقفله عشان الموديلات ترد فعليًا.":"");
  $("swDemo").setAttribute("aria-checked", S.demo?"true":"false");
}

/* models list */
var filterFree=false, query="";
function renderMList(){
  var list=CAT.models.filter(function(m){
    if(filterFree && !m.free) return false;
    if(query){ var q=(m.name+" "+m.id).toLowerCase(); if(q.indexOf(query)<0) return false; }
    return true;
  });
  var shown=list.slice(0,80);
  var html=shown.map(function(m){
    var inRoom=S.models.filter(function(x){return x.id===m.id;})[0];
    var c=inRoom?inRoom.color:(m.free?COLORS[0]:COLORS[1+(Math.abs(hash(m.id))%6)]);
    var badge=m.free?'<em class="tag free">مجاني</em>':'<em class="tag paid">مدفوع</em>'+esc(priceShort(m))+' ';
    return '<button class="mrow'+(inRoom?" sel":"")+'" data-id="'+esc(m.id)+'" style="--c:'+c+'">'+
      '<span class="dot"></span><span class="mi"><b>'+esc(m.name)+'</b><small>'+badge+esc(m.id)+'</small></span>'+
      '<span class="chk">✓</span></button>';
  }).join("");
  $("mlist").innerHTML=html||'<div class="status">مفيش نتايج.</div>';
  Array.prototype.forEach.call($("mlist").querySelectorAll(".mrow"),function(b){
    b.addEventListener("click",function(){ toggleModel(b.dataset.id); });
  });
  var f=freeCount();
  $("mStatus").className="status"+(CAT.at?" ok":"");
  $("mStatus").textContent = CAT.at
    ? (f+" موديل مجاني من "+CAT.models.length+" · السعر لكل مليون توكن (دخل / خرج)")
    : "قائمة محفوظة — هنجيب الحية أول ما يبقى فيه نت.";
}
function toggleModel(id){
  var ex=S.models.filter(function(m){return m.id===id;})[0];
  if(ex){ S.models=S.models.filter(function(m){return m.id!==id;}); }
  else{
    var meta=catFind(id)||{id:id,name:id.split("/").pop()};
    S.models.push({id:id,name:prettyName(meta.name||id),on:true,color:COLORS[S.models.length%COLORS.length]});
  }
  save(); renderPeople(); updatePill(); renderMList();
}
function prettyName(n){
  return String(n).replace(/\s*\(.*?\)\s*/g," ").replace(/^[^:]+:\s*/,"").replace(/\s+/g," ").trim().split(" ").slice(0,2).join(" ");
}

/* ---------------- input ---------------- */
function bind(){
  $("ptoggle").addEventListener("click",toggleDrawer);
  $("ptoggle").addEventListener("keydown",function(e){ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); toggleDrawer(); } });
  $("btnSettings").addEventListener("click",openSheet);
  $("btnClose").addEventListener("click",closeSheet);
  backdrop.addEventListener("click",closeSheet);
  $("swDemo").setAttribute("aria-checked","true");
  $("swDemo").addEventListener("click",function(){
    S.demo=!S.demo; save();
    $("swDemo").setAttribute("aria-checked",S.demo?"true":"false");
    refreshKeyStatus(); updatePill();
  });
  $("btnSaveKey").addEventListener("click",function(){
    var v=$("keyInput").value.trim();
    if(!v){ refreshKeyStatus(); return; }
    S.key=v; S.demo=false; save(); refreshKeyStatus(); updatePill(); refreshCat(true);
    $("keyStatus").className="status ok";
    $("keyStatus").textContent="اتحفظ على جهازك بس. الموديلات هترد بيه من openrouter.ai.";
  });
  $("btnClearKey").addEventListener("click",function(){
    S.key=""; S.demo=true; save(); refreshKeyStatus(); updatePill();
  });
  $("btnClearChat").addEventListener("click",function(){
    if(!confirm("تمسح كل الرسائل؟")) return;
    S.messages=[]; save(); renderChat(); closeSheet();
  });
  $("mSearch").addEventListener("input",function(){ query=this.value.trim().toLowerCase(); renderMList(); });
  inputEl.addEventListener("input",function(){
    inputEl.style.height="auto";
    inputEl.style.height=Math.min(inputEl.scrollHeight,120)+"px";
  });
  inputEl.addEventListener("keydown",function(e){
    if(e.key==="Enter" && !e.shiftKey){ e.preventDefault(); run(); }
  });
  sendEl.addEventListener("click",function(){
    if(busy){ busy=false; if(abortCtl) try{abortCtl.abort();}catch(e){} setBusy(false); return; }
    run();
  });
  Array.prototype.forEach.call($("seg").children,function(b){
    b.addEventListener("click",function(){
      S.rounds=Number(b.dataset.r); save(); renderPeople(); updatePill();
    });
  });
}

/* free/all chips inside the models section */
function buildChips(){
  var box=document.createElement("div");
  box.className="chips";
  box.innerHTML='<button class="chip on" data-f="0">كل الموديلات</button><button class="chip" data-f="1">المجاني بس</button>';
  var search=$("mSearch");
  search.parentNode.insertBefore(box,search);
  Array.prototype.forEach.call(box.children,function(b){
    b.addEventListener("click",function(){
      filterFree=b.dataset.f==="1";
      Array.prototype.forEach.call(box.children,function(x){ x.classList.toggle("on", x===b); });
      renderMList();
    });
  });
}

/* ---------------- boot ---------------- */
initRefs(); loadCat(); buildChips(); bind();
renderPeople(); renderChat(); updatePill(); refreshKeyStatus(); renderMList();
setDrawer(typeof S.drawer==="number" ? !!S.drawer : S.messages.length===0, false);
refreshCat(false);
})();
