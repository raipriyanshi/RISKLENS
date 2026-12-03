import ipaddress
import socket
import ssl
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import parse_qs, urlparse, urlunparse

import httpx

from ..schemas import CheckResult, EvidenceItem
from .text_indicators import KNOWN_BRANDS, OFFICIAL_DOMAIN_MAP

SUSPICIOUS_TLDS = {
    ".xyz",
    ".top",
    ".click",
    ".icu",
    ".buzz",
    ".tk",
    ".ml",
    ".ga",
    ".cf",
    ".gq",
    ".work",
    ".zip",
}

URL_SHORTENERS = {
    "bit.ly",
    "tinyurl.com",
    "t.co",
    "goo.gl",
    "ow.ly",
    "is.gd",
    "cutt.ly",
    "rb.gy",
    "shorturl.at",
}

URL_PHISHING_KEYWORDS = [
    "login",
    "signin",
    "verify",
    "kyc",
    "update",
    "secure",
    "account",
    "confirm",
    "wallet",
    "password",
    "unlock",
    "suspend",
    "banking",
    "otp",
    "reward",
    "claim",
]

LOCAL_THREAT_DOMAINS = {
    "secure-kyc-update-hdfc.xyz",
    "paypal-verify-account-alert.top",
    "sbi-netbanking-kyc-help.click",
    "claim-reward-portal.top",
    "login-microsoft-support-auth.icu",
}


def _levenshtein(a: str, b: str) -> int:
    if len(a) < len(b):
        return _levenshtein(b, a)
    if not b:
        return len(a)
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a):
        curr = [i + 1]
        for j, cb in enumerate(b):
            ins = prev[j + 1] + 1
            dele = curr[j] + 1
            sub = prev[j] + (ca != cb)
            curr.append(min(ins, dele, sub))
        prev = curr
    return prev[-1]


def normalize_url(raw_url: str) -> Tuple[str, Dict[str, Any]]:
    """Parse and normalize a URL, extracting domain, subdomain, path, and query parameters."""
    candidate = raw_url.strip()
    if "://" not in candidate and not candidate.lower().startswith(("javascript:", "data:")):
        candidate = f"https://{candidate}"

    parsed = urlparse(candidate)
    scheme = parsed.scheme.lower()
    if scheme not in {"http", "https", "javascript", "data"}:
        raise ValueError(f'Unsupported URL scheme "{scheme}".')

    if scheme in {"javascript", "data"}:
        return candidate, {
            "scheme": scheme,
            "hostname": "",
            "domain": "",
            "subdomain": "",
            "path": parsed.path,
            "query_params": {},
        }

    hostname = (parsed.hostname or "").lower().rstrip(".")
    if not hostname:
        raise ValueError("URL does not include a valid hostname.")

    port = f":{parsed.port}" if parsed.port and parsed.port not in {80, 443} else ""
    path = parsed.path or "/"
    normalized = urlunparse((scheme, f"{hostname}{port}", path, "", parsed.query, ""))

    parts = hostname.split(".")
    domain = ".".join(parts[-2:]) if len(parts) >= 2 else hostname
    subdomain = ".".join(parts[:-2]) if len(parts) > 2 else ""

    return normalized, {
        "scheme": scheme,
        "hostname": hostname,
        "domain": domain,
        "subdomain": subdomain,
        "subdomain_count": len(parts) - 2 if len(parts) > 2 else 0,
        "path": path,
        "query_params": parse_qs(parsed.query),
        "has_userinfo": bool(parsed.username or parsed.password),
    }


def _detect_lookalike(hostname: str) -> Optional[str]:
    if not hostname:
        return None
    if "xn--" in hostname:
        return f'Hostname "{hostname}" uses punycode (xn--) encoding.'

    labels = hostname.split(".")
    registrable = labels[-2] if len(labels) >= 2 else hostname
    for brand in KNOWN_BRANDS:
        allowed = OFFICIAL_DOMAIN_MAP.get(brand, ())
        if any(hostname == d or hostname.endswith(f".{d}") for d in allowed):
            continue
        if brand in hostname:
            return f'Hostname "{hostname}" embeds brand token "{brand}" outside official domains.'
        if len(registrable) >= 4 and _levenshtein(registrable, brand) == 1:
            return f'Domain label "{registrable}" is 1 edit away from brand "{brand}".'
    return None


