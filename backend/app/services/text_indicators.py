import re
from typing import Any, Dict, List

URL_REGEX = re.compile(r"https?://[^\s<>\"'\]\)]+", re.IGNORECASE)
EMAIL_REGEX = re.compile(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}")

URGENCY_PHRASES = [
    "urgent",
    "immediately",
    "within 24 hours",
    "within 2 hours",
    "account suspended",
    "will be suspended",
    "verify now",
    "action required",
    "final warning",
    "blocked today",
    "limited time",
    "act now",
    "expires today",
]

PAYMENT_LURES = [
    "processing fee",
    "registration fee",
    "share otp",
    "enter otp",
    "send btc",
    "double your",
    "gift card",
    "claim your prize",
    "lucky winner",
    "lottery winner",
    "bank details",
    "cvv",
    "pin number",
    "upi pin",
    "pay rs",
    "wire transfer",
]

KNOWN_BRANDS = [
    "paypal",
    "microsoft",
    "google",
    "apple",
    "amazon",
    "hdfc",
    "sbi",
    "icici",
    "axisbank",
    "netflix",
    "whatsapp",
    "instagram",
    "binance",
    "coinbase",
]

OFFICIAL_DOMAIN_MAP = {
    "paypal": ("paypal.com",),
    "microsoft": ("microsoft.com", "live.com", "office.com"),
    "google": ("google.com", "accounts.google.com"),
    "apple": ("apple.com", "icloud.com"),
    "amazon": ("amazon.com", "amazon.in"),
    "hdfc": ("hdfcbank.com",),
    "sbi": ("onlinesbi.sbi", "sbi.co.in"),
    "icici": ("icicibank.com",),
    "axisbank": ("axisbank.com",),
    "netflix": ("netflix.com",),
    "whatsapp": ("whatsapp.com",),
    "instagram": ("instagram.com",),
    "binance": ("binance.com",),
    "coinbase": ("coinbase.com",),
}

FREE_WEBMAIL_DOMAINS = {"gmail.com", "yahoo.com", "outlook.com", "hotmail.com", "proton.me"}


def extract_text_indicators(text: str) -> Dict[str, Any]:
    """Extract URLs, emails, urgency phrases, payment lures, and impersonation clues from text."""
    clean = (text or "").strip()
    lower = clean.lower()

    urls = list(dict.fromkeys(u.rstrip(".,;)") for u in URL_REGEX.findall(clean)))
    emails = list(dict.fromkeys(EMAIL_REGEX.findall(clean)))

    urgency_matches = [phrase for phrase in URGENCY_PHRASES if phrase in lower]
    payment_matches = [phrase for phrase in PAYMENT_LURES if phrase in lower]

    impersonation_clues: List[str] = []
    for brand in KNOWN_BRANDS:
        if brand in lower:
            allowed = OFFICIAL_DOMAIN_MAP.get(brand, ())
            for url in urls:
                if not any(dom in url.lower() for dom in allowed):
                    impersonation_clues.append(
                        f'Mentions "{brand}" alongside non-official URL "{url}".'
                    )
            for email in emails:
                domain = email.split("@")[-1].lower()
                if domain in FREE_WEBMAIL_DOMAINS or not any(dom in domain for dom in allowed):
                    impersonation_clues.append(
                        f'Mentions "{brand}" alongside unofficial contact email "{email}".'
                    )

    return {
        "extracted_urls": urls,
        "extracted_emails": emails,
        "urgency_phrases": urgency_matches,
        "payment_lures": payment_matches,
        "impersonation_clues": list(dict.fromkeys(impersonation_clues)),
        "urgency_or_payment_present": bool(urgency_matches or payment_matches),
    }
