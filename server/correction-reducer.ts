import {correctionPatchSchema,type CorrectionPatch} from './canonical-plan.ts';

/**
 * Applies ordered field-level corrections to a mutable slot bag.
 * Last correction for a given field wins; unrelated confirmed fields remain intact.
 */
export function applyCorrections<T extends Record<string, unknown>>(
  base: T,
  corrections: CorrectionPatch[],
): { slots: T; changedFields: string[] } {
  const next = { ...base } as Record<string, unknown>;
  const changed = new Set<string>();
  const ordered = corrections.map(patch=>correctionPatchSchema.parse(patch)).sort((a, b) => a.sequence - b.sequence);
  for (const patch of ordered) {
    if (patch.mode === 'remove') {
      if (patch.field in next) {
        delete next[patch.field];
        changed.add(patch.field);
      }
      continue;
    }
    if (patch.newValue !== undefined) {
      next[patch.field] = patch.newValue;
      changed.add(patch.field);
    }
  }
  return { slots: next as T, changedFields: [...changed] };
}

export interface DirectoryWorker {
  user_id: string;
  display_name: string;
  trade: string;
  worker_code?: string;
  site_id?: string;
  site_name?: string;
  available?: boolean;
}

/**
 * Resolves plural/group references against authorized directory name tokens
 * into all matching authorized worker profiles without dropping candidates.
 */
export function resolvePluralWorkers(ref: string, workers: DirectoryWorker[]): DirectoryWorker[] {
  const words=(value:string)=>value.normalize('NFKC').toLocaleLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu,' ').split(/\s+/).filter(Boolean);
  const tokens = words(ref).filter(t=>!['the','two','both','either','all','workers','guys'].includes(t));
  if (!tokens.length) return [];
  const seen = new Map<string, DirectoryWorker>();
  for (const w of workers) {
    const nameTokens = words(w.display_name);
    const matched = tokens.some((tok) =>
      nameTokens.some((nt) => nt === tok || (tok.endsWith('s') && tok.slice(0, -1) === nt)),
    );
    if (matched) seen.set(w.user_id, w);
  }
  return [...seen.values()];
}
