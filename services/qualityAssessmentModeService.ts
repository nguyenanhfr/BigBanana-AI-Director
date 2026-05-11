import type { Shot } from '../types.ts';

export const shouldAssessShotAsStoryboardGrid = (shot: Shot): boolean => {
  if (shot.videoInputMode === 'storyboard-grid') return true;
  if (shot.videoInputMode === 'keyframes') return false;

  const grid = shot.nineGrid;
  return Boolean(
    grid &&
    (
      grid.status !== 'pending' ||
      !!grid.imageUrl ||
      (grid.panels?.length || 0) > 0
    )
  );
};
