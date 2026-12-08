import { useState, type ReactNode } from 'react';
import { describeTc, MODE_LABEL, type Mode, type TimeControl } from '../clock';
import type { Options } from '../options';
import { PRESET_GROUPS } from '../presets';
import { CloseIcon } from './Icons';

interface Props {
  current: TimeControl;
  options: Options;
  setOptions: (o: Options) => void;
  customPresets: TimeControl[];
  setCustomPresets: (p: TimeControl[]) => void;
  gameInProgress: boolean;
  onApply: (tc: TimeControl) => void;
  onClose: () => void;
}

const MODE_HELP: Record<Mode, string> = {
  none: 'Nessun bonus: quando il tempo finisce, la partita è persa (sudden death).',
  fischer: 'Dopo ogni mossa vengono aggiunti i secondi indicati.',
  bronstein: 'Dopo ogni mossa si recupera il tempo usato, fino al massimo indicato.',
  delay: 'A ogni mossa il tempo inizia a scendere solo dopo i secondi indicati.',
};

export function Settings(props: Props) {
  const { current, options, setOptions, customPresets, setCustomPresets, gameInProgress, onApply, onClose } = props;

  const [baseW, setBaseW] = useState(current.baseMs[0]);
  const [baseB, setBaseB] = useState(current.baseMs[1]);
  const [split, setSplit] = useState(current.baseMs[0] !== current.baseMs[1]);
  const [mode, setMode] = useState<Mode>(current.mode);
  const [incSec, setIncSec] = useState(Math.round(current.incMs / 1000) || 2);
  const [stage2On, setStage2On] = useState(current.stage2 !== null);
  const [afterMove, setAfterMove] = useState(current.stage2?.afterMove ?? 40);
  const [addMin, setAddMin] = useState(Math.round((current.stage2?.addMs ?? 30 * 60_000) / 60_000));
  const [presetName, setPresetName] = useState('');

  const draft: TimeControl = {
    id: 'custom',
    name: 'Personalizzato',
    baseMs: [baseW, split ? baseB : baseW],
    mode,
    incMs: mode === 'none' ? 0 : incSec * 1000,
    stage2: stage2On ? { afterMove, addMs: addMin * 60_000 } : null,
  };
  const draftValid = draft.baseMs[0] > 0 && draft.baseMs[1] > 0;

  const set = <K extends keyof Options>(k: K, v: Options[K]) => setOptions({ ...options, [k]: v });

  const savePreset = () => {
    if (!draftValid) return;
    const name = presetName.trim() || 'Personalizzato';
    setCustomPresets([...customPresets, { ...draft, id: `u${Date.now()}`, name }]);
    setPresetName('');
  };

  const renderPreset = (tc: TimeControl, removable = false) => (
    <div key={tc.id} className={`preset ${sameTc(tc, current) ? 'selected' : ''}`}>
      <button type="button" className="preset-btn" onClick={() => onApply(tc)}>
        <strong>{describeTc(tc, false)}</strong>
        <small>
          {tc.name}
          {tc.stage2 && ` · +${Math.round(tc.stage2.addMs / 60000)}′/${tc.stage2.afterMove}`}
        </small>
      </button>
      {removable && (
        <button
          type="button"
          className="preset-del"
          aria-label={`Elimina ${tc.name}`}
          onClick={() => setCustomPresets(customPresets.filter((p) => p.id !== tc.id))}
        >
          <CloseIcon width={16} height={16} />
        </button>
      )}
    </div>
  );

  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label="Impostazioni">
      <header className="sheet-head">
        <h1>Tempo e impostazioni</h1>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Chiudi">
          <CloseIcon />
        </button>
      </header>

      <div className="sheet-body">
        {gameInProgress && <p className="note">Scegliere un tempo azzera la partita in corso.</p>}

        <Section title="Tempi rapidi">
          {customPresets.length > 0 && (
            <>
              <h3>I miei</h3>
              <div className="preset-grid">{customPresets.map((p) => renderPreset(p, true))}</div>
            </>
          )}
          {PRESET_GROUPS.map((g) => (
            <div key={g.title}>
              <h3>{g.title}</h3>
              <div className="preset-grid">{g.items.map((p) => renderPreset(p))}</div>
            </div>
          ))}
        </Section>

        <Section title="Personalizzato">
          <Toggle label="Tempi diversi per Bianco e Nero" checked={split} onChange={setSplit} />
          <DurationField label={split ? 'Tempo Bianco' : 'Tempo per giocatore'} ms={baseW} onChange={setBaseW} />
          {split && <DurationField label="Tempo Nero" ms={baseB} onChange={setBaseB} />}

          <div className="field">
            <span className="field-label">Bonus per mossa</span>
            <div className="segmented" role="radiogroup">
              {(Object.keys(MODE_LABEL) as Mode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={mode === m}
                  className={mode === m ? 'on' : ''}
                  onClick={() => setMode(m)}
                >
                  {MODE_LABEL[m]}
                </button>
              ))}
            </div>
            <p className="help">{MODE_HELP[mode]}</p>
          </div>
          {mode !== 'none' && <Stepper label="Secondi" value={incSec} min={1} max={180} onChange={setIncSec} unit="s" />}

          <Toggle label="Seconda fase (tempo aggiuntivo)" checked={stage2On} onChange={setStage2On} />
          {stage2On && (
            <>
              <Stepper label="Dopo la mossa n°" value={afterMove} min={1} max={200} onChange={setAfterMove} />
              <Stepper label="Aggiungi" value={addMin} min={1} max={180} onChange={setAddMin} unit="min" />
            </>
          )}

          <div className="summary">
            Riepilogo: <strong>{draftValid ? describeTc(draft) : 'imposta un tempo maggiore di zero'}</strong>
          </div>

          <button type="button" className="primary" disabled={!draftValid} onClick={() => onApply(draft)}>
            Usa questo tempo
          </button>

          <div className="save-row">
            <input
              type="text"
              placeholder="Nome preset (es. Torneo club)"
              value={presetName}
              maxLength={30}
              onChange={(e) => setPresetName(e.target.value)}
            />
            <button type="button" className="secondary" disabled={!draftValid} onClick={savePreset}>
              Salva
            </button>
          </div>
        </Section>

        <Section title="Opzioni">
          <Toggle label="Suoni" checked={options.sound} onChange={(v) => set('sound', v)} />
          <Toggle label="Vibrazione" checked={options.vibrate} onChange={(v) => set('vibrate', v)} />
          <Toggle label="Mostra contatore mosse" checked={options.showMoves} onChange={(v) => set('showMoves', v)} />
          <Toggle
            label="Capovolgi il display in alto (telefono in verticale)"
            checked={options.rotateTop}
            onChange={(v) => set('rotateTop', v)}
          />
          <Toggle
            label="Nero in basso / a destra"
            checked={options.bottomColor === 1}
            onChange={(v) => set('bottomColor', v ? 1 : 0)}
          />
          <Stepper
            label="Avviso tempo basso"
            value={options.lowTimeSec}
            min={0}
            max={300}
            step={5}
            unit="s"
            onChange={(v) => set('lowTimeSec', v)}
          />
        </Section>

        <p className="footnote">
          Tocca il tuo lato dell'orologio per terminare la mossa. In pausa puoi correggere i tempi con i pulsanti ±.
          Tastiera: Spazio = cambio turno, P = pausa.
        </p>
      </div>
    </div>
  );
}

