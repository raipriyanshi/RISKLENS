import ipaddress
import json
import re
import socket
import ssl
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import parse_qs, urlparse

CONFIG_PATH = Path(__file__).resolve().parent / "rules_config.json"


def load_config() -> dict:
    with open(CONFIG_PATH, "r", encoding="utf-8") as fh:
        return json.load(fh)


def check_tls_certificate(hostname: str) -> tuple[bool, str]:
    try:
        ctx = ssl.create_default_context()
        with socket.create_connection((hostname, 443), timeout=3.0) as sock:
            with ctx.wrap_socket(sock, server_hostname=hostname) as ssock:
                cert = ssock.getpeercert()
                subject = dict(x[0] for x in cert.get("subject", ()))
                issuer = dict(x[0] for x in cert.get("issuer", ()))
                return True, f"Valid TLS cert for {subject.get('commonName', hostname)} (Issuer: {issuer.get('organizationName', 'Unknown')})"
    except Exception as exc:
        return False, f"TLS handshake unavailable or failed: {exc}"


def evaluate_url_rules(url: str, config: dict | None = None) -> dict:
    cfg = config or load_config()
    parsed = urlparse(url.strip())
    if not parsed.scheme or not parsed.netloc:
        raise ValueError("Invalid URL syntax")

    hostname = (parsed.hostname or "").lower().removeprefix("www.")
    rules_triggered = []
    checks_completed = []
    checks_unavailable = []

    blacklist = [d.lower() for d in cfg.get("blacklist_domains", [])]
    trusted = [d.lower() for d in cfg.get("trusted_domains", [])]
    suspicious_tlds = [t.lower() for t in cfg.get("suspicious_tlds", [])]

    matched_trusted = next((d for d in trusted if hostname == d or hostname.endswith(f".{d}")), None)
    matched_black = next((d for d in blacklist if hostname == d or hostname.endswith(f".{d}")), None)

    if matched_black:
        rules_triggered.append({
            "ruleId": "RULE-URL-001",
            "ruleName": "Known Phishing Blacklist Match",
            "severity": "High",
            "evidence": f"Domain '{hostname}' matched blacklist entry '{matched_black}'.",
        })
        checks_completed.append({"name": "Phishing Blacklist Lookup", "status": "detected", "detail": f"Matched {matched_black}."})
    else:
        checks_completed.append({"name": "Phishing Blacklist Lookup", "status": "passed", "detail": "Not present in blacklist."})

    try:
        ipaddress.ip_address(hostname)
        rules_triggered.append({
            "ruleId": "RULE-URL-002",
            "ruleName": "IP-Based Hostname Detection",
            "severity": "High",
            "evidence": f"URL uses raw IP address '{hostname}'.",
        })
        checks_completed.append({"name": "IP-Based Hostname Check", "status": "detected", "detail": f"Raw IP {hostname} detected."})
    except ValueError:
        checks_completed.append({"name": "IP-Based Hostname Check", "status": "passed", "detail": "Standard domain hostname."})

    if "xn--" in hostname:
        rules_triggered.append({
            "ruleId": "RULE-URL-003",
            "ruleName": "Punycode / Homograph Domain Pattern",
            "severity": "High",
            "evidence": f"Hostname '{hostname}' contains punycode label.",
        })

    if any(hostname.endswith(tld) for tld in suspicious_tlds):
        rules_triggered.append({
            "ruleId": "RULE-URL-005",
            "ruleName": "Suspicious TLD Pattern",
            "severity": "Medium",
            "evidence": f"Domain '{hostname}' uses a high-abuse TLD.",
        })

    if parsed.scheme != "https":
        rules_triggered.append({
            "ruleId": "RULE-URL-007",
            "ruleName": "Missing HTTPS Transport",
            "severity": "Medium",
            "evidence": f"URL uses unencrypted scheme '{parsed.scheme}'.",
        })
    else:
        ok_tls, tls_detail = check_tls_certificate(hostname)
        if ok_tls:
            checks_completed.append({"name": "Live SSL/TLS Certificate Inspection", "status": "passed", "detail": tls_detail})
        else:
            checks_unavailable.append({"name": "Live SSL/TLS Certificate Inspection", "status": "unavailable", "detail": tls_detail})

    query_params = parse_qs(parsed.query)
    for k in ("redirect", "url", "next", "goto", "target"):
        vals = query_params.get(k, [])
        if any(re.match(r"^https?://", v, re.I) for v in vals):
            rules_triggered.append({
                "ruleId": "RULE-URL-008",
                "ruleName": "Suspicious Redirect Parameter Pattern",
                "severity": "Medium",
                "evidence": f"External redirect query parameter '{k}' detected.",
            })
            break

    checks_unavailable.append({
        "name": "WHOIS Domain Age Verification",
        "status": "unavailable",
        "detail": "Requires external RDAP/WHOIS API integration.",
    })

    if rules_triggered:
        classification = "suspicious"
        label = "Suspicious"
        msg = "Potentially fraudulent or suspicious indicators were detected."
    elif matched_trusted and parsed.scheme == "https":
        classification = "low_risk"
        label = "Low Risk"
        msg = "No significant suspicious indicators were found. Note: Absence of detected indicators does not certify content as definitively genuine."
    else:
        classification = "insufficient"
        label = "Insufficient Information"
        msg = "The system could not complete verification because sufficient information was unavailable."

    return {
        "valid": True,
        "id": f"RL-{datetime.now(timezone.utc).year}-{int(datetime.now(timezone.utc).timestamp()) % 9000 + 1000}",
        "inputType": "url",
        "targetName": url,
        "submittedBy": "FastAPI Analyst",
        "isDemoSample": False,
        "createdAt": datetime.now(timezone.utc).isoformat(),
        "classification": classification,
        "classificationLabel": label,
        "summaryMessage": msg,
        "extractedEvidence": {
            "domain": hostname,
            "protocol": f"{parsed.scheme}:",
            "trustedMatch": matched_trusted,
            "extractedUrls": [url],
            "extractedEmails": [],
            "keywordsMatched": [],
            "technicalIndicators": {
                "Domain": hostname,
                "Protocol": parsed.scheme.upper(),
                "TrustedRegistry": matched_trusted or "Not listed",
            },
        },
        "rulesTriggered": rules_triggered,
        "checksCompleted": checks_completed,
        "checksUnavailable": checks_unavailable,
    }
