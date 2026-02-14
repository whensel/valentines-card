# questions.py

QUESTION_SETS = [
    {
        "id": 1,
        "q1": "Hey {to}, quick vibe check… would you hear me out for something cute?",
        "q2": "Okay {to}, no backing out now — you’re still listening, right?",
        "q3": "{to}, will you be my Valentine? — {from}",
    },
    {
        "id": 2,
        "q1": "{to}, on a scale of ‘meh’ to ‘heart eyes,’ how cute would we be as Valentines?",
        "q2": "Be honest, {to}… are you prepared for maximum cute?",
        "q3": "{to}, will you be my Valentine? — {from}",
    },
    {
        "id": 3,
        "q1": "{to}, hypothetically… if we matched Valentines energy, would that be a yes?",
        "q2": "Hypothetically again, {to}… you wouldn’t regret it, right?",
        "q3": "{to}, will you be my Valentine? — {from}",
    },
    {
        "id": 4,
        "q1": "{to}, do you promise not to laugh if I’m a little romantic right now?",
        "q2": "Okay {to}, promise locked in… still feeling brave?",
        "q3": "{to}, will you be my Valentine? — {from}",
    },
    {
        "id": 5,
        "q1": "{to}, are you accepting applications for ‘favorite person’ this week?",
        "q2": "Follow-up, {to}: should I go ahead and submit mine?",
        "q3": "{to}, will you be my Valentine? — {from}",
    }
]

QUESTION_MAP = {q["id"]: q for q in QUESTION_SETS}