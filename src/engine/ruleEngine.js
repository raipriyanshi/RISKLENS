import {
  BRAND_OFFICIAL_DOMAINS,
  DEFAULT_SUSPICIOUS_TLDS,
  URL_SHORTENERS,
} from '../data/defaultConfig.js';

const URL_REGEX = /https?:\/\/[^\s"'<>()]+/gi;
const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const FREE_WEBMAIL_DOMAINS = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'proton.me', 'mail.com'];

function generateAnalysisId() {
  const num = Math.floor(1000 + Math.random() * 9000);
  const year = new Date().getFullYear();
  return `RL-${year}-${num}`;
}

function normalizeHost(hostname) {
  return (hostname || '').toLowerCase().replace(/^www\./, '');
}

function isIpHostname(hostname) {
  const clean = hostname.replace(/^\[|\]$/g, '');
  const ipv4 = /^(?:\d{1,3}\.){3}\d{1,3}$/;
  const hexIp = /^0x[0-9a-f]+$/i;
  const decimalIp = /^\d{8,12}$/;
  const ipv6 = /^[0-9a-f:]+$/i;
  return ipv4.test(clean) || hexIp.test(clean) || decimalIp.test(clean) || (clean.includes(':') && ipv6.test(clean));
}

function matchDomainList(hostname, list) {
  const host = normalizeHost(hostname);
  return list.find((item) => {
    const cleanItem = normalizeHost(item);
    return host === cleanItem || host.endsWith(`.${cleanItem}`);
  });
}

function detectBrandImpersonation(hostname, fullUrlOrText) {
  const host = normalizeHost(hostname);
  const combined = `${host} ${(fullUrlOrText || '').toLowerCase()}`;
  const findings = [];

  for (const [brand, officialDomains] of Object.entries(BRAND_OFFICIAL_DOMAINS)) {
    const isOfficial = officialDomains.some((dom) => host === dom || host.endsWith(`.${dom}`));
    // Lookalike patterns like paypa1, g00gle, micr0soft, app1e, amaz0n
    const lookalikeMap = {
      paypal: ['paypa1', 'paypai', 'payp4l'],
      google: ['g00gle', 'goog1e', 'gooogle'],
      microsoft: ['micr0soft', 'mircosoft', 'rnicrosoft'],
      apple: ['app1e', 'appl3', 'aple'],
      amazon: ['amaz0n', 'arnazon', 'amazone'],
      sbi: ['sb1', 'onlinesb1'],
      hdfc: ['hdfcbnk', 'hdfc-bank'],
      icici: ['icic1', 'icicibank-verify'],
    };
    const lookalikes = lookalikeMap[brand] || [];
    const matchedLookalike = lookalikes.find((l) => combined.includes(l));

    if (!isOfficial && (host.includes(brand) || matchedLookalike)) {
      findings.push({
        brand,
        matchedToken: matchedLookalike || brand,
        officialDomains,
      });
    }
  }
  return findings;
}

export function extractLinksAndEmails(text) {
  const rawText = text || '';
  const urls = Array.from(new Set((rawText.match(URL_REGEX) || []).map((u) => u.replace(/[.,;!?)]+$/, ''))));
  const emails = Array.from(new Set(rawText.match(EMAIL_REGEX) || []));
  return { urls, emails };
}

function isRuleEnabled(rules, ruleId) {
  const found = rules.find((r) => r.id === ruleId);
  return found ? found.enabled : true;
}

function getRuleMeta(rules, ruleId, fallbackName, fallbackSeverity) {
  const found = rules.find((r) => r.id === ruleId);
  return {
    ruleId,
    ruleName: found?.name || fallbackName,
    severity: found?.severity || fallbackSeverity,
    description: found?.description || '',
  };
}

