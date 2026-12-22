"""Records a slow-paced, real-user Wave 4 & 5 walkthrough video (.mp4) with natural
neural spoken audio covering Localized PPP Billing (EN USD -> HI INR), 7-Day Pro Trial &
2-Day Reminder Auto-Cancel, Personal Read-Only MCP Server (allowed vs private blocked + audit log + revoke),
and GDPR Article 20 Export + Article 17 Per-User DEK Crypto-Shredding.
"""

import os
import subprocess
import time
import urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT_MP4 = Path(
    os.environ.get(
        "WAVE45_VIDEO_OUT",
        "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/4948ad4d-6db6-4113-8d47-fe88bb356cf0/wave4_5_walkthrough_with_audio.mp4",
    )
)
SCRATCH = Path("/tmp/voicenote_wave45_vid")
SCRATCH.mkdir(parents=True, exist_ok=True)

NARRATION = (
    "Welcome to the VoiceNote AI Wave 4 and 5 walkthrough, covering unified PPP billing, our read-only personal MCP server, and GDPR per-user DEK crypto-shredding. "
    "After signing in with Google and finishing first-time onboarding, we scroll down to our Billing, MCP, and Privacy control panel. "
    "Notice the localized purchasing power parity pricing: in English it shows nine ninety-nine per month in US dollars. Switching to Hindi instantly updates to India PPP pricing at two hundred ninety-nine rupees per month, synced across Stripe and RevenueCat. "
    "Starting a seven-day Pro trial unlocks one thousand two hundred monthly minutes and automatically schedules a two-day pre-billing reminder via push and email. Cancelling the trial immediately reverts to Free and cancels that reminder. "
    "Next, in the MCP Server tab, we generate a one-time read-only token hashed with SHA-256 on the backend. Querying the work folder succeeds with an untrusted content notice, while attempting to query the excluded private folder is blocked with HTTP four-oh-three. Both events appear live in the user-visible audit log, and revoking the token invalidates it immediately. "
    "Finally, under Privacy and GDPR, one click exports a full Article Twenty JSON portability bundle with verified DEK envelope status, and Crypto-Shred permanently zeros the user's AES-256-GCM key, revokes all sessions and MCP tokens, and writes a SHA-256 tombstone so even historical backups are undecryptable. "
    "Waves 4 and 5 are tested and ready."
)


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


def synthesize_audio(audio_out: Path):
    res = subprocess.run(
        [
            "edge-tts",
            "--voice",
            "en-US-AndrewNeural",
            "--rate=-6%",
            "--text",
            NARRATION,
            "--write-media",
            str(audio_out),
        ],
        capture_output=True,
        text=True,
    )
    if res.returncode == 0 and audio_out.exists() and audio_out.stat().st_size > 1000:
        print("Generated natural neural voiceover via edge-tts.")
        return
    wav_tmp = SCRATCH / "narration.wav"
    subprocess.run(
        ["espeak-ng", "-s", "145", "-v", "en-us+m3", "-w", str(wav_tmp), NARRATION],
        check=True,
    )
    subprocess.run(
        ["ffmpeg", "-y", "-i", str(wav_tmp), "-c:a", "aac", "-b:a", "128k", str(audio_out)],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )


def main():
    audio_path = SCRATCH / "narration.mp3"
    synthesize_audio(audio_path)

    procs = [
        subprocess.Popen(["node", "voicenote-ai/backend/src/server.mjs"]),
        subprocess.Popen(
            ["node", "node_modules/next/dist/bin/next", "start", "-p", "3100", "-H", "127.0.0.1"],
            cwd="voicenote-ai/frontend",
        ),
    ]
    wait_http("http://127.0.0.1:4100/health")
    wait_http("http://127.0.0.1:3100")

    video_dir = SCRATCH / "raw_video"
    video_dir.mkdir(exist_ok=True)
    raw_webm = None

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(
                executable_path="/usr/bin/google-chrome",
                headless=True,
                args=["--no-sandbox"],
            )
            context = browser.new_context(
                viewport={"width": 1360, "height": 840},
                record_video_dir=str(video_dir),
                record_video_size={"width": 1360, "height": 840},
            )
            page = context.new_page()

            # 1. Google Login + 3-Step First-Time Onboarding
            page.goto("http://127.0.0.1:3100", wait_until="networkidle")
            page.wait_for_timeout(1800)
            page.click("#googleLoginBtn")
            page.wait_for_selector("#onboardingCard", state="visible")
            page.wait_for_timeout(1200)
            page.click("#obNext1")
            page.wait_for_timeout(1200)
            page.click("#obNext2")
            page.wait_for_timeout(1200)
            page.click("#obFinishBtn")
            page.wait_for_selector("#wave45Panel", state="visible")
            page.wait_for_timeout(1800)

            # 2. Scroll to Wave 4 & 5 Panel & Demo PPP Localization (EN -> HI -> EN)
            page.locator("#wave45Panel").scroll_into_view_if_needed()
            page.wait_for_timeout(2400)
            page.get_by_text("HI", exact=True).click()
            page.wait_for_timeout(3200)
            page.get_by_text("EN", exact=True).click()
            page.wait_for_timeout(2200)

            # 3. Start 7-Day Pro Trial -> Show 2-Day Reminder -> Cancel Trial
            page.click("#startProTrialBtn")
            page.wait_for_selector("#trialReminderAlert", state="visible")
            page.wait_for_timeout(3600)
            page.click("#cancelProTrialBtn")
            page.wait_for_timeout(3400)

            # 4. Personal Read-Only MCP Server (Generate -> Work Allowed -> Private Blocked -> Audit -> Revoke)
            page.get_by_role("tab", name="MCP Server").click()
            page.wait_for_timeout(2000)
            page.click("#generateMcpTokenBtn")
            page.wait_for_selector("#mcpTokenDisplay", state="visible")
            page.wait_for_timeout(2600)
            page.click("#mcpQueryWorkBtn")
            page.wait_for_selector("#mcpQueryResult", state="visible")
            page.wait_for_timeout(3000)
            page.click("#mcpQueryPrivateBtn")
            page.wait_for_timeout(3400)
            page.click("#revokeMcpTokenBtn")
            page.wait_for_timeout(2800)

            # 5. Privacy & GDPR (Article 20 Export -> Article 17 Per-User DEK Crypto-Shredding)
            page.get_by_role("tab", name="Privacy & GDPR").click()
            page.wait_for_timeout(2000)
            page.click("#gdprExportBtn")
            page.wait_for_selector("#gdprExportPreview", state="visible")
            page.wait_for_timeout(3600)
            page.click("#gdprDeleteBtn")
            page.wait_for_selector("#gdprShredAlert", state="visible")
            page.wait_for_timeout(4200)

            raw_webm = Path(page.video.path())
            context.close()
            browser.close()
    finally:
        for proc in procs:
            proc.terminate()

    OUT_MP4.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-i",
            str(raw_webm),
            "-i",
            str(audio_path),
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-crf",
            "20",
            "-c:a",
            "aac",
            "-b:a",
            "128k",
            "-movflags",
            "+faststart",
            str(OUT_MP4),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    print(f"Saved narrated Wave 4 & 5 walkthrough video: {OUT_MP4} ({OUT_MP4.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
