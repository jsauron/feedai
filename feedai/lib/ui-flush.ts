/** Laisse React peindre le loader avant un traitement lourd (post-sélecteur galerie). */
export function flushUiFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    });
  });
}
