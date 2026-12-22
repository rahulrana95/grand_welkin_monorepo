"""VoiceNote AI — Wave 4 & 5 Playwright E2E Regression Suite against production Next.js 15 + Mantine.
Verifies:
1. Localized PPP Billing (EN USD -> HI INR) + 7-Day Pro Trial + 2-Day Reminder -> Cancel Trial auto-cancels reminder.
2. Read-Only Personal MCP Server (`vn_pat_` token, `work` allowed, `private` blocked 403, live audit log, instant revoke).
3. GDPR Article 20 Data Portability JSON Export + Article 17 Per-User DEK Crypto-Shredding & session revocation.
"""

import subprocess
import time
import urllib.request
from playwright.sync_api import sync_playwright


def wait_http(url: str, timeout: float = 25.0):
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=2) as r:
                if r.status < 500:
                    return
        except Exception:
            time.sleep(0.4)
    raise RuntimeError(f"Timed out waiting for {url}")


def start_servers():
    procs = [
        subprocess.Popen(["node", "voicenote-ai/backend/src/server.mjs"]),
        subprocess.Popen(
            ["node", "node_modules/next/dist/bin/next", "start", "-p", "3100", "-H", "127.0.0.1"],
            cwd="voicenote-ai/frontend",
        ),
    ]
    wait_http("http://127.0.0.1:4100/health")
    wait_http("http://127.0.0.1:3100")
    return procs


def main():
    procs = start_servers()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(
                executable_path="/usr/bin/google-chrome",
                headless=True,
                args=["--no-sandbox"],
            )
            page = browser.new_page(viewport={"width": 1360, "height": 900})

            # Sign in via Google -> Complete First-Time Onboarding
            page.goto("http://127.0.0.1:3100", wait_until="networkidle")
            page.click("#googleLoginBtn")
            page.wait_for_selector("#onboardingCard", state="visible")
            page.click("#obNext1")
            page.click("#obNext2")
            page.click("#obFinishBtn")
            page.wait_for_selector("#wave45Panel", state="visible")

            # 1. Billing & Localized PPP Pricing (EN -> HI -> Start Trial -> Cancel Trial)
            page.wait_for_selector("#pppRegionBadge", state="visible")
            assert "usd" in page.inner_text("#pppRegionBadge").lower()

            # Switch locale to Hindi (HI) and verify India PPP INR pricing
            page.get_by_text("HI", exact=True).click()
            page.wait_for_timeout(450)
            assert "inr" in page.inner_text("#pppRegionBadge").lower()
            assert "₹299/mo" in page.inner_text("#wave45Panel")

            # Switch back to EN
            page.get_by_text("EN", exact=True).click()
            page.wait_for_timeout(350)

            # Start 7-Day Pro Trial
            page.click("#startProTrialBtn")
            page.wait_for_selector("#trialReminderAlert", state="visible")
            assert "1200 min/mo" in page.inner_text("#billingPlanBadge").lower()
            assert "pending" in page.inner_text("#trialReminderAlert").lower()

            # Cancel Trial -> auto-cancels 2-day reminder
            page.click("#cancelProTrialBtn")
            page.wait_for_timeout(400)
            assert "120 min/mo" in page.inner_text("#billingPlanBadge").lower()
            assert "cancelled" in page.inner_text("#trialReminderAlert").lower()

            # 2. Personal Read-Only MCP Server
            page.get_by_role("tab", name="MCP Server").click()
            page.click("#generateMcpTokenBtn")
            page.wait_for_selector("#mcpTokenDisplay", state="visible")
            assert page.inner_text("#mcpTokenDisplay").strip().startswith("vn_pat_")

            page.click("#mcpQueryWorkBtn")
            page.wait_for_selector("#mcpQueryResult", state="visible")
            assert "allowed (work)" in page.inner_text("#mcpQueryResult").lower()

            page.click("#mcpQueryPrivateBtn")
            page.wait_for_timeout(400)
            assert "mcp_folder_excluded" in page.inner_text("#mcpQueryResult").lower()

            page.wait_for_selector("#mcpAuditList", state="visible")
            audit_txt = page.inner_text("#mcpAuditList").lower()
            assert "allowed" in audit_txt
            assert "denied_folder_excluded" in audit_txt

            page.click("#revokeMcpTokenBtn")
            page.wait_for_timeout(350)
            assert "revoked" in page.inner_text("#mcpQueryResult").lower()

            # 3. GDPR Article 20 Export & Article 17 DEK Crypto-Shredding
            page.get_by_role("tab", name="Privacy & GDPR").click()
            page.click("#gdprExportBtn")
            page.wait_for_selector("#gdprExportPreview", state="visible")
            export_txt = page.inner_text("#gdprExportPreview")
            assert "Article 20 Data Portability" in export_txt
            assert '"dek_envelope_verified": true' in export_txt

            page.click("#gdprDeleteBtn")
            page.wait_for_selector("#gdprShredAlert", state="visible")
            shred_txt = page.inner_text("#gdprShredAlert").lower()
            assert "dek destroyed" in shred_txt
            assert "tombstone sha-256" in shred_txt

            page.click("#returnToSignInBtn")
            page.wait_for_selector("#googleLoginBtn", state="visible")

            browser.close()
        print("ALL WAVE 4 & 5 PLAYWRIGHT E2E ASSERTIONS PASSED!")
    finally:
        for proc in procs:
            proc.terminate()


if __name__ == "__main__":
    main()