def _check_dns(hostname: str) -> Tuple[Optional[Dict[str, Any]], CheckResult]:
    try:
        infos = socket.getaddrinfo(hostname, None)
        ips = sorted({info[4][0] for info in infos if info[4]})
        return {"resolved_ips": ips[:6]}, CheckResult(
            name="DNS Resolution",
            category="url_threats",
            status="passed" if ips else "failed",
            source="Local System DNS Resolver (socket.getaddrinfo)",
            detail=f"Resolved to {', '.join(ips[:4])}" if ips else "No A/AAAA records found.",
        )
    except Exception as exc:
        return None, CheckResult(
            name="DNS Resolution",
            category="url_threats",
            status="unavailable",
            source="Local System DNS Resolver (socket.getaddrinfo)",
            detail=f"DNS lookup unavailable or failed: {exc}",
        )


def _check_tls(hostname: str, scheme: str) -> Tuple[Optional[Dict[str, Any]], CheckResult]:
    if scheme != "https":
        return None, CheckResult(
            name="TLS Certificate Check",
            category="url_threats",
            status="skipped",
            source="TLS Handshake Inspector (ssl)",
            detail="Skipped because the URL does not use HTTPS.",
        )
    try:
        ctx = ssl.create_default_context()
        with socket.create_connection((hostname, 443), timeout=4) as sock:
            with ctx.wrap_socket(sock, server_hostname=hostname) as ssock:
                cert = ssock.getpeercert()
                issuer = dict(x[0] for x in cert.get("issuer", ()))
                subject = dict(x[0] for x in cert.get("subject", ()))
                info = {
                    "subject_cn": subject.get("commonName", ""),
                    "issuer_org": issuer.get("organizationName", issuer.get("commonName", "")),
                    "not_after": cert.get("notAfter", ""),
                }
                return info, CheckResult(
                    name="TLS Certificate Check",
                    category="url_threats",
                    status="passed",
                    source="TLS Handshake Inspector (ssl)",
                    detail=f"Valid certificate issued by {info['issuer_org'] or 'CA'}, expires {info['not_after']}.",
                )
    except Exception as exc:
        return None, CheckResult(
            name="TLS Certificate Check",
            category="url_threats",
            status="unavailable",
            source="TLS Handshake Inspector (ssl)",
            detail=f"TLS inspection unavailable or failed: {exc}",
        )


async def _check_redirects(url: str) -> Tuple[List[str], CheckResult]:
    try:
        async with httpx.AsyncClient(follow_redirects=True, timeout=4.0) as client:
            resp = await client.head(url)
            chain = [str(h.url) for h in resp.history] + [str(resp.url)]
            unique_chain = list(dict.fromkeys(chain))
            return unique_chain, CheckResult(
                name="HTTP Redirect Trace",
                category="url_threats",
                status="suspicious" if len(unique_chain) > 2 else "passed",
                source="HTTP Client Redirect Tracer (httpx)",
                detail=f"Observed {max(0, len(unique_chain) - 1)} redirect hop(s).",
            )
    except Exception as exc:
        return [], CheckResult(
            name="HTTP Redirect Trace",
            category="url_threats",
            status="unavailable",
            source="HTTP Client Redirect Tracer (httpx)",
            detail=f"Redirect check unavailable or timed out: {exc}",
        )