function evaluateUrlRules(urlString, config) {
  const { rules, trustedDomains, blacklistDomains, suspiciousKeywords } = config;
  const rulesTriggered = [];
  const checksCompleted = [];
  const checksUnavailable = [];

  let parsed;
  try {
    parsed = new URL(urlString);
  } catch {
    return {
      valid: false,
      error: 'Invalid URL syntax. Include http:// or https:// and a valid hostname.',
    };
  }

  const hostname = normalizeHost(parsed.hostname);
  const fullLower = urlString.toLowerCase();
  const pathAndQuery = `${parsed.pathname}${parsed.search}`.toLowerCase();

  checksCompleted.push({
    name: 'URL Syntax & Structure Parsing',
    status: 'passed',
    detail: `Parsed protocol (${parsed.protocol}), host (${hostname}), and path (${parsed.pathname || '/'}).`,
  });

  // Trusted Domain Verification
  const matchedTrusted = matchDomainList(hostname, trustedDomains);
  if (matchedTrusted) {
    checksCompleted.push({
      name: 'Trusted Domain Registry Verification',
      status: 'passed',
      detail: `Host "${hostname}" matched trusted domain registry (${matchedTrusted}) — benign domain indicator.`,
    });
  } else {
    checksCompleted.push({
      name: 'Trusted Domain Registry Verification',
      status: 'passed',
      detail: `Host "${hostname}" is not listed in the verified trusted domain allowlist.`,
    });
  }

  // RULE-URL-001: Blacklist
  if (isRuleEnabled(rules, 'RULE-URL-001')) {
    const matchedBlack = matchDomainList(hostname, blacklistDomains);
    if (matchedBlack) {
      const meta = getRuleMeta(rules, 'RULE-URL-001', 'Known Phishing Blacklist Match', 'High');
      rulesTriggered.push({
        ...meta,
        evidence: `Domain "${hostname}" matched known phishing blacklist entry "${matchedBlack}".`,
      });
      checksCompleted.push({
        name: 'Phishing Blacklist Lookup',
        status: 'detected',
        detail: `Matched malicious registry entry: ${matchedBlack}.`,
      });
    } else {
      checksCompleted.push({
        name: 'Phishing Blacklist Lookup',
        status: 'passed',
        detail: 'No match found in configured phishing domain blacklist.',
      });
    }
  }

  // RULE-URL-002: IP-based URL
  if (isRuleEnabled(rules, 'RULE-URL-002')) {
    if (isIpHostname(hostname)) {
      const meta = getRuleMeta(rules, 'RULE-URL-002', 'IP-Based Hostname Detection', 'High');
      rulesTriggered.push({
        ...meta,
        evidence: `URL targets raw/obfuscated IP address "${hostname}" instead of a registered domain.`,
      });
      checksCompleted.push({
        name: 'IP-Based Hostname Check',
        status: 'detected',
        detail: `Raw IP address hostname detected: ${hostname}.`,
      });
    } else {
      checksCompleted.push({
        name: 'IP-Based Hostname Check',
        status: 'passed',
        detail: 'Uses standard domain hostname rather than raw IP.',
      });
    }
  }

  // RULE-URL-003: Punycode / Homograph
  if (isRuleEnabled(rules, 'RULE-URL-003')) {
    const hasNonAscii = /[^\x00-\x7f]/.test(parsed.hostname);
    if (hostname.includes('xn--') || hasNonAscii) {
      const meta = getRuleMeta(rules, 'RULE-URL-003', 'Punycode / Homograph Domain Pattern', 'High');
      rulesTriggered.push({
        ...meta,
        evidence: `Hostname "${parsed.hostname}" contains punycode (xn--) or non-ASCII homograph characters.`,
      });
      checksCompleted.push({
        name: 'Punycode / Homograph Check',
        status: 'detected',
        detail: `Suspicious internationalized domain label detected in ${parsed.hostname}.`,
      });
    } else {
      checksCompleted.push({
        name: 'Punycode / Homograph Check',
        status: 'passed',
        detail: 'Standard ASCII domain labels only.',
      });
    }
  }

  // RULE-URL-004: Brand impersonation
  if (isRuleEnabled(rules, 'RULE-URL-004')) {
    const brandMatches = detectBrandImpersonation(hostname, pathAndQuery);
    if (brandMatches.length > 0 && !matchedTrusted) {
      const meta = getRuleMeta(rules, 'RULE-URL-004', 'Brand Impersonation in Domain or Path', 'High');
      const b = brandMatches[0];
      rulesTriggered.push({
        ...meta,
        evidence: `Token "${b.matchedToken}" resembles official brand "${b.brand}" (${b.officialDomains.join(', ')}) on unverified host "${hostname}".`,
      });
      checksCompleted.push({
        name: 'Brand Impersonation Check',
        status: 'detected',
        detail: `Potential impersonation of "${b.brand}" via token "${b.matchedToken}".`,
      });
    } else {
      checksCompleted.push({
        name: 'Brand Impersonation Check',
        status: 'passed',
        detail: 'No unauthorized brand lookalike tokens detected in domain.',
      });
    }
  }

  // RULE-URL-005: Suspicious TLD
  const tldMatch = hostname.match(/\.[a-z0-9-]+$/i);
  const tld = tldMatch ? tldMatch[0].toLowerCase() : '';
  if (isRuleEnabled(rules, 'RULE-URL-005')) {
    if (DEFAULT_SUSPICIOUS_TLDS.includes(tld)) {
      const meta = getRuleMeta(rules, 'RULE-URL-005', 'Suspicious TLD Pattern', 'Medium');
      rulesTriggered.push({
        ...meta,
        evidence: `Domain uses high-abuse TLD "${tld}".`,
      });
      checksCompleted.push({
        name: 'Top-Level Domain (TLD) Reputation Check',
        status: 'detected',
        detail: `High-abuse TLD "${tld}" flagged.`,
      });
    } else {
      checksCompleted.push({
        name: 'Top-Level Domain (TLD) Reputation Check',
        status: 'passed',
        detail: `TLD "${tld || 'none'}" not in high-abuse TLD list.`,
      });
    }
  }

  // RULE-URL-006: Obfuscated structure
  const subdomainCount = Math.max(0, hostname.split('.').length - 2);
  const isShortener = URL_SHORTENERS.includes(hostname);
  if (isRuleEnabled(rules, 'RULE-URL-006')) {
    const reasons = [];
    if (parsed.username || parsed.password || urlString.includes('@')) reasons.push('Contains "@" userinfo segment');
    if (urlString.length > 100) reasons.push(`Excessive URL length (${urlString.length} chars)`);
    if (subdomainCount > 3) reasons.push(`Excessive subdomain depth (${subdomainCount} subdomains)`);
    if (isShortener) reasons.push(`Uses URL shortener "${hostname}" hiding final destination`);
    if (parsed.pathname.includes('//')) reasons.push('Contains double-slash path obfuscation');

    if (reasons.length > 0) {
      const meta = getRuleMeta(rules, 'RULE-URL-006', 'Obfuscated URL Structure', 'Medium');
      rulesTriggered.push({
        ...meta,
        evidence: reasons.join('; '),
      });
      checksCompleted.push({
        name: 'URL Structural Obfuscation Check',
        status: 'detected',
        detail: reasons.join('; '),
      });
    } else {
      checksCompleted.push({
        name: 'URL Structural Obfuscation Check',
        status: 'passed',
        detail: 'No @ userinfo, URL shortener, or excessive subdomain depth detected.',
      });
    }
  }

  // RULE-URL-007: HTTPS check
  if (isRuleEnabled(rules, 'RULE-URL-007')) {
    if (parsed.protocol !== 'https:') {
      const meta = getRuleMeta(rules, 'RULE-URL-007', 'Missing HTTPS Transport', 'Medium');
      rulesTriggered.push({
        ...meta,
        evidence: `URL uses unencrypted "${parsed.protocol}" instead of HTTPS.`,
      });
      checksCompleted.push({
        name: 'HTTPS / Transport Encryption Check',
        status: 'detected',
        detail: `Unencrypted protocol (${parsed.protocol}) detected.`,
      });
    } else {
      checksCompleted.push({
        name: 'HTTPS / Transport Encryption Check',
        status: 'passed',
        detail: 'URL specifies HTTPS encrypted transport.',
      });
    }
  }

  // RULE-URL-008: Redirect parameters
  const redirectKeys = ['redirect', 'redirect_uri', 'url', 'next', 'goto', 'target', 'dest', 'return'];
  let foundRedirect = null;
  for (const [k, v] of parsed.searchParams.entries()) {
    if (redirectKeys.includes(k.toLowerCase()) && /^https?:\/\//i.test(v)) {
      foundRedirect = `${k}=${v}`;
      break;
    }
  }
  if (isRuleEnabled(rules, 'RULE-URL-008')) {
    if (foundRedirect) {
      const meta = getRuleMeta(rules, 'RULE-URL-008', 'Suspicious Redirect Parameter Pattern', 'Medium');
      rulesTriggered.push({
        ...meta,
        evidence: `Chained external redirect parameter detected: ${foundRedirect}`,
      });
      checksCompleted.push({
        name: 'Redirect Parameter Inspection',
        status: 'detected',
        detail: `External redirect parameter found (${foundRedirect}).`,
      });
    } else {
      checksCompleted.push({
        name: 'Redirect Parameter Inspection',
        status: 'passed',
        detail: 'No external URL redirect query parameters found.',
      });
    }
  }

  // Keyword scan on URL
  const urlTokens = ['login', 'verify', 'signin', 'account', 'update', 'secure', 'banking', 'wallet', 'kyc', 'prize', 'claim', 'otp'];
  const matchedUrlKeywords = [...new Set([...urlTokens, ...suspiciousKeywords])].filter((kw) =>
    fullLower.includes(kw.toLowerCase())
  );
  if (matchedUrlKeywords.length >= 2 && !matchedTrusted) {
    const meta = getRuleMeta(rules, 'RULE-TXT-001', 'Suspicious Phishing Keywords in URL', 'Medium');
    rulesTriggered.push({
      ...meta,
      evidence: `Multiple sensitive/lure keywords found in URL: ${matchedUrlKeywords.slice(0, 6).join(', ')}.`,
    });
    checksCompleted.push({
      name: 'Suspicious URL Keyword Scan',
      status: 'detected',
      detail: `Matched ${matchedUrlKeywords.length} phishing-related keywords.`,
    });
  } else {
    checksCompleted.push({
      name: 'Suspicious URL Keyword Scan',
      status: 'passed',
      detail: matchedUrlKeywords.length
        ? `Single benign token (${matchedUrlKeywords[0]}) within acceptable threshold.`
        : 'No phishing lure keywords found in URL string.',
    });
  }

  // Network-dependent checks (Unavailable in browser-only mode unless backend provides them)
  checksUnavailable.push({
    name: 'Domain Age & WHOIS Registration Lookup',
    status: 'unavailable',
    detail: 'Live WHOIS / RDAP domain age query requires FastAPI backend network probe.',
  });
  checksUnavailable.push({
    name: 'Live SSL/TLS Certificate Chain & Issuer Check',
    status: 'unavailable',
    detail:
      parsed.protocol === 'https:'
        ? 'Browser sandbox cannot inspect raw TLS handshake certificates without FastAPI backend.'
        : 'No HTTPS endpoint available for TLS certificate inspection.',
  });
  checksUnavailable.push({
    name: 'HTTP Server Redirect Chain Trace',
    status: 'unavailable',
    detail: 'Cross-origin HTTP 301/302 redirect tracing requires FastAPI backend.',
  });

  return {
    valid: true,
    domain: hostname,
    protocol: parsed.protocol,
    matchedTrusted,
    tld,
    subdomainCount,
    foundRedirect,
    keywordsMatched: matchedUrlKeywords,
    rulesTriggered,
    checksCompleted,
    checksUnavailable,
  };
}

