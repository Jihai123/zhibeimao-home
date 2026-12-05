"""Shared, credential-safe plumbing for autonomous growth operations.

Design rules (do not weaken):
  * Credentials live ONLY in ~/.workbuddy/growth-ops/credentials.json (0600)
    or in environment variables. They are never written to the workspace,
    never printed, never included in snapshots/reports/GitHub comments.
  * Every public function returns only non-secret metadata and data.
  * A missing credential is BLOCKED, never a fabricated zero.
"""
from __future__ import annotations

import base64
import json
import os
import re
import subprocess
import ssl
import tempfile
import urllib.error
import urllib.request
from datetime import date, timedelta
from pathlib import Path

DEFAULT_CREDENTIALS = Path.home() / ".workbuddy" / "growth-ops" / "credentials.json"
UA = "Mozilla/5.0 (compatible; GrowthOpsAudit/1.0)"


def credentials_path() -> Path:
    return Path(os.environ.get("GROWTH_OPS_CREDENTIALS", str(DEFAULT_CREDENTIALS)))


def load_credentials() -> dict:
    p = credentials_path()
    if not p.exists():
        return {}
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except Exception:
        return {}


def mask(value) -> str:
    """Presence-only representation. Never returns the value itself."""
    if isinstance(value, dict):
        leaves = []
        def collect(o):
            if isinstance(o, dict):
                for k, v in o.items():
                    if not str(k).startswith("_"):
                        collect(v)
            elif isinstance(o, list):
                for v in o:
                    collect(v)
            elif isinstance(o, str) and o.strip():
                leaves.append(o)
        collect(value)
        return "CONFIGURED_FIELDS=%d" % len(leaves)
    if value is None or value == "" or value == []:
        return "MISSING"
    s = str(value)
    if s.startswith("-----BEGIN") or s.endswith(".json") or "/" in s or "\\" in s:
        return "SET(reference,len=%d)" % len(s)
    return "SET(len=%d)" % len(s)


def safe_error(text: str) -> str:
    """Strip anything that looks like a credential from an upstream error."""
    text = (text or "")[:300]
    text = re.sub(r"(apikey|api_key|access_token|token|secret|password|key)=[^&\s\"']+", r"\1=<REDACTED>", text, flags=re.I)
    text = re.sub(r"Bearer\s+[A-Za-z0-9._\-]+", "Bearer <REDACTED>", text)
    text = re.sub(r"[A-Za-z0-9._%+\-]{20,}@[A-Za-z0-9.\-]+", "<EMAIL_REDACTED>", text)
    return text


def _proxy() -> str:
    """Return the machine's proxy if one is configured. Never logged or printed."""
    p = ""
    try:
        p = subprocess.run(
            ["git", "config", "--get", "http.proxy"],
            capture_output=True, text=True, errors="replace", timeout=10,
        ).stdout.strip()
    except Exception:
        pass
    if not p:
        for k in ("HTTPS_PROXY", "https_proxy", "HTTP_PROXY", "http_proxy",
                  "ALL_PROXY", "all_proxy"):
            p = (os.environ.get(k) or "").strip()
            if p:
                break
    return p


def _tls_flags() -> list[str]:
    """Windows Schannel on some hosts cannot reach the CRL/OCSP responder and
    returns CRYPT_E_NO_REVOCATION_CHECK for every HTTPS call (false http=0).
    Only Schannel builds need the override; OpenSSL builds (GitHub Actions /
    Linux) keep normal revocation checking.
    """
    try:
        v = subprocess.run(["curl", "--version"], capture_output=True,
                           text=True, errors="replace", timeout=10).stdout or ""
        return ["--ssl-no-revoke"] if "Schannel" in v else []
    except Exception:
        return []


TLS_FLAGS = _tls_flags()


def _parse_curl(raw: str):
    m = re.search(r"__STATUS__(\d+)\s*$", raw)
    status = int(m.group(1)) if m else 0
    payload = raw[: m.start()].strip() if m else raw.strip()
    try:
        return status, json.loads(payload)
    except Exception:
        return status, {"raw": safe_error(payload)}


def _urllib_fallback(method: str, url: str, *, headers=None, data=None,
                     timeout: int = 45, proxy: str = ""):
    """OpenSSL-backed fallback for hosts where the system curl's Schannel TLS
    handshake fails through an HTTP proxy (observed on Google API hosts).
    Returns (status, parsed) using the same shape as curl(). Never logs values.
    """
    import urllib.parse
    hdr = {"User-Agent": UA}
    for h in headers or []:
        if ":" in h:
            k, v = h.split(":", 1)
            hdr[k.strip()] = v.strip()
    body = data.encode("utf-8") if data is not None else None
    req = urllib.request.Request(url, data=body, headers=hdr, method=method)
    handlers = []
    if proxy:
        handlers.append(urllib.request.ProxyHandler({"http": proxy, "https": proxy}))
    handlers.append(urllib.request.HTTPSHandler(context=ssl.create_default_context()))
    opener = urllib.request.build_opener(*handlers)
    try:
        with opener.open(req, timeout=timeout) as r:
            raw = r.read().decode("utf-8", "replace")
            return r.status, _parse_json_or_text(raw)
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8", "replace")
        return e.code, _parse_json_or_text(raw)
    except Exception as e:
        return 0, {"raw": safe_error(type(e).__name__ + ": " + str(e)[:120])}


