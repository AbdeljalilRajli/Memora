import React, { useEffect, useRef, useState } from 'react';
import { Node, mergeAttributes } from '@tiptap/core';
import { NodeViewWrapper, ReactNodeViewRenderer } from '@tiptap/react';
import { Mic, Pause, Play } from 'lucide-react';

// A voice note inside a note: the recording, its length and a small waveform drawn at record time.

export function formatClock(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const BARS = 48;

function AudioClipView({ node, selected }) {
  const { src, duration, peaks } = node.attrs;
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [total, setTotal] = useState(Number(duration) || 0);
  const bars = Array.isArray(peaks) && peaks.length ? peaks : Array.from({ length: BARS }, (_, i) => 0.25 + 0.2 * Math.sin(i / 2));

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return undefined;
    const onTime = () => setTime(a.currentTime);
    const onEnd = () => {
      setPlaying(false);
      setTime(0);
    };
    const onMeta = () => {
      if (Number.isFinite(a.duration) && a.duration > 0) setTotal(a.duration);
    };
    a.addEventListener('timeupdate', onTime);
    a.addEventListener('ended', onEnd);
    a.addEventListener('loadedmetadata', onMeta);
    return () => {
      a.removeEventListener('timeupdate', onTime);
      a.removeEventListener('ended', onEnd);
      a.removeEventListener('loadedmetadata', onMeta);
    };
  }, []);

  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) {
      a.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    } else {
      a.pause();
      setPlaying(false);
    }
  };

  const seek = (e) => {
    const a = audioRef.current;
    if (!a || !total) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    a.currentTime = ratio * total;
    setTime(a.currentTime);
  };

  const progress = total ? time / total : 0;

  return (
    <NodeViewWrapper className={`clip${selected ? ' is-selected' : ''}`} contentEditable={false} data-drag-handle>
      <button type="button" className="clip__play" onClick={toggle} aria-label={playing ? 'Pause voice note' : 'Play voice note'}>
        {playing ? <Pause size={16} strokeWidth={2} /> : <Play size={16} strokeWidth={2} />}
      </button>
      <div
        className="clip__wave"
        role="slider"
        tabIndex={0}
        aria-label="Position in voice note"
        aria-valuemin={0}
        aria-valuemax={Math.round(total)}
        aria-valuenow={Math.round(time)}
        onClick={seek}
        onKeyDown={(e) => {
          const a = audioRef.current;
          if (!a) return;
          if (e.key === 'ArrowRight') a.currentTime = Math.min(total, a.currentTime + 5);
          if (e.key === 'ArrowLeft') a.currentTime = Math.max(0, a.currentTime - 5);
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            toggle();
          }
        }}
      >
        {bars.map((p, i) => (
          <span
            key={i}
            className={i / bars.length < progress ? 'is-played' : ''}
            style={{ height: `${Math.round(12 + Math.min(1, p) * 88)}%` }}
          />
        ))}
      </div>
      <span className="clip__time mono">
        {playing || time ? `${formatClock(time)} / ` : ''}
        {formatClock(total)}
      </span>
      <span className="clip__badge" aria-hidden="true">
        <Mic size={12} strokeWidth={2} />
      </span>
      <audio ref={audioRef} src={src} preload="metadata" />
    </NodeViewWrapper>
  );
}

export const AudioClip = Node.create({
  name: 'audioClip',
  group: 'block',
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      src: { default: null, parseHTML: (el) => el.getAttribute('data-src') },
      duration: { default: 0, parseHTML: (el) => Number(el.getAttribute('data-duration')) || 0 },
      peaks: {
        default: [],
        parseHTML: (el) => {
          try {
            return JSON.parse(el.getAttribute('data-peaks') || '[]');
          } catch {
            return [];
          }
        },
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-audio-clip]' }];
  },

  renderHTML({ node, HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-audio-clip': '',
        'data-src': node.attrs.src,
        'data-duration': node.attrs.duration,
        'data-peaks': JSON.stringify(node.attrs.peaks || []),
      }),
      ['audio', { src: node.attrs.src, controls: 'true', preload: 'metadata' }],
    ];
  },

  renderText({ node }) {
    return `[Voice note, ${formatClock(node.attrs.duration)}]`;
  },

  addNodeView() {
    return ReactNodeViewRenderer(AudioClipView);
  },
});
