import { sections, show, valid } from "./questions.js";
const $ = (s) => document.querySelector(s),
  form = $("form"),
  box = $("#questions"),
  next = $("[type=submit]"),
  back = $("#back"),
  bar = $("progress");
import { formatIntake } from "./email.js";
let step = 0,
  answers = {};

const multi = (k) => ["goals", "where"].includes(k);
function read() {
  const fd = new FormData(form);
  for (const [k] of sections[step][1]) {
    const v = multi(k) ? fd.getAll(k) : fd.get(k)?.trim();
    if (v?.length && show(k, answers)) answers[k] = v;
    else delete answers[k];
  }
  answers.consent = fd.has("consent");
}
function update() {
  read();
  for (const [k] of sections[step][1])
    $("#row-" + k).hidden = !show(k, answers);
  for (const c of form.querySelectorAll("[name=goals]"))
    c.disabled = !c.checked && answers.goals?.length === 3;
}
function draw() {
  const [title, questions] = sections[step];
  form.hidden = bar.hidden = false;
  $("#count").textContent = "Step " + (step + 1) + " of 7";
  bar.value = step + 1;
  $("h1").textContent = title;
  $("#intro").textContent = [
    "What would make a difference to your day? Allow about five minutes. This form is for adults. Complete this on your device, then submit directly to Sammie through Google Apps Script. You can discuss health details privately instead. Nothing is sent automatically. Refreshing clears your answers.",
    "This is for planning only. We’ll review safety together before exercise. Choose “Discuss privately” to keep details offline. Please leave out medication names and medical records.",
    "Tell us about your usual day. You don’t need to try any movements now.",
    "A typical week is enough. There’s no fitness test here.",
    "Share only what you’d like considered. Both questions are optional.",
    "Choose what works even on a busy week.",
    "Review your answers using Back before you send them.",
  ][step];
  box.replaceChildren();
  for (const [k, label, type, req] of questions) {
    const row = document.createElement("fieldset");
    row.id = "row-" + k;
    row.innerHTML =
      "<legend>" + label + (req ? "" : " (optional)") + "</legend>";
    if (Array.isArray(type)) {
      const group = document.createElement("div");
      group.className = "options";
      for (const option of type) {
        const l = document.createElement("label"),
          c = document.createElement("input");
        l.className = "option";
        c.type = multi(k) ? "checkbox" : "radio";
        c.name = k;
        c.value = option;
        c.required = !!req && !multi(k);
        c.checked = multi(k)
          ? !!answers[k]?.includes(option)
          : answers[k] === option;
        l.append(c, option);
        group.append(l);
      }
      row.append(group);
    } else {
      const input = document.createElement(
        type === "area" ? "textarea" : "input",
      );
      input.maxLength = type === "area" ? 600 : 60;
      input.name = k;
      input.required = !!req;
      input.value = answers[k] || "";
      input.setAttribute("aria-label", label);
      row.className = "field";
      row.append(input);
    }
    box.append(row);
  }
  if (step === 6)
    box.insertAdjacentHTML(
      "beforeend",
      '<label class="option"><input name="consent" type="checkbox" required>I’m 18 or older and agree that Sammie at De-Movement can use the answers I submit through Google Apps Script by email, including health details, to plan my sessions. Email carries privacy risks. I can discuss sensitive details privately instead. I can contact my coach to request access, correction or deletion.</label>',
    );
  back.hidden = !step;
  next.textContent = step === 6 ? "Review form" : "Continue";
  $("#error").textContent = "";
  update();
  $("h1").focus();
  window.scrollTo(0, 0);
}
back.onclick = () => {
  if (step) {
    read();
    step--;
    draw();
  }
};
form.onchange = update;
form.onsubmit = (e) => {
  e.preventDefault();

  read();
  if (sections[step][1].some(([k, , , req]) => req && !answers[k])) {
    $("#error").textContent = "Please complete each required question.";
    return;
  }
  if (step < 6) {
    step++;
    draw();
    return;
  }
  if (!valid(answers)) {
    $("#error").textContent = "Please go back and check your answers.";
    return;
  }
  const id = crypto.randomUUID();
  const summary = formatIntake(
    id.slice(0, 8).toUpperCase(),
    answers,
  );
  const paper = $("#paper");
  const table = new DOMParser()
    .parseFromString(summary.html, "text/html")
    .querySelector("table");
  paper.replaceChildren(table);
  $("#review").hidden = false;
  bar.hidden = form.hidden = true;
  $("#count").textContent = "Review";
  $("h1").textContent = "Ready to share?";
  $("#intro").textContent =
    "Your answers are still on this device. Review them below before sending. Nothing has been emailed yet.";
  const send = $("#send"), result = $("#result");
  send.disabled = false;
  $("#edit").disabled = false;
  result.textContent = "";
  send.onclick = async () => {
    if (send.disabled) return;
    send.disabled = $("#edit").disabled = $("#clear").disabled = true;
    result.textContent = "Submitting…";
    try {
      if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(endpoint)) throw Error();
      const response = await fetch(endpoint, {
        method: "POST", credentials: "omit", cache: "no-store",
        referrerPolicy: "no-referrer", signal: AbortSignal.timeout(30000),
        body: JSON.stringify({answers,id})
      });
      if (!response.ok || (await response.json()).ok !== true) throw Error();
      result.textContent = "Submitted for email delivery. Reference " + id.slice(0,8).toUpperCase();
      $("#intro").textContent = result.textContent;
      $("h1").textContent = "Thank you";
    } catch {
      result.textContent = "Submission could not be confirmed. Your answers are still here. Retry or contact Sammie.";
      send.disabled = $("#edit").disabled = false;
    } finally {
      $("#clear").disabled = false;
      result.focus();
    }
  };
  $("#edit").onclick = () => {
    $("#review").hidden = true;
    paper.replaceChildren();
    send.onclick = null;
    draw();
  };
  $("#print").onclick = () => window.print();
  $("#clear").onclick = () => {
    if (
      confirm(
        "Clear these answers from this page? Copies in email, downloads and the clipboard will remain.",
      )
    ) {
      answers = {};
      step = 0;
      $("#edit").onclick();
    }
  };
  $("h1").focus();
  window.scrollTo(0, 0);
};
const endpoint = "";
if (location.hash) history.replaceState(null, "", location.pathname);
draw();
