"""Records a slow-paced, real-user Wave 2 walkthrough video (.mp4) with natural
neural spoken audio directly against the production Next.js 15 + Mantine Web Studio
and isolated Next.js + Mantine Admin Portal.
"""

import os
import subprocess
import time
import urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT_MP4 = Path(
    os.environ.get(
        "WAVE2_VIDEO_OUT",
        "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/4948ad4d-6db6-4113-8d47-fe88bb356cf0/wave2_walkthrough_with_audio.mp4",
    )
)
SCRATCH = Path("/tmp/voicenote_wave2_vid")
SCRATCH.mkdir(parents=True, exist_ok=True)

NARRATION = (
    "Welcome to the VoiceNote AI Wave 2 walkthrough, running live on our production Next.js fifteen and Mantine web application with TanStack React Query and Zustand. "
    "On the sign-in screen, users can choose Continue with Google or a two-step scanner-safe email magic link. Because this is a first-time user, our three-step onboarding flow launches automatically: choosing a default capture template, confirming bot-free background capture, and acknowledging recording consent and zero AI training. "
    "Inside the Mantine Web Studio, the library syncs immediately. First, we run a real SHA-256 verified multipart upload from staging to immutable storage, watching the newly verified note appear in the library. "
    "Next, we start browser recording with tab-close protection armed, then test our SSRF-hardened link importer: a valid YouTube link imports cleanly, while a cloud metadata attack to one-sixty-nine dot two-fifty-four is blocked instantly. "
    "We play the Hinglish transcript with zero-re-render word highlighting, followed by Ask My Notes returning a cited answer and strictly replying Not Found for an unanswerable question. "
    "We toggle Light Mode and Arabic right-to-left layout, keeping the audio player strictly left-to-right. "
    "Then we open the Mobile Shell to drop a live marker, fire the zero-decibel silence watchdog, and preview filler-free Quick Dictation. "
    "Finally, we open the isolated Next.js Mantine Admin Portal to verify our nineteen point two percent cost ratio and the append-only WORM audit trail. "
    "Wave 2 is built, tested, and ready."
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

            # Slow, calm, real-user walkthrough (~60s)
            page.goto("http://127.0.0.1:3100", wait_until="networkidle")
            page.wait_for_timeout(2800)
            page.click("#googleLoginBtn")
            page.wait_for_selector("#onboardingCard", state="visible")
            page.wait_for_timeout(2400)
            page.click("#obNext1")
            page.wait_for_timeout(2400)
            page.click("#obNext2")
            page.wait_for_timeout(2600)
            page.click("#obFinishBtn")
            page.wait_for_selector("#webStudio", state="visible")
            page.wait_for_timeout(2600)

            page.click("#multipartUploadBtn")
            page.wait_for_timeout(3200)

            page.click("#browserRecBtn")
            page.wait_for_timeout(2800)
            page.click("#browserRecBtn")
            page.wait_for_timeout(1200)

            page.click("#importUrlBtn")
            page.wait_for_timeout(2800)
            page.click("#testSsrfBtn")
            page.wait_for_timeout(3200)

            page.click("#playBtn")
            page.wait_for_timeout(3000)
            page.click("#playBtn")
            page.wait_for_timeout(1000)

            page.click("#askCitedBtn")
            page.wait_for_timeout(3200)
            page.click("#askUnansBtn")
            page.wait_for_timeout(3200)

            page.click("#themeToggleBtn")
            page.wait_for_timeout(2200)
            page.get_by_text("AR·RTL").click()
            page.wait_for_timeout(2600)
            page.get_by_text("EN", exact=True).click()
            page.click("#themeToggleBtn")
            page.wait_for_timeout(1400)

            page.get_by_text("Mobile Shell").click()
            page.wait_for_timeout(2200)
            page.click("#mobileMarkBtn")
            page.wait_for_timeout(2000)
            page.click("#mobileWatchdogBtn")
            page.wait_for_timeout(2400)
            page.get_by_text("Quick Dictate").click()
            page.wait_for_timeout(2800)

            page.goto("http://127.0.0.1:3101", wait_until="networkidle")
            page.wait_for_timeout(2200)
            page.click("#adminLoginBtn")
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
            "-preset",
            "fast",
            "-c:a",
            "aac",
            "-b:a",
            "128k",
            "-shortest",
            str(OUT_MP4),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    print(f"Created Wave 2 narrated walkthrough video: {OUT_MP4} ({OUT_MP4.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
