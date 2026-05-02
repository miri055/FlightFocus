// src/App.jsx
import React, { useEffect, useState, useRef, useCallback } from "react";
import {
  Plane,
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Moon,
  ChevronDown,
  Music,
  Wifi,
} from "lucide-react";

/* ==================================================
   DATA
================================================== */

const TIME_FLIGHTS = {
  1: ["Nepal", "Bhutan", "Myanmar"],
  2: ["Bangladesh", "Sri Lanka", "Oman"],
  3: ["Thailand", "Maldives", "Cambodia"],
  4: ["UAE", "Qatar", "Bahrain"],
  5: ["Singapore", "Malaysia", "Vietnam"],
  6: ["Uzbekistan", "Japan", "Australia"],
};

const COUNTRY_META = {
  Nepal: { continent: "Asia", hours: 1 },
  Bhutan: { continent: "Asia", hours: 1 },
  Myanmar: { continent: "Asia", hours: 1 },

  Bangladesh: { continent: "Asia", hours: 2 },
  "Sri Lanka": { continent: "Asia", hours: 2 },
  Oman: { continent: "Asia", hours: 2 },

  Thailand: { continent: "Asia", hours: 3 },
  Maldives: { continent: "Asia", hours: 3 },
  Cambodia: { continent: "Asia", hours: 3 },

  UAE: { continent: "Asia", hours: 4 },
  Qatar: { continent: "Asia", hours: 4 },
  Bahrain: { continent: "Asia", hours: 4 },

  Singapore: { continent: "Asia", hours: 5 },
  Malaysia: { continent: "Asia", hours: 5 },
  Vietnam: { continent: "Asia", hours: 5 },

  Uzbekistan: { continent: "Asia", hours: 6 },
  Japan: { continent: "Asia", hours: 6 },
  Australia: { continent: "Oceania", hours: 6 },
};

const COUNTRIES = Object.keys(COUNTRY_META).map((name) => ({
  name,
  ...COUNTRY_META[name],
}));

const AUDIO_TRACKS = [
  {
    name: "Baejin-cafe",
    label: "Glow up",
    url: "/baejin.mp3",
  },
  {
    name: "Lofi",
    label: "Cute focus",
    url: "/lofi.mp3",
  },
  {
    name: "Rain & Thunder",
    label: "Storm ambience",
    url: "https://cdn.pixabay.com/audio/2022/03/10/audio_2e3ea81634.mp3",
  },
  {
    name: "Cabin White Noise",
    label: "Airplane hum",
    url: "https://cdn.pixabay.com/audio/2022/03/15/audio_942e02bfee.mp3",
  },
];

