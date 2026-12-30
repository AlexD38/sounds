import { formatPlayerLabel } from '../../utils/formatPlayerLabel';
import { getSoundGroup } from '../../ref/soundGroups';

export const PlayerTitle = ({ title, isPlaying }) => {
  let iconLabel = 'question';
  let iconModifier = '';
  const group = getSoundGroup(title);
  if (group) {
    iconLabel = group.icon;
  } else if (title === 'fire') {
    iconLabel = 'fire';
  } else if (title === 'village') {
    iconLabel = 'house';
  } else if (title === 'thunder') {
    iconLabel = 'cloud-bolt';
  } else if (title === 'train') {
    iconLabel = 'train';
  } else if (title === 'night') {
    iconLabel = 'moon';
  } else if (title === 'scary') {
    iconLabel = 'ghost';
  } else if (title === 'chatter') {
    iconLabel = 'comments';
  } else if (title === 'music') {
    iconLabel = 'music';
  } else if (title === 'book') {
    iconLabel = 'book-open';
  } else if (title === 'writing') {
    iconLabel = 'feather-pointed';
  } else if (title === 'whiteNoise') {
    iconLabel = 'wave-square';
  } else if (title === 'bowl') {
    iconLabel = 'bell';
  } else if (title === 'bambooChime') {
    // Barres de longueurs différentes, retournées : des tubes suspendus.
    iconLabel = 'chart-simple';
    iconModifier = ' fa-flip-vertical';
  } else if (title === 'synthCrickets') {
    // Pas de grillon dans Font Awesome : le criquet est le plus proche.
    iconLabel = 'locust';
  } else if (title === 'cat') {
    iconLabel = 'cat';
  } else if (title === 'home') {
    iconLabel = 'house-chimney';
  } else if (title === 'city') {
    iconLabel = 'city';
  } else if (title === 'market') {
    iconLabel = 'store';
  } else {
    return (
      <span className="player-card__icon player-card__icon--text">
        {formatPlayerLabel(title).charAt(0)}
      </span>
    );
  }

  const iconClassName = `fa-solid fa-${iconLabel}${iconModifier} player-card__icon${
    isPlaying ? ' player-card__icon--active' : ''
  }`;

  return <i className={iconClassName} aria-hidden="true" />;
};
