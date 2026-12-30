// Контакт владельца курса. Впишите email: он появится в обоих документах.
const OWNER={name:"",email:""};
let lang="ru";try{lang=(JSON.parse(localStorage.getItem("skillhill_v2")||"{}").lang)||((navigator.language||"ru").toLowerCase().startsWith("ru")?"ru":"en")}catch(e){}
function show(){document.documentElement.lang=lang;document.querySelectorAll("[data-l]").forEach(e=>e.hidden=e.dataset.l!==lang);
 document.getElementById("lang").textContent=lang==="ru"?"English":"Русский";document.getElementById("back").textContent=lang==="ru"?"← К курсу":"← Back to the course";
 document.title=document.querySelector(`[data-l="${lang}"] h1`).textContent+" — 2045 Academy";
 document.querySelectorAll(".contact").forEach(e=>{const miss=lang==="ru"?"Адрес для связи скоро появится здесь.":"A contact address will appear here soon.";
  e.textContent=OWNER.email?(OWNER.name?OWNER.name+", ":"")+OWNER.email:miss})}
document.getElementById("lang").onclick=()=>{lang=lang==="ru"?"en":"ru";show()};show();
