# Orologio da Scacchi (PWA)

Orologio da scacchi mobile-first, installabile come app e funzionante offline.

## Avvio

```bash
npm install
npm run dev -- --host   # apri l'URL "Network" dal telefono (stessa rete Wi-Fi)
npm run build           # build di produzione in dist/
npm run preview -- --host
```

## Funzioni

- Tocca il tuo lato per terminare la mossa; il Nero tocca per avviare il tempo del Bianco
- Tempo base personalizzabile (anche diverso tra Bianco e Nero)
- Incremento Fischer, Bronstein, ritardo semplice, oppure nessuno (sudden death)
- Seconda fase (es. +30′ dopo la 40ª mossa)
- Preset bullet/blitz/rapid/classica + preset personali salvati
- Pausa, correzione tempi ±, azzeramento, contatore mosse
- Decimi di secondo sotto i 10″, avviso tempo basso, bandierina
- Suoni, vibrazione, schermo sempre acceso (Wake Lock)
- Display superiore capovolto in verticale, layout affiancato in orizzontale
- La partita viene salvata: ricaricando l'app si riprende da dove eri
