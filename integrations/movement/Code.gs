const sections = [
  [
    "Your goals",
    [
      ["name", "What should your coach call you?", "text", true],
      [
        "goals",
        "What would you most like to improve? Choose up to three.",
        [
          "Strength",
          "Mobility",
          "Balance",
          "Stamina",
          "Bone and joint health",
          "Energy and sleep",
          "Weight management",
          "Everyday independence",
          "Something else",
        ],
        true,
      ],
    ],
  ],
  [
    "Health and exercise",
    [
      [
        "age",
        "Age range",
        ["18–34", "35–49", "50–64", "65+", "Prefer to discuss"],
        false,
      ],
      [
        "health",
        "Any exercise restrictions, relevant health conditions, medication effects, previous fractures or recent surgery?",
        ["Yes", "No", "Unsure", "Discuss privately"],
        true,
      ],
      [
        "symptoms",
        "Have you experienced chest discomfort, dizziness, fainting or unusual breathlessness during activity?",
        ["Yes", "No", "Unsure", "Discuss privately"],
        true,
      ],
      [
        "limits",
        "What adjustments have been recommended? Leave blank if you prefer a conversation.",
        "area",
      ],
    ],
  ],
  [
    "Everyday movement",
    [
      [
        "movement",
        "Any pain, stiffness, difficulty with stairs or getting up, balance concerns or falls in the past year?",
        ["Yes", "No", "Unsure", "Discuss privately"],
        true,
      ],
      ["details", "Which movements are affected and what helps?", "area"],
    ],
  ],
  [
    "Current activity",
    [
      [
        "days",
        "How many days do you usually move for exercise each week?",
        ["0", "1–2", "3–4", "5–7"],
        true,
      ],
      [
        "routine",
        "What do you do now? Include activities you love or dislike and how long you can comfortably walk.",
        "area",
      ],
    ],
  ],
  [
    "Recovery and lifestyle",
    [
      [
        "energy",
        "How has your energy been lately?",
        ["Low", "Variable", "Steady", "High"],
      ],
      [
        "recovery",
        "Anything about sleep, stress, work or other changes you’d like your coach to consider?",
        "area",
      ],
    ],
  ],
  [
    "Your ideal week",
    [
      [
        "where",
        "Where would you like to train? Select all that suit.",
        ["Home", "Gym", "Outdoors"],
        true,
      ],
      [
        "length",
        "What session length feels realistic?",
        ["10–15 min", "20–30 min", "30–45 min", "45–60 min", "It varies"],
        true,
      ],
      [
        "schedule",
        "Which days suit you? Mention any equipment and whether you prefer company.",
        "area",
      ],
    ],
  ],
  [
    "Looking ahead",
    [
      [
        "future",
        "A year from now, what would you love to be able to do?",
        "area",
      ],
    ],
  ],
];
const fields = sections.flatMap((s) => s[1]);
const show = (key, a) =>
  key === "limits"
    ? a.health !== "No" || a.symptoms !== "No"
    : key === "details"
      ? a.movement !== "No"
      : true;
function valid(a) {
  if (
    !a ||
    typeof a !== "object" ||
    Array.isArray(a) ||
    a.consent !== true ||
    Object.keys(a).some(
      (k) => k !== "consent" && !fields.some((f) => f[0] === k),
    )
  )
    return false;
  return fields.every(([k, , type, required]) => {
    const v = a[k];
    if (v === undefined) return !required;
    if (!show(k, a)) return false;
    if (typeof type === "string")
      return (
        typeof v === "string" &&
        v.length <= (type === "text" ? 60 : 600) &&
        !!v.trim() &&
        !v.includes("\0")
      );
    if (["where", "goals"].includes(k))
      return (
        Array.isArray(v) &&
        v.length > 0 &&
        v.length <= 3 &&
        new Set(v).size === v.length &&
        v.every((i) => type.includes(i))
      );
    return type.includes(v);
  });
}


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
function formatIntake(id, answers) {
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

function doPost(e) {
  const reply = ok => ContentService.createTextOutput(JSON.stringify({ok}))
    .setMimeType(ContentService.MimeType.JSON);
  const lock = LockService.getScriptLock();
  try {
    if (!e.postData || e.contentLength > 32768) return reply(false);
    const {answers, id} = JSON.parse(e.postData.contents);
    if (typeof id !== "string" || !/^[a-f0-9-]{36}$/.test(id) || !valid(answers)) return reply(false);
    const to = PropertiesService.getScriptProperties().getProperty("INTAKE_TO");
    if (!to || Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,to)
      .map(v => (v & 255).toString(16).padStart(2,"0")).join("") !==
      "ec373ff1ead0fe6791c05e6286df7efcb0770d57a58bc9e550f33eac0ad10888") return reply(false);
    if (!lock.tryLock(5000)) return reply(false);
    const props = PropertiesService.getScriptProperties();
    const now = Date.now();
    const sent = JSON.parse(props.getProperty("sent") || "[]").filter(x=>now-x.time<86400000);
    if (sent.some(x=>x.id===id)) return reply(true);
    if (sent.length>=50 || sent.filter(x=>now-x.time<60000).length>=5) return reply(false);
    const mail = formatIntake(id.slice(0,8).toUpperCase(),answers);
    MailApp.sendEmail({to, subject:mail.subject, body:mail.text, htmlBody:mail.html, name:"De-Movement"});
    props.setProperty("sent",JSON.stringify([...sent,{id,time:now}]));
    return reply(true);
  } catch (_) {return reply(false)}
  finally {if(lock.hasLock()) lock.releaseLock()}
}
