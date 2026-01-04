import os
import json
import sqlite3
import google.generativeai as genai
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from google.generativeai import types
import traceback

# Initialize the Flask application
app = Flask(__name__, static_url_path='', static_folder='.')

# --- CRITICAL FIX: Set Max Content Length for Large Image Payloads ---
app.config['MAX_CONTENT_LENGTH'] = 20 * 1024 * 1024

# Enable CORS for development
CORS(app)

# -------------------------------------------------------------------------------------
# !!! WARNING: TEMPORARY FIX - API KEY HARDCODED !!!
# FOR FINAL SUBMISSION, replace with: GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY")
# -------------------------------------------------------------------------------------
GEMINI_API_KEY = "AIzaSyC-swQ_GN2tkG7wZe1Ny0k0NKHsfxVe-Ko"

# --- Configuration Setup ---
if not GEMINI_API_KEY:
    print("FATAL ERROR: Hardcoded API key is empty.")
else:
    genai.configure(api_key=GEMINI_API_KEY)
    print("API Key configured successfully. Running analysis...")

# -----------------------------
# SQLite setup and helpers
# -----------------------------
DB_PATH = os.path.join(os.path.dirname(__file__), "medai_history.db")

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row  # dict-like rows for easy JSON conversion
    return conn

def init_db():
    with get_db() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS analyses (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                modality TEXT,
                prompt TEXT NOT NULL,
                summary TEXT NOT NULL,
                sources TEXT NOT NULL,          -- JSON string
                mime_type TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        conn.commit()

def save_analysis(modality: str, prompt: str, summary: str, sources_json: str, mime_type: str) -> int:
    with get_db() as conn:
        cur = conn.execute(
            "INSERT INTO analyses (modality, prompt, summary, sources, mime_type) VALUES (?, ?, ?, ?, ?)",
            (modality, prompt, summary, sources_json, mime_type)
        )
        conn.commit()
        return cur.lastrowid

def fetch_history(limit: int = 50):
    with get_db() as conn:
        cur = conn.execute(
            "SELECT id, modality, prompt, summary, sources, mime_type, created_at FROM analyses ORDER BY id DESC LIMIT ?",
            (limit,)
        )
        rows = cur.fetchall()
        return [dict(r) for r in rows]

def fetch_analysis_by_id(analysis_id: int):
    with get_db() as conn:
        cur = conn.execute(
            "SELECT id, modality, prompt, summary, sources, mime_type, created_at FROM analyses WHERE id = ?",
            (analysis_id,)
        )
        row = cur.fetchone()
        return dict(row) if row else None
    
# Initialize DB at import so it exists before first request
init_db()

# -----------------------------
# Static file serving
# -----------------------------
@app.route('/')
def serve_index():
    return send_from_directory(app.static_folder, 'index.html')

@app.route('/<path:path>')
def send_static_files(path):
    return send_from_directory(app.static_folder, path)

# -----------------------------
# API: analyze image
# -----------------------------
@app.route('/api/analyze', methods=['POST'])
def analyze_image():
    if not GEMINI_API_KEY:
        return jsonify({"error": "Server configuration error: Gemini API key not found."}), 500

    system_instruction_text = (
        "You are a highly skilled AI Medical Image Analysis Assistant. Your task is to analyze the provided medical image based on the user's clinical context and prompt. "
        "Generate a professional, concise, and structured summary of potential findings, avoiding definitive diagnoses. "
        "Your summary should clearly state observed features and relate them directly to the clinical history provided. "
        "Use external facts and clinical guidance to ground your response."
    )

    try:
        # 1) Read JSON Data
        data = request.get_json(silent=True)
        if data is None:
            return jsonify({"error": "Bad Request (400): Request body was empty or malformed JSON."}), 400

        # 2) Parse Input
        base64_image = data.get("image")
        mime_type = data.get("mimeType")
        prompt = data.get("prompt")
        modality = data.get("modality")  # optional; include from client if available

        if not (base64_image and mime_type and prompt):
            return jsonify({"error": "Missing image file, MIME type, or prompt in request data."}), 400

        # 3) Configure Payload
        model_name = "gemini-2.5-flash"
        contents = [
            {"text": prompt},
            {"inline_data": {"mime_type": mime_type, "data": base64_image}}
        ]

        # 4) Generation config
        generation_config = genai.types.GenerationConfig(temperature=0.1)

        # 5) Call the Gemini API
        try:
            response = genai.GenerativeModel(
                model_name=model_name,
                system_instruction=system_instruction_text
            ).generate_content(
                contents=contents,
                generation_config=generation_config
            )
        except (Exception, types.BlockedPromptException) as api_e:
            error_message = f"Gemini API Call Failed: Details: {str(api_e).splitlines()[0]}"
            return jsonify({"error": error_message}), 503

        # 6) Extract Results and Sources
        text = response.text or ""
        sources = []
        if response.candidates and response.candidates[0].grounding_metadata:
            grounding_data = response.candidates[0].grounding_metadata
            sources = [
                {"uri": attr.web.uri, "title": attr.web.title}
                for attr in grounding_data.grounding_attributions
                if hasattr(attr, 'web') and attr.web.uri and attr.web.title
            ]

        # 7) Persist to SQLite
        analysis_id = save_analysis(
            modality=modality,
            prompt=prompt,
            summary=text,
            sources_json=json.dumps(sources),
            mime_type=mime_type
        )

        # 8) Return result
        return jsonify({
            "id": analysis_id,
            "text": text,
            "sources": sources
        })

    except Exception:
        traceback.print_exc()
        return jsonify({"error": "An unexpected server error occurred (See terminal for full Python traceback)."}), 500

# -----------------------------
# API: history listing and detail
# -----------------------------
@app.route('/api/history', methods=['GET'])
def get_history():
    try:
        limit = int(request.args.get('limit', 50))
    except ValueError:
        limit = 50
    rows = fetch_history(limit=limit)
    for r in rows:
        try:
            r["sources"] = json.loads(r.get("sources") or "[]")
        except Exception:
            r["sources"] = []
    return jsonify({"items": rows})

@app.route('/api/history/<int:analysis_id>', methods=['GET'])
def get_history_item(analysis_id):
    row = fetch_analysis_by_id(analysis_id)
    if not row:
        return jsonify({"error": "Not found"}), 404
    try:
        row["sources"] = json.loads(row.get("sources") or "[]")
    except Exception:
        row["sources"] = []
    return jsonify(row)

# --- Low-Level Error Handlers ---
@app.errorhandler(400)
def handle_bad_request(e):
    return jsonify({"error": f"Bad Request (400): Request was malformed. (Details: {str(e)})"}), 400

@app.errorhandler(500)
def handle_internal_server_error(e):
    traceback.print_exc()
    return jsonify({"error": "Critical Server Error (500): Check the server terminal for the full traceback."}), 500

if __name__ == '__main__':
    print("Starting Flask server...")
    app.run(host='0.0.0.0', debug=False)
