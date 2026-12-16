import { useCallback, useContext, useEffect, useState } from 'react';
import './App.css';
import Player from './components/Player/Player';
import { Notification } from './components/notification/notification';
import { ActiveMixDock } from './components/ActiveMixDock/ActiveMixDock';
import { NowPlayingStrip } from './components/NowPlayingStrip/NowPlayingStrip';
import { ThemePicker } from './components/ThemePicker/ThemePicker';
import { BottomBar } from './components/BottomBar/BottomBar';
import { LaunchPrompt, SharedMixPrompt } from './components/SharedMixPrompt/SharedMixPrompt';
import { ResumeBanner } from './components/ResumeBanner/ResumeBanner';
import { ZenButton, ZenMode } from './components/ZenMode/ZenMode';
import { useAutoZen } from './components/ZenMode/useAutoZen';
import { Timer } from './components/timer/Timer';
import { config } from './ref/random.config';
import { Context } from './context/context';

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
  const [zen, setZen] = useState(false);
  const enterZen = useCallback(() => setZen(true), []);
  const exitZen = useCallback(() => setZen(false), []);
  // Paused (lock screen, phone call…) or blocked: show the "tap to resume"
  // banner instead of Zen, which would hide it.
  const { isPaused, needsGesture } = useContext(Context);
  const silenced = isPaused || needsGesture;
  useAutoZen(!zen && !silenced, enterZen);
  useEffect(() => {
    if (silenced) setZen(false);
  }, [silenced]);

  useEffect(() => {
    document.documentElement.classList.toggle('is-zen', zen);
  }, [zen]);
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
        style={{ '--brand-opacity': headerOpacity }}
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
        <div className="top-actions">
          <Timer />
          <ZenButton onEnter={enterZen} />
          <ThemePicker />
        </div>
      </header>

      <ResumeBanner />

      <NowPlayingStrip />

      <main className="sound-grid" aria-label="Sound library">
        {config.map(sound => (
          <Player key={sound.title} sound={sound} />
        ))}
      </main>

      <ActiveMixDock />
      <BottomBar installPromptEvent={installPromptEvent} onInstallClick={install} />
      <SharedMixPrompt />
      <LaunchPrompt />
      <Notification />
      {zen && <ZenMode onExit={exitZen} />}
    </div>
  );
}

export default App;