function evaluateTextRules(text, extractedLinks, extractedEmails, config) {
  const { rules, suspiciousKeywords } = config;
  const lower = (text || '').toLowerCase();
  const rulesTriggered = [];
  const checksCompleted = [];
  const keywordsMatched = suspiciousKeywords.filter((kw) => lower.includes(kw.toLowerCase()));

  if (!text || !text.trim()) {
    return {
      hasText: false,
      keywordsMatched: [],
      rulesTriggered: [],
      checksCompleted: [],
    };
  }

  // RULE-TXT-001: Urgent threat
  const urgencyTerms = ['urgent', 'immediately', 'suspended', '24 hours', 'within 24', 'blocked', 'deactivated', 'expired', 'avoid suspension'];
  const urgencyHits = urgencyTerms.filter((t) => lower.includes(t));
  if (isRuleEnabled(rules, 'RULE-TXT-001') && urgencyHits.length > 0) {
    const meta = getRuleMeta(rules, 'RULE-TXT-001', 'Urgent Threat or Account Suspension Language', 'High');
    rulesTriggered.push({
      ...meta,
      evidence: `Coercive urgency phrases detected: "${urgencyHits.join('", "')}".`,
    });
    checksCompleted.push({
      name: 'Urgency & Account Threat Language Rule',
      status: 'detected',
      detail: `Matched ${urgencyHits.length} urgency phrase(s): ${urgencyHits.join(', ')}.`,
    });
  } else {
    checksCompleted.push({
      name: 'Urgency & Account Threat Language Rule',
      status: 'passed',
      detail: 'No coercive urgency or account suspension threats found.',
    });
  }

  // RULE-TXT-002: Fake prize / unrealistic offer
  const prizeTerms = ['congratulations', 'you won', 'winner', 'gift card', 'claim your prize', 'lottery', 'double your', 'guaranteed return', 'airdrop', 'free reward'];
  const prizeHits = prizeTerms.filter((t) => lower.includes(t));
  if (isRuleEnabled(rules, 'RULE-TXT-002') && prizeHits.length > 0) {
    const meta = getRuleMeta(rules, 'RULE-TXT-002', 'Fake Prize or Unrealistic Offer Claims', 'High');
    rulesTriggered.push({
      ...meta,
      evidence: `Promotional / prize lure indicators detected: "${prizeHits.join('", "')}".`,
    });
    checksCompleted.push({
      name: 'Promotional & Fake Prize Claim Rule',
      status: 'detected',
      detail: `Matched ${prizeHits.length} promotional lure phrase(s).`,
    });
  } else {
    checksCompleted.push({
      name: 'Promotional & Fake Prize Claim Rule',
      status: 'passed',
      detail: 'No fake prize or unrealistic giveaway claims detected.',
    });
  }

  // RULE-TXT-003: Credential / OTP / financial harvest
  const credTerms = ['otp', 'pin', 'cvv', 'password', 'seed phrase', 'bank details', 'card number', 'kyc'];
  const credHits = credTerms.filter((t) => lower.includes(t));
  if (isRuleEnabled(rules, 'RULE-TXT-003') && credHits.length > 0) {
    const meta = getRuleMeta(rules, 'RULE-TXT-003', 'Credential / OTP / Financial Harvest Prompt', 'High');
    rulesTriggered.push({
      ...meta,
      evidence: `Sensitive credential/financial request keywords detected: "${credHits.join('", "')}".`,
    });
    checksCompleted.push({
      name: 'Credential & Financial Harvest Rule',
      status: 'detected',
      detail: `Sensitive prompt terms found: ${credHits.join(', ')}.`,
    });
  } else {
    checksCompleted.push({
      name: 'Credential & Financial Harvest Rule',
      status: 'passed',
      detail: 'No direct OTP, PIN, CVV, or seed-phrase harvest prompts found.',
    });
  }

  // RULE-TXT-004: Free webmail / unverified support channel paired with enterprise/brand words
  const mentionedBrands = Object.keys(BRAND_OFFICIAL_DOMAINS).filter((b) => lower.includes(b));
  const suspiciousEmails = extractedEmails.filter((email) => {
    const dom = email.split('@')[1]?.toLowerCase() || '';
    return FREE_WEBMAIL_DOMAINS.includes(dom);
  });

  if (isRuleEnabled(rules, 'RULE-TXT-004') && suspiciousEmails.length > 0 && (mentionedBrands.length > 0 || lower.includes('support') || lower.includes('helpdesk') || lower.includes('bank'))) {
    const meta = getRuleMeta(rules, 'RULE-TXT-004', 'Unverified Contact or Support Channel', 'Medium');
    rulesTriggered.push({
      ...meta,
      evidence: `Free webmail address (${suspiciousEmails.join(', ')}) used alongside institutional/support claim.`,
    });
    checksCompleted.push({
      name: 'Contact Email & Support Channel Check',
      status: 'detected',
      detail: `Unverified webmail contact (${suspiciousEmails[0]}) paired with support/brand context.`,
    });
  } else {
    checksCompleted.push({
      name: 'Contact Email & Support Channel Check',
      status: 'passed',
      detail: extractedEmails.length ? `Extracted ${extractedEmails.length} email(s); no webmail spoofing detected.` : 'No suspicious support email addresses found.',
    });
  }

  // Evaluate any extracted URLs inside the text
  for (const link of extractedLinks) {
    const urlEval = evaluateUrlRules(link, config);
    if (urlEval.valid) {
      for (const r of urlEval.rulesTriggered) {
        rulesTriggered.push({
          ...r,
          evidence: `[Extracted URL: ${link}] ${r.evidence}`,
        });
      }
      if (mentionedBrands.length > 0 && !urlEval.matchedTrusted && isRuleEnabled(rules, 'RULE-IMG-001')) {
        const meta = getRuleMeta(rules, 'RULE-IMG-001', 'Visual Brand vs Link Mismatch', 'High');
        rulesTriggered.push({
          ...meta,
          evidence: `Content references brand "${mentionedBrands.join(', ')}" while linking to non-official domain "${urlEval.domain}".`,
        });
      }
    }
  }

  return {
    hasText: true,
    keywordsMatched,
    rulesTriggered,
    checksCompleted,
  };
}

