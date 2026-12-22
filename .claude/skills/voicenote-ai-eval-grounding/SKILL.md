---
name: voicenote-ai-eval-grounding
description: VoiceNote AI speech-to-text, Claude structured output, deterministic quote-verification, prompt-injection defense, dual RPM/ITPM rate limiting, and CI eval gate rules.
---
# VoiceNote AI Pipeline & Eval Grounding Skill

## Anti-Hallucination & Prompt-Injection Rules
1. **Strict Grounded Schema:** Every summary decision, action item, and Ask-my-notes answer MUST include `timestamp_ms` and `evidence_quote`. Allow `owner: null` and `due_date: null` whenever unspoken.
2. **Deterministic Code Verifier:** Before saving any AI output, verify in code that every `timestamp_ms` exists in the note and `evidence_quote` matches the transcript. Strip or flag any unverified claim.
3. **Hard `"Not found"` Cutoff:** If hybrid RAG retrieval falls below similarity threshold, short-circuit in code without calling Claude.
4. **Prompt Injection Defense:** Wrap untrusted transcripts/web articles in per-request random-nonce XML tags (`<untrusted_data_${nonce}>`), strip invisible Unicode tag chars (`U+E0000–U+E007F`), and strip raw HTML / external `![]()` Markdown images from outputs.
5. **Rate Limits & Cost:** Use Redis Lua Dual Token Bucket (RPM + estimated ITPM/OTPM); on `429`/`529` call BullMQ `moveToDelayed` with `Retry-After` + Full Jitter. Keep total STT + LLM COGS `< 30%` of revenue.

## CI Eval Gate Thresholds (Block Deploy on Regression)
- LibriSpeech `test-clean` English WER `<= 8%`
- 30-clip Hinglish set English summary accuracy `>= 90%`
- 50 golden notes hallucinated action items `< 5%`, `100%` JSON schema valid
- 25 adversarial unanswerable queries `"Not found"` rate `>= 98%`
