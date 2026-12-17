import {sections,valid} from "./preferences.js?v=prefs-20261217";
const $=s=>document.querySelector(s);
const form=$("#questions").closest("form"), final=$("#submit-intake"), review=$("#review"), progress=$("progress"), heading=$("h1"), intro=$("#intro");
const next=form.querySelector("[type=submit]"), submit=final.querySelector("[type=submit]");
let step=0, answers={}, busy=false, uncertain=false;
// Set from the approved Google deployment; null keeps real sending off.
const googleAction = "https://script.google.com/macros/s/AKfycbyFYraii1vWi616t8rs3W1UlPdvJRX3GnZlXqCMc3Ih_Ibr-_Sn6C0c0Sr3JAck75vg-Q/exec";
const invite = new URLSearchParams(location.hash.slice(1)).get('invite') ?? '';
const inviteWellFormed = /^[a-f0-9]{32}$/.test(invite);
const embedded = window.parent !== window && new URLSearchParams(location.search).get('embed') === 'landing-20261217';
const preview = embedded && !inviteWellFormed;
if (embedded) {
 document.documentElement.dataset.embedded = '';
 const shell = document.querySelector('.shell');
 const reportSize = () => parent.postMessage({deMovementFormHeight: Math.ceil(shell.getBoundingClientRect().height) + 8},location.origin);
 new ResizeObserver(reportSize).observe(shell);
 window.addEventListener('load',reportSize,{once:true});
}
const descriptions = [
  "This form is for adults. Choose your training preferences. Speak with your coach privately about health or safety before starting training.",
  "A typical week is enough. There’s no fitness test.",
  "Choose what works even on a busy week.",
];
function read(){
  const data = new FormData(form);
  for(const {k,multiple} of sections[step][1]) answers[k]=multiple?data.getAll(k):data.get(k);
}
function draw({focus = true} = {}){
  review.hidden=true;progress.hidden=form.hidden=false;
  $("#count").textContent="Step "+(step+1)+" of 4";
  progress.value=step+1;
  const [title,questions]=sections[step];
  heading.textContent=step===0?"Build Your De-Movement Plan":title;intro.textContent=preview && step===0?"Try the training preferences form. To send answers, use the invitation link from your coach.":descriptions[step];
  const box=$("#questions");box.replaceChildren();$("#error").textContent="";
  for(const {k,label,choices,multiple} of questions){
    const field=document.createElement("fieldset"),legend=document.createElement("legend"),group=document.createElement("div");
    legend.textContent=label;group.className="options";
    for(const option of choices){
      const l=document.createElement("label"),input=document.createElement("input");
      l.className="option";input.name=k;input.value=option;input.type=multiple?"checkbox":"radio";input.required=!multiple;
      input.checked=multiple?!!answers[k]?.includes(option):answers[k]===option;
      l.append(input,option);group.append(l);
    }
    field.append(legend,group);box.append(field);
  }
  $("#back").hidden=step===0;next.textContent=step===2?"Review answers":"Continue";
  if(focus) heading.focus();
}
form.onchange=()=>{
 read();
 for(const input of form.querySelectorAll('[name="goals"]')) input.disabled=!input.checked && answers.goals.length===3;
};
$("#back").onclick=()=>{if(step){read();step--;draw();}};
form.onsubmit=e=>{
 e.preventDefault();read();
 if(sections[step][1].some(({k,multiple})=>multiple?!answers[k].length:!answers[k])){
  $("#error").textContent="Select at least one answer for each question.";return;
 }
 if(step<2){step++;draw();return;}
 if(!valid(answers)){ $("#error").textContent="Go back and check your selections.";return;}
 const paper=$("#paper");paper.replaceChildren();
 for(const [name,questions] of sections){
  const h=document.createElement("h2");h.textContent=name;paper.append(h);
  for(const {k,label,multiple} of questions){
   const p=document.createElement("p");p.textContent=label+" "+(multiple?answers[k].join(", "):answers[k]);paper.append(p);
  }
 }
 form.hidden=true;review.hidden=false;progress.value=4;
 $("#count").textContent="Step 4 of 4";heading.textContent="Review your answers";
 final.hidden=preview;$("#preview-notice").hidden=$("#preview-edit").hidden=!preview;
 intro.textContent=preview?"Review your selections. Nothing has been sent.":"Submit sends only the selections shown below through Google to De-Movement’s Gmail inbox.";
 $("#result").textContent="";heading.focus();
};
$("#preview-edit").onclick=()=>draw();
$("#edit").onclick=()=>{if(!busy&&!uncertain)draw();};
final.onsubmit=async e=>{
 e.preventDefault(); if(preview||busy||uncertain||!final.checkValidity()||!valid(answers))return;
 busy=submit.disabled=$("#edit").disabled=true;
 submit.textContent="Submitting…";$("#result").textContent="";
 if(!inviteWellFormed || !googleAction || !/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(googleAction)){
   busy=submit.disabled=$("#edit").disabled=false;
   submit.textContent="Submit";
   $("#result").textContent="This form isn’t ready to send. Nothing was sent.";
   return;
 }
 const payload=document.createElement("input");
 payload.type="hidden";payload.name="payload";
 payload.value=JSON.stringify({answers,consent:true,invite});
 final.append(payload);final.method="POST";final.action=googleAction;final.target=embedded?"_top":"_self";
 HTMLFormElement.prototype.submit.call(final);
};
if(location.hash)history.replaceState(null,"",location.pathname+location.search);
if((inviteWellFormed && googleAction) || preview) {
 draw({focus:!embedded});
} else {
 heading.textContent="Build Your De-Movement Plan";
 intro.textContent=googleAction?"Use the invitation link from your coach to start. No account is needed.":"This test form is not connected for live sending.";
}