function sameTc(a: TimeControl, b: TimeControl) {
  return (
    a.baseMs[0] === b.baseMs[0] &&
    a.baseMs[1] === b.baseMs[1] &&
    a.mode === b.mode &&
    a.incMs === b.incMs &&
    JSON.stringify(a.stage2) === JSON.stringify(b.stage2)
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="section">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="toggle">
      <span>{label}</span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="switch" aria-hidden />
    </label>
  );
}

function Stepper(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
}) {
  const { label, value, min, max, step = 1, unit, onChange } = props;
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  return (
    <div className="stepper">
      <span className="field-label">{label}</span>
      <div className="stepper-ctrl">
        <button type="button" onClick={() => onChange(clamp(value - step))} aria-label="Diminuisci">
          −
        </button>
        <output>
          {value}
          {unit && <small> {unit}</small>}
        </output>
        <button type="button" onClick={() => onChange(clamp(value + step))} aria-label="Aumenta">
          +
        </button>
      </div>
    </div>
  );
}

function DurationField({ label, ms, onChange }: { label: string; ms: number; onChange: (ms: number) => void }) {
  const total = Math.round(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;

  const update = (nh: number, nm: number, ns: number) => onChange(((nh * 60 + nm) * 60 + ns) * 1000);
  const num = (v: string, max: number) => Math.min(max, Math.max(0, parseInt(v, 10) || 0));

  const part = (value: number, unit: string, max: number, apply: (v: number) => void) => (
    <label className="dur-part">
      <input
        type="number"
        inputMode="numeric"
        min={0}
        max={max}
        value={value}
        onFocus={(e) => e.target.select()}
        onChange={(e) => apply(num(e.target.value, max))}
      />
      <span>{unit}</span>
    </label>
  );

  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <div className="duration">
        {part(h, 'ore', 9, (v) => update(v, m, s))}
        {part(m, 'min', 59, (v) => update(h, v, s))}
        {part(s, 'sec', 59, (v) => update(h, m, v))}
      </div>
    </div>
  );
}
