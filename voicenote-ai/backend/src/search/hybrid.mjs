/**
 * VoiceNote AI — Wave 3 Hybrid Lexical + Semantic RRF Search
 * Combines keyword ranking and vector cosine ranking via Reciprocal Rank Fusion
 * (1 / (60 + r_fts) + 1 / (60 + r_vec)) with a hard similarity floor for strict
 * "Not found" abstention.
 */

function tokenize(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1);
}

// Lightweight deterministic bag-of-trigrams semantic similarity for local/test execution
function trigramSet(s) {
  const clean = ` ${String(s || '').toLowerCase().replace(/[^a-z0-9\s]/g, '')} `;
  const set = new Set();
  for (let i = 0; i < clean.length - 2; i++) set.add(clean.slice(i, i + 3));
  return set;
}

function jaccardSim(a, b) {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}

export function hybridRrfSearch(query, documents, { k = 60, limit = 10, minScore = 0.015 } = {}) {
  const started = performance.now();
  const qTokens = tokenize(query);
  const qTri = trigramSet(query);

  const scored = documents.map((doc) => {
    const text = `${doc.title || ''} ${doc.text || ''}`;
    const dTokens = new Set(tokenize(text));
    const lexicalHits = qTokens.filter((t) => dTokens.has(t)).length;
    const lexicalScore = qTokens.length ? lexicalHits / qTokens.length : 0;
    const semanticScore = jaccardSim(qTri, trigramSet(text));
    return { doc, lexicalScore, semanticScore };
  });

  const ftsRanked = [...scored]
    .filter((x) => x.lexicalScore > 0)
    .sort((a, b) => b.lexicalScore - a.lexicalScore);
  const vecRanked = [...scored]
    .filter((x) => x.semanticScore >= 0.06)
    .sort((a, b) => b.semanticScore - a.semanticScore);

  const ftsRankMap = new Map(ftsRanked.map((x, i) => [x.doc.id, i + 1]));
  const vecRankMap = new Map(vecRanked.map((x, i) => [x.doc.id, i + 1]));

  const fused = [];
  for (const item of scored) {
    const rFts = ftsRankMap.get(item.doc.id);
    const rVec = vecRankMap.get(item.doc.id);
    if (!rFts && !rVec) continue;
    const rrf = (rFts ? 1 / (k + rFts) : 0) + (rVec ? 1 / (k + rVec) : 0);
    if (rrf >= minScore) {
      fused.push({
        ...item.doc,
        rrf_score: Number(rrf.toFixed(5)),
        lexical_score: Number(item.lexicalScore.toFixed(3)),
        semantic_score: Number(item.semanticScore.toFixed(3)),
      });
    }
  }

  fused.sort((a, b) => b.rrf_score - a.rrf_score);
  return {
    results: fused.slice(0, limit),
    latency_ms: Math.max(1, Math.round(performance.now() - started)),
  };
}
