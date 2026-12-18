import { useEffect, useState } from 'react';
import { useSite } from '../../common/context/useContent';

let loading;

/** Loads Google's script once. Render mode "explicit" is for the v2 checkbox. */
function loadScript(render) {
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `https://www.google.com/recaptcha/api.js?render=${render}`;
    script.onload = () => window.grecaptcha.ready(() => resolve(window.grecaptcha));
    script.onerror = () => {
      loading = undefined;
      reject(new Error('The spam check could not load. Turn off blockers for this page and try again.'));
    };
    document.head.append(script);
  });
  return loading;
}

/**
 * reCAPTCHA for one form. Google's script only loads once somebody starts to fill
 * the form in, so reading a page never contacts Google.
 */
export function useCaptcha() {
  const { mode, siteKey } = useSite().captcha;
  const [box, setBox] = useState(null);
  const [widget, setWidget] = useState(null);
  const [isStarted, setIsStarted] = useState(false);

  useEffect(() => {
    if (!isStarted || mode === 'off') return;
    loadScript(mode === 'v2' ? 'explicit' : siteKey).then((grecaptcha) => {
      if (!box || box.hasChildNodes()) return;
      const theme = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
      setWidget(grecaptcha.render(box, { sitekey: siteKey, theme }));
    }, () => {}); // getToken reports it
  }, [isStarted, mode, siteKey, box]);

  return {
    start: () => setIsStarted(true),
    /** Where the v2 checkbox goes. Version 3 shows nothing in the form. */
    placeBox: mode === 'v2' ? setBox : null,
    /** Throws an Error that can be shown to the visitor. */
    async getToken(action) {
      if (mode === 'off') return undefined;
      const grecaptcha = await loadScript(mode === 'v2' ? 'explicit' : siteKey);
      if (mode === 'v3') return grecaptcha.execute(siteKey, { action });
      const token = widget !== null && grecaptcha.getResponse(widget);
      if (!token) throw new Error('Please tick the box that says you are not a robot.');
      return token;
    },
    /** A token works once, so every new try needs a fresh one. */
    reset() {
      if (widget !== null) window.grecaptcha.reset(widget);
    },
  };
}
