import os
import random
import re
from datetime import timedelta

from flask import Flask, render_template, request, url_for, redirect, abort
from itsdangerous import URLSafeTimedSerializer, BadSignature, SignatureExpired

from questions import QUESTION_SETS, QUESTION_MAP

def create_app() -> Flask:
    app = Flask(__name__)

    # Set SECRET_KEY in environment on Render
    app.config["SECRET_KEY"] = os.environ.get("SECRET_KEY", "")
    if not app.config["SECRET_KEY"]:
        # Safe default for local dev only; don't rely on this in production
        app.config["SECRET_KEY"] = "dev-only-secret-change-me"

    app.config["TOKEN_MAX_AGE_SECONDS"] = int(
        os.environ.get("TOKEN_MAX_AGE_SECONDS", str(int(timedelta(days=30).total_seconds())))
    )

    serializer = URLSafeTimedSerializer(app.config["SECRET_KEY"], salt="valentine-link-v1")

    def clean_name(s: str, max_len: int = 32) -> str:
        """
        Keep it friendly and safe:
        - trim
        - collapse whitespace
        - allow letters, numbers, spaces, and a few common punctuation marks
        """
        s = (s or "").strip()
        s = re.sub(r"\s+", " ", s)
        s = s[:max_len]
        # allow A-Z, a-z, 0-9, space, . , ' - & !
        s = re.sub(r"[^A-Za-z0-9\s\.\,\'\-\&\!]", "", s)
        return s

    def pick_question_id() -> int:
        return random.choice(QUESTION_SETS)["id"]

    def make_token(to_name: str, from_name: str, qid: int) -> str:
        payload = {"to": to_name, "from": from_name, "qid": qid}
        return serializer.dumps(payload)

    def read_token(token: str):
        return serializer.loads(
            token,
            max_age=app.config["TOKEN_MAX_AGE_SECONDS"]
        )

    @app.get("/")
    def root():
        return redirect(url_for("create_card"))

    @app.get("/create")
    def create_card():
        return render_template("create.html")

    @app.post("/create")
    def create_card_post():
        to_name = clean_name(request.form.get("to_name", ""))
        from_name = clean_name(request.form.get("from_name", ""))

        if not to_name or not from_name:
            # simple validation; you can improve later
            return render_template("create.html", error="Please enter both names.", to_name=to_name, from_name=from_name)

        qid = pick_question_id()
        token = make_token(to_name, from_name, qid)

        link = url_for("view_card", token=token, _external=True)
        return render_template("link.html", link=link, to_name=to_name, from_name=from_name)

    @app.get("/v/<token>")
    def view_card(token: str):
        try:
            payload = read_token(token)
        except SignatureExpired:
            return render_template("card.html", expired=True)
        except BadSignature:
            abort(404)

        to_name = payload.get("to", "")
        from_name = payload.get("from", "")
        qid = payload.get("qid")

        qset = QUESTION_MAP.get(qid)
        if not qset:
            abort(404)

        # Render questions using named placeholders from questions.py ({to}, {from})
        format_ctx = {"to": to_name, "from": from_name}
        q1 = qset["q1"].format(**format_ctx)
        q2 = qset["q2"].format(**format_ctx)
        q3 = qset["q3"].format(**format_ctx)

        return render_template(
            "card.html",
            expired=False,
            to_name=to_name,
            from_name=from_name,
            questions=[q1, q2, q3],
        )

    return app

app = create_app()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", "5000")), debug=True)
