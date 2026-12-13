import { sections, show } from "./questions.js";
function escape(value) {
  return String(value)
    .replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    )
    .replace(/\r?\n/g, "<br>");
}
export function formatIntake(id, answers) {
  const title = "Personal movement intake";
  const note =
    "I confirm I am 18 or older and consent to Sammie using my answers for coaching. Please keep this message private.";
  let text = "DE-MOVEMENT | " + title + "\nReference " + id + "\n";
  let html = `<!doctype html><html lang="en-AU"><body style="margin:0;background:#eef2ed;font:16px/1.55 Arial,sans-serif;color:#16211b">
 <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%;max-width:640px;margin:auto;background:#fff">
 <tr><td style="padding:26px;background:#101a15;color:white"><b style="color:#b8ff56;letter-spacing:2px">DE-MOVEMENT</b>
 <h1 style="margin:10px 0;font-size:26px">${title}</h1><small>Reference ${escape(id)}</small></td></tr>`;
  sections.forEach(([heading, questions], i) => {
    const section = String(i + 1).padStart(2, "0") + " · " + heading;
    text += "\n" + section + "\n";
    html +=
      '<tr><td style="padding:14px 22px;background:#deedda;color:#193a2a;font-size:19px;font-weight:bold">' +
      escape(section) +
      "</td></tr>";
    for (const [k, label, choices] of questions) {
      if (!show(k, answers)) continue;
      const answer = answers[k];
      const options =
        Array.isArray(choices) && answer
          ? choices.map((c) => [
              Array.isArray(answer) ? answer.includes(c) : c === answer,
              c,
            ])
          : null;
      const value = answer || "Not answered";
      text +=
        "\n" +
        label +
        "\n" +
        (options
          ? options.map(([yes, c]) => (yes ? "[x] " : "[ ] ") + c).join("\n")
          : value) +
        "\n";
      html +=
        '<tr><td style="padding:16px 22px;border-bottom:1px solid #dce4df;overflow-wrap:anywhere"><strong>' +
        escape(label) +
        "</strong><br>";
      html += options
        ? options
            .map(([yes, c]) =>
              yes
                ? '<b style="color:#125c39">☑ ' + escape(c) + "</b>"
                : '<span style="color:#52625a">☐ ' + escape(c) + "</span>",
            )
            .join("<br>")
        : escape(value);
      html += "</td></tr>";
    }
  });
  return {
    subject: "De-Movement | Completed intake",
    html:
      html +
      '<tr><td style="padding:22px;background:#101a15;color:white">' +
      note +
      "</td></tr></table></body></html>",
    text: text + "\n" + note,
  };
}
