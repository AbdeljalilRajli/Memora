import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Captions, Loader2, Mic, Square, X } from 'lucide-react';
import { formatClock } from './audioClip';

const MAX_SECONDS = 10 * 60;
const PEAKS = 48;
const TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/ogg'];

const SpeechRecognition = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
export const canTranscribe = Boolean(SpeechRecognition);
export const canRecord = typeof window !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia) && typeof window.MediaRecorder !== 'undefined';

function downsample(levels, n = PEAKS) {
  if (!levels.length) return [];
  const out = [];
  const step = levels.length / n;
  for (let i = 0; i < n; i += 1) {
    const slice = levels.slice(Math.floor(i * step), Math.max(Math.floor((i + 1) * step), Math.floor(i * step) + 1));
    out.push(slice.length ? Math.max(...slice) : 0);
  }
  const max = Math.max(...out, 0.01);
  return out.map((v) => Math.round((v / max) * 100) / 100);
}

/**
 * Records a voice note with a live waveform and, where the browser supports it, a live transcript.
 * onSave({ blob, duration, peaks, transcript }) must return a promise; the panel stays open until it settles.
 */
export function VoiceRecorder({ open, onClose, onSave }) {
  const [phase, setPhase] = useState('idle'); // idle | asking | recording | saving | error
  const [error, setError] = useState('');
  const [seconds, setSeconds] = useState(0);
  const [live, setLive] = useState([]);
  const [transcribe, setTranscribe] = useState(() => canTranscribe && window.localStorage.getItem('memora.transcribe') !== '0');
  const [finalText, setFinalText] = useState('');
  const [interim, setInterim] = useState('');

  const rec = useRef(null);
  const stream = useRef(null);
  const chunks = useRef([]);
  const levels = useRef([]);
  const audioCtx = useRef(null);
  const raf = useRef(0);
  const started = useRef(0);
  const speech = useRef(null);
  const finalRef = useRef('');
  const cancelled = useRef(false);

  const cleanup = useCallback(() => {
    window.cancelAnimationFrame(raf.current);
    try {
      speech.current?.stop();
    } catch {
      // already stopped
    }
    speech.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    audioCtx.current?.close().catch(() => {});
    audioCtx.current = null;
  }, []);

  useEffect(() => () => cleanup(), [cleanup]);

  useEffect(() => {
    window.localStorage.setItem('memora.transcribe', transcribe ? '1' : '0');
  }, [transcribe]);

  const startSpeech = useCallback(() => {
    if (!SpeechRecognition) return;
    const r = new SpeechRecognition();
    r.continuous = true;
    r.interimResults = true;
    r.lang = navigator.language || 'en-US';
    r.onresult = (e) => {
      let interimText = '';
      for (let i = e.resultIndex; i < e.results.length; i += 1) {
        const res = e.results[i];
        if (res.isFinal) finalRef.current = `${finalRef.current} ${res[0].transcript}`.trim();
        else interimText += res[0].transcript;
      }
      setFinalText(finalRef.current);
      setInterim(interimText);
    };
    // Chrome ends recognition after a pause; restart while still recording.
    r.onend = () => {
      if (speech.current === r && rec.current?.state === 'recording') {
        try {
          r.start();
        } catch {
          // ignore
        }
      }
    };
    r.onerror = () => {};
    speech.current = r;
    try {
      r.start();
    } catch {
      speech.current = null;
    }
  }, []);

  const start = useCallback(async () => {
    setError('');
    setPhase('asking');
    cancelled.current = false;
    chunks.current = [];
    levels.current = [];
    finalRef.current = '';
    setFinalText('');
    setInterim('');
    setSeconds(0);
    setLive([]);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      if (cancelled.current) {
        s.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = s;
      const mimeType = TYPES.find((t) => window.MediaRecorder.isTypeSupported?.(t)) || '';
      const mr = new window.MediaRecorder(s, mimeType ? { mimeType } : undefined);
      mr.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      rec.current = mr;

      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ctx = new Ctx();
      audioCtx.current = ctx;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      ctx.createMediaStreamSource(s).connect(analyser);
      const buf = new Uint8Array(analyser.fftSize);
      let last = 0;
      const tick = (t) => {
        analyser.getByteTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i += 1) {
          const v = (buf[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.min(1, Math.sqrt(sum / buf.length) * 3);
        if (t - last > 80) {
          last = t;
          levels.current.push(rms);
          setLive((prev) => [...prev.slice(-39), rms]);
          const secs = (Date.now() - started.current) / 1000;
          setSeconds(secs);
          if (secs >= MAX_SECONDS) {
            stopRef.current?.();
            return;
          }
        }
        raf.current = window.requestAnimationFrame(tick);
      };

      mr.start(250);
      started.current = Date.now();
      raf.current = window.requestAnimationFrame(tick);
      if (transcribe) startSpeech();
      setPhase('recording');
    } catch (err) {
      cleanup();
      setPhase('error');
      setError(
        err?.name === 'NotAllowedError'
          ? 'Memora needs your permission to use the microphone. Allow it in the address bar, then try again.'
          : err?.name === 'NotFoundError'
            ? 'No microphone was found. Plug one in and try again.'
            : 'The recording could not start. Try again.'
      );
    }
  }, [cleanup, startSpeech, transcribe]);

  const stop = useCallback(() => {
    const mr = rec.current;
    if (!mr || mr.state === 'inactive') return;
    const duration = (Date.now() - started.current) / 1000;
    mr.onstop = async () => {
      const type = mr.mimeType || chunks.current[0]?.type || 'audio/webm';
      const blob = new Blob(chunks.current, { type });
      const transcript = finalRef.current.trim();
      cleanup();
      rec.current = null;
      if (cancelled.current) return;
      setPhase('saving');
      try {
        await onSave({ blob, duration, peaks: downsample(levels.current), transcript });
        setPhase('idle');
        onClose();
      } catch (err) {
        setPhase('error');
        setError(err?.message || 'The voice note could not be saved.');
      }
    };
    mr.stop();
  }, [cleanup, onClose, onSave]);

  const stopRef = useRef(stop);
  stopRef.current = stop;

  const cancel = useCallback(() => {
    cancelled.current = true;
    if (rec.current && rec.current.state !== 'inactive') rec.current.stop();
    rec.current = null;
    cleanup();
    setPhase('idle');
    onClose();
  }, [cleanup, onClose]);

  // Start as soon as the panel opens.
  useEffect(() => {
    if (open && phase === 'idle') start();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        cancel();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, cancel]);

  if (!open) return null;

  const bars = live.length ? live : [];
  return createPortal(
    <div className="recorder" role="dialog" aria-modal="false" aria-label="Voice note">
      <div className="recorder__top">
        <span className={phase === 'recording' ? 'recorder__dot is-live' : 'recorder__dot'} />
        <span className="recorder__status">
          {phase === 'asking'
            ? 'Waiting for the microphone'
            : phase === 'recording'
              ? 'Recording'
              : phase === 'saving'
                ? 'Saving voice note'
                : phase === 'error'
                  ? 'Voice note'
                  : 'Starting'}
        </span>
        <span className="recorder__time mono">{formatClock(seconds)}</span>
        <button type="button" className="icon-btn icon-btn--sm" onClick={cancel} aria-label="Discard recording">
          <X size={16} strokeWidth={1.75} />
        </button>
      </div>

      {phase === 'error' ? (
        <p className="recorder__error" role="alert">
          {error}
        </p>
      ) : (
        <div className="recorder__wave" aria-hidden="true">
          {Array.from({ length: 40 }, (_, i) => {
            const v = bars[bars.length - 40 + i];
            return <span key={i} style={{ height: `${v === undefined ? 6 : Math.round(8 + v * 92)}%` }} className={v === undefined ? 'is-empty' : ''} />;
          })}
        </div>
      )}

      {transcribe && phase === 'recording' ? (
        <p className="recorder__transcript" aria-live="polite">
          {finalText}
          {interim ? <span className="recorder__interim"> {interim}</span> : null}
          {!finalText && !interim ? <span className="recorder__interim">Start speaking, the words appear here</span> : null}
        </p>
      ) : null}

      <div className="recorder__actions">
        {canTranscribe ? (
          <label className="recorder__toggle" title="Type out what you say, using your browser's speech recognition">
            <input
              type="checkbox"
              checked={transcribe}
              disabled={phase === 'recording' || phase === 'saving'}
              onChange={(e) => setTranscribe(e.target.checked)}
            />
            <Captions size={14} strokeWidth={1.75} />
            Transcript
          </label>
        ) : (
          <span className="recorder__hint">Transcripts work in Chrome, Edge and Safari</span>
        )}
        {phase === 'error' ? (
          <button type="button" className="btn btn--secondary btn--sm" onClick={start}>
            <Mic size={14} strokeWidth={1.75} />
            Try again
          </button>
        ) : (
          <button type="button" className="btn btn--primary btn--sm" onClick={stop} disabled={phase !== 'recording'}>
            {phase === 'saving' ? <Loader2 size={14} strokeWidth={2} className="spin" /> : <Square size={12} strokeWidth={2.5} />}
            {phase === 'saving' ? 'Saving' : 'Stop and save'}
          </button>
        )}
      </div>
      {transcribe && phase === 'recording' ? (
        <p className="recorder__note">Your browser handles the transcript and may send the audio to its speech service.</p>
      ) : null}
    </div>,
    document.body
  );
}
