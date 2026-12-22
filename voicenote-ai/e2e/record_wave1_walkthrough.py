"""Records a slow-paced, human-speed Wave 1 walkthrough video (.mp4) with natural
spoken audio narration covering Web Studio, Grounded AI, RTL/Light/Dark,
Tamagui Mobile Shell, and Isolated Admin Portal.
"""

import os
import subprocess
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT_MP4 = Path(
    os.environ.get(
        "WAVE1_VIDEO_OUT",
        "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/4948ad4d-6db6-4113-8d47-fe88bb356cf0/wave1_walkthrough_with_audio.mp4",
    )
)
SCRATCH = Path("/tmp/voicenote_wave1_vid")
SCRATCH.mkdir(parents=True, exist_ok=True)

NARRATION = (
    "Welcome to the VoiceNote AI Wave 1 walkthrough. "
    "We start in our eye-friendly dark theme on the Web Studio, signing in with a two-step scanner-safe magic link backed by PostgreSQL Row-Level Security. "
    "Once authenticated, the library syncs via our monotonic sequence changelog, and we reserve five minutes of audio quota atomically before uploading. "
    "Next, we play the Hinglish transcript with zero-re-render word highlighting, then test Ask My Notes: first returning a timestamp-cited answer on our thirty percent cost cap, and then strictly replying Not Found for an unanswerable question with zero hallucination. "
    "We switch smoothly to Light Mode and Arabic right-to-left layout, keeping the audio player strictly left-to-right for accessibility. "
    "Now we open the Tamagui Mobile Shell, dropping a live key marker, triggering the zero-decibel mic silence watchdog, and switching to filler-free Quick Dictation. "
    "Finally, we authenticate into the isolated Admin Portal to verify our nineteen point two percent AI cost ratio and the append-only WORM audit trail. "
    "Wave 1 is live, tested, and ready."
)


def synthesize_audio(audio_out: Path):
    # Try natural neural voice via edge-tts first; fall back to espeak-ng if offline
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
    print("edge-tts unavailable in network sandbox, falling back to espeak-ng.")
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
        subprocess.Popen(["node", "voicenote-ai/frontend/server.mjs"]),
        subprocess.Popen(["node", "voicenote-ai/admin/server.mjs"]),
    ]
    time.sleep(1.2)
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
                viewport={"width": 1280, "height": 800},
                record_video_dir=str(video_dir),
                record_video_size={"width": 1280, "height": 800},
            )
            page = context.new_page()

            # Slow, deliberate human-speed walkthrough (~42 seconds)
            page.goto("http://127.0.0.1:3100", wait_until="networkidle")
            page.wait_for_timeout(2800)
            page.click("#requestMagicBtn")
            page.wait_for_timeout(2400)
            page.click("#confirmMagicBtn")
            page.wait_for_timeout(2800)

            page.click("#testUploadBtn")
            page.wait_for_timeout(2500)

            page.click("#playBtn")
            page.wait_for_timeout(3200)
            page.click("#playBtn")
            page.wait_for_timeout(1200)

            page.click("#askCitedBtn")
            page.wait_for_timeout(3400)
            page.click("#askUnansBtn")
            page.wait_for_timeout(3400)

            page.click("#themeToggle")
            page.wait_for_timeout(2200)
            page.click("#locAr")
            page.wait_for_timeout(2600)
            page.click("#locEn")
            page.click("#themeToggle")
            page.wait_for_timeout(1500)

            page.click("#navMobile")
            page.wait_for_timeout(2400)
            page.click("#mMarkKeyBtn")
            page.wait_for_timeout(2200)
            page.click("#mWatchdogBtn")
            page.wait_for_timeout(2600)
            page.click("#mModeDict")
            page.wait_for_timeout(2800)

            page.goto("http://127.0.0.1:3101", wait_until="networkidle")
            page.wait_for_timeout(2200)
            page.click("#adminLoginBtn")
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
    print(f"Created narrated walkthrough video: {OUT_MP4} ({OUT_MP4.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