/* ==================================================
   HELPERS
================================================== */

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const se = s % 60;

  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(se).padStart(2, "0")}`;
  }

  return `${m}:${String(se).padStart(2, "0")}`;
}

function pickByTime(hours) {
  const list = TIME_FLIGHTS[hours] || TIME_FLIGHTS[4];
  const picked = list[Math.floor(Math.random() * list.length)];
  return { name: picked, ...COUNTRY_META[picked] };
}

/* ==================================================
   AUDIO PLAYER
================================================== */

function useAudioPlayer() {
  const audioRef = useRef(null);
  const [currentTrack, setCurrentTrack] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolumeState] = useState(0.4);

  useEffect(() => {
    const audio = new Audio();
    audio.loop = true;
    audio.volume = 0.4;
    audioRef.current = audio;

    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);

    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);

    return () => {
      audio.pause();
      audio.src = "";
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
    };
  }, []);

  const playTrack = useCallback(
    (index) => {
      const audio = audioRef.current;
      if (!audio) return;

      if (currentTrack === index) {
        if (audio.paused) {
          audio.play().catch(() => {});
        } else {
          audio.pause();
        }
        return;
      }

      audio.pause();
      audio.src = AUDIO_TRACKS[index].url;
      audio.load();
      audio.play().catch(() => {});
      setCurrentTrack(index);
    },
    [currentTrack]
  );

  const stopAll = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;

    audio.pause();
    audio.src = "";
    setCurrentTrack(-1);
    setIsPlaying(false);
  }, []);

  const changeVolume = useCallback((v) => {
    setVolumeState(v);
    if (audioRef.current) audioRef.current.volume = v;
  }, []);

  return { currentTrack, isPlaying, volume, playTrack, stopAll, changeVolume };
}

/* ==================================================
   APP
================================================== */

export default function App() {
  const [mode, setMode] = useState("country");
  const [preferredHours, setPreferredHours] = useState(4);

  const [destination, setDestination] = useState({
    name: "UAE",
    ...COUNTRY_META["UAE"],
  });

  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  const [shortBreak, setShortBreak] = useState(15);
  const [longBreak, setLongBreak] = useState(30);

  // idle | focus | break | ready | done
  const [phase, setPhase] = useState("idle");
  const [breakType, setBreakType] = useState("short");
  const [sessionCount, setSessionCount] = useState(0);
  const [completedFocusSeconds, setCompletedFocusSeconds] = useState(0);

  const [totalFocusSeconds, setTotalFocusSeconds] = useState(
    destination.hours * 3600
  );

  const [isEditingDuration, setIsEditingDuration] = useState(false);
  const [durationDraft, setDurationDraft] = useState({
    hours: destination.hours,
    minutes: 0,
  });

  const timerRef = useRef(null);
  const startAtRef = useRef(0);
  const bellRef = useRef(null);

  const {
    currentTrack,
    isPlaying,
    volume,
    playTrack,
    stopAll,
    changeVolume,
  } = useAudioPlayer();

  useEffect(() => {
    bellRef.current = new Audio("/notification.mp3");
  }, []);

  const playBell = useCallback(() => {
    if (!bellRef.current) return;
    bellRef.current.currentTime = 0;
    bellRef.current.play().catch(() => {});
  }, []);

  const totalSessions = Math.max(1, Math.ceil(totalFocusSeconds / 3600));

  const focusChunkSeconds =
    phase === "focus"
      ? Math.max(1, Math.min(3600, totalFocusSeconds - completedFocusSeconds))
      : 0;

  const breakSeconds = (breakType === "long" ? longBreak : shortBreak) * 60;

  const activeSeconds = phase === "break" ? breakSeconds : focusChunkSeconds;
  const hasActiveTimer = phase === "focus" || phase === "break";

  const currentFocusElapsed = phase === "focus" ? elapsed : 0;
  const totalElapsedFocus = completedFocusSeconds + currentFocusElapsed;

  const remaining = Math.max(0, totalFocusSeconds - totalElapsedFocus);

  const progress =
    totalFocusSeconds > 0
      ? Math.min(totalElapsedFocus / totalFocusSeconds, 1)
      : 0;

  const activeTrackName =
    currentTrack >= 0 ? AUDIO_TRACKS[currentTrack].name : "No Audio";

  useEffect(() => {
    if (!running || !hasActiveTimer) return;

    startAtRef.current = Date.now() - elapsed * 1000;

    timerRef.current = setInterval(() => {
      const next = Math.floor((Date.now() - startAtRef.current) / 1000);

      if (next >= activeSeconds) {
        clearInterval(timerRef.current);
        setElapsed(activeSeconds);
        playBell();

        if (phase === "focus") {
          const nextSession = sessionCount + 1;
          const nextCompleted = completedFocusSeconds + activeSeconds;

          setSessionCount(nextSession);
          setCompletedFocusSeconds(
            Math.min(nextCompleted, totalFocusSeconds)
          );

          if (nextCompleted >= totalFocusSeconds) {
            setPhase("done");
            setRunning(false);
            setElapsed(0);
            return;
          }

          setBreakType(nextSession % 4 === 0 ? "long" : "short");
          setPhase("break");
          setElapsed(0);
          setRunning(true);
          return;
        }

        if (phase === "break") {
          setElapsed(0);
          setRunning(false);
          setPhase("ready");
        }

        return;
      }

      setElapsed(next);
    }, 1000);

    return () => clearInterval(timerRef.current);
  }, [
    running,
    hasActiveTimer,
    activeSeconds,
    phase,
    sessionCount,
    completedFocusSeconds,
    totalFocusSeconds,
    playBell,
    elapsed,
  ]);

  function clearProgressState() {
    setRunning(false);
    setElapsed(0);
    setSessionCount(0);
    setCompletedFocusSeconds(0);
    setBreakType("short");
    setPhase("idle");
    setIsEditingDuration(false);
  }

  function openDurationEditor() {
    if (running) return;

    const hours = Math.floor(totalFocusSeconds / 3600);
    const minutes = Math.floor((totalFocusSeconds % 3600) / 60);
    setDurationDraft({ hours, minutes });
    setIsEditingDuration(true);
  }

  function saveDurationDraft() {
    const hours = clamp(Number(durationDraft.hours) || 0, 0, 99);
    const minutes = clamp(Number(durationDraft.minutes) || 0, 0, 59);

    const total = Math.max(60, hours * 3600 + minutes * 60);
    setTotalFocusSeconds(total);
    setIsEditingDuration(false);
    clearProgressState();
  }

  function applyDestination(name) {
    const meta = COUNTRY_META[name];
    if (!meta) return;

    setDestination({ name, ...meta });
    setPreferredHours(meta.hours);
    setTotalFocusSeconds(meta.hours * 3600);
    setDurationDraft({ hours: meta.hours, minutes: 0 });
    clearProgressState();
  }

  function applyByTime(hours) {
    setPreferredHours(hours);
    const next = pickByTime(hours);
    setDestination(next);
    setTotalFocusSeconds(hours * 3600);
    setDurationDraft({ hours, minutes: 0 });
    clearProgressState();
  }

  function randomDestination() {
    if (mode === "country") {
      const next = COUNTRIES[Math.floor(Math.random() * COUNTRIES.length)];
      applyDestination(next.name);
    } else {
      const hours = Math.ceil(Math.random() * 6);
      applyByTime(hours);
    }
  }

  function startFlight() {
    if (isEditingDuration) {
      saveDurationDraft();
      setTimeout(() => {
        setPhase("focus");
        setRunning(true);
      }, 0);
      return;
    }

    if (phase === "done") {
      setSessionCount(0);
      setCompletedFocusSeconds(0);
      setElapsed(0);
      setBreakType("short");
    }

    setElapsed(0);
    setPhase("focus");
    setRunning(true);
  }

  function pauseResume() {
    if (phase === "idle" || phase === "ready" || phase === "done") return;
    setRunning((v) => !v);
  }

  function resetFlight() {
    clearProgressState();
  }

  const statusText =
    phase === "done"
      ? "Trip completed ✈️"
      : phase === "ready"
      ? "Are you ready to start?"
      : running
      ? phase === "break"
        ? `${breakType} break in progress`
        : "Focus session in progress"
      : "Ready to start";

  return (
    <div className="app-page">
      <div className="shell">
        <header className="topbar">
          <div className="brand">
            <div className="brand-icon">
              <Plane size={20} />
            </div>
            <div>
              <div className="brand-mini">flight focus</div>
              <h1>Flight Focus</h1>
            </div>
          </div>

          <div className="top-actions">
            <button className="icon-btn">
              <Wifi size={16} />
            </button>

            <button className="icon-btn" onClick={stopAll} title="Stop audio">
              {isPlaying ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>

            <button className="icon-btn">
              <Moon size={16} />
            </button>
          </div>
        </header>

        <div className="layout">
          <aside className="left-col">
            <Card title="YOUR FLIGHT">
              <Row label="From" value="India" />
              <Row label="To" value={destination.name} />
            </Card>

            <Card title="FLIGHT INFO">
              <Row label="Total Focus" value={formatTime(totalFocusSeconds)} />
              <Row label="Sessions" value={`${sessionCount}/${totalSessions}`} />
              <Row label="Break Rule" value={`S ${shortBreak}m / L ${longBreak}m`} />
            </Card>

            <Card title="CHOOSE DESTINATION">
              <div className="toggle">
                <button
                  className={mode === "country" ? "active" : ""}
                  onClick={() => setMode("country")}
                >
                  Country
                </button>

                <button
                  className={mode === "time" ? "active" : ""}
                  onClick={() => setMode("time")}
                >
                  Time
                </button>
              </div>

              {mode === "country" ? (
                <div className="select-wrap">
                  <select
                    className="input select-input"
                    value={destination.name}
                    onChange={(e) => applyDestination(e.target.value)}
                  >
                    {COUNTRIES.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={16} className="chev" />
                </div>
              ) : (
                <>
                  <input
                    type="range"
                    min="1"
                    max="6"
                    value={preferredHours}
                    onChange={(e) => applyByTime(Number(e.target.value))}
                    className="range"
                  />
                  <p className="muted">
                    Selected: {preferredHours}h — {destination.name}
                  </p>
                </>
              )}

              <button className="primary-btn" onClick={randomDestination}>
                Pick Random Destination
              </button>
            </Card>

            <Card title="AMBIENT AUDIO">
              <div className="audio-list">
                {AUDIO_TRACKS.map((track, i) => {
                  const isActive = currentTrack === i;
                  const isThisPlaying = isActive && isPlaying;

                  return (
                    <div key={i} className={`audio-track${isActive ? " playing" : ""}`}>
                      <button
                        className="audio-play-btn"
                        onClick={() => playTrack(i)}
                        title={isThisPlaying ? "Pause" : "Play"}
                      >
                        {isThisPlaying ? <Pause size={13} /> : <Play size={13} />}
                      </button>

                      <div className="audio-info">
                        <span className="audio-name">{track.name}</span>
                        <span className="audio-label">{track.label}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="vol-row">
                <VolumeX size={13} />
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={volume}
                  onChange={(e) => changeVolume(Number(e.target.value))}
                  className="range"
                />
                <Volume2 size={13} />
              </div>
            </Card>
          </aside>

          <main className="center-col">
            <section className="map-card">
              <div className="map-top">
                <div className="floating-box">
                  <span>{phase === "break" ? "Break Time" : "Time to Destination"}</span>
                  <strong>{formatTime(remaining)}</strong>
                </div>

                <div className="floating-box ambient-top">
                  <Music size={15} />
                  <div>
                    <strong>{activeTrackName}</strong>
                    <span>Ambient</span>
                  </div>
                </div>

                <div className="route-box">
                  <span>ROUTE</span>
                  <strong>India → {destination.name}</strong>
                  <small>{destination.continent}</small>
                </div>
              </div>

              <div className="simple-route">
                <span>India</span>
                <span>{destination.name}</span>
              </div>

              <div className="progress-box-outer">
                <div className="progress-row">
                  <span>Progress</span>
                  <span>{Math.round(progress * 100)}%</span>
                </div>

                <div className="track big-track">
                  <div className="fill" style={{ width: `${progress * 100}%` }} />
                </div>
              </div>
            </section>

            <section className="cockpit-card">
              <div className="card-title">COCKPIT VIEW</div>

              <video
                className="cockpit-video"
                src="/cockpit.mp4"
                autoPlay
                muted
                loop
                playsInline
              />
            </section>
          </main>

          <aside className="right-col">
            <Card title="STATUS">
              <Row label="Destination" value={destination.name} />
              <Row label="Continent" value={destination.continent} />
              <Row label="Sessions Left" value={totalSessions - sessionCount} />
              <Row label="Mode" value={mode} />
            </Card>

            <Card title="SESSION CONTROL">
              <div className="duration-panel">
                <p className="mini-label">Tap total time to edit</p>

                {!isEditingDuration ? (
                  <button
                    className="duration-display"
                    onClick={openDurationEditor}
                    disabled={running}
                    title={running ? "Pause or reset first" : "Edit total time"}
                  >
                    {formatTime(totalFocusSeconds)}
                  </button>
                ) : (
                  <div className="duration-editor">
                    <input
                      type="number"
                      min="0"
                      max="99"
                      className="input duration-input"
                      value={durationDraft.hours}
                      onChange={(e) =>
                        setDurationDraft((prev) => ({
                          ...prev,
                          hours: e.target.value,
                        }))
                      }
                    />
                    <span>h</span>
                    <input
                      type="number"
                      min="0"
                      max="59"
                      className="input duration-input"
                      value={durationDraft.minutes}
                      onChange={(e) =>
                        setDurationDraft((prev) => ({
                          ...prev,
                          minutes: e.target.value,
                        }))
                      }
                    />
                    <span>m</span>
                    <button className="duration-save" onClick={saveDurationDraft}>
                      Save
                    </button>
                  </div>
                )}
              </div>

              <InputField
                label="Short Break (min)"
                value={shortBreak}
                onChange={setShortBreak}
              />

              <InputField
                label="Long Break (min)"
                value={longBreak}
                onChange={setLongBreak}
              />

              <div className="actions">
                <button className="primary-btn" onClick={startFlight}>
                  <Play size={16} />
                </button>

                <button className="ghost-btn" onClick={pauseResume}>
                  {running ? <Pause size={16} /> : <Play size={16} />}
                </button>

                <button className="ghost-btn" onClick={resetFlight}>
                  <RotateCcw size={16} />
                </button>
              </div>

              <div className="side-timer">
                <strong>{formatTime(remaining)}</strong>
                <span>{statusText}</span>
              </div>
            </Card>
          </aside>
        </div>
      </div>
    </div>
  );
}

/* ================================================== */

function Card({ title, children }) {
  return (
    <section className="card">
      <div className="card-title">{title}</div>
      {children}
    </section>
  );
}

function Row({ label, value }) {
  return (
    <div className="row">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function InputField({ label, value, onChange }) {
  return (
    <div>
      <p className="mini-label">{label}</p>
      <input
        type="number"
        className="input"
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}