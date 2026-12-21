(function(){
"use strict";

var STORE="gns_room_v1";
var COLORS=["#2ad6c7","#ff3b6b","#f5b544","#a78bfa","#4a9eff","#3ddc97","#ff8a5c"];
var CURATED=[
  {id:"google/gemini-2.5-flash",name:"Gemini 2.5 Flash"},
  {id:"google/gemini-2.5-pro",name:"Gemini 2.5 Pro"},
  {id:"openai/gpt-4o",name:"GPT-4o"},
  {id:"openai/gpt-4o-mini",name:"GPT-4o mini"},
  {id:"anthropic/claude-3.7-sonnet",name:"Claude 3.7 Sonnet"},
  {id:"anthropic/claude-3.5-haiku",name:"Claude 3.5 Haiku"},
  {id:"x-ai/grok-4",name:"Grok 4"},
  {id:"deepseek/deepseek-chat",name:"DeepSeek V3"},
  {id:"meta-llama/llama-3.3-70b-instruct",name:"Llama 3.3 70B"},
  {id:"mistralai/mistral-large",name:"Mistral Large"},
  {id:"qwen/qwen-2.5-72b-instruct",name:"Qwen 2.5 72B"}
];

function uid(){return Math.random().toString(36).slice(2,9);}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c];});}
function initial(name){var m=String(name).trim().charAt(0);return m||"?";}

var defaults={
  key:"", demo:true, rounds:1,
  models:[
    {id:"google/gemini-2.5-flash",name:"Gemini",on:true,color:COLORS[0]},
    {id:"anthropic/claude-3.7-sonnet",name:"Claude",on:true,color:COLORS[1]},
    {id:"x-ai/grok-4",name:"Grok",on:true,color:COLORS[2]}
  ],
  messages:[]
};

var S=load();
function load(){
  try{
    var raw=localStorage.getItem(STORE);
    if(!raw) return JSON.parse(JSON.stringify(defaults));
    var o=JSON.parse(raw);
    o.models=o.models||defaults.models.slice();
    o.messages=o.messages||[];
    if(typeof o.rounds!=="number") o.rounds=1;
    if(typeof o.demo!=="boolean") o.demo=true;
    return o;
  }catch(e){ return JSON.parse(JSON.stringify(defaults)); }
}
function save(){
  try{
    var copy={key:S.key,demo:S.demo,rounds:S.rounds,models:S.models,messages:S.messages.slice(-120)};
    localStorage.setItem(STORE,JSON.stringify(copy));
  }catch(e){}
}

var $=function(id){return document.getElementById(id);};
var chatEl=$("chat"), peopleEl=$("people"), inputEl=$("input"), sendEl=$("btnSend"), pillEl=$("pill");

