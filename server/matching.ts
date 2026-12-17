export interface MatchableItem {
  item_id: string;
  user_id: string;
  item_name: string;
  category: string;
  description: string;
  item_type: 'Lost' | 'Found';
  date: string;
  location: string;
  image_url: string;
  identifying_features: string;
  status: 'Available' | 'Claim Pending' | 'Approved' | 'Returned';
  created_at: string;
  reporter_name?: string;
}

export interface SmartMatchResult<T extends MatchableItem = MatchableItem> {
  item: T;
  score: number;
  reasons: string[];
}

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'of', 'in', 'on', 'at', 'to', 'for', 'with',
  'by', 'from', 'is', 'was', 'are', 'were', 'it', 'its', 'my', 'near', 'next',
  'inside', 'outside', 'around', 'left', 'found', 'lost', 'item', 'color',
  'small', 'large', 'one', 'two', 'this', 'that', 'some', 'very',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

function jaccardSimilarity(tokensA: string[], tokensB: string[]): number {
  if (tokensA.length === 0 || tokensB.length === 0) return 0;
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let intersection = 0;

  for (const token of setA) {
    if (setB.has(token)) {
      intersection++;
    } else {
      // Partial stem/prefix overlap for words >= 4 chars (e.g. headphon vs headphones)
      for (const other of setB) {
        if (
          token.length >= 4 &&
          other.length >= 4 &&
          (token.includes(other) || other.includes(token))
        ) {
          intersection += 0.7;
          break;
        }
      }
    }
  }

  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 0 : Math.min(1, intersection / union);
}

export function computeItemSimilarity(
  source: MatchableItem,
  candidate: MatchableItem
): { score: number; reasons: string[] } {
  if (source.item_id === candidate.item_id) return { score: 0, reasons: [] };
  if (source.item_type === candidate.item_type) return { score: 0, reasons: [] };

  const reasons: string[] = [];
  let score = 0;

  // 1. Item Name similarity (35 points)
  const nameTokensA = tokenize(source.item_name);
  const nameTokensB = tokenize(candidate.item_name);
  const nameSim = jaccardSimilarity(nameTokensA, nameTokensB);
  const namePoints = Math.round(nameSim * 35);
  score += namePoints;
  if (nameSim >= 0.35) {
    reasons.push('Similar item name');
  }

  // 2. Category match (20 points)
  if (source.category.toLowerCase() === candidate.category.toLowerCase()) {
    score += 20;
    reasons.push(`Same category (${source.category})`);
  }

  // 3. Description & Identifying Features keywords (25 points)
  const descTokensA = tokenize(
    `${source.item_name} ${source.description} ${source.identifying_features}`
  );
  const descTokensB = tokenize(
    `${candidate.item_name} ${candidate.description} ${candidate.identifying_features}`
  );
  const descSim = jaccardSimilarity(descTokensA, descTokensB);
  const descPoints = Math.round(descSim * 25);
  score += descPoints;
  if (descSim >= 0.2) {
    reasons.push('Matching description keywords');
  }

  // 4. Location similarity (12 points)
  const locTokensA = tokenize(source.location);
  const locTokensB = tokenize(candidate.location);
  const locSim = jaccardSimilarity(locTokensA, locTokensB);
  const locPoints = Math.round(locSim * 12);
  score += locPoints;
  if (locSim >= 0.3) {
    reasons.push('Nearby location');
  }

  // 5. Date proximity (8 points)
  const timeA = Date.parse(source.date);
  const timeB = Date.parse(candidate.date);
  if (!Number.isNaN(timeA) && !Number.isNaN(timeB)) {
    const diffDays = Math.abs(timeA - timeB) / 86400000;
    if (diffDays <= 14) {
      const datePoints = Math.round(((14 - diffDays) / 14) * 8);
      score += datePoints;
      if (diffDays <= 3) {
        reasons.push(diffDays === 0 ? 'Reported on same date' : `Reported within ${Math.round(diffDays)} days`);
      }
    }
  }

  return {
    score: Math.min(99, Math.max(0, score)),
    reasons,
  };
}

export function findMatchesForItem<T extends MatchableItem>(
  source: T,
  candidates: T[],
  minScore = 30
): SmartMatchResult<T>[] {
  const results: SmartMatchResult<T>[] = [];
  for (const candidate of candidates) {
    if (candidate.status === 'Returned') continue;
    if (candidate.item_type === source.item_type) continue;
    const { score, reasons } = computeItemSimilarity(source, candidate);
    if (score >= minScore) {
      results.push({ item: candidate, score, reasons });
    }
  }
  return results.sort((a, b) => b.score - a.score);
}
