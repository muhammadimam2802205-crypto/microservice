
# app/__init__.py
# Merakit Flask app, database, routes, dan error handler umum.

import logging
import os
import re

from dotenv import load_dotenv
from flask import Flask, jsonify, make_response, request

from app.database import init_db
from app.routes.review_routes import review_bp

DEFAULT_CORS_ORIGINS = (
    "http://localhost:5173,"
    "http://127.0.0.1:5173,"
    "http://localhost:4173,"
    "http://127.0.0.1:4173"
)

# Port Vite bisa bergeser (5173 → 5174) bila port sebelumnya dipakai.
# Untuk pengembangan lokal, izinkan semua port di localhost/127.0.0.1.
LOCAL_ORIGIN_PATTERN = re.compile(r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$")


def _cors_origins():
    raw = os.getenv("CORS_ALLOWED_ORIGINS", DEFAULT_CORS_ORIGINS)
    return {
        origin.strip().rstrip("/")
        for origin in raw.split(",")
        if origin.strip()
    }


def create_app():
    # Baca konfigurasi sebelum membuat aplikasi Flask.
    load_dotenv()

    app = Flask(__name__)
    app.logger.setLevel(logging.INFO)

    allowed_origins = _cors_origins()

    def is_allowed_origin(origin):
        return origin in allowed_origins or bool(
            LOCAL_ORIGIN_PATTERN.match(origin)
        )

    # Frontend Vite memanggil review-service langsung dari browser.
    # Header CORS ditambahkan hanya untuk origin yang diizinkan.
    @app.after_request
    def add_cors_headers(response):
        origin = request.headers.get("Origin")

        if origin and is_allowed_origin(origin.rstrip("/")):
            response.headers["Access-Control-Allow-Origin"] = origin
            response.headers["Access-Control-Allow-Methods"] = (
                "GET, POST, PUT, PATCH, DELETE, OPTIONS"
            )
            response.headers["Access-Control-Allow-Headers"] = (
                "Accept, Content-Type, Origin, X-Requested-With"
            )
            response.headers["Access-Control-Max-Age"] = "3600"
            response.headers.add("Vary", "Origin")

        return response

    # Preflight OPTIONS dijawab sebelum masuk ke controller.
    @app.before_request
    def answer_preflight():
        if request.method == "OPTIONS":
            return make_response("", 204)

        return None

    init_db()
    app.register_blueprint(review_bp)

    # Endpoint pemeriksaan kondisi aplikasi.
    @app.get("/health")
    def health():
        return jsonify({
            "status": "ok",
            "service": "review-service",
        })

    # Ubah error Flask menjadi JSON.
    @app.errorhandler(404)
    def not_found(_error):
        return jsonify({
            "message": "Endpoint tidak ditemukan"
        }), 404

    @app.errorhandler(405)
    def method_not_allowed(_error):
        return jsonify({
            "message": "Method tidak diizinkan untuk endpoint ini"
        }), 405

    return app