/* ---------------- render ---------------- */
function shortId(id){ var p=String(id).split("/"); return p[p.length-1]; }
function renderPeople(){
  peopleEl.innerHTML="";
  S.models.forEach(function(m){
    var d=document.createElement("div");
    d.className="person"+(m.on?" on":"");
    d.style.setProperty("--c",m.color);
    d.innerHTML='<span class="av">'+esc(initial(m.name))+'</span>'+
      '<span class="nm"><b>'+esc(m.name)+'</b><small>'+esc(shortId(m.id))+'</small></span>'+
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
  Array.prototype.forEach.call($("seg").children,function(b){
    b.setAttribute("aria-pressed", String(Number(b.dataset.r)===S.rounds));
  });
}

function updatePill(){
  var live = S.key && !S.demo;
  pillEl.className="pill "+(live?"live":"demo");
  pillEl.textContent = live ? "متصل" : "تجريبي";
  $("sub").textContent = S.models.filter(function(m){return m.on;}).length + " موديل شغال · " + S.rounds + " رد لكل واحد";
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
  "google/gemini-2.5-flash":{
    open:["خليني أبدأ بزاوية عملية:","أنا هبص للموضوع من ناحية التنفيذ:","فكرة حلوة، وأنا هكمّل عليها:"],
    mid:["اللي قبلي ركّز على الأساس — أنا هزوّد الخطوة اللي بعده.","كلام اللي قبلي مظبوط، بس فيه حاجة ناقصة: الجمهور نفسه."],
    body:["اللي فهمته: \"%s\". لو ده الهدف، أنا هقسّمها ٣ خطوات كل واحدة تخلص في يوم: تجهيز، نشر، وقياس.","أنا شايف إن أنسب بداية نسخة بسيطة، وبعدين نزوّد على أساس الأرقام.","خليني أختصر: الفكرة واضحة، والمحتاج ترتيب أولويات. تحب نبدأ بإيه الأسبوع ده؟"],
    close:["رأيي: ابدأ صغير وقيس النتيجة.","لو تحب، أعملك قائمة خطوات مرتّبة."]
  },
  "anthropic/claude-3.7-sonnet":{
    open:["قبل ما أرد، خليني أتأكد إني فاهم صح:","أنا هبص للموضوع من ناحية الإحساس والتجربة:","نقطة مهمة قبل أي كلام:"],
    mid:["اللي قبلي قال كلام منطقي، وأنا هختلف معاه في حاجة واحدة بس.","أنا مع اللي قبلي في التنفيذ، بس مش في الترتيب."],
    body:["إنت قلت \"%s\" — ده معناه إن الهدف مش مجرد حاجة تتنشر، ده إحساس كامل. فأنا هبدأ من الفكرة واللون، وبعدها المحتوى.","اللي بيفرق هنا مش عدد الحاجات، ده إن كل حاجة ليها سبب واضح.","لو كل عنصر في مكانه الصح، الناس هتفهم من غير ما تقرا كتير."],
    close:["أقترح نجرّب على مجموعة صغيرة الأول قبل ما نصرف.","لو عايز، أرتّب الأفكار في نقاط قصيرة."]
  },
  "x-ai/grok-4":{
    open:["خليني أكون صريح:","أنا هدخل على الموضوع من غير لف:","بسرعة، وبمنطق مختلف شوية:"],
    mid:["اللي قبلي كان مؤدب زيادة — أنا هقولها مباشرة.","كلام اللي قبلي حلو، بس فيه مخاطرة محدش قالها."],
    body:["\"%s\" — أسرع طريق إنك تعمل نسخة شغالة النهارده، وبعدها تحسّن. الكمال بيأجل كل حاجة.","الناس بتحكم في أول ٣ ثواني. لو أول حاجة شافوها مشدّتش، الباقي مش مهم.","لو استنيت كل حاجة تكون جاهزة، مش هتنشر. انشر وهي شغالة."],
    close:["قراري: انشر تجربة، وشوف رد الفعل.","مش لازم تتفق معايا، بس فكر فيها."]
  }
};
function demoReply(model,userText,prevText,round){
  var p=DEMO[model.id]||DEMO["google/gemini-2.5-flash"];
  var pick=function(a,i){return a[(i+round)%a.length];};
  var i=Math.abs(hash(model.id+userText))%3;
  var short=userText.replace(/\s+/g," ").slice(0,60);
  var out=[];
  out.push(round===0?pick(p.open,i):pick(p.open,(i+1)%3));
  if(prevText) out.push(pick(p.mid,(i+round)%3));
  var b=pick(p.body,i).replace("%s",short);
  out.push(b);
  out.push(pick(p.close,i));
  return out.join(" ");
}
function hash(s){var h=0;for(var i=0;i<s.length;i++){h=(h*31+s.charCodeAt(i))|0;}return h;}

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
    return {role:"assistant",content:"["+ (m.name||m.model) +"] "+m.text};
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
    if(r.status===402) throw new Error("رصيد OpenRouter خلص. اشحن الحساب أو جرّب موديل أرخص.");
    if(r.status===429) throw new Error("طلبات كتير في وقت واحد. استنى ثانية وجرّب تاني.");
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
            await sleep(650+Math.random()*700);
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
          if(e&&e.name==="AbortError") { setBusy(false); return; }
        }
        await sleep(120);
      }
    }
  } finally { setBusy(false); abortCtl=null; save(); }
}
function sleep(ms){return new Promise(function(r){setTimeout(r,ms);});}