async def _check_threat_intel(
    url: str,
    hostname: str,
    safe_browsing_key: str,
    enable_safe_browsing: bool,
) -> Tuple[Dict[str, Any], CheckResult]:
    if hostname in LOCAL_THREAT_DOMAINS:
        return {
            "matched": True,
            "provider": "RiskLens Local Threat Indicator Feed",
            "threat_type": "SOCIAL_ENGINEERING",
        }, CheckResult(
            name="Threat-List Reputation Check",
            category="url_threats",
            status="suspicious",
            source="RiskLens Local Threat Indicator Feed",
            detail=f'Confirmed match: "{hostname}" is listed in the local phishing indicator list.',
        )

    if not enable_safe_browsing or not safe_browsing_key:
        return {
            "matched": False,
            "provider": "Google Safe Browsing API v4",
            "status": "unavailable",
        }, CheckResult(
            name="Threat-List Reputation Check",
            category="url_threats",
            status="unavailable",
            source="Google Safe Browsing API v4",
            detail="Google Safe Browsing API key is not configured; falling back to local indicator feed only.",
        )

    endpoint = f"https://safebrowsing.googleapis.com/v4/threatMatches:find?key={safe_browsing_key}"
    payload = {
        "client": {"clientId": "risklens-prototype", "clientVersion": "1.0.0"},
        "threatInfo": {
            "threatTypes": ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE"],
            "platformTypes": ["ANY_PLATFORM"],
            "threatEntryTypes": ["URL"],
            "threatEntries": [{"url": url}],
        },
    }
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.post(endpoint, json=payload)
            resp.raise_for_status()
            data = resp.json()
            matches = data.get("matches", [])
            if matches:
                threat_type = matches[0].get("threatType", "SOCIAL_ENGINEERING")
                return {
                    "matched": True,
                    "provider": "Google Safe Browsing API v4",
                    "threat_type": threat_type,
                }, CheckResult(
                    name="Threat-List Reputation Check",
                    category="url_threats",
                    status="suspicious",
                    source="Google Safe Browsing API v4",
                    detail=f"Matched Google Safe Browsing threat type: {threat_type}.",
                )
            return {
                "matched": False,
                "provider": "Google Safe Browsing API v4",
                "status": "clean",
            }, CheckResult(
                name="Threat-List Reputation Check",
                category="url_threats",
                status="passed",
                source="Google Safe Browsing API v4",
                detail="No Safe Browsing matches found.",
            )
    except Exception as exc:
        return {
            "matched": False,
            "provider": "Google Safe Browsing API v4",
            "status": "unavailable",
            "error": str(exc),
        }, CheckResult(
            name="Threat-List Reputation Check",
            category="url_threats",
            status="unavailable",
            source="Google Safe Browsing API v4",
            detail=f"Safe Browsing API unreachable; graceful fallback applied ({exc}).",
        )


