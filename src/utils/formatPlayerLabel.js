import { variantLabel } from '../ref/soundGroups';

export const formatPlayerLabel = title => {
  const variant = variantLabel(title);
  if (variant) return variant;
  const labels = {
    whiteNoise: 'White Noise',
    bambooChime: 'Bamboo',
  };
  if (labels[title]) return labels[title];
  return title
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, s => s.toUpperCase())
    .trim();
};
