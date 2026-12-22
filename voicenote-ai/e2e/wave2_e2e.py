"""VoiceNote AI — Wave 2 Playwright E2E Regression Suite against REAL Next.js 15 + Mantine builds.
Boots Backend (:4100), Next.js Frontend (:3100), and Next.js Admin (:3101)
and verifies every Wave 2 feature + security guardrail end-to-end.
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
            page = browser.new_page(viewport={"width": 1360, "height": 840})

            # 1. Real Next.js + Mantine Web App: Google Sign-In -> First-Time 3-Step Onboarding -> PullDelta Sync
            page.goto("http://127.0.0.1:3100", wait_until="networkidle")
            page.click("#googleLoginBtn")
            page.wait_for_selector("#onboardingCard", state="visible")
            page.click("#obNext1")
            page.wait_for_selector("#obNext2", state="visible")
            page.click("#obNext2")
            page.wait_for_selector("#obFinishBtn", state="visible")
            page.click("#obFinishBtn")
            page.wait_for_selector("#webStudio", state="visible")
            assert "Q4 Product & Pricing Sync" in page.inner_text("#notesList")

            # 2. Real TOCTOU-Safe Multipart Upload (Init -> SHA-256 PUT -> Complete)
            page.click("#multipartUploadBtn")
            page.wait_for_timeout(600)
            assert "Verified immutable:" in page.inner_text("#uploadStatusText")
            assert "Browser Recording (Verified)" in page.inner_text("#notesList")

            # 3. Browser Recorder + Tab-Close Guard Alert
            page.click("#browserRecBtn")
            page.wait_for_selector("#tabCloseGuardAlert", state="visible")
            page.click("#browserRecBtn")

            # 4. SSRF-Hardened Link Importer (valid YouTube + blocked 169.254.169.254)
            page.click("#importUrlBtn")
            page.wait_for_selector("#importFeedback", state="visible")
            assert "Imported:" in page.inner_text("#importFeedback")

            page.click("#testSsrfBtn")
            page.wait_for_timeout(400)
            assert "Blocked by SSRF guard" in page.inner_text("#importFeedback")

            # 5. Grounded Cited Ask vs Strict "Not Found"
            page.click("#askCitedBtn")
            page.wait_for_timeout(400)
            assert "cited" in page.inner_text("#askResultBox").lower()
            page.click("#askUnansBtn")
            page.wait_for_timeout(400)
            assert "not found" in page.inner_text("#askResultBox").lower()

            # 6. Mantine Light/Dark + Arabic RTL (Audio bar stays dir="ltr")
            page.click("#themeToggleBtn")
            page.get_by_text("AR·RTL").click()
            page.wait_for_timeout(200)
            assert page.get_attribute("html", "dir") == "rtl"
            assert page.get_attribute("#audioPlayerBar", "dir") == "ltr"
            page.get_by_text("EN", exact=True).click()
            page.click("#themeToggleBtn")

            # 7. Mobile Shell (Scratchpad, Mark Key, 0dB Watchdog, Quick Dictate)
            page.get_by_text("Mobile Shell").click()
            page.wait_for_selector("#mobileShellCard", state="visible")
            page.click("#mobileMarkBtn")
            assert "Marked live" in page.inner_text("#mobileMarksList")
            page.click("#mobileWatchdogBtn")
            page.wait_for_selector("#watchdogAlert", state="visible")
            page.get_by_text("Quick Dictate").click()
            page.wait_for_selector("#mobileDictateView", state="visible")

            # 8. Isolated Next.js + Mantine Admin Portal
            page.goto("http://127.0.0.1:3101", wait_until="networkidle")
            page.click("#adminLoginBtn")
            page.wait_for_selector("#adminDash", state="visible")
            assert "19.2%" in page.inner_text("#cogsBadge")
            assert "VIEW_TELEMETRY" in page.inner_text("#wormLog")

            browser.close()
        print("ALL WAVE 2 NEXT.JS + MANTINE PLAYWRIGHT E2E ASSERTIONS PASSED!")
    finally:
        for proc in procs:
            proc.terminate()


if __name__ == "__main__":
    main()
