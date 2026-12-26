import React from 'react';
import { useCaptchaStep } from '../auth/captcha';

const CHECK_LABELS = { checking: 'Checking you are human', click: 'Tick the box to continue' };

/** What a button shows while it works: a moving ring and the step it is on. */
export function BusyLabel({ children }) {
  const step = useCaptchaStep();
  return (
    <span className="busy" role="status">
      <span className="busy__ring" aria-hidden="true" />
      <span key={step || 'work'} className="busy__text">
        {CHECK_LABELS[step] || children}
      </span>
    </span>
  );
}
