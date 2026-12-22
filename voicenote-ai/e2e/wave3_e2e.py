"""VoiceNote AI — Wave 3 Playwright E2E Regression Suite against production Next.js 15 + Mantine.
Verifies Hybrid RRF Search, Quote-Verified Summary (1 hallucination stripped),
AI Rewrite, Grounded Ask vs Strict Not Found, SRT Export, and Share Link 200 -> Revoke 404.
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
            page = browser.new_page(viewport={"width": 1360, "height": 840})

            # Sign in via Google -> Complete First-Time Onboarding
            page.goto("http://127.0.0.1:3100", wait_until="networkidle")
            page.click("#googleLoginBtn")
            page.wait_for_selector("#onboardingCard", state="visible")
            page.click("#obNext1")
            page.click("#obNext2")
            page.click("#obFinishBtn")
            page.wait_for_selector("#webStudio", state="visible")

            # 1. Hybrid RRF Search (< 500ms)
            page.click("#hybridSearchBtn")
            page.wait_for_selector("#hybridSearchResult", state="visible")
            assert "Q4 Product" in page.inner_text("#hybridSearchResult")

            # 2. Quote-Verified Summary (asserts 1 hallucination stripped by code verifier)
            page.click("#runSummarizeBtn")
            page.wait_for_selector("#summaryResultBox", state="visible")
            sum_txt = page.inner_text("#summaryResultBox").lower()
            assert "quote-verified" in sum_txt
            assert "1 hallucination stripped" in sum_txt
            assert "unassigned" in sum_txt

            # 3. AI Rewrite
            page.get_by_role("tab", name="Rewrite").click()
            page.click("#runRewriteBtn")
            page.wait_for_selector("#rewriteResultBox", state="visible")
            assert "Subject:" in page.inner_text("#rewriteResultBox")

            # 4. Ask My Notes (Grounded Cited vs Strict Not Found)
            page.get_by_role("tab", name="Ask").click()
            page.click("#askCitedBtn")
            page.wait_for_timeout(350)
            assert "cited" in page.inner_text("#askResultBox").lower()
            page.click("#askUnansBtn")
            page.wait_for_timeout(350)
            assert "not found" in page.inner_text("#askResultBox").lower()

            # 5. SRT Export + Revocable Share Link (200 Active -> Revoke -> 404 Revoked)
            page.get_by_role("tab", name="Export").click()
            page.click("#exportSrtBtn")
            page.wait_for_selector("#exportPreviewBox", state="visible")
            assert "00:04:12,000 -->" in page.inner_text("#exportPreviewBox")

            page.click("#createShareBtn")
            page.wait_for_selector("#shareStatusBox", state="visible")
            assert "Active (200)" in page.inner_text("#shareStatusBox")

            page.click("#revokeShareBtn")
            page.wait_for_timeout(350)
            assert "Revoked (404)" in page.inner_text("#shareStatusBox")

            browser.close()
        print("ALL WAVE 3 PLAYWRIGHT E2E ASSERTIONS PASSED!")
    finally:
        for proc in procs:
            proc.terminate()


if __name__ == "__main__":
    main()
