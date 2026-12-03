import { useContext } from 'react';
import { Context } from '../../context/context';
import { loadMoodPreset, moodPresets } from '../../ref/mood.presets';
import { resumeSharedAudioContext } from '../../utils/masterBus';
import { getMoodOfTheDay } from '../../utils/moodOfDay';
import './styles.css';

/** One-tap moods at the top of the page (the full list lives in Scenes). */
export function MoodStrip() {
  const { loadMix, activeMix, openScenesSheet } = useContext(Context);
  const moodOfDay = getMoodOfTheDay();
  const ordered = moodOfDay
    ? [moodOfDay, ...moodPresets.filter(m => m.id !== moodOfDay.id)]
    : moodPresets;

  return (
    <nav className="mood-strip" aria-label="Quick moods">
      <div className="mood-strip__scroller">
        {ordered.map(mood => {
          const active = activeMix?.type === 'mood' && activeMix.id === mood.id;
          return (
            <button
              key={mood.id}
              type="button"
              className={`mood-strip__chip${active ? ' mood-strip__chip--active' : ''}`}
              aria-pressed={active}
              title={mood.description}
              onClick={async () => {
                await resumeSharedAudioContext();
                loadMoodPreset(mood, loadMix);
              }}
            >
              <i className={`fa-solid fa-${mood.icon}`} aria-hidden="true" />
              {mood.label}
              {mood.id === moodOfDay?.id && (
                <span className="mood-strip__badge" aria-label="mood of the day">
                  today
                </span>
              )}
            </button>
          );
        })}
        <button
          type="button"
          className="mood-strip__chip mood-strip__chip--more"
          onClick={() => openScenesSheet('moods')}
        >
          <i className="fa-solid fa-ellipsis" aria-hidden="true" />
          More
        </button>
      </div>
    </nav>
  );
}
