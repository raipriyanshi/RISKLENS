import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from .config import DEFAULT_RUNTIME_CONFIG, get_settings


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def get_db_path() -> Path:
    path = get_settings().resolved_db_path
    path.parent.mkdir(parents=True, exist_ok=True)
    return path


@contextmanager
def get_connection():
    conn = sqlite3.connect(str(get_db_path()), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db() -> None:
    """Create SQLite tables for submissions, findings, reports, rules, rule versions, config, and feedback."""
    with get_connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS submissions (
                id TEXT PRIMARY KEY,
                input_type TEXT NOT NULL,
                input_target TEXT NOT NULL,
                created_at TEXT NOT NULL,
                processing_duration_ms INTEGER NOT NULL,
                rule_version TEXT NOT NULL,
                deleted_at TEXT
            );

            CREATE TABLE IF NOT EXISTS findings (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                submission_id TEXT NOT NULL,
                finding_id TEXT NOT NULL,
                modality TEXT NOT NULL,
                category TEXT NOT NULL,
                title TEXT NOT NULL,
                value_json TEXT,
                source TEXT NOT NULL,
                status TEXT NOT NULL,
                details TEXT,
                FOREIGN KEY (submission_id) REFERENCES submissions(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS reports (
                submission_id TEXT PRIMARY KEY,
                overall_assessment TEXT NOT NULL,
                risk_score INTEGER NOT NULL,
                severity_level TEXT NOT NULL,
                plain_language_summary TEXT NOT NULL,
                report_json TEXT NOT NULL,
                FOREIGN KEY (submission_id) REFERENCES submissions(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS rules (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                description TEXT NOT NULL,
                category TEXT NOT NULL,
                applicable_modality TEXT NOT NULL,
                severity TEXT NOT NULL,
                weight INTEGER NOT NULL,
                enabled INTEGER NOT NULL,
                threshold REAL NOT NULL,
                explanation TEXT NOT NULL,
                rule_json TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS rule_versions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                version TEXT NOT NULL,
                changed_by TEXT NOT NULL,
                change_summary TEXT NOT NULL,
                rules_snapshot_json TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS system_config (
                key TEXT PRIMARY KEY,
                value_json TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS feedback (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL,
                category TEXT NOT NULL,
                message TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                full_name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'user',
                created_at TEXT NOT NULL
            );
            """
        )

        # Seed default runtime configuration if empty
        now = utc_now_iso()
        for key, value in DEFAULT_RUNTIME_CONFIG.items():
            row = conn.execute("SELECT key FROM system_config WHERE key = ?", (key,)).fetchone()
            if row is None:
                conn.execute(
                    "INSERT INTO system_config (key, value_json, updated_at) VALUES (?, ?, ?)",
                    (key, json.dumps(value), now),
                )


def get_runtime_config() -> Dict[str, Any]:
    config = dict(DEFAULT_RUNTIME_CONFIG)
    with get_connection() as conn:
        rows = conn.execute("SELECT key, value_json FROM system_config").fetchall()
        for row in rows:
            try:
                config[row["key"]] = json.loads(row["value_json"])
            except json.JSONDecodeError:
                pass
    return config


def update_runtime_config(updates: Dict[str, Any]) -> Dict[str, Any]:
    now = utc_now_iso()
    with get_connection() as conn:
        for key, value in updates.items():
            conn.execute(
                """
                INSERT INTO system_config (key, value_json, updated_at)
                VALUES (?, ?, ?)
                ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at
                """,
                (key, json.dumps(value), now),
            )
    return get_runtime_config()


def save_analysis_report(report_dict: Dict[str, Any]) -> None:
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO submissions (id, input_type, input_target, created_at, processing_duration_ms, rule_version)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                report_dict["id"],
                report_dict["input_type"],
                report_dict["input_target"],
                report_dict["timestamp"],
                report_dict["processing_duration_ms"],
                report_dict["rule_version"],
            ),
        )
        conn.execute(
            """
            INSERT INTO reports (submission_id, overall_assessment, risk_score, severity_level, plain_language_summary, report_json)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                report_dict["id"],
                report_dict["overall_assessment"],
                report_dict["risk_score"],
                report_dict["severity_level"],
                report_dict["plain_language_summary"],
                json.dumps(report_dict),
            ),
        )
        for item in report_dict.get("evidence", []):
            conn.execute(
                """
                INSERT INTO findings (submission_id, finding_id, modality, category, title, value_json, source, status, details)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    report_dict["id"],
                    item["id"],
                    item["modality"],
                    item["category"],
                    item["title"],
                    json.dumps(item.get("value")),
                    item["source"],
                    item["status"],
                    item.get("details", ""),
                ),
            )


def get_report_by_id(report_id: str) -> Optional[Dict[str, Any]]:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT report_json FROM reports WHERE submission_id = ?",
            (report_id,),
        ).fetchone()
        if not row:
            return None
        return json.loads(row["report_json"])


def list_history(
    modality: Optional[str] = None,
    assessment: Optional[str] = None,
    search: Optional[str] = None,
    limit: int = 100,
) -> List[Dict[str, Any]]:
    query = """
        SELECT s.id, s.input_type, s.input_target, s.created_at, s.processing_duration_ms,
               s.rule_version, r.overall_assessment, r.risk_score, r.severity_level, r.report_json
        FROM submissions s
        JOIN reports r ON r.submission_id = s.id
        WHERE 1=1
    """
    params: List[Any] = []
    if modality and modality.lower() != "all":
        query += " AND LOWER(s.input_type) = ?"
        params.append(modality.lower())
    if assessment and assessment.lower() != "all":
        query += " AND LOWER(r.overall_assessment) = ?"
        params.append(assessment.lower())
    if search:
        query += " AND (LOWER(s.id) LIKE ? OR LOWER(s.input_target) LIKE ?)"
        pattern = f"%{search.lower()}%"
        params.extend([pattern, pattern])

    query += " ORDER BY s.created_at DESC LIMIT ?"
    params.append(limit)

    with get_connection() as conn:
        rows = conn.execute(query, params).fetchall()
        results: List[Dict[str, Any]] = []
        for row in rows:
            report = json.loads(row["report_json"])
            results.append(
                {
                    "id": row["id"],
                    "timestamp": row["created_at"],
                    "input_type": row["input_type"],
                    "input_target": row["input_target"],
                    "overall_assessment": row["overall_assessment"],
                    "risk_score": row["risk_score"],
                    "severity_level": row["severity_level"],
                    "processing_duration_ms": row["processing_duration_ms"],
                    "rule_version": row["rule_version"],
                    "triggered_rule_count": len(report.get("triggered_rules", [])),
                }
            )
        return results


def delete_submission(report_id: str) -> bool:
    with get_connection() as conn:
        cur = conn.execute("DELETE FROM submissions WHERE id = ?", (report_id,))
        return cur.rowcount > 0


def get_dashboard_metrics() -> Dict[str, Any]:
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT s.id, s.input_type, s.input_target, s.created_at, s.processing_duration_ms,
                   s.rule_version, r.overall_assessment, r.risk_score, r.severity_level, r.report_json
            FROM submissions s
            JOIN reports r ON r.submission_id = s.id
            ORDER BY s.created_at DESC
            """
        ).fetchall()

    total = len(rows)
    dist = {"Suspicious": 0, "Low Risk": 0, "Insufficient Information": 0}
    total_ms = 0
    rule_counts: Dict[str, Dict[str, Any]] = {}
    recent = []

    for idx, row in enumerate(rows):
        assessment = row["overall_assessment"]
        if assessment in dist:
            dist[assessment] += 1
        total_ms += row["processing_duration_ms"]
        report = json.loads(row["report_json"])

        for tr in report.get("triggered_rules", []):
            rid = tr["rule_id"]
            if rid not in rule_counts:
                rule_counts[rid] = {
                    "rule_id": rid,
                    "name": tr["name"],
                    "severity": tr["severity"],
                    "count": 0,
                }
            rule_counts[rid]["count"] += 1

        if idx < 6:
            recent.append(
                {
                    "id": row["id"],
                    "timestamp": row["created_at"],
                    "input_type": row["input_type"],
                    "input_target": row["input_target"],
                    "overall_assessment": assessment,
                    "risk_score": row["risk_score"],
                    "severity_level": row["severity_level"],
                    "processing_duration_ms": row["processing_duration_ms"],
                    "rule_version": row["rule_version"],
                    "triggered_rule_count": len(report.get("triggered_rules", [])),
                }
            )

    common_rules = sorted(rule_counts.values(), key=lambda x: x["count"], reverse=True)[:5]
    avg_ms = round(total_ms / total, 1) if total > 0 else 0.0

    return {
        "total_submissions": total,
        "risk_distribution": dist,
        "average_processing_ms": avg_ms,
        "common_triggered_rules": common_rules,
        "recent_submissions": recent,
    }


def save_feedback(name: str, email: str, category: str, message: str) -> int:
    with get_connection() as conn:
        cur = conn.execute(
            "INSERT INTO feedback (name, email, category, message, created_at) VALUES (?, ?, ?, ?, ?)",
            (name, email, category, message, utc_now_iso()),
        )
        return int(cur.lastrowid)


def get_user_by_email(email: str) -> Optional[Dict[str, Any]]:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT id, full_name, email, password_hash, role, created_at FROM users WHERE LOWER(email) = ?",
            (email.strip().lower(),),
        ).fetchone()
        return dict(row) if row else None


def create_user(full_name: str, email: str, password_hash: str, role: str = "user") -> Dict[str, Any]:
    now = utc_now_iso()
    clean_email = email.strip().lower()
    with get_connection() as conn:
        cur = conn.execute(
            "INSERT INTO users (full_name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)",
            (full_name.strip(), clean_email, password_hash, role, now),
        )
        return {
            "id": int(cur.lastrowid),
            "full_name": full_name.strip(),
            "email": clean_email,
            "role": role,
            "created_at": now,
        }
