import { useEffect, useRef, useState } from 'react';
import { MEMES, type Meme } from '../memes/memes';
import { loadYouTubeApi, PlayerState, type YTPlayer } from '../memes/youtube';
import dialogStyles from './Dialogs.module.css';
import { Modal } from './Modal';
import styles from './MemesDialog.module.css';

type Status = 'loading' | 'playing' | 'paused' | 'ended' | 'error';

const clock = (s: number) => {
  const whole = Math.max(0, Math.floor(s));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

/** Plays one clip as soon as it's ready, with play/pause and a restart once it's over. */
function MemePlayer({ meme }: { meme: Meme }) {
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [time, setTime] = useState(meme.start);
  const length = meme.end - meme.start;
  const scrubbing = useRef(false);

  useEffect(() => {
    let cancelled = false;
    let created: YTPlayer | null = null;
    const mount = document.createElement('div');
    host.current!.append(mount);
    loadYouTubeApi().then(
      (YT) => {
        if (cancelled) return;
        created = new YT.Player(mount, {
          videoId: meme.videoId,
          width: '100%',
          height: '100%',
          playerVars: {
            controls: 0,
            disablekb: 1,
            fs: 0,
            playsinline: 1,
            rel: 0,
          },
          events: {
            onReady: (e) => {
              if (cancelled) return;
              player.current = e.target;
              // YouTube's own start/end parameters take whole seconds only, so the clip
              // is cut by seeking, and ended by the timer below.
              e.target.seekTo(meme.start, true);
              e.target.playVideo();
            },
            onStateChange: (e) => {
              if (cancelled) return;
              if (e.data === PlayerState.PLAYING) setStatus('playing');
              else if (e.data === PlayerState.PAUSED) setStatus((s) => (s === 'ended' ? s : 'paused'));
              else if (e.data === PlayerState.ENDED) setStatus('ended');
            },
            onError: () => !cancelled && setStatus('error'),
          },
        });
      },
      () => !cancelled && setStatus('error'),
    );
    return () => {
      cancelled = true;
      created?.destroy();
      player.current = null;
      mount.remove();
    };
  }, [meme]);

  // Follow the playhead, and stop at the clip's end ourselves (YouTube's `end`
  // is in whole seconds, and ignored after a seek back to the start).
  useEffect(() => {
    if (status !== 'playing') return;
    const tick = setInterval(() => {
      const p = player.current;
      if (!p) return;
      const t = p.getCurrentTime();
      if (!scrubbing.current) setTime(Math.min(t, meme.end));
      if (t >= meme.end) {
        p.pauseVideo();
        setStatus('ended');
      }
    }, 50);
    return () => clearInterval(tick);
  }, [status, meme]);

  const toggle = () => {
    const p = player.current;
    if (!p) return;
    if (status === 'playing') {
      p.pauseVideo();
    } else {
      if (status === 'ended') {
        p.seekTo(meme.start, true);
        setTime(meme.start);
      }
      p.playVideo();
    }
  };

  // Jump to a point in the clip (an offset in seconds from its start).
  const seek = (offset: number, final: boolean) => {
    const p = player.current;
    if (!p) return;
    const t = meme.start + Math.min(length, Math.max(0, offset));
    setTime(t);
    p.seekTo(t, final);
    // After the end, the next play continues from here instead of restarting.
    if (status === 'ended' && t < meme.end) setStatus('paused');
  };

  const progress = Math.min(1, Math.max(0, (time - meme.start) / length));
  const label = status === 'playing' ? 'Pause' : status === 'ended' ? 'Play again' : 'Play';

  return (
    <div className={styles.player} data-status={status}>
      {/* The video itself is small: it's the sound that matters. Tapping it also
          plays, for browsers that want a tap inside the player first. */}
      <div className={styles.video} ref={host} />
      <div className={styles.controls}>
        <button
          className={styles.playButton}
          aria-label={label}
          disabled={status === 'loading' || status === 'error'}
          onClick={toggle}
        >
          <svg viewBox="0 0 24 24" aria-hidden>
            {status === 'playing' ? (
              <path d="M8 5v14M16 5v14" />
            ) : status === 'ended' ? (
              <>
                <path d="M4 4v6h6" />
                <path d="M5.5 15a7.5 7.5 0 1 0 1.3-8.3L4 10" />
              </>
            ) : (
              <path d="M7 4.5v15l12-7.5z" className={styles.filled} />
            )}
          </svg>
        </button>
        <div className={styles.timeline}>
          <div className={styles.track}>
            <div className={styles.fill} style={{ width: `calc(0.5rem + (100% - 1rem) * ${progress})` }} /* ends under the slider's thumb */ />
            <input
              className={styles.seek}
              type="range"
              aria-label="Position in the clip"
              min={0}
              max={length}
              step={0.01}
              value={time - meme.start}
              disabled={status === 'loading' || status === 'error'}
              onPointerDown={() => (scrubbing.current = true)}
              onPointerUp={(e) => {
                scrubbing.current = false;
                seek(Number(e.currentTarget.value), true);
              }}
              onPointerCancel={() => (scrubbing.current = false)}
              onChange={(e) => seek(Number(e.target.value), !scrubbing.current)}
            />
          </div>
          <span className={styles.time}>
            {status === 'error'
              ? "Couldn't play this clip. Are you online?"
              : status === 'loading'
                ? 'Loading…'
                : `${clock(time - meme.start)} / ${clock(length)}`}
          </span>
        </div>
      </div>
    </div>
  );
}

export function MemesDialog({ onClose }: { onClose: () => void }) {
  const [selected, setSelected] = useState<Meme | null>(null);

  return (
    <Modal title="Memes" onClose={onClose}>
      <div className={dialogStyles.menu}>
        {MEMES.map((meme) => (
          <button
            key={meme.id}
            aria-pressed={selected?.id === meme.id}
            className={selected?.id === meme.id ? styles.selected : undefined}
            onClick={() => setSelected(meme)}
          >
            {meme.title}
            {meme.by && <span className={dialogStyles.muted}>{meme.by}</span>}
          </button>
        ))}
      </div>
      {selected && <MemePlayer key={selected.id} meme={selected} />}
    </Modal>
  );
}
