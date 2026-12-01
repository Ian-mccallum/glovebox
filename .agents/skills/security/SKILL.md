---
name: security
description: Run a security audit of recent changes in glovebox (OWASP Top 10, secrets, dependencies, and stack-specific checks), score the findings, and fix critical and high-severity issues. Use when the user asks for a security review, audit, or vulnerability check.
---
<!-- harness-template: security v1. Edit freely; this copy belongs to glovebox. -->

# Security Audit

**Think like an attacker, fix like an owner.** Review the code changes above through a security lens. Don't just report: fix critical and high findings before finishing.

**Target score: 70/100 or better.**

## This project

| | |
|---|---|
| Product | A voice-first automotive intelligence platform. Give the car you already own a voice. Vehicle intelligence, navigation, entertainment, and diagnostics connected through one conversation. |
| For | Drivers who want to keep the car they already own and make it intelligent. |
| Must not | Present simulated telemetry or diagnostics as real or verified. Avoid safety-critical controls, orange accents, static white section backgrounds, text walls, generic AI startup aesthetics, purple gradients, AI orbs, excessive rounded cards, and stock illustrations. |
| Stack | Astro, CSS, JavaScript, and WebGL |

Who could be harmed if this goes wrong? Write one sentence before starting. It sets severity.

## Step 1: Automated scan

```bash
gitleaks detect --source . --no-banner || true
npm audit --omit=dev || true
make verify
```

If a tool is missing, say so and continue with the manual review. Do not install tools without asking.

## Step 2: OWASP Top 10

| # | Risk | Check |
|---|---|---|
| 1 | Broken access control | Every route or action checks who is asking |
| 2 | Cryptographic failures | HTTPS, secure cookies, no home-made crypto |
| 3 | Injection | Parameterised queries, escaped output, no shell string-building |
| 4 | Insecure design | Safe defaults, no debug mode in production |
| 5 | Misconfiguration | Security headers, least-privilege config |
| 6 | Vulnerable components | Lock file committed, no known-vulnerable versions |
| 7 | Auth failures | Session expiry, rate limits, no credentials in URLs |
| 8 | Integrity failures | Signed or pinned dependencies, SRI for CDN assets |
| 9 | Logging failures | Security events logged, no secrets or PII in logs |
| 10 | SSRF | Outbound URLs validated against an allowlist |

## Step 3: Frontend checks

| Area | Check |
|---|---|
| XSS | No unsanitised `dangerouslySetInnerHTML` / `innerHTML` / `v-html` |
| CSP | Content-Security-Policy set; no `unsafe-inline` without a reason |
| Clickjacking | `frame-ancestors` or `X-Frame-Options` set |
| Secrets | No API keys or tokens in client bundles or `VITE_`/`NEXT_PUBLIC_` vars that shouldn't be public |
| External links | `rel="noopener noreferrer"` on `target="_blank"` |
| Embeds and media | iframes sandboxed, sources allowlisted |
| Open redirects | No user-controlled redirect targets |
| Forms | Validated client-side and server-side |



## Step 4: Score

```
Critical factors (40%):  ___/100
High priority (30%):     ___/100
Medium priority (20%):   ___/100
Low priority (10%):      ___/100
FINAL:                   ___/100

80+ ship · 70-79 ship with follow-up · 60-69 fix high first · under 60 do not ship
```

## Step 5: Fix

- Fix every 🔴 critical and 🟠 high finding now, each with a test that fails before the fix.
- List 🟡 medium and 🟢 low findings as follow-ups.

## Output format

```markdown
## 🔐 Security Audit: [scope]
Score: __/100

### 🔴 Critical   (fixed: file:line, test)
### 🟠 High       (fixed: file:line, test)
### 🟡 Medium     (follow-up)
### ✅ Strengths
### 📋 Recommendations
```

Run `make verify` after the fixes.
