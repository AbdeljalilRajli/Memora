import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { warmCaptcha } from '../auth/captcha';
import { BusyLabel } from './BusyLabel';
import { useToast } from './ToastProvider';

// Pointing at the button is a good hint it will be pressed: fetch what the demo needs.
function warmUp() {
  warmCaptcha();
  import('../workspace/Workspace').catch(() => {});
}

/** Opens the live demo: a private, throwaway notebook filled with sample notes. */
export function DemoButton({ className = 'btn btn--secondary btn--lg', children = 'Try the live demo' }) {
  const { startDemo } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      className={className}
      disabled={busy}
      aria-busy={busy || undefined}
      onPointerEnter={warmUp}
      onFocus={warmUp}
      onClick={async () => {
        setBusy(true);
        try {
          await startDemo(() => navigate('/app'));
        } catch (err) {
          toast.push(err.message || 'Could not start the demo. Try again', { tone: 'error' });
          setBusy(false);
        }
      }}
    >
      {busy ? <BusyLabel>Opening the demo</BusyLabel> : children}
    </button>
  );
}
