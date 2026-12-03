import json
import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent / "risklens.db"


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with get_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS analyses (
                id TEXT PRIMARY KEY,
                input_type TEXT NOT NULL,
                target_name TEXT NOT NULL,
                classification TEXT NOT NULL,
                payload_json TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.commit()


def save_analysis(record: dict) -> None:
    with get_connection() as conn:
        conn.execute(
            """
            INSERT OR REPLACE INTO analyses (id, input_type, target_name, classification, payload_json, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                record["id"],
                record["inputType"],
                record["targetName"],
                record["classification"],
                json.dumps(record),
                record["createdAt"],
            ),
        )
        conn.commit()