export function analyzeUrlSubmission(rawUrl, config, submittedBy = 'Analyst') {
  const trimmed = (rawUrl || '').trim();
  const evalRes = evaluateUrlRules(trimmed, config);
  if (!evalRes.valid) {
    return { valid: false, error: evalRes.error };
  }

  let classification = 'insufficient';
  let summaryMessage = 'The system could not complete verification because sufficient information was unavailable.';

  if (evalRes.rulesTriggered.length > 0) {
    classification = 'suspicious';
    summaryMessage = 'Potentially fraudulent or suspicious indicators were detected.';
  } else if (evalRes.matchedTrusted && evalRes.protocol === 'https:') {
    classification = 'low_risk';
    summaryMessage =
      'No significant suspicious indicators were found. Note: Absence of detected indicators does not certify content as definitively genuine.';
  }

  const labelMap = {
    low_risk: 'Low Risk',
    suspicious: 'Suspicious',
    insufficient: 'Insufficient Information',
  };

  return {
    valid: true,
    id: generateAnalysisId(),
    inputType: 'url',
    targetName: trimmed,
    submittedBy,
    isDemoSample: false,
    createdAt: new Date().toISOString(),
    classification,
    classificationLabel: labelMap[classification],
    summaryMessage,
    extractedEvidence: {
      domain: evalRes.domain,
      protocol: evalRes.protocol,
      trustedMatch: evalRes.matchedTrusted || null,
      extractedUrls: evalRes.foundRedirect ? [trimmed, evalRes.foundRedirect.split('=')[1]] : [trimmed],
      extractedEmails: [],
      keywordsMatched: evalRes.keywordsMatched,
      technicalIndicators: {
        Domain: evalRes.domain,
        Protocol: evalRes.protocol.replace(':', '').toUpperCase(),
        TLD: evalRes.tld || 'N/A',
        Subdomains: String(evalRes.subdomainCount),
        TrustedRegistry: evalRes.matchedTrusted ? `Verified (${evalRes.matchedTrusted})` : 'Not listed',
        RedirectParam: evalRes.foundRedirect || 'None detected',
      },
    },
    rulesTriggered: evalRes.rulesTriggered,
    checksCompleted: evalRes.checksCompleted,
    checksUnavailable: evalRes.checksUnavailable,
  };
}

