export const sections = [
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
export const fields = sections.flatMap((s) => s[1]);
export const show = (key, a) =>
  key === "limits"
    ? a.health !== "No" || a.symptoms !== "No"
    : key === "details"
      ? a.movement !== "No"
      : true;
export function valid(a) {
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
