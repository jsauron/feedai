import type { FeedPhoto, FeedVariant } from '@/stores/feedStore';
import type { ImportedPhoto } from '@/stores/photoStore';

const API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://localhost:8000';
const BATCH_SIZE = 5;

export type AnalyzeResponse = {
  photos: FeedPhoto[];
};

export type GenerateFeedResponse = {
  variants: { id: string; photo_ids: string[] }[];
};

export type PipelineProgress = {
  step: number;
  label: string;
};

const STEPS: PipelineProgress[] = [
  { step: 0, label: 'Analyse de tes photos…' },
  { step: 1, label: 'Détection des meilleures…' },
  { step: 2, label: 'Application du style…' },
  { step: 3, label: 'Génération du feed…' },
];

export function getPipelineSteps(): PipelineProgress[] {
  return STEPS;
}

async function uploadBatch(
  photos: ImportedPhoto[],
  styleId: string,
  artisticDirection: string,
): Promise<FeedPhoto[]> {
  const form = new FormData();
  form.append('photo_ids', JSON.stringify(photos.map((p) => p.id)));
  photos.forEach((p, i) => {
    form.append('photos', {
      uri: p.uri,
      name: `photo-${i}.jpg`,
      type: 'image/jpeg',
    } as unknown as Blob);
  });
  form.append('style_id', styleId);
  if (artisticDirection) form.append('artistic_direction', artisticDirection);

  const res = await fetch(`${API_BASE}/api/analyze`, {
    method: 'POST',
    body: form,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Analyse échouée (${res.status})`);
  }

  const data = (await res.json()) as AnalyzeResponse;
  const byId = new Map(photos.map((p) => [p.id, p]));
  return data.photos.map((p) => {
    const local = byId.get(p.id);
    return {
      ...p,
      uri: local?.uri ?? p.uri,
      width: local?.width ?? p.width,
      height: local?.height ?? p.height,
    };
  });
}

export async function analyzePhotos(
  photos: ImportedPhoto[],
  styleId: string,
  artisticDirection: string,
  onStep?: (step: number) => void,
): Promise<FeedPhoto[]> {
  onStep?.(0);
  const results: FeedPhoto[] = [];

  for (let i = 0; i < photos.length; i += BATCH_SIZE) {
    const batch = photos.slice(i, i + BATCH_SIZE);
    const analyzed = await uploadBatch(batch, styleId, artisticDirection);
    results.push(...analyzed);
    if (i + BATCH_SIZE < photos.length) onStep?.(0);
  }

  onStep?.(1);
  return results.filter((p) => !p.scores.reject);
}

export async function generateFeedVariants(
  photos: FeedPhoto[],
  styleId: string,
  artisticDirection: string,
  onStep?: (step: number) => void,
): Promise<FeedVariant[]> {
  onStep?.(2);

  const res = await fetch(`${API_BASE}/api/generate-feed`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      style_id: styleId,
      artistic_direction: artisticDirection,
      photos: photos.map((p) => ({ id: p.id, scores: p.scores })),
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Génération échouée (${res.status})`);
  }

  onStep?.(3);
  const data = (await res.json()) as GenerateFeedResponse;
  return data.variants.map((v) => ({ id: v.id, photoIds: v.photo_ids }));
}

export async function runFullPipeline(
  photos: ImportedPhoto[],
  styleId: string,
  artisticDirection: string,
  onStep?: (step: number) => void,
): Promise<{ analyzed: FeedPhoto[]; variants: FeedVariant[] }> {
  const analyzed = await analyzePhotos(photos, styleId, artisticDirection, onStep);
  if (analyzed.length === 0) {
    throw new Error('Aucune photo retenue après analyse. Essaie avec d’autres images.');
  }
  const variants = await generateFeedVariants(analyzed, styleId, artisticDirection, onStep);
  return { analyzed, variants };
}
