# app.py
"""
CareerQuest - Gamified Pre-Employment Assessment Platform (Flask)
Final version with:
 - Performance Index (Score / TimeTaken) for dashboard plotting
 - Attempt Score = Score * SpeedFactor * ConsistencyFactor (Step 1)
 - Total Points = average(AttemptScore) * 6 with daily penalty
"""

import os
import csv
import io
import statistics
from datetime import datetime, date
from flask import Flask, render_template, request, redirect, url_for, flash, jsonify, send_file, abort
from flask_sqlalchemy import SQLAlchemy
from flask_login import LoginManager, login_user, login_required, logout_user, current_user, UserMixin
from werkzeug.security import generate_password_hash, check_password_hash

app = Flask(__name__, instance_relative_config=True)
app.config['SECRET_KEY'] = "CHANGE_THIS_SECRET_KEY"
db_path = os.path.join(app.instance_path or "instance", "careerquest.sqlite")
os.makedirs(app.instance_path, exist_ok=True)
app.config['SQLALCHEMY_DATABASE_URI'] = f"sqlite:///{db_path}"
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['ADMIN_EXPORT_SECRET'] = "CHANGE_THIS_EXPORT_SECRET"

db = SQLAlchemy(app)
login_manager = LoginManager(app)
login_manager.login_view = "login"

# ----------------- Models -----------------
class User(UserMixin, db.Model):
    __tablename__ = 'users'
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(200), unique=True, nullable=False)
    password_hash = db.Column(db.String(200), nullable=False)
    points = db.Column(db.Integer, default=0, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)
    def check_password(self, password):
        return check_password_hash(self.password_hash, password)

class Score(db.Model):
    __tablename__ = 'scores'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    module_name = db.Column(db.String(50), nullable=False)
    score_value = db.Column(db.Integer, nullable=False)
    time_taken = db.Column(db.Float, nullable=False)
    attempts = db.Column(db.Integer, nullable=False)
    timestamp = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    user = db.relationship('User', backref='scores')

with app.app_context():
    db.create_all()

@login_manager.user_loader
def load_user(user_id):
    return User.query.get(int(user_id))

# ----------------- Performance formula (Step 1) -----------------
MAX_ALLOWED_TIME = 300.0  # seconds (5 minutes) — used to normalize speed factor; tune as needed

def compute_speed_factor(time_taken, max_allowed_time=MAX_ALLOWED_TIME):
    """
    SpeedFactor = max(0.6, 1 - (time_taken / max_allowed_time) * 0.4)
    Faster (smaller time_taken) -> factor closer to 1.0
    """
    if time_taken <= 0:
        return 1.0
    raw = 1.0 - (time_taken / float(max_allowed_time)) * 0.4
    return max(0.6, min(1.0, raw))

def compute_consistency_factor(user_id, upto_timestamp=None):
    """
    ConsistencyFactor = 1 - (stddev(last 5 scores) / 100)
    If not enough history, return 1.0
    upto_timestamp: if provided, only consider scores earlier or equal to this timestamp
    """
    q = Score.query.filter_by(user_id=user_id)
    if upto_timestamp:
        q = q.filter(Score.timestamp <= upto_timestamp)
    last_scores = [s.score_value for s in q.order_by(Score.timestamp.desc()).limit(5)]
    if len(last_scores) <= 1:
        return 1.0
    # population stddev
    try:
        stddev = statistics.pstdev(last_scores)
    except Exception:
        stddev = 0.0
    cons = 1.0 - (stddev / 100.0)
    return max(0.5, min(1.0, cons))

def compute_attempt_score(score_value, time_taken, user_id, upto_timestamp=None, max_allowed_time=MAX_ALLOWED_TIME):
    """
    AttemptScore = BaseScore * SpeedFactor * ConsistencyFactor
    BaseScore is raw score_value (0-100)
    """
    base = float(score_value or 0)
    speed = compute_speed_factor(float(time_taken or 0.0), max_allowed_time=max_allowed_time)
    consistency = compute_consistency_factor(user_id, upto_timestamp=upto_timestamp)
    return round(base * speed * consistency, 2)

