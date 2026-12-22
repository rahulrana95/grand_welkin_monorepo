"""Records the final slow-paced, real-user Wave 6 & 7 full-product walkthrough video (.mp4)
with natural neural voiceover covering Web Studio (Arabic RTL + LTR audio player isolation),
Mobile App Capture (Quick Dictation, Live Scratchpad, 0 dB Mic-Silence Watchdog),
and Isolated Admin Portal (RBAC Gate, Live AI Quality & COGS Guardrails, Automated Release Eval Gate,
Dual-Control JIT Break-Glass Self-Approval Block -> Second Approver Grant, and SHA-256 WORM Audit Chain).
"""

import os
import subprocess
import time
import urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT_MP4 = Path(
    os.environ.get(
        "WAVE67_VIDEO_OUT",
        "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/4948ad4d-6db6-4113-8d47-fe88bb356cf0/wave6_7_walkthrough_with_audio.mp4",
    )
)
SCRATCH = Path("/tmp/voicenote_wave67_vid")
SCRATCH.mkdir(parents=True, exist_ok=True)

NARRATION = (
    "Welcome to the final VoiceNote AI Wave 6 and 7 walkthrough, bringing together our Web Studio, Mobile capture experience, and hardened Isolated Admin Portal. "
    "Starting in Web Studio after Google sign-in and three-step onboarding, we switch to Arabic right-to-left mode. Notice the entire interface mirrors cleanly for RTL readers, while the audio waveform scrubber stays locked left-to-right for natural playback. "
    "Switching to our Mobile App view, users get one-tap Quick Dictation, a Granola-style live scratchpad, and our zero-decibel Mic-Silence Watchdog that immediately alerts if an audio session drops so no meeting is ever silently lost. "
    "Now we open the Isolated Admin Portal on port three thousand one hundred and one. After passing the RBAC gate, live PII-blind telemetry shows English WER at five point two percent, Hinglish accuracy at ninety-three point four percent, hallucinations at one point eight percent, and AI COGS at nineteen point two percent, well below our thirty percent cap. "
    "Running our Automated Release Eval Gate passes all five PRD thresholds, while simulating a regression immediately blocks deployment. "
    "Next, under Dual-Control Break-Glass support, engineer Rahul requests ticketed access. Attempting to self-approve is strictly blocked with HTTP four-oh-three, and only a second security approver can grant fifteen-minute just-in-time access. "
    "Every single action is appended to our tamper-evident SHA-256 hash-chained WORM audit log, verified live in the header. "
    "VoiceNote AI is end-to-end tested, hardened, and ready for launch."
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
        subprocess.Popen(
            ["node", "node_modules/next/dist/bin/next", "start", "-p", "3101", "-H", "127.0.0.1"],
            cwd="voicenote-ai/admin",
        ),
    ]
    wait_http("http://127.0.0.1:4100/health")
    wait_http("http://127.0.0.1:3100")
    wait_http("http://127.0.0.1:3101")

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

            # 1. Web Studio: Google Sign-In + Onboarding + Arabic RTL (with LTR audio player)
            page.goto("http://127.0.0.1:3100", wait_until="networkidle")
            page.wait_for_timeout(1600)
            page.click("#googleLoginBtn")
            page.wait_for_selector("#onboardingCard", state="visible")
            page.wait_for_timeout(900)
            page.click("#obNext1")
            page.wait_for_timeout(900)
            page.click("#obNext2")
            page.wait_for_timeout(900)
            page.click("#obFinishBtn")
            page.wait_for_selector("#webStudio", state="visible")
            page.wait_for_timeout(2000)

            page.get_by_text("AR·RTL", exact=True).click()
            page.wait_for_timeout(3200)
            page.get_by_text("EN", exact=True).click()
            page.wait_for_timeout(1600)

            # 2. Mobile App Preview: Quick Dictation + Live Scratchpad + Mic-Silence Watchdog
            page.get_by_text("Mobile Shell", exact=True).click()
            page.wait_for_selector("#mobileShellCard", state="visible")
            page.wait_for_timeout(2400)
            page.click("#mobileWatchdogBtn")
            page.wait_for_selector("#watchdogAlert", state="visible")
            page.wait_for_timeout(3400)

            # 3. Isolated Admin Portal (:3101)
            page.goto("http://127.0.0.1:3101", wait_until="networkidle")
            page.wait_for_selector("#adminGate", state="visible")
            page.wait_for_timeout(2200)
            page.click("#adminLoginBtn")
            page.wait_for_selector("#adminDash", state="visible")
            page.wait_for_timeout(3200)

            # 4. Automated Release Eval Gate (PASS -> Simulated Regression BLOCK)
            page.click("#runEvalPassBtn")
            page.wait_for_selector("#evalGateResult", state="visible")
            page.wait_for_timeout(2800)
            page.click("#runEvalFailBtn")
            page.wait_for_timeout(3400)

            # 5. Dual-Control JIT Break-Glass (Request -> Self-Approve Blocked 403 -> Second Approver Granted)
            page.click("#bgRequestBtn")
            page.wait_for_selector("#bgFeedbackAlert", state="visible")
            page.wait_for_timeout(2600)
            page.click("#bgSelfApproveBtn")
            page.wait_for_timeout(3200)
            page.click("#bgSecondApproveBtn")
            page.wait_for_timeout(3400)

            # Scroll to Hash-Chained WORM Audit Trail
            page.locator("#wormLog").scroll_into_view_if_needed()
            page.wait_for_timeout(4000)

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
    print(f"Saved narrated Wave 6 & 7 walkthrough video: {OUT_MP4} ({OUT_MP4.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