async def analyze_url(
    raw_url: str,
    safe_browsing_key: str = "",
    enable_safe_browsing: bool = True,
) -> Dict[str, Any]:
    """Run all URL parsing, heuristic, DNS/TLS, redirect, and threat-list checks."""
    normalized, components = normalize_url(raw_url)
    hostname = components["hostname"]
    scheme = components["scheme"]

    evidence: List[EvidenceItem] = []
    checks: List[CheckResult] = []

    unsafe_scheme = scheme != "https"
    evidence.append(
        EvidenceItem(
            id="ev-url-scheme",
            modality="url",
            category="url_threats",
            title="URL Transport Scheme",
            value=scheme,
            source="URL Syntax Parser (urllib.parse)",
            status="suspicious" if unsafe_scheme else "passed",
            details=f'Scheme is "{scheme}"' + (" (unencrypted or script URI)" if unsafe_scheme else " (HTTPS)"),
        )
    )
    checks.append(
        CheckResult(
            name="URL Syntax & Scheme",
            category="url_threats",
            status="suspicious" if unsafe_scheme else "passed",
            source="URL Syntax Parser (urllib.parse)",
            detail=f'Normalized URL scheme "{scheme}" and host "{hostname or "none"}".',
        )
    )

    is_ip_host = False
    if hostname:
        try:
            ipaddress.ip_address(hostname.strip("[]"))
            is_ip_host = True
        except ValueError:
            is_ip_host = False

    evidence.append(
        EvidenceItem(
            id="ev-url-ip",
            modality="url",
            category="url_threats",
            title="IP-Based Hostname Check",
            value=is_ip_host,
            source="Hostname IP Validator (ipaddress)",
            status="suspicious" if is_ip_host else "passed",
            details=f'Hostname "{hostname}" is a raw IP address.' if is_ip_host else "Uses domain name.",
        )
    )

    lookalike_match = _detect_lookalike(hostname)
    evidence.append(
        EvidenceItem(
            id="ev-url-lookalike",
            modality="url",
            category="url_threats",
            title="Lookalike & Punycode Inspection",
            value=lookalike_match or "None",
            source="Domain Similarity & Punycode Heuristic",
            status="suspicious" if lookalike_match else "passed",
            details=lookalike_match or "No brand-impersonation or punycode pattern detected.",
        )
    )

    suspicious_tld = any(hostname.endswith(tld) for tld in SUSPICIOUS_TLDS)
    subdomain_count = components.get("subdomain_count", 0)
    evidence.append(
        EvidenceItem(
            id="ev-url-tld",
            modality="url",
            category="url_threats",
            title="TLD & Subdomain Structure",
            value={"suspicious_tld": suspicious_tld, "subdomain_count": subdomain_count},
            source="Domain Structure Analyzer",
            status="suspicious" if (suspicious_tld or subdomain_count >= 3) else "passed",
            details=(
                f"Suspicious TLD={suspicious_tld}, Subdomains={subdomain_count}"
            ),
        )
    )

    is_shortener = hostname in URL_SHORTENERS
    evidence.append(
        EvidenceItem(
            id="ev-url-shortener",
            modality="url",
            category="url_threats",
            title="URL Shortener Check",
            value=is_shortener,
            source="Known Shortener Directory",
            status="suspicious" if is_shortener else "passed",
            details=f'Host "{hostname}" is a URL shortener.' if is_shortener else "Not a known URL shortener.",
        )
    )

    lower_full = normalized.lower()
    url_keywords = [kw for kw in URL_PHISHING_KEYWORDS if kw in lower_full]
    evidence.append(
        EvidenceItem(
            id="ev-url-keywords",
            modality="url",
            category="url_threats",
            title="URL Lure Keyword Scan",
            value=url_keywords,
            source="URL Lexical Keyword Scanner",
            status="suspicious" if len(url_keywords) >= 2 else "passed",
            details=f"Matched keywords: {', '.join(url_keywords)}" if url_keywords else "No lure keywords found.",
        )
    )

    dns_info = None
    tls_info = None
    redirects: List[str] = []
    threat_intel: Dict[str, Any] = {"matched": False}

    if hostname and scheme in {"http", "https"}:
        dns_info, dns_check = _check_dns(hostname)
        checks.append(dns_check)

        tls_info, tls_check = _check_tls(hostname, scheme)
        checks.append(tls_check)

        redirects, redirect_check = await _check_redirects(normalized)
        checks.append(redirect_check)

        threat_intel, threat_check = await _check_threat_intel(
            normalized, hostname, safe_browsing_key, enable_safe_browsing
        )
        checks.append(threat_check)

        evidence.append(
            EvidenceItem(
                id="ev-url-threat",
                modality="url",
                category="url_threats",
                title="Threat-Intelligence Reputation",
                value=threat_intel,
                source=threat_check.source,
                status=threat_check.status,
                details=threat_check.detail,
            )
        )
    else:
        for missing_name in ["DNS Resolution", "TLS Certificate Check", "HTTP Redirect Trace", "Threat-List Reputation Check"]:
            checks.append(
                CheckResult(
                    name=missing_name,
                    category="url_threats",
                    status="skipped",
                    source="URL Verification Pipeline",
                    detail="Skipped because URL has no network hostname.",
                )
            )

    rule_context = {
        "threat_list_match": bool(threat_intel.get("matched")),
        "is_ip_host": is_ip_host,
        "lookalike_match": lookalike_match or "",
        "unsafe_scheme": unsafe_scheme,
        "suspicious_tld": suspicious_tld,
        "subdomain_count": subdomain_count,
        "is_shortener": is_shortener,
        "url_keywords": url_keywords,
        "urgency_phrases": [],
        "payment_lures": [],
        "suspicious_qr_urls": [],
        "impersonation_clues": [],
        "metadata_anomalies": [],
        "extracted_urls": [normalized],
        "urgency_or_payment_present": False,
    }

    return {
        "normalized_url": normalized,
        "url_components": components,
        "redirects": redirects,
        "dns_info": dns_info,
        "tls_info": tls_info,
        "threat_intel": threat_intel,
        "evidence": evidence,
        "checks": checks,
        "rule_context": rule_context,
    }
