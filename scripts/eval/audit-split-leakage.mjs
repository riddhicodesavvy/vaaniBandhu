import fs from 'node:fs';
import crypto from 'node:crypto';

const lines = fs.readFileSync('generalization_dataset.jsonl', 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const seenByTurn = new Map();
let crossSplitDuplicates = 0;

for (const row of lines) {
  const sig = `${row.role}::${row.turns.join(' || ').toLowerCase().trim()}`;
  const prev = seenByTurn.get(sig);
  if (prev && prev !== row.split) crossSplitDuplicates++;
  else if (!prev) seenByTurn.set(sig, row.split);
}

// Create a leakage-free grouped partition by (category, turn-template-signature)
const groups = new Map();
for (const row of lines) {
  const normalized = row.turns.join(' || ').replace(/\b\d+(?:\.\d+)?\b/g, '<NUM>').replace(/CF-\d+/g, '<CODE>');
  const gk = `${row.category}::${crypto.createHash('sha1').update(normalized).digest('hex').slice(0, 8)}`;
  if (!groups.has(gk)) groups.set(gk, []);
  groups.get(gk).push(row.id);
}

const groupKeys = [...groups.keys()];
const grouped = { dev: [], val: [], heldout: [] };
groupKeys.forEach((gk, idx) => {
  const bucket = idx % 10 < 4 ? 'dev' : idx % 10 < 7 ? 'val' : 'heldout';
  grouped[bucket].push(...groups.get(gk));
});

fs.mkdirSync('artifacts/eval', { recursive: true });
fs.writeFileSync(
  'artifacts/eval/grouped_splits.json',
  JSON.stringify(
    {
      originalRows: lines.length,
      crossSplitExactTurnDuplicatesInOriginal: crossSplitDuplicates,
      uniqueTemplateGroups: groupKeys.length,
      groupedCounts: { dev: grouped.dev.length, val: grouped.val.length, heldout: grouped.heldout.length },
      grouped,
    },
    null,
    2,
  ),
);

console.log(`ORIGINAL_ROWS=${lines.length} CROSS_SPLIT_DUPES=${crossSplitDuplicates} TEMPLATE_GROUPS=${groupKeys.length} GROUPED=dev:${grouped.dev.length},val:${grouped.val.length},heldout:${grouped.heldout.length}`);
