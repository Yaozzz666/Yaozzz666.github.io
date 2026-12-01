"use strict";
const root=document.documentElement,mode=document.getElementById("light"),label=document.getElementById("light-label"),icon=document.getElementById("light-icon"),themeColor=document.querySelector('meta[name="theme-color"]');
function setNight(n,remember=false){
 root.dataset.theme=n?"night":"day"; mode.setAttribute("aria-pressed",String(n));
 icon.textContent=n?"☾":"☀"; label.textContent=n?"切回白天":"切到夜景";
 themeColor.content=n?"#11182c":"#f5f7ff";
 if(remember){try{localStorage.setItem("yao-site-theme",root.dataset.theme)}catch{}}
}
setNight(root.dataset.theme==="night");
mode.addEventListener("click",()=>setNight(root.dataset.theme!=="night",true));
const issues=Array.from(document.querySelectorAll("details[data-key]")),search=document.getElementById("search"),empty=document.getElementById("empty");
search.addEventListener("input",()=>{
 const words=search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
 let visible=0;
 for(const detail of issues){
  const content=(detail.dataset.key+" "+detail.textContent).toLowerCase();
  const show=words.every(word=>content.includes(word)); detail.hidden=!show;if(show)visible++;
 }
 empty.hidden=visible>0;
});

const opening=document.getElementById("opening"),skipOpening=document.getElementById("opening-skip"),replay=document.getElementById("opening-replay");
const reduce=window.matchMedia("(prefers-reduced-motion: reduce)");
const siteRegions=Array.from(document.querySelectorAll("body > header, body > main, body > footer, body > .skip"));
let openingTimer=0;
function closeOpening(moveFocus=false){
 if(opening.hidden)return;
 clearTimeout(openingTimer);opening.hidden=true;root.classList.remove("intro-active");
 for(const region of siteRegions)region.inert=false;
 if(moveFocus)document.getElementById("main").focus({preventScroll:true});
}
function openIntro(focusSkip=false){
 if(reduce.matches||!opening.hidden)return;
 opening.hidden=false;root.classList.add("intro-active");
 for(const region of siteRegions)region.inert=true;
 if(focusSkip)skipOpening.focus({preventScroll:true});
 openingTimer=setTimeout(()=>closeOpening(document.activeElement===skipOpening),2500);
}
opening.addEventListener("animationend",event=>{if(event.target===opening&&event.animationName==="wind-curtain")closeOpening(document.activeElement===skipOpening)});
skipOpening.addEventListener("click",()=>closeOpening(true));
replay.addEventListener("click",()=>openIntro(true));
document.addEventListener("keydown",event=>{if(event.key==="Escape"&&!opening.hidden){event.preventDefault();closeOpening(true)}});
function syncMotionSetting(){replay.hidden=reduce.matches;if(reduce.matches)closeOpening(document.activeElement===skipOpening)}
reduce.addEventListener?.("change",syncMotionSetting);syncMotionSetting();
if(!window.location.hash)openIntro();

const catButton = document.querySelector(".cat-hit");
const catNote = document.getElementById("cat-note");
const catMessage = document.getElementById("cat-message");
const windowView = document.querySelector(".window-view");
const catNotes = [
  "你看楼，我看船。刚才那艘经过的时候，尾巴差点跟着摇过去。",
  "我的书签是一根胡须。如果你在书架旁捡到了，请还给我。",
  "江面上有两只月亮就好了。一只给你看，一只给我捞。"
];
let nextNote = 0;

catButton.hidden = false;
catButton.addEventListener("click", () => {
  catNote.hidden = false;
  catButton.setAttribute("aria-expanded", "true");
  catMessage.textContent = catNotes[nextNote];
  nextNote = (nextNote + 1) % catNotes.length;
  windowView.classList.add("cat-greeting");
});
windowView.addEventListener("animationend", event => {
  if (event.animationName === "cat-greeting") windowView.classList.remove("cat-greeting");
});
function closeCatNote() {
  catNote.hidden = true;
  catButton.setAttribute("aria-expanded", "false");
  catButton.focus({preventScroll: true});
}
catNote.querySelector("button").addEventListener("click", closeCatNote);
document.getElementById("scene").addEventListener("keydown", event => {
  if (event.key === "Escape" && !catNote.hidden) closeCatNote();
});