def recompute_user_points(user):
    """
    Total Points = average(AttemptScore) * 6
    Apply -10% penalty if attempts today > 5
    """
    scores = Score.query.filter_by(user_id=user.id).order_by(Score.timestamp.asc()).all()
    if not scores:
        user.points = 0
        db.session.commit()
        return 0
    attempt_scores = []
    for s in scores:
        # consistency should be computed using scores up to this attempt
        attempt_score = compute_attempt_score(s.score_value, s.time_taken, user.id, upto_timestamp=s.timestamp)
        attempt_scores.append(attempt_score)
    avg = sum(attempt_scores) / len(attempt_scores)
    total_points = avg * 6.0
    # daily penalty
    today = datetime.utcnow().date()
    attempts_today = Score.query.filter(
        Score.user_id == user.id,
        Score.timestamp >= datetime(today.year, today.month, today.day)
    ).count()
    if attempts_today > 5:
        total_points *= 0.9
    user.points = int(round(total_points))
    db.session.commit()
    return user.points

# ----------------- Badges & level -----------------
def compute_badges(module_name: str, score_value: int, attempts: int):
    badges = []
    if score_value >= 85: badges.append("Mastery")
    elif score_value >= 70: badges.append("Pro")
    elif score_value >= 50: badges.append("Competent")
    if attempts == 1: badges.append("One-Shot")
    # small special badges
    if module_name == "technical" and score_value >= 75: badges.append("Tech-Savvy")
    if module_name == "analytical" and score_value >= 75: badges.append("Analytical Ace")
    return badges

def compute_level(points_total: int):
    if points_total >= 600:
        return ("Expert", "Great job — you're at expert level. Consistent excellence in speed and accuracy.")
    if points_total >= 300:
        return ("Skilled", "Strong and reliable. Keep polishing timing and efficiency.")
    if points_total >= 150:
        return ("Developing", "Good progress. Work on stability and quicker problem solving.")
    return ("Beginner", "Focus on fundamentals and improve accuracy and speed.")

# ----------------- Routes (UI) -----------------
@app.route("/")
def index():
    return render_template("index.html")

@app.route("/about")
def about():
    return render_template("about.html")

@app.route("/register", methods=["GET", "POST"])
def register():
    if request.method == "POST":
        name = request.form.get("name", "").strip()
        email = request.form.get("email", "").strip().lower()
        password = request.form.get("password", "")
        if not name or not email or not password:
            flash("Please fill all fields.", "warning")
            return redirect(url_for("register"))
        existing = User.query.filter_by(email=email).first()
        if existing:
            flash("Email already registered. Please login.", "danger")
            return redirect(url_for("login"))
        user = User(name=name, email=email)
        user.set_password(password)
        db.session.add(user)
        db.session.commit()
        flash("Registration successful. Please log in.", "success")
        return redirect(url_for("login"))
    return render_template("register.html")

@app.route("/login", methods=["GET", "POST"])
def login():
    if request.method == "POST":
        email = request.form.get("email", "").strip().lower()
        password = request.form.get("password", "")
        user = User.query.filter_by(email=email).first()
        if user and user.check_password(password):
            login_user(user)
            flash(f"Welcome back, {user.name}!", "success")
            return redirect(url_for("lobby"))
        flash("Invalid credentials.", "danger")
        return redirect(url_for("login"))
    return render_template("login.html")

@app.route("/logout")
@login_required
def logout():
    logout_user()
    flash("You have been logged out.", "info")
    return redirect(url_for("index"))

@app.route("/lobby")
@login_required
def lobby():
    return render_template("lobby.html")

@app.route("/game/<module>")
@login_required
def game_module(module):
    module = (module or "").lower()
    if module not in ("memory", "logic", "analytical", "technical"):
        abort(404)
    return render_template(f"game_{module}.html")

@app.route("/result/<int:attempt_id>")
@login_required
def result(attempt_id):
    attempt = Score.query.filter_by(id=attempt_id, user_id=current_user.id).first_or_404()
    attempt_score = compute_attempt_score(attempt.score_value, attempt.time_taken, current_user.id, upto_timestamp=attempt.timestamp)
    badges = compute_badges(attempt.module_name, attempt.score_value, attempt.attempts)
    level_name, level_reco = compute_level(current_user.points)
    return render_template("result.html", attempt=attempt, attempt_score=attempt_score, badges=badges, level_name=level_name, level_reco=level_reco)

@app.route("/dashboard")
@login_required
def dashboard():
    return render_template("dashboard.html")

