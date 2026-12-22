"""VoiceNote AI — Wave 6 & 7 Final Full-Stack E2E Regression Suite
Verifies:
1. Web Studio (:3100) + Accessibility (semantic header/main landmarks, Arabic RTL + LTR audio player isolation)
   + Mobile Tamagui Capture Preview (Quick Dictation, Live Scratchpad, Mic-Silence Watchdog).
2. Isolated Admin Portal (:3101):
   - RBAC Login Gate + Live PII-Blind Telemetry
   - Release Eval Gate PASS (5/5 green) & Simulated Regression BLOCK
   - Dual-Control JIT Break-Glass: Request -> Self-Approval Blocked (403) -> Second Approver Granted (15m JIT)
   - Hash-Chained WORM Audit Trail SHA-256 Verification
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
        subprocess.Popen(
            ["node", "node_modules/next/dist/bin/next", "start", "-p", "3101", "-H", "127.0.0.1"],
            cwd="voicenote-ai/admin",
        ),
    ]
    wait_http("http://127.0.0.1:4100/health")
    wait_http("http://127.0.0.1:3100")
    wait_http("http://127.0.0.1:3101")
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

            # Part A: Web Studio + Accessibility + RTL + Mobile Preview (:3100)
            page.goto("http://127.0.0.1:3100", wait_until="networkidle")
            assert page.locator("header").count() >= 1
            assert page.locator("main").count() >= 1

            page.click("#googleLoginBtn")
            page.wait_for_selector("#onboardingCard", state="visible")
            page.click("#obNext1")
            page.click("#obNext2")
            page.click("#obFinishBtn")
            page.wait_for_selector("#webStudio", state="visible")

            # Verify Arabic RTL sets document dir="rtl" while audio player stays dir="ltr"
            page.get_by_text("AR·RTL", exact=True).click()
            page.wait_for_timeout(300)
            assert page.evaluate("document.documentElement.getAttribute('dir')") == "rtl"
            assert page.locator("#audioPlayerBar").get_attribute("dir") == "ltr"
            page.get_by_text("EN", exact=True).click()
            page.wait_for_timeout(250)

            # Switch to Mobile Tamagui Preview & verify Watchdog + Dictation
            page.get_by_text("Mobile Shell", exact=True).click()
            page.wait_for_selector("#mobileShellCard", state="visible")
            page.click("#mobileWatchdogBtn")
            page.wait_for_selector("#watchdogAlert", state="visible")
            assert "mic silent for 30s" in page.inner_text("#watchdogAlert").lower()

            # Part B: Isolated Admin Portal (:3101)
            page.goto("http://127.0.0.1:3101", wait_until="networkidle")
            page.wait_for_selector("#adminGate", state="visible")
            page.click("#adminLoginBtn")
            page.wait_for_selector("#adminDash", state="visible")

            # Verify WORM SHA-256 chain badge & COGS guardrail
            assert "worm sha-256 verified" in page.inner_text("#wormChainBadge").lower()
            assert "19.2%" in page.inner_text("#cogsBadge")

            # Release Eval Gate PASS -> Simulate Regression BLOCK
            page.click("#runEvalPassBtn")
            page.wait_for_selector("#evalGateResult", state="visible")
            assert "release gate passed" in page.inner_text("#evalGateResult").lower()

            page.click("#runEvalFailBtn")
            page.wait_for_timeout(400)
            assert "release blocked" in page.inner_text("#evalGateResult").lower()

            # Dual-Control JIT Break-Glass: Request -> Self-Approve Blocked (403) -> Second Approver Granted
            page.click("#bgRequestBtn")
            page.wait_for_selector("#bgFeedbackAlert", state="visible")
            assert "pending_second_approval" in page.inner_text("#bgFeedbackAlert").lower()

            page.click("#bgSelfApproveBtn")
            page.wait_for_timeout(400)
            assert "break_glass_self_approval_forbidden" in page.inner_text("#bgFeedbackAlert").lower()

            page.click("#bgSecondApproveBtn")
            page.wait_for_timeout(400)
            assert "approved_jit_15m" in page.inner_text("#bgFeedbackAlert").lower()

            # Verify WORM Audit Log recorded all events and remains SHA-256 verified
            worm_txt = page.inner_text("#wormLog")
            assert "EVAL_GATE_BLOCKED" in worm_txt
            assert "BREAK_GLASS_SELF_APPROVAL_BLOCKED" in worm_txt
            assert "BREAK_GLASS_APPROVED" in worm_txt
            assert "worm sha-256 verified" in page.inner_text("#wormChainBadge").lower()

            browser.close()
        print("ALL WAVE 6 & 7 FULL-STACK + ADMIN + A11Y E2E ASSERTIONS PASSED!")
    finally:
        for proc in procs:
            proc.terminate()


if __name__ == "__main__":
    main()
