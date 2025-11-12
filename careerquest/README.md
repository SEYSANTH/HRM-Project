# CareerQuest

CareerQuest — Gamified Pre-Employment Assessment Platform (Flask + SQLite)

This is a beginner-friendly Flask project that implements two simple gamified assessment modules (Memory Match and Logic Quiz), user authentication, score storage in SQLite via SQLAlchemy, a dashboard with Chart.js visualizations, and a CSV export endpoint for analysis.

## Project structure

careerquest/
├─ app.py
├─ requirements.txt
├─ README.md
├─ templates/
│ ├─ base.html
│ ├─ index.html
│ ├─ about.html
│ ├─ register.html
│ ├─ login.html
│ ├─ lobby.html
│ ├─ game_memory.html
│ ├─ game_logic.html
│ ├─ result.html
│ ├─ dashboard.html
│ └─ performance.html
├─ static/
│ ├─ css/style.css
│ └─ js/
│ ├─ memory.js
│ ├─ logic.js
│ └─ dashboard.js
└─ instance/
└─ careerquest.sqlite (created automatically)

## Requirements

- Python 3.8+ recommended
- Packages in `requirements.txt`:
  - Flask
  - Flask-Login
  - Flask-SQLAlchemy
  - Werkzeug

## Setup & Run (local)

1. Create and activate a Python virtual environment:

```bash
python -m venv venv
# Windows
venv\Scripts\activate
# macOS / Linux
source venv/bin/activate

commands :

conda create -n careerquest-env python=3.10 -y
conda activate careerquest-env

pip install --upgrade pip
pip install -r requirements.txt

conda install -c conda-forge flask flask-login flask-sqlalchemy werkzeug -y
# If any package missing, run: pip install -r requirements.txt

python app.py
