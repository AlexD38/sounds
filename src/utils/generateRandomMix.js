import { config, getSoundConfig } from '../ref/random.config';
import { sharesGroup } from '../ref/soundGroups';
import { notify } from '../store/notifications';
import { randomWindParams } from '../ref/windPresets';
import { isWindCreator } from './windCreator';

function pickVolume() {
  return 0.55 + Math.random() * 0.9;
}

function pickFilter(title) {
  // Sons « brillants » (carillons) : ne pas étouffer leurs aigus.
  if (getSoundConfig(title)?.bright) return 5000 + Math.floor(Math.random() * 3000);
  return 700 + Math.floor(Math.random() * 1400);
}

function pickSpeed(supportsSpeed) {
  if (!supportsSpeed) return undefined;
  return 0.75 + Math.random() * 0.5;
}

/**
 * Build and apply a random mix via the context's loadMix.
 */
export function generateRandomMix({ loadMix }) {
  const numberOfPlayersArr = [2, 2, 3, 4];
  const randomSnapTitle = [];
  const selectedPlayers = { players: [] };

  const numberOfPlayersNeeded =
    numberOfPlayersArr[Math.floor(Math.random() * numberOfPlayersArr.length)];

  const availableIndexes = Array.from({ length: config.length }, (_, i) => i);

  for (
    let i = 0;
    i < numberOfPlayersNeeded && availableIndexes.length > 0;
    i++
  ) {
    const randomIdxInAvailable = Math.floor(
      Math.random() * availableIndexes.length
    );
    const playerIndex = availableIndexes.splice(randomIdxInAvailable, 1)[0];
    const targetedPlayer = config[playerIndex];
    // One variant per tile.
    for (let j = availableIndexes.length - 1; j >= 0; j--) {
      if (sharesGroup(config[availableIndexes[j]].title, [targetedPlayer.title])) {
        availableIndexes.splice(j, 1);
      }
    }

    const entry = {
      playerTitle: targetedPlayer.title,
      isPlaying: true,
      volume: pickVolume(),
      filter: isWindCreator(targetedPlayer.title) ? 900 : pickFilter(targetedPlayer.title),
    };

    const speed = pickSpeed(targetedPlayer.speed);
    if (speed != null) entry.speed = speed;

    if (isWindCreator(targetedPlayer.title)) {
      entry.windParams = randomWindParams();
    }

    selectedPlayers.players.push(entry);

    randomSnapTitle.push(
      targetedPlayer.titleSuggestions[
        Math.floor(Math.random() * targetedPlayer.titleSuggestions.length)
      ]
    );
  }

  const adjectives = [];
  let noun = '';

  for (const word of randomSnapTitle) {
    if (word.endsWith('y') || word.endsWith('ing')) {
      adjectives.push(word);
    } else {
      noun = word;
    }
  }

  if (!noun && randomSnapTitle.length > 0) {
    noun = randomSnapTitle[randomSnapTitle.length - 1];
    adjectives.pop();
  }

  const finalTitle = [...adjectives, noun].join(' ');

  loadMix({
    mix: { title: finalTitle, players: selectedPlayers.players },
    activeMix: { type: 'random', label: finalTitle },
  });
  notify('Now playing a random mix', { kind: 'music' });

  return finalTitle;
}
