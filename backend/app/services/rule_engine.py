import json
from typing import Any, Dict, List, Optional, Tuple
import yaml

from ..config import get_settings
from ..database import get_connection, utc_now_iso
from ..schemas import CheckResult, EvidenceItem, RuleConfig, TriggeredRule


def _evaluate_condition(condition: Dict[str, Any], ctx: Dict[str, Any]) -> bool:
    ctype = condition.get("type")
    if ctype == "flag_equals":
        return ctx.get(condition.get("field")) == condition.get("value")
    if ctype == "non_empty":
        val = ctx.get(condition.get("field"))
        return bool(val)
    if ctype == "gte":
        val = ctx.get(condition.get("field"), 0) or 0
        return float(val) >= float(condition.get("value", 0))
    if ctype == "len_gte":
        val = ctx.get(condition.get("field")) or []
        return len(val) >= int(condition.get("value", 1))
    if ctype == "any_of":
        return any(_evaluate_condition(c, ctx) for c in condition.get("checks", []))
    if ctype == "all_of":
        return all(_evaluate_condition(c, ctx) for c in condition.get("checks", []))
    return False


def sync_rules_from_yaml() -> str:
    """Load rules/rules.yaml into SQLite if rules table is empty, returning active version."""
    settings = get_settings()
    yaml_path = settings.resolved_rules_path
    with yaml_path.open("r", encoding="utf-8") as fh:
        data = yaml.safe_load(fh)

    version = str(data.get("version", "1.0.0"))
    rules = data.get("rules", [])
    now = utc_now_iso()

    with get_connection() as conn:
        existing_count = conn.execute("SELECT COUNT(*) FROM rules").fetchone()[0]
        if existing_count == 0:
            for rule in rules:
                conn.execute(
                    """
                    INSERT INTO rules (
                        id, name, description, category, applicable_modality,
                        severity, weight, enabled, threshold, explanation, rule_json, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        rule["id"],
                        rule["name"],
                        rule["description"],
                        rule["category"],
                        rule["applicable_modality"],
                        rule["severity"],
                        int(rule["weight"]),
                        1 if rule.get("enabled", True) else 0,
                        float(rule.get("threshold", 1)),
                        rule["explanation"],
                        json.dumps(rule),
                        now,
                    ),
                )
            conn.execute(
                """
                INSERT INTO rule_versions (version, changed_by, change_summary, rules_snapshot_json, created_at)
                VALUES (?, ?, ?, ?, ?)
                """,
                (version, "system", "Loaded initial YAML rule configuration.", json.dumps(rules), now),
            )
    return get_active_rule_version()


def get_active_rule_version() -> str:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT version FROM rule_versions ORDER BY id DESC LIMIT 1"
        ).fetchone()
        return row["version"] if row else "1.0.0"


def list_rules() -> List[RuleConfig]:
    with get_connection() as conn:
        rows = conn.execute("SELECT rule_json, enabled, severity, weight, threshold, name, description, explanation FROM rules ORDER BY id").fetchall()
        items: List[RuleConfig] = []
        for row in rows:
            rule_data = json.loads(row["rule_json"])
            rule_data["enabled"] = bool(row["enabled"])
            rule_data["severity"] = row["severity"]
            rule_data["weight"] = row["weight"]
            rule_data["threshold"] = row["threshold"]
            rule_data["name"] = row["name"]
            rule_data["description"] = row["description"]
            rule_data["explanation"] = row["explanation"]
            items.append(RuleConfig(**rule_data))
        return items


def list_rule_versions() -> List[Dict[str, Any]]:
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT id, version, changed_by, change_summary, created_at FROM rule_versions ORDER BY id DESC LIMIT 25"
        ).fetchall()
        return [dict(r) for r in rows]


def _bump_patch_version(version: str) -> str:
    parts = version.split(".")
    if len(parts) == 3 and all(p.isdigit() for p in parts):
        return f"{parts[0]}.{parts[1]}.{int(parts[2]) + 1}"
    return f"{version}.1"


def update_rule_and_version(rule_id: str, updates: Dict[str, Any], actor: str) -> Optional[RuleConfig]:
    now = utc_now_iso()
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM rules WHERE id = ?", (rule_id,)).fetchone()
        if not row:
            return None
        rule_data = json.loads(row["rule_json"])
        for k, v in updates.items():
            if v is not None:
                rule_data[k] = v

        conn.execute(
            """
            UPDATE rules
            SET name = ?, description = ?, severity = ?, weight = ?, enabled = ?,
                threshold = ?, explanation = ?, rule_json = ?, updated_at = ?
            WHERE id = ?
            """,
            (
                rule_data["name"],
                rule_data["description"],
                rule_data["severity"],
                int(rule_data["weight"]),
                1 if rule_data.get("enabled", True) else 0,
                float(rule_data.get("threshold", 1)),
                rule_data["explanation"],
                json.dumps(rule_data),
                now,
                rule_id,
            ),
        )

        curr_ver = get_active_rule_version()
        next_ver = _bump_patch_version(curr_ver)
        all_rows = conn.execute("SELECT rule_json FROM rules ORDER BY id").fetchall()
        snapshot = [json.loads(r["rule_json"]) for r in all_rows]
        conn.execute(
            """
            INSERT INTO rule_versions (version, changed_by, change_summary, rules_snapshot_json, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                next_ver,
                actor,
                f"Updated rule {rule_id}: {', '.join(k for k, v in updates.items() if v is not None)}",
                json.dumps(snapshot),
                now,
            ),
        )
    return RuleConfig(**rule_data)


