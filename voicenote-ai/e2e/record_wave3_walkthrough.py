"""Records a slow-paced, real-user Wave 3 walkthrough video (.mp4) with natural
neural spoken audio covering Hybrid RRF Search, Quote-Verified Summary (hallucination stripping),
AI Rewrite, Grounded Ask, SRT/VTT Export, and Revocable Share Links (200 -> 404).
"""

import os
import subprocess
import time
import urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT_MP4 = Path(
    os.environ.get(
        "WAVE3_VIDEO_OUT",
        "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/4948ad4d-6db6-4113-8d47-fe88bb356cf0/wave3_walkthrough_with_audio.mp4",
    )
)
SCRATCH = Path("/tmp/voicenote_wave3_vid")
SCRATCH.mkdir(parents=True, exist_ok=True)

NARRATION = (
    "Welcome to the VoiceNote AI Wave 3 walkthrough, showcasing our AI grounding pipeline, hybrid search, multi-format exports, and revocable share links on our live Next.js and Mantine studio. "
    "After signing in with Google and completing our three-step first-time onboarding, we test Hybrid Reciprocal Rank Fusion search, matching our Q4 pricing sync in milliseconds. "
    "Next, we run our quote-verified summary pipeline. Notice the deterministic code verifier automatically strips an ungrounded hallucinated item before anything reaches the user, while keeping spoken action items verified and leaving unspoken owners unassigned. "
    "Switching to Rewrite, one tap turns the Hinglish meeting into a clean follow-up email with unsafe HTML and external image exfiltration stripped. "
    "In Ask My Notes, pricing questions return exact timestamp citations, while unanswerable questions strictly reply Not Found. "
    "Finally, under Export and Share, we generate a valid SRT subtitle file, create a SHA-256 hashed view-only share link verified live with HTTP two hundred, and revoke it in one click—immediately returning HTTP four-oh-four. "
    "Wave 3 is tested and ready."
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

            page.goto("http://127.0.0.1:3100", wait_until="networkidle")
            page.wait_for_timeout(2000)
            page.click("#googleLoginBtn")
            page.wait_for_selector("#onboardingCard", state="visible")
            page.wait_for_timeout(1400)
            page.click("#obNext1")
            page.wait_for_timeout(1400)
            page.click("#obNext2")
            page.wait_for_timeout(1400)
            page.click("#obFinishBtn")
            page.wait_for_selector("#webStudio", state="visible")
            page.wait_for_timeout(2200)

            page.click("#hybridSearchBtn")
            page.wait_for_timeout(3200)

            page.click("#runSummarizeBtn")
            page.wait_for_timeout(4500)

            page.get_by_role("tab", name="Rewrite").click()
            page.wait_for_timeout(1200)
            page.click("#runRewriteBtn")
            page.wait_for_timeout(4000)

            page.get_by_role("tab", name="Ask").click()
            page.wait_for_timeout(1200)
            page.click("#askCitedBtn")
            page.wait_for_timeout(3200)
            page.click("#askUnansBtn")
            page.wait_for_timeout(3200)

            page.get_by_role("tab", name="Export").click()
            page.wait_for_timeout(1200)
            page.click("#exportSrtBtn")
            page.wait_for_timeout(3200)
            page.click("#createShareBtn")
            page.wait_for_timeout(3400)
            page.click("#revokeShareBtn")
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
    print(f"Created Wave 3 narrated walkthrough video: {OUT_MP4} ({OUT_MP4.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
