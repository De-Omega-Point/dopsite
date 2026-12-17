export const sections = [
  [
    "Your goals",
    [
      {
        "k": "goals",
        "label": "What would you most like to improve? Choose up to three.",
        "choices": [
          "Strength",
          "Mobility",
          "Balance",
          "Stamina",
          "Bone and joint health",
          "Energy and sleep",
          "Weight management",
          "Everyday independence",
          "Something else"
        ],
        "multiple": true
      }
    ]
  ],
  [
    "Current activity",
    [
      {
        "k": "days",
        "label": "How many days do you usually move for exercise each week?",
        "choices": [
          "0",
          "1–2",
          "3–4",
          "5–7"
        ],
        "multiple": false
      }
    ]
  ],
  [
    "Your ideal week",
    [
      {
        "k": "where",
        "label": "Where would you like to train? Select all that suit.",
        "choices": [
          "Home",
          "Gym",
          "Outdoors"
        ],
        "multiple": true
      },
      {
        "k": "length",
        "label": "What session length feels realistic?",
        "choices": [
          "10–15 min",
          "20–30 min",
          "30–45 min",
          "45–60 min",
          "It varies"
        ],
        "multiple": false
      }
    ]
  ]
];
export const fields = sections.flatMap(([,q])=>q);
export function valid(a){
 if (!a || typeof a !== "object" || Array.isArray(a) || Object.keys(a).length !== fields.length) return false;
 return fields.every(({k,choices,multiple}) => {
   const v = a[k];
   return multiple
     ? Array.isArray(v) && v.length >= 1 && v.length <= 3 && new Set(v).size === v.length && v.every(x => choices.includes(x))
     : choices.includes(v);
 });
}