/* ---------------- settings ---------------- */
var sheet=$("sheet"), backdrop=$("backdrop");
function openSheet(){ sheet.classList.add("on"); backdrop.classList.add("on"); sheet.setAttribute("aria-hidden","false"); refreshKeyStatus(); renderMList(); }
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
$("swDemo").setAttribute("aria-checked","true");
$("swDemo").addEventListener("click",function(){
  S.demo=!S.demo; save();
  $("swDemo").setAttribute("aria-checked",S.demo?"true":"false");
  refreshKeyStatus(); updatePill();
});

$("btnSettings").addEventListener("click",openSheet);
$("btnClose").addEventListener("click",closeSheet);
backdrop.addEventListener("click",closeSheet);

$("btnSaveKey").addEventListener("click",function(){
  var v=$("keyInput").value.trim();
  if(!v){ refreshKeyStatus(); return; }
  S.key=v; S.demo=false; save(); refreshKeyStatus(); updatePill(); loadModels();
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

/* models list */
var MODELS=CURATED.slice(), modelsLoaded=false, modelsLoading=false;
function renderMList(){
  var q=($("mSearch").value||"").trim().toLowerCase();
  var list=MODELS.filter(function(m){ return !q || (m.name+" "+m.id).toLowerCase().indexOf(q)>-1; }).slice(0,60);
  var html=list.map(function(m,ix){
    var inRoom=S.models.some(function(x){return x.id===m.id;});
    var color=S.models.filter(function(x){return x.id===m.id;})[0];
    var c=color?color.color:COLORS[(ix%COLORS.length)];
    return '<button class="mrow'+(inRoom?" sel":"")+'" data-id="'+esc(m.id)+'" style="--c:'+c+'">'+
      '<span class="dot"></span><span class="mi"><b>'+esc(m.name)+'</b><small>'+esc(m.id)+'</small></span>'+
      '<span class="chk">✓</span></button>';
  }).join("");
  $("mlist").innerHTML=html||'<div class="status">مفيش نتايج بالاسم ده.</div>';
  Array.prototype.forEach.call($("mlist").querySelectorAll(".mrow"),function(b){
    b.addEventListener("click",function(){ toggleModel(b.dataset.id); });
  });
  if(!modelsLoaded){
    $("mStatus").className="status";
    $("mStatus").textContent=modelsLoading?"بنجيب القائمة من OpenRouter…":"قائمة مختارة جاهزة (اضغط «هات مفتاح» وبعدها هنجيب القائمة الكاملة).";
  }
}
function toggleModel(id){
  var ex=S.models.filter(function(m){return m.id===id;})[0];
  if(ex){ S.models=S.models.filter(function(m){return m.id!==id;}); }
  else{
    var meta=MODELS.filter(function(m){return m.id===id;})[0]||{id:id,name:id.split("/").pop()};
    S.models.push({id:id,name:prettyName(meta.name||meta.id),on:true,color:COLORS[S.models.length%COLORS.length]});
  }
  save(); renderPeople(); updatePill(); renderMList();
}
function prettyName(n){
  return String(n).replace(/\s*\(.*?\)\s*/g," ").replace(/\s+/g," ").trim().split(" ").slice(0,2).join(" ");
}
async function loadModels(){
  if(modelsLoading||modelsLoaded) return;
  modelsLoading=true; renderMList();
  try{
    var r=await fetch("https://openrouter.ai/api/v1/models");
    if(!r.ok) throw new Error("bad");
    var d=await r.json();
    var arr=(d.data||[]).map(function(m){return {id:m.id,name:m.name||m.id};});
    if(arr.length){ MODELS=arr.sort(function(a,b){return a.name.localeCompare(b.name);}); modelsLoaded=true; }
    $("mStatus").className="status ok";
    $("mStatus").textContent=MODELS.length+" موديل متاح من OpenRouter.";
  }catch(e){
    $("mStatus").className="status bad";
    $("mStatus").textContent="مقدرتش أجيب القائمة (يمكن مفيش نت) — دي قائمة مختارة بتشتغل برضه.";
  }finally{ modelsLoading=false; renderMList(); }
}
$("mSearch").addEventListener("input",renderMList);

/* ---------------- input ---------------- */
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

/* ---------------- boot ---------------- */
renderPeople(); renderChat(); updatePill(); refreshKeyStatus();
})();
