
import { useEffect, useRef, useState } from "react";

// GitHub Pages base path
const BASE_URL = import.meta.env.BASE_URL;

// First photo frame
const firstFramePhotos = [
  `${BASE_URL}assets/photo1.jpg`,
  `${BASE_URL}assets/memory1.jpg`,
  `${BASE_URL}assets/memory2.jpg`,
  `${BASE_URL}assets/memory3.jpg`,
];

// Second photo frame
const secondFramePhotos = [
  `${BASE_URL}assets/photo2.jpg`,
  `${BASE_URL}assets/memory4.jpg`,
  `${BASE_URL}assets/memory5.jpg`,
  `${BASE_URL}assets/memory6.jpg`,
];

// Audio file
const audioSrc = `${BASE_URL}assets/mysong.mp3`;

function formatTime(seconds) {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  return `${Math.floor(safeSeconds / 60)}:${String(safeSeconds % 60).padStart(2, "0")}`;
}

function PhotoFrame({ photos, alt, caption, variant }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [unavailablePhoto, setUnavailablePhoto] = useState(null);

  const src = photos[activeIndex];
  const unavailable = unavailablePhoto === src;

  useEffect(() => {
    const interval = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % photos.length);
    }, 3000);

    return () => window.clearInterval(interval);
  }, [photos]);

  return (
    <figure className={`photo-frame photo-frame--${variant}`}>
      <div className="photo-window">
        {!unavailable ? (
          <img
            key={src}
            src={src}
            alt={alt}
            onError={() => setUnavailablePhoto(src)}
            className="photo-image"
          />
        ) : (
          <div
            className="photo-placeholder"
            role="img"
            aria-label={`${alt} (photo unavailable)`}
          >
            <span className="placeholder-sun" aria-hidden="true" />
            <span className="placeholder-hill placeholder-hill--back" aria-hidden="true" />
            <span className="placeholder-hill placeholder-hill--front" aria-hidden="true" />
            <span className="placeholder-note">a lovely moment</span>
          </div>
        )}

        <span className="photo-corner" aria-hidden="true">♡</span>
      </div>

      <figcaption>
        {caption} <span className="photo-count">{activeIndex + 1}/{photos.length}</span>
      </figcaption>
    </figure>
  );
}