export function analyzeImageSubmission({ metadata, extractedText, isDemoSample = false, submittedBy = 'Analyst' }, config) {
  const { urls, emails } = extractLinksAndEmails(extractedText);
  const textEval = evaluateTextRules(extractedText, urls, emails, config);

  const rulesTriggered = [...textEval.rulesTriggered];
  const checksCompleted = [];
  const checksUnavailable = [];

  checksCompleted.push({
    name: 'File Signature & Magic Byte Verification',
    status: metadata.magicSignature?.valid ? 'passed' : 'detected',
    detail: metadata.magicSignature?.valid
      ? `Verified ${metadata.magicSignature.detected} binary header (${metadata.dimensions}).`
      : `Unexpected binary signature: ${metadata.magicSignature?.detected || 'Unknown'}.`,
  });

  if (!metadata.magicSignature?.valid) {
    rulesTriggered.push({
      ruleId: 'RULE-IMG-002',
      ruleName: 'File Format Signature Mismatch',
      severity: 'Medium',
      evidence: `File extension does not match binary magic header (${metadata.magicSignature?.detected}).`,
    });
  }

  checksCompleted.push({
    name: 'Visual Layout & Resolution Inspection',
    status: 'passed',
    detail: `Dimensions ${metadata.dimensions}; ${metadata.visualIndicators?.aspectHint}; ${metadata.visualIndicators?.dominantTone}.`,
  });

  if (metadata.hasOriginExif) {
    checksCompleted.push({
      name: 'EXIF / Embedded Image Metadata Inspection',
      status: 'passed',
      detail: `Extracted metadata tags: ${Object.entries(metadata.embeddedMetadata)
        .map(([k, v]) => `${k}=${v}`)
        .join(', ')}.`,
    });
  } else {
    checksUnavailable.push({
      name: 'Camera / Source EXIF Metadata Inspection',
      status: 'unavailable',
      detail: 'No EXIF camera or publisher metadata present in image file (common in screenshots and social media downloads).',
    });
  }

  if (textEval.hasText) {
    checksCompleted.push({
      name: 'Visible Text & Link Extraction',
      status: 'passed',
      detail: `Evaluated ${extractedText.trim().length} characters; found ${urls.length} URL(s) and ${emails.length} email(s).`,
    });
    checksCompleted.push(...textEval.checksCompleted);
  } else {
    checksUnavailable.push({
      name: 'OCR Text Extraction (Tesseract Engine)',
      status: 'unavailable',
      detail: 'No extracted OCR text was available in offline browser mode. Connect FastAPI + Tesseract OCR or provide observed text to evaluate textual rules.',
    });
  }

  let classification = 'insufficient';
  let summaryMessage = 'The system could not complete verification because sufficient information was unavailable.';

  if (rulesTriggered.length > 0) {
    classification = 'suspicious';
    summaryMessage = 'Potentially fraudulent or suspicious indicators were detected.';
  } else if (textEval.hasText && metadata.magicSignature?.valid) {
    classification = 'low_risk';
    summaryMessage =
      'No significant suspicious indicators were found. Note: Absence of detected indicators does not certify content as definitively genuine.';
  }

  const labelMap = {
    low_risk: 'Low Risk',
    suspicious: 'Suspicious',
    insufficient: 'Insufficient Information',
  };

  return {
    id: generateAnalysisId(),
    inputType: 'image',
    targetName: metadata.fileName,
    submittedBy,
    isDemoSample,
    createdAt: new Date().toISOString(),
    classification,
    classificationLabel: labelMap[classification],
    summaryMessage,
    extractedEvidence: {
      extractedText: extractedText || '',
      extractedUrls: urls,
      extractedEmails: emails,
      keywordsMatched: textEval.keywordsMatched,
      technicalIndicators: {
        Format: `${metadata.magicSignature?.detected || 'Unknown'} (${metadata.dimensions})`,
        FileSize: metadata.fileSizeLabel,
        VisualProfile: `${metadata.visualIndicators?.aspectHint} · ${metadata.visualIndicators?.dominantTone}`,
        MetadataTags: metadata.hasOriginExif
          ? Object.entries(metadata.embeddedMetadata)
              .map(([k, v]) => `${k}: ${v}`)
              .join(' | ')
          : 'Unavailable / Stripped',
      },
    },
    rulesTriggered,
    checksCompleted,
    checksUnavailable,
  };
}

