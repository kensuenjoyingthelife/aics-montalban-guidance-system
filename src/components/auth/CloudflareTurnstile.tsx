import React, { useEffect, useRef, useState } from 'react';

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: string | HTMLElement,
        options: {
          sitekey: string;
          callback?: (token: string) => void;
          'error-callback'?: (errorCode: string) => void;
          'expired-callback'?: () => void;
          theme?: 'auto' | 'light' | 'dark';
          size?: 'normal' | 'flexible' | 'compact';
        }
      ) => string;
      reset: (widgetId: string) => void;
      remove: (widgetId: string) => void;
    };
    onTurnstileLoad?: () => void;
  }
}

interface CloudflareTurnstileProps {
  siteKey: string;
  onVerify: (token: string) => void;
  onError?: (err: string) => void;
  onExpire?: () => void;
  theme?: 'auto' | 'light' | 'dark';
  className?: string;
  /** Filipino text for the error message */
  isTl?: boolean;
}

export const CloudflareTurnstile: React.FC<CloudflareTurnstileProps> = ({
  siteKey,
  onVerify,
  onError,
  onExpire,
  theme = 'auto',
  className = '',
  isTl = false,
}) => {
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);

  useEffect(() => {
    let script = document.getElementById('cf-turnstile-script') as HTMLScriptElement | null;

    const renderWidget = () => {
      if (!window.turnstile || !containerRef.current) return;
      if (widgetIdRef.current) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {}
        widgetIdRef.current = null;
      }
      const effectiveKey = siteKey;

      try {
        const id = window.turnstile.render(containerRef.current, {
          sitekey: effectiveKey,
          theme,
          size: 'flexible',
          callback: (token: string) => {
            onVerify(token);
          },
          'error-callback': (code: string) => {
            // Never fall back to Cloudflare's test key: it shows "Testing only" and the server rejects its token.
            console.warn('Turnstile client error code:', code);
            setFailed(true);
            if (onError) onError(code);
          },
          'expired-callback': () => {
            if (onExpire) onExpire();
          },
        });
        widgetIdRef.current = id;
      } catch (e) {
        console.warn('Turnstile render warning:', e);
      }
    };

    if (!script) {
      script = document.createElement('script');
      script.id = 'cf-turnstile-script';
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?onload=onTurnstileLoad&render=explicit';
      script.async = true;
      script.defer = true;
      window.onTurnstileLoad = () => {
        renderWidget();
      };
      document.head.appendChild(script);
    } else {
      if (window.turnstile) {
        renderWidget();
      } else {
        const prev = window.onTurnstileLoad;
        window.onTurnstileLoad = () => {
          if (prev) prev();
          renderWidget();
        };
      }
    }

    return () => {
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {}
        widgetIdRef.current = null;
      }
    };
  }, [siteKey, theme, attempt]);

  return (
    <div className={`w-full my-1.5 block ${className}`}>
      {/* Full-width flexible Cloudflare Turnstile widget */}
      {failed && (
        <div role="alert" className="mb-2 rounded-xl border border-amber-400/40 bg-amber-50 dark:bg-amber-400/10 px-3.5 py-3 text-[13px] leading-relaxed text-amber-900 dark:text-amber-100">
          <p>
            {isTl
              ? 'Hindi ma-load ang security check. Pindutin ang Try again, o i-refresh ang page.'
              : 'The security check did not load. Press Try again, or refresh the page.'}
          </p>
          <button
            type="button"
            onClick={() => { setFailed(false); setAttempt((n) => n + 1); }}
            className="mt-2 inline-flex items-center h-9 px-4 rounded-full bg-amber-600 hover:bg-amber-700 text-white text-[13px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2 cursor-pointer"
          >
            {isTl ? 'Subukan ulit' : 'Try again'}
          </button>
        </div>
      )}
      <div
        ref={containerRef}
        className="w-full block overflow-hidden border-0 shadow-none bg-transparent"
        style={{ minHeight: '65px' }}
      />
    </div>
  );
};