@app.route("/performance")
@login_required
def performance():
    # prepare stats and ensure stats.total_points is current
    recompute_user_points(current_user)
    user_scores = Score.query.filter_by(user_id=current_user.id).all()
    stats = {"total_points": current_user.points}
    for module in ["memory", "logic", "analytical", "technical"]:
        arr = [s.score_value for s in user_scores if s.module_name == module]
        stats[f"average_{module}"] = (sum(arr) / len(arr)) if arr else None
        stats[f"best_{module}"] = (max(arr) if arr else None)
    level_name, level_reco = compute_level(current_user.points)
    return render_template("performance.html", stats=stats, level_name=level_name, level_reco=level_reco)

# ----------------- Submit & API -----------------
@app.route("/submit_score", methods=["POST"])
@login_required
def submit_score():
    data = request.get_json()
    if not data:
        return jsonify({"success": False, "error": "Invalid JSON"}), 400
    module_name = (data.get("module_name") or "").lower()
    if module_name not in ("memory", "logic", "analytical", "technical"):
        return jsonify({"success": False, "error": "Unknown module"}), 400
    try:
        score_value = int(data.get("score_value", 0))
    except (TypeError, ValueError):
        score_value = 0
    try:
        time_taken = float(data.get("time_taken", 0.0))
    except (TypeError, ValueError):
        time_taken = 0.0
    try:
        attempts = int(data.get("attempts", 0))
    except (TypeError, ValueError):
        attempts = 0

    new_score = Score(user_id=current_user.id,
                      module_name=module_name,
                      score_value=score_value,
                      time_taken=time_taken,
                      attempts=attempts)
    db.session.add(new_score)
    db.session.commit()

    # compute attempt_score using Step 1 (consistency uses history up to this attempt)
    attempt_score = compute_attempt_score(score_value, time_taken, current_user.id, upto_timestamp=new_score.timestamp)
    # recompute total points (average of attempt_scores * 6) and save
    total_points = recompute_user_points(current_user)
    badges = compute_badges(module_name, score_value, attempts)

    return jsonify({"success": True, "attempt_id": new_score.id, "attempt_score": attempt_score, "total_points": total_points, "badges": badges})

@app.route("/api/scores_summary")
@login_required
def api_scores_summary():
    """
    Returns list of attempts with:
     - id, module, score, time_taken, attempt_score, perf_index (score/time), date (YYYY-MM-DD)
    Ordered oldest -> newest
    """
    scores = Score.query.filter_by(user_id=current_user.id).order_by(Score.timestamp.asc()).limit(500).all()
    data = []
    for s in scores:
        attempt_score = compute_attempt_score(s.score_value, s.time_taken, current_user.id, upto_timestamp=s.timestamp)
        perf_index = (s.score_value / s.time_taken) if s.time_taken and s.time_taken > 0 else 0.0
        data.append({
            "id": s.id,
            "module": s.module_name,
            "score": s.score_value,
            "time_taken": s.time_taken,
            "attempt_score": attempt_score,
            "perf_index": round(perf_index, 4),
            "date": s.timestamp.strftime("%Y-%m-%d")  # date only
        })
    return jsonify({"success": True, "data": data})

# ----------------- Export -----------------
@app.route("/export")
def export_csv():
    secret = request.args.get("secret", "")
    if secret != app.config.get("ADMIN_EXPORT_SECRET"):
        abort(403)
    si = io.StringIO()
    cw = csv.writer(si)
    cw.writerow(["id","user_id","user_email","module_name","score_value","time_taken","attempts","timestamp"])
    scores = Score.query.order_by(Score.timestamp.asc()).all()
    for s in scores:
        cw.writerow([s.id, s.user_id, s.user.email if s.user else "", s.module_name, s.score_value, s.time_taken, s.attempts, s.timestamp.isoformat()])
    output = io.BytesIO()
    output.write(si.getvalue().encode('utf-8'))
    output.seek(0)
    filename = f"careerquest_scores_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}.csv"
    return send_file(output, mimetype='text/csv', as_attachment=True, download_name=filename)

@app.errorhandler(403)
def forbidden(e):
    return "<h3>403 Forbidden</h3><p>Access denied.</p>", 403

if __name__ == "__main__":
    app.run(debug=True)
