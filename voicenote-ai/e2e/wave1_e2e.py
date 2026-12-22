"""VoiceNote AI — Wave 1 End-to-End Playwright Regression Suite.
Starts live Backend (4100), Web Frontend (3100), and Admin Portal (3101)
and asserts every Wave 1 user journey, RTL audio player rule, grounded vs.
"Not found" RAG, atomic quota reservation, mobile shell, and Admin RBAC.
"""

import subprocess
import sys
import time
from playwright.sync_api import sync_playwright


def start_servers():
    procs = [
        subprocess.Popen(["node", "voicenote-ai/backend/src/server.mjs"]),
        subprocess.Popen(["node", "voicenote-ai/frontend/server.mjs"]),
        subprocess.Popen(["node", "voicenote-ai/admin/server.mjs"]),
    ]
    time.sleep(1.2)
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
            page = browser.new_page(viewport={"width": 1280, "height": 800})

            # 1. Web App: 2-step Magic Link Auth -> Live Sync PullDelta
            page.goto("http://127.0.0.1:3100", wait_until="networkidle")
            page.click("#requestMagicBtn")
            page.wait_for_selector("#confirmMagicBtn", state="visible")
            page.click("#confirmMagicBtn")
            page.wait_for_selector("#webStudio", state="visible")
            assert "Synced" in page.inner_text("#syncBadge")
            assert "Q4 Product & Pricing Sync" in page.inner_text("#notesList")

            # 2. Atomic Quota InitUpload
            page.click("#testUploadBtn")
            page.wait_for_timeout(300)
            assert "Reserved 5m" in page.inner_text("#quotaStatus")

            # 3. Grounded Cited Ask vs Strict "Not Found"
            page.click("#askCitedBtn")
            page.wait_for_timeout(300)
            assert "Cited" in page.inner_text("#askResult")
            page.click("#askUnansBtn")
            page.wait_for_timeout(300)
            assert "Not found" in page.inner_text("#askResult")

            # 4. Light/Dark toggle & Arabic RTL (Audio bar stays dir="ltr")
            page.click("#themeToggle")
            assert page.get_attribute("html", "data-theme") == "light"
            page.click("#locAr")
            assert page.get_attribute("html", "dir") == "rtl"
            assert page.get_attribute("#playBtn >> xpath=..", "dir") == "ltr"
            page.click("#locEn")
            page.click("#themeToggle")

            # 5. Tamagui Mobile Shell: Live Scratchpad, Mark Key, 0dB Watchdog, Quick Dictate
            page.click("#navMobile")
            page.wait_for_selector("#mobileShell", state="visible")
            page.click("#mMarkKeyBtn")
            assert "Marked live" in page.inner_text("#mobileMarks")
            page.click("#mWatchdogBtn")
            page.wait_for_selector("#watchdogBanner", state="visible")
            page.click("#mModeDict")
            page.wait_for_selector("#mobileDictatePane", state="visible")

            # 6. Isolated Admin Portal (RBAC + WORM Audit)
            page.goto("http://127.0.0.1:3101", wait_until="networkidle")
            page.click("#adminLoginBtn")
            page.wait_for_selector("#adminDash", state="visible")
            assert "19.2%" in page.inner_text("#cogsBadge")
            assert "VIEW_TELEMETRY" in page.inner_text("#wormLog")

            browser.close()
        print("ALL WAVE 1 PLAYWRIGHT E2E ASSERTIONS PASSED!")
    finally:
        for proc in procs:
            proc.terminate()


if __name__ == "__main__":
    main()
