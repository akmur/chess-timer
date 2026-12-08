import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

const CHECK_INTERVAL_MS = 60 * 60 * 1000; // controllo periodico: ogni ora

interface Props {
  /** nasconde l'avviso mentre l'orologio corre, per non disturbare la partita */
  hidden: boolean;
}

/** Avviso "Nuova versione disponibile" quando il service worker ha un aggiornamento pronto. */
export function UpdatePrompt({ hidden }: Props) {
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null);
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, r) {
      if (r) setRegistration(r);
    },
  });
  const [updating, setUpdating] = useState(false);

  // Cerca aggiornamenti quando si torna nell'app e periodicamente
  // (un'app installata può restare in memoria a lungo senza ricaricarsi).
  useEffect(() => {
    if (!registration) return;
    const check = () => {
      if (navigator.onLine) void registration.update().catch(() => {});
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') check();
    };
    const timer = window.setInterval(check, CHECK_INTERVAL_MS);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [registration]);

  if (!needRefresh || hidden) return null;

  return (
    <div className="update-toast" role="status" aria-live="polite">
      <span>Nuova versione disponibile</span>
      <div className="update-actions">
        <button type="button" className="update-later" onClick={() => setNeedRefresh(false)}>
          Dopo
        </button>
        <button
          type="button"
          className="update-now"
          disabled={updating}
          onClick={() => {
            setUpdating(true);
            void updateServiceWorker(true);
          }}
        >
          {updating ? 'Aggiorno…' : 'Aggiorna'}
        </button>
      </div>
    </div>
  );
}
