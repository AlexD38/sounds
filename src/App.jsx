import { useEffect, useState } from 'react';
import './App.css';
import Player from './components/Player/Player';
import { Notification } from './components/notification/notification';
import { ActiveMixDock } from './components/ActiveMixDock/ActiveMixDock';
import { ThemePicker } from './components/ThemePicker/ThemePicker';
import { BottomBar } from './components/BottomBar/BottomBar';
import { SharedMixPrompt } from './components/SharedMixPrompt/SharedMixPrompt';
import { MoodStrip } from './components/MoodStrip/MoodStrip';
import { ResumeBanner } from './components/ResumeBanner/ResumeBanner';
import { config, SOUND_CATEGORIES } from './ref/random.config';

const SECTIONS = SOUND_CATEGORIES.map(category => ({
  ...category,
  sounds: config.filter(sound => sound.category === category.id),
})).filter(section => section.sounds.length > 0);

function useInstallPrompt() {
  const [event, setEvent] = useState(null);
  useEffect(() => {
    const onPrompt = e => {
      e.preventDefault();
      setEvent(e);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);
  const install = () => {
    if (!event) return;
    event.prompt();
    event.userChoice.finally(() => setEvent(null));
  };
  return [event, install];
}

function useHeaderFade() {
  const [opacity, setOpacity] = useState(1);
  useEffect(() => {
    const FADE_START = 8;
    const FADE_END = 72;
    const update = () => {
      const y = window.scrollY;
      if (y <= FADE_START) setOpacity(1);
      else if (y >= FADE_END) setOpacity(0);
      else setOpacity(1 - (y - FADE_START) / (FADE_END - FADE_START));
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  return opacity;
}

function App() {
  const [titleShort, setTitleShort] = useState(false);
  const headerOpacity = useHeaderFade();
  const [installPromptEvent, install] = useInstallPrompt();

  useEffect(() => {
    const timer = setTimeout(() => setTitleShort(true), 3000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="app">
      <header
        className="app-header"
        style={{
          opacity: headerOpacity,
          pointerEvents: headerOpacity < 0.05 ? 'none' : 'auto',
        }}
      >
        <h1 className={`app-header__brand${titleShort ? ' app-header__brand--short' : ''}`}>
          <span className="visually-hidden">Ambient Architect</span>
          {titleShort ? (
            <span aria-hidden="true">
              <span className="app-header__mark">A</span>
              <i className="fa-solid fa-compass-drafting app-header__compass" />
              <span className="app-header__mark">A</span>
            </span>
          ) : (
            <span aria-hidden="true">
              <span className="app-header__word">Ambient</span>
              <i className="fa-solid fa-compass-drafting app-header__compass" />
              <span className="app-header__word">Architect</span>
            </span>
          )}
        </h1>
      </header>

      <ThemePicker />
      <MoodStrip />
      <ResumeBanner />

      <main className="sound-library" aria-label="Sound library">
        {SECTIONS.map(section => (
          <section
            key={section.id}
            className="sound-section"
            aria-labelledby={`section-${section.id}`}
          >
            <h2 id={`section-${section.id}`} className="sound-section__title">
              <i className={`fa-solid fa-${section.icon}`} aria-hidden="true" />
              {section.label}
            </h2>
            <div className="sound-grid">
              {section.sounds.map(sound => (
                <Player key={sound.title} sound={sound} />
              ))}
            </div>
          </section>
        ))}
      </main>

      <ActiveMixDock />
      <BottomBar installPromptEvent={installPromptEvent} onInstallClick={install} />
      <SharedMixPrompt />
      <Notification />
    </div>
  );
}

export default App;