export function analyzeVideoSubmission(
  { metadata, frameTextNotes, speechTranscript, isDemoSample = false, submittedBy = 'Analyst' },
  config
) {
  const combinedText = [frameTextNotes, speechTranscript].filter(Boolean).join('\n');
  const { urls, emails } = extractLinksAndEmails(combinedText);
  const textEval = evaluateTextRules(combinedText, urls, emails, config);

  const rulesTriggered = [...textEval.rulesTriggered];
  const checksCompleted = [];
  const checksUnavailable = [];

  checksCompleted.push({
    name: 'Video Container & Signature Validation',
    status: metadata.magicSignature?.valid ? 'passed' : 'detected',
    detail: metadata.magicSignature?.valid
      ? `Verified ${metadata.magicSignature.detected} container (${metadata.resolution}, ${metadata.durationSec}s).`
      : `Container binary signature could not be verified (${metadata.magicSignature?.detected}).`,
  });

  checksCompleted.push({
    name: 'Keyframe Sampling',
    status: metadata.frames?.length > 0 ? 'passed' : 'unavailable',
    detail:
      metadata.frames?.length > 0
        ? `Sampled ${metadata.frames.length} video frame(s) across ${metadata.durationSec}s timeline.`
        : 'Unable to decode video frames in current browser codec.',
  });

  if (textEval.hasText) {
    checksCompleted.push({
      name: 'Frame / Transcript Rule Evaluation',
      status: textEval.rulesTriggered.length > 0 ? 'detected' : 'passed',
      detail: `Evaluated ${combinedText.trim().length} characters across frame text/transcript; ${urls.length} link(s) found.`,
    });
    checksCompleted.push(...textEval.checksCompleted);
  } else {
    checksUnavailable.push({
      name: 'Server-Side Frame OCR (Tesseract)',
      status: 'unavailable',
      detail: 'FastAPI + FFmpeg/Tesseract OCR backend not connected and no frame text provided.',
    });
    checksUnavailable.push({
      name: 'Automated Speech-to-Text Transcription',
      status: 'unavailable',
      detail: 'Offline audio transcription requires FastAPI speech pipeline or manual transcript input.',
    });
  }

  checksUnavailable.push({
    name: 'Deepfake / Cryptographic Provenance Verification',
    status: 'unavailable',
    detail: 'RISKLENS is a rule-based system and does not claim comprehensive AI deepfake detection.',
  });

  let classification = 'insufficient';
  let summaryMessage = 'The system could not complete verification because sufficient information was unavailable.';

  if (rulesTriggered.length > 0) {
    classification = 'suspicious';
    summaryMessage = 'Potentially fraudulent or suspicious indicators were detected.';
  } else if (textEval.hasText && metadata.magicSignature?.valid && metadata.frames?.length > 0) {
    classification = 'low_risk';
    summaryMessage =
      'No significant suspicious indicators were found. Note: Absence of detected indicators does not certify content as definitively genuine.';
  }

  const labelMap = {
    low_risk: 'Low Risk',
    suspicious: 'Suspicious',
    insufficient: 'Insufficient Information',
  };

  return {
    id: generateAnalysisId(),
    inputType: 'video',
    targetName: metadata.fileName,
    submittedBy,
    isDemoSample,
    createdAt: new Date().toISOString(),
    classification,
    classificationLabel: labelMap[classification],
    summaryMessage,
    extractedEvidence: {
      extractedText: combinedText,
      extractedUrls: urls,
      extractedEmails: emails,
      keywordsMatched: textEval.keywordsMatched,
      sampledFrames: (metadata.frames || []).map((f) => ({
        index: f.index,
        timestampLabel: f.timestampLabel,
        dataUrl: f.dataUrl,
      })),
      technicalIndicators: {
        Container: metadata.magicSignature?.detected || 'Unknown',
        Resolution: metadata.resolution,
        Duration: `${metadata.durationSec}s`,
        FileSize: metadata.fileSizeLabel,
        FramesSampled: `${metadata.frames?.length || 0} frames`,
      },
    },
    rulesTriggered,
    checksCompleted,
    checksUnavailable,
  };
}