def _parse_json_or_text(raw: str):
    try:
        return json.loads(raw)
    except Exception:
        return {"raw": safe_error(raw)}


def curl(method: str, url: str, *, headers: list[str] | None = None,
         data: str | None = None, timeout: int = 45):
    """Return (http_status, parsed_json_or_text).

    Tries the direct path first (needed for Baidu/Bing origins), then the machine
    proxy over curl, then an OpenSSL-backed urllib fallback (needed when curl's
    Schannel TLS handshake fails through that proxy). stdout is decoded with
    replacement so non-UTF-8 upstream bytes cannot crash the reader thread and
    get misreported as a network outage.
    """
    args = ["curl", "-sS", "--max-time", str(timeout), "--retry", "1",
            "--retry-delay", "1", "--retry-all-errors", "-A", UA, *TLS_FLAGS,
            "-X", method, "-w", "\n__STATUS__%{http_code}"]
    for h in headers or []:
        args += ["-H", h]
    tmp = None
    if data is not None:
        fd, tmp = tempfile.mkstemp(prefix="growthops-body-")
        os.close(fd)
        Path(tmp).write_text(data, encoding="utf-8")
        args += ["--data-binary", "@" + tmp]

    def run(extra: list[str]) -> str:
        try:
            r = subprocess.run(args + extra + [url], capture_output=True,
                               text=True, errors="replace", timeout=timeout + 30)
            return r.stdout or ""
        except Exception:
            return ""

    try:
        raw = run([])
        status, parsed = _parse_curl(raw)
        if status == 0:
            px = _proxy()
            if px:
                raw2 = run(["--proxy", px])
                status2, parsed2 = _parse_curl(raw2)
                if status2 != 0:
                    return status2, parsed2
                status3, parsed3 = _urllib_fallback(
                    method, url, headers=headers, data=data, timeout=timeout, proxy=px)
                if status3 != 0:
                    return status3, parsed3
        return status, parsed
    finally:
        if tmp:
            try:
                os.remove(tmp)
            except OSError:
                pass


# ---------------------------------------------------------------------------
# Google service account: RS256 JWT signed with the local openssl binary.
# The private key is written to a 0600 temp file and deleted immediately.
# ---------------------------------------------------------------------------
def _b64url(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).decode().rstrip("=")


def google_access_token(sa: dict, scope: str) -> str | None:
    key = sa.get("private_key")
    email = sa.get("client_email")
    if not key or not email:
        return None
    now = int(subprocess.run(["date", "+%s"], capture_output=True, text=True).stdout.strip() or "0")
    if not now:
        import time
        now = int(time.time())
    header = {"alg": "RS256", "typ": "JWT", "kid": sa.get("private_key_id", "")}
    claim = {
        "iss": email, "scope": scope, "aud": "https://oauth2.googleapis.com/token",
        "iat": now, "exp": now + 3600,
    }
    signing_input = (_b64url(json.dumps(header, separators=(",", ":")).encode())
                     + "." + _b64url(json.dumps(claim, separators=(",", ":")).encode()))
    fd, keyfile = tempfile.mkstemp(prefix="growthops-sa-")
    os.close(fd)
    sigfile = keyfile + ".sig"
    msgfile = keyfile + ".msg"
    try:
        os.chmod(keyfile, 0o600)
        Path(keyfile).write_text(key, encoding="utf-8")
        Path(msgfile).write_text(signing_input, encoding="utf-8")
        r = subprocess.run(["openssl", "dgst", "-sha256", "-sign", keyfile,
                            "-out", sigfile, msgfile], capture_output=True, text=True)
        if r.returncode != 0:
            return None
        sig = Path(sigfile).read_bytes()
        assertion = signing_input + "." + _b64url(sig)
        status, body = curl("POST", "https://oauth2.googleapis.com/token",
                            headers=["Content-Type: application/x-www-form-urlencoded"],
                            data="grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=" + assertion)
        return body.get("access_token") if status == 200 else None
    finally:
        for f in (keyfile, sigfile, msgfile):
            try:
                os.remove(f)
            except OSError:
                pass


def load_service_account(cfg: dict) -> dict | None:
    p = (cfg.get("ga4") or {}).get("service_account_json_path", "")
    if not p or not Path(p).exists():
        return None
    try:
        return json.loads(Path(p).read_text(encoding="utf-8"))
    except Exception:
        return None


def date_range(days: int = 7):
    end = date.today() - timedelta(days=1)
    start = end - timedelta(days=days - 1)
    return start.isoformat(), end.isoformat(), start.strftime("%Y%m%d"), end.strftime("%Y%m%d")


def result(name: str, status: str, reason: str = "", data=None) -> dict:
    return {"source": name, "status": status, "reason": safe_error(reason), "data": data}