def evaluate_rules(
    modality: str,
    rule_context: Dict[str, Any],
    evidence: List[EvidenceItem],
    checks: List[CheckResult],
    suspicious_threshold: int = 30,
) -> Tuple[str, int, str, List[TriggeredRule], List[str], str]:
    """Evaluate enabled rules against extracted context and determine explainable assessment."""
    all_rules = list_rules()
    triggered: List[TriggeredRule] = []
    risk_score = 0

    for rule in all_rules:
        if not rule.enabled:
            continue
        if rule.applicable_modality not in {"all", modality}:
            continue

        # Support dynamic threshold overrides on keyword/list rules
        cond = dict(rule.condition)
        if cond.get("type") in {"len_gte", "gte"} and rule.threshold:
            cond["value"] = rule.threshold

        if _evaluate_condition(cond, rule_context):
            supporting = [
                f"{ev.title}: {ev.details}"
                for ev in evidence
                if ev.category == rule.category or ev.status == "suspicious"
            ][:3]
            if not supporting:
                supporting = [
                    f"{req}: {rule_context.get(req)}"
                    for req in rule.evidence_requirements
                    if rule_context.get(req)
                ]

            triggered.append(
                TriggeredRule(
                    rule_id=rule.id,
                    name=rule.name,
                    category=rule.category,
                    severity=rule.severity,
                    weight=rule.weight,
                    explanation=rule.explanation,
                    supporting_evidence=supporting,
                )
            )
            risk_score = min(100, risk_score + rule.weight)

    failed_or_unavailable = [
        f"{c.name} ({c.status}): {c.detail}"
        for c in checks
        if c.status in {"failed", "unavailable", "skipped"}
    ]

    # Severity level derived from triggered rules or score
    severities = [t.severity for t in triggered]
    if "critical" in severities or risk_score >= 60:
        severity_level = "critical"
    elif "high" in severities or risk_score >= suspicious_threshold:
        severity_level = "high"
    elif "medium" in severities or risk_score > 0:
        severity_level = "medium"
    else:
        severity_level = "low"

    # Explicit distinction between Suspicious, Low Risk, and Insufficient Information
    critical_check_missing = False
    if modality in {"image", "video"} and not rule_context.get("ocr_available"):
        critical_check_missing = True
    if modality == "url":
        unavailable_network = sum(
            1 for c in checks if c.name in {"DNS Resolution", "TLS Certificate Check", "Threat-List Reputation Check"} and c.status in {"unavailable", "failed"}
        )
        if unavailable_network >= 2 and not triggered:
            critical_check_missing = True

    if risk_score >= suspicious_threshold or any(t.severity in {"critical", "high"} for t in triggered):
        assessment = "Suspicious"
        summary = (
            f"RiskLens flagged {len(triggered)} rule(s) (score {risk_score}/100, {severity_level} severity). "
            "Review the triggered rules and supporting evidence below before trusting this content."
        )
    elif critical_check_missing and not triggered:
        assessment = "Insufficient Information"
        summary = (
            "No suspicious rules triggered on the available metadata, but key verification checks "
            "were unavailable or returned no extractable text. RiskLens cannot treat incomplete checks as proof of safety."
        )
    elif triggered:
        assessment = "Suspicious"
        summary = (
            f"RiskLens detected {len(triggered)} moderate/low indicator(s) (score {risk_score}/100). "
            "Verify the sender and domain independently before taking action."
        )
    else:
        assessment = "Low Risk"
        summary = (
            "No phishing or scam indicators matched the active rule set on the inspected evidence. "
            "Because rule-based screening is not a guarantee of authenticity, remain cautious with unfamiliar requests."
        )

    return assessment, risk_score, severity_level, triggered, failed_or_unavailable, summary
