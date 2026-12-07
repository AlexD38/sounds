/** Player volumes go from 0 to 2: shown as 0–100 %. */
export const volumePercent = volume => Math.round((volume / 2) * 100);