function Equalizer({ active }) {
  return (
    <span className={`equalizer${active ? " is-active" : ""}`} aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}

function PlayIcon({ playing }) {
  return playing ? (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="control-icon">
      <path d="M8 5.5v13M16 5.5v13" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="control-icon play-icon">
      <path d="m9 6.5 9 5.5-9 5.5z" />
    </svg>
  );
}

export default function App() {
  const audioRef = useRef(null);
  const playRequestRef = useRef(0);

  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(0);
  const [audioError, setAudioError] = useState(false);

  const [status, setStatus] = useState(
    "A little melody, saved just for you."
  );

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return undefined;

    const updateTime = () => setElapsed(Math.max(0, audio.currentTime));

    const onLoadedMetadata = () => {
      setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
      setElapsed(Math.max(0, audio.currentTime));
      setAudioError(false);
    };

    const onEnded = () => {
      setPlaying(false);
      setElapsed(Number.isFinite(audio.duration) ? audio.duration : audio.currentTime);
      setStatus("That little melody is complete. Press play to hear it again.");
    };

    const onError = () => {
      playRequestRef.current += 1;
      setAudioError(true);
      setPlaying(false);
      setLoading(false);
      setStatus("Check mysong.mp3 inside public/assets.");
    };

    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);

    audio.addEventListener("timeupdate", updateTime);
    audio.addEventListener("loadedmetadata", onLoadedMetadata);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);

    return () => {
      audio.removeEventListener("timeupdate", updateTime);
      audio.removeEventListener("loadedmetadata", onLoadedMetadata);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
    };
  }, []);

  const waitForMetadata = (audio) => {
    if (audio.readyState >= HTMLMediaElement.HAVE_METADATA) {
      return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
      let timeout;

      const cleanup = () => {
        audio.removeEventListener("loadedmetadata", onLoaded);
        audio.removeEventListener("error", onFailed);
        window.clearTimeout(timeout);
      };

      const onLoaded = () => {
        cleanup();
        resolve();
      };

      const onFailed = () => {
        cleanup();
        reject(new Error("Audio file unavailable"));
      };

      audio.addEventListener("loadedmetadata", onLoaded, { once: true });
      audio.addEventListener("error", onFailed, { once: true });

      timeout = window.setTimeout(() => {
        cleanup();
        reject(new Error("Audio metadata timed out"));
      }, 8000);
    });
  };

  const togglePlayback = async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (loading) {
      playRequestRef.current += 1;
      setLoading(false);
      setStatus("Song preparation paused.");
      return;
    }

    if (!audio.paused) {
      playRequestRef.current += 1;
      audio.pause();
      setStatus("Paused — your place is saved.");
      return;
    }

    const request = ++playRequestRef.current;

    setLoading(true);
    setStatus("Getting your song ready…");

    try {
      await waitForMetadata(audio);

      if (request !== playRequestRef.current) return;

      if (!Number.isFinite(audio.duration) || audio.duration <= 0) {
        throw new Error("Audio duration unavailable");
      }

      setDuration(audio.duration);

      if (audio.ended || audio.currentTime >= audio.duration) {
        audio.currentTime = 0;
        setElapsed(0);
      }

      await audio.play();

      if (request !== playRequestRef.current) {
        audio.pause();
        return;
      }

      setStatus("A little melody, saved just for you.");

    } catch (error) {
      if (request === playRequestRef.current) {
        setPlaying(false);
        setStatus("Check mysong.mp3 inside public/assets.");
      }
    } finally {
      if (request === playRequestRef.current) {
        setLoading(false);
      }
    }
  };

  const seekSong = (event) => {
    const audio = audioRef.current;

    if (
      !audio ||
      audio.readyState < HTMLMediaElement.HAVE_METADATA ||
      audioError
    ) {
      return;
    }

    const nextElapsed = Number(event.target.value);

    audio.currentTime = nextElapsed;
    setElapsed(nextElapsed);

    if (nextElapsed >= duration) {
      audio.pause();
      setPlaying(false);
      setStatus("That little melody is complete. Press play to hear it again.");
    }
  };

  const progress = Math.min(duration, Math.max(0, elapsed));

  return (
    <main className="page-shell min-h-screen">

      <div className="ambient ambient--top" aria-hidden="true" />
      <div className="ambient ambient--bottom" aria-hidden="true" />

      <span className="float-detail float-detail--one" aria-hidden="true">♡</span>
      <span className="float-detail float-detail--two" aria-hidden="true">✦</span>
      <span className="float-detail float-detail--three" aria-hidden="true">♡</span>
      <span className="float-detail float-detail--four" aria-hidden="true">✧</span>

      <article className="love-letter relative z-10">

        {/* Header */}
        <header className="intro">
          <div className="top-ornament" aria-hidden="true">
            <span className="ornament-line" />
            <span className="ornament-heart">♡</span>
            <span className="ornament-bow">⌁</span>
            <span className="ornament-line" />
          </div>

          <p className="eyebrow">A NOTE FROM MY HEART</p>

          <h1>
            You're My Home <span>♡</span>
          </h1>

          <p className="subtitle">
            I sang this just for you, with all my love.❤️🎶
          </p>
        </header>

        {/* Memories */}
        <section className="memories" aria-label="Two favourite memories">

          <PhotoFrame
            photos={firstFramePhotos}
            alt="A favourite moment together"
            caption="One of my favourite moments ♡"
            variant="first"
          />

          <span className="memory-sparkle" aria-hidden="true">✧</span>

          <PhotoFrame
            photos={secondFramePhotos}
            alt="A memory to always keep"
            caption="A memory I will always keep."
            variant="second"
          />

        </section>

        {/* Love Message */}
        <div className="message">
          <p className="message-quote">
            Without you, I feel like I'm missing a piece of myself.
          </p>

          <p className="message-support">
            You're my safest place, my favourite feeling, my peace in the
            middle of chaos. I don't need the whole world when I have a
            little world in you. Wherever you are, that's where home will
            always be. 💗
          </p>
        </div>

        {/* Music Player */}
        <section
          className={`music-card${playing ? " music-card--playing" : ""}`}
          aria-label="A Song that always remains you!!"
        >

          <div className="album-art" aria-hidden="true">
            <span className="album-glow" />
            <span className="album-heart">♡</span>
            <span className="album-spark album-spark--one">✦</span>
            <span className="album-spark album-spark--two">✧</span>
          </div>

          <div className="track-info">
            <p className="track-kicker"></p>

            <h2>A Song that always reminds you!</h2>

            <p className="track-subtitle">♡♡♡♡</p>

            <div className="track-state">
              <Equalizer active={playing} />

              <span>
                {playing ? "now playing" : "made with love"}
              </span>
            </div>
          </div>

          <button
            type="button"
            className="play-button"
            onClick={togglePlayback}
            aria-label={
              loading
                ? "Cancel song preparation"
                : playing
                ? "Pause Our Special Song"
                : "Play Our Special Song"
            }
            aria-pressed={playing}
            aria-busy={loading}
          >
            <PlayIcon playing={playing} />
          </button>

          <div className="player-progress">

            <input
              type="range"
              min="0"
              max={duration || 0}
              step="0.1"
              value={progress}
              onChange={seekSong}
              aria-label="Seek within Our Special Song"
              style={{
                "--progress": `${duration ? (progress / duration) * 100 : 0}%`
              }}
            />

            <div className="time-labels">
              <span>{formatTime(progress)}</span>
              <span>{formatTime(duration)}</span>
            </div>

          </div>

          <p className="audio-status" role="status" aria-live="polite">
            {status}
          </p>

          <audio
            ref={audioRef}
            preload="metadata"
            src={audioSrc}
          />

        </section>

        <p className="listen-note">
          Press play and let this little melody speak for me. <span>💗</span>
        </p>

        <footer className="closing">
          Forever feels beautiful with you ♡
        </footer>

      </article>
    </main>
  );
}