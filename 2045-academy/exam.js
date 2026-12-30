// Итоговый экзамен: сертификат выдаётся после всех ступеней и экзамена.
// Уровень — 15 случайных вопросов, специализация — 10; порог 80%. Подключается перед plus.js.
T.ru.deep=["Как это сделать","Разбор примера"];T.en.deep=["How to do it","Worked example"];
T.ru.lg=["Конфиденциальность","Условия использования"];T.en.lg=["Privacy","Terms of use"];
T.ru.wipe="Удалить все мои данные";T.ru.wipeSure="Удалить имя, прогресс и работы? Нажмите ещё раз";
T.en.wipe="Delete all my data";T.en.wipeSure="Delete name, progress and works? Tap again";
T.ru.exam={h:"Итоговый экзамен",next:"Остался последний шаг",go:"Сдать экзамен",short:(n,p)=>`${n} вопросов · нужно ${p} верных`,
 need:(n,p)=>`Все ступени пройдены. Сдайте итоговый экзамен: ${n} вопросов, нужно ${p} верных ответов.`,
 rules:["Вопросы выбираются случайно, ответы перемешаны.","Верный ответ не показывается до конца.","Попыток сколько угодно, каждый раз вопросы другие."],
 rules2:["Порядок вопросов и ответов каждый раз новый.","Верный ответ не показывается до конца.","Попыток сколько угодно."],
 start:"Начать",of:(i,n)=>`Вопрос ${i} из ${n}`,next1:"Дальше",fin:"Завершить",score:(s,n)=>`${s} из ${n}`,
 ok:"Экзамен сдан! Сертификат готов.",no:p=>`Пока не хватило. Нужно ${p} верных ответов.`,rep:"Повторите эти ступени",cert:"Открыть сертификат",again:"Попробовать ещё раз",close:"Закрыть"};
T.en.exam={h:"Final exam",next:"One last step",go:"Take the exam",short:(n,p)=>`${n} questions · ${p} correct to pass`,
 need:(n,p)=>`All steps are done. Pass the final exam: ${n} questions, ${p} correct answers needed.`,
 rules:["Questions are picked at random and answers are shuffled.","Correct answers aren’t shown until the end.","Unlimited attempts, with different questions each time."],
 rules2:["Questions and answers come in a new order each time.","Correct answers aren’t shown until the end.","Unlimited attempts."],
 start:"Start",of:(i,n)=>`Question ${i} of ${n}`,next1:"Next",fin:"Finish",score:(s,n)=>`${s} of ${n}`,
 ok:"You passed! Your certificate is ready.",no:p=>`Not quite there. You need ${p} correct answers.`,rep:"Review these steps",cert:"Open certificate",again:"Try again",close:"Close"};
/* подробные разборы → в ступени */
[[window.LEVELS_RU,window.DEEP_RU],[window.LEVELS_EN,window.DEEP_EN]].forEach(([Ls,D])=>D&&Ls.forEach(Lv=>Lv.steps.forEach((x,i)=>{const d=D[Lv.id]&&D[Lv.id][i];if(d)x.deep=d})));

function shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const examOf=id=>(S.exam&&S.exam[id])||null;
const examSize=Lv=>{const n=Math.min(15,Lv.steps.length);return [n,Math.ceil(n*.8)]};
let examOn=false;
{const c0=close;close=function(){examOn=false;c0()}}
function openExam(Lv){const E=t().exam,[n,pass]=examSize(Lv);
 const s=sheet(`<div class="hd"><span class="eyebrow">${esc(Lv.name)}</span><button class="x" aria-label="×">×</button></div><h3>${E.h}</h3>
  <p style="font-weight:600;margin:0 0 10px">${E.short(n,pass)}</p><ul>${(n<Lv.steps.length?E.rules:E.rules2).map(r=>`<li>${r}</li>`).join("")}</ul>
  <div class="actions"><button class="btn ok" id="exGo">${E.start}</button></div>`);
 s.querySelector(".x").onclick=close;$("#exGo").onclick=()=>runExam(Lv)}
function runExam(Lv){const E=t().exam,[n,pass]=examSize(Lv);examOn=true;
 const Q=shuffle(Lv.steps.map((_,i)=>i)).slice(0,n).map(i=>{const [q,o,a]=Lv.steps[i].quiz;return {i,q,o,a,r:shuffle(o.map((_,j)=>j)),p:null}});
 let k=0;const ask=()=>{const z=Q[k];
  const s=sheet(`<div class="hd"><span class="eyebrow">${E.h} · ${E.of(k+1,n)}</span><button class="x" aria-label="×">×</button></div><div class="meter" style="margin:8px 0 18px"><i style="width:${k/n*100}%;background:var(--accent)"></i></div>
   <p class="q" style="font-size:18px">${esc(z.q)}</p>${z.r.map(j=>`<button class="opt pick" data-j="${j}" aria-pressed="false">${esc(z.o[j])}</button>`).join("")}
   <div class="actions"><button class="btn" id="exN" disabled>${k<n-1?E.next1:E.fin}</button></div>`);
  s.querySelector(".x").onclick=close;
  s.querySelectorAll(".pick").forEach(b=>b.onclick=()=>{z.p=+b.dataset.j;s.querySelectorAll(".pick").forEach(y=>y.setAttribute("aria-pressed",y===b));$("#exN").disabled=false});
  $("#exN").onclick=()=>{k++;k<n?ask():done()}};
 const done=()=>{examOn=false;const bad=Q.filter(z=>z.p!==z.a),sc=n-bad.length,ok=sc>=pass;
  if(ok){S.exam=S.exam||{};S.certDates=S.certDates||{};const old=S.exam[Lv.id];
   if(!old||sc>old.s)S.exam[Lv.id]={s:sc,n};if(!old){S.certDates[Lv.id]=new Date().toISOString();addXP(100)}save()}
  const s=sheet(`<div class="hd"><span class="eyebrow">${E.h}</span><button class="x" aria-label="×">×</button></div><div class="score" style="margin-top:8px">${E.score(sc,n)}</div>
   <p style="font-weight:600;font-size:18px;margin:6px 0 14px">${ok?E.ok:E.no(pass)}</p>
   ${bad.length?`<div class="eyebrow" style="margin-bottom:8px">${E.rep}</div>${bad.map(z=>`<button class="opt" data-s="${z.i}">${z.i+1}. ${esc(Lv.steps[z.i].t)}</button>`).join("")}`:""}
   <div class="actions">${ok?`<button class="btn ok" id="exC">${E.cert}</button>`:`<button class="btn" id="exA">${E.again}</button>`}</div>`);
  s.querySelector(".x").onclick=()=>{close();applyLang()};
  s.querySelectorAll("[data-s]").forEach(b=>b.onclick=()=>{lv=L().findIndex(x=>x.id===Lv.id);applyLang();openStep(+b.dataset.s)});
  if(ok)$("#exC").onclick=()=>{close();certLv=L().findIndex(x=>x.id===Lv.id);go("me");$("#cert").scrollIntoView({block:"center"})};
  else $("#exA").onclick=()=>openExam(L().find(x=>x.id===Lv.id))};
 ask()}
