import { FONT, FS, LINE } from '../font';
import { sound } from '../audio/sound';
import { HAPTICS, testVibration, vibrate } from '../scenes/haptics';
import type { Profile } from '../core/profile';
import type { SoundSettings } from '../core/soundSettings';
import { saveSummary, type SaveData } from '../core/save';
import { decodeSaveCode, type DecodeResult } from '../core/saveCode';
import { COUNTED_SPECIES } from '../core/data/fish';
import { buildDiagnosticText, copyText } from '../errorLog';
import { language, tr, type LineKey } from '../i18n';
import { languageSwitchVisible, reloadInLanguage } from './languageSwitch';
import { nameFields } from './nameOverlay';
import { COLORS, el, openPanel, woodButton as baseButton, type ButtonOptions, type PanelHandle } from './panel';

/** Settings buttons are wood (secondary); only the confirming "Yes" buttons are gold: one gold per card. */
const woodButton = (label: string, onClick: () => void, opts: ButtonOptions = {}) => baseButton(label, onClick, { variant: 'wood', ...opts });

/** What the settings panel needs from the scene; the rules live in core and the scene. */
export interface SettingsStore {
  /** The export code for the current game. */
  exportCode(): string;
  /** Replaces the running game (and the names) with an imported one. */
  applyImport(save: SaveData, profile: Profile): void;
  /** Resets everything but the names. */
  startOver(): void;
  /** The current names, and saving new ones (slice 22c: the Names section edits them in place). */
  profile(): Profile;
  saveNames(p: Profile): void;
  /** False when the last write failed or storage is missing. */
  canSave(): boolean;
  /** The Sounds / Ambience volumes, 0..100 (saved by the setter unless sandboxed). */
  soundSettings(): SoundSettings;
  setSoundSettings(s: SoundSettings): void;
  /** The dev flag ?catch=, when it overrides the choice for this session. */
  catchStyleFlag?(): string | null;
  /** Opens the Christmas wardrobe (slice 48); the Settings row shows only when the scene offers it. */
  openWardrobe?(): void;
  /** Dev sandbox: nothing here reaches storage. */
  sandbox: boolean;
}

const IMPORT_ERRORS: Record<Extract<DecodeResult, { ok: false }>['reason'], string> = {
  notACode: "That doesn't look like a Something Fishy save code",
  incomplete: 'That code looks incomplete',
  tooNew: 'That code is from a newer version of the game',
  unreadable: "That code couldn't be read",
};

const sectionTitle = (text: string) =>
  el('div', `font:${FS.body}px/${LINE} ${FONT};color:${COLORS.gold};margin:12px 0 6px;border-bottom:2px solid ${COLORS.woodLight};padding-bottom:3px`, text);

const note = (text: string, color: string = COLORS.cream) => el('div', `font-size:${FS.body}px;line-height:${LINE};color:${color};padding:3px 0`, text);

const textArea = (readOnly: boolean): HTMLTextAreaElement => {
  const t = el(
    'textarea',
    [
      'box-sizing:border-box',
      'width:100%',
      'height:64px',
      'resize:none',
      'padding:6px',
      `font:${FS.small}px/${LINE} ${FONT}`,
      `color:${COLORS.text}`,
      'background:#2a1a12',
      'word-break:break-all',
      // body is user-select:none (game input); the code boxes must stay selectable for long-press.
      'user-select:text',
      '-webkit-user-select:text',
      '-webkit-touch-callout:default',
    ].join(';'),
  );
  t.className = 'rb-box';
  t.readOnly = readOnly;
  t.spellcheck = false;
  t.autocapitalize = 'off';
  return t;
};

const selectAll = (t: HTMLTextAreaElement) => {
  t.focus();
  t.select();
  t.setSelectionRange(0, t.value.length);
};

/**
 * Old-school copy for insecure contexts (the LAN dev server is plain http, where
 * navigator.clipboard does not exist). Needs an editable, selected textarea.
 */
const execCopy = (t: HTMLTextAreaElement): boolean => {
  const wasReadOnly = t.readOnly;
  try {
    t.readOnly = false;
    selectAll(t);
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    t.readOnly = wasReadOnly;
    t.blur();
  }
};

const row = (...kids: HTMLElement[]) => {
  const r = el('div', 'display:flex;gap:8px;margin-top:6px');
  for (const k of kids) {
    k.style.flex = '1';
    r.append(k);
  }
  return r;
};

/**
 * A labelled volume slider (0..100 %, 0 reads "Off"). `onInput` fires while dragging,
 * `onRelease` once the thumb is let go (to play a sample at the new level).
 */
const volumeRow = (label: string, initial: number, onInput: (v: number) => void, onRelease: (v: number) => void): HTMLElement => {
  const r = el('div', 'display:flex;align-items:center;gap:10px;margin-top:8px');
  r.append(el('div', `font-size:${FS.body}px;color:${COLORS.text};width:76px;flex:none`, label));
  const slider = el('input', `flex:1;min-width:0;margin:0;accent-color:${COLORS.gold};height:44px`);
  slider.type = 'range';
  slider.min = '0';
  slider.max = '100';
  slider.step = '5';
  slider.value = String(initial);
  slider.setAttribute('aria-label', `${label} volume`);
  const value = el('div', `font-size:${FS.body}px;color:${COLORS.cream};width:44px;flex:none;text-align:right;padding-right:4px;box-sizing:border-box`);
  const paint = () => (value.textContent = Number(slider.value) === 0 ? 'Off' : `${slider.value}%`);
  slider.addEventListener('input', () => {
    paint();
    onInput(Number(slider.value));
  });
  slider.addEventListener('change', () => onRelease(Number(slider.value)));
  paint();
  r.append(slider, value);
  return r;
};

type Pending = { kind: 'import'; save: SaveData; profile: Profile } | { kind: 'startOver' };

/** The ⚙ panel: export, import, change names, start over. */
export function openSettingsPanel(store: SettingsStore, onClose: () => void): PanelHandle {
  let pending: Pending | null = null;
  let importMessage = '';
  let importText = '';
  let copyNote = '';
  let saveOpen = false;

  const panel: PanelHandle = openPanel(
    'Settings',
    (body) => {
      if (pending) return buildConfirm(body, pending);
      buildMain(body);
    },
    onClose,
  );

  function buildConfirm(body: HTMLElement, p: Pending): void {
    const cancel = woodButton('Cancel', () => {
      pending = null;
      panel.refresh();
    });
    if (p.kind === 'import') {
      const { species, coins } = saveSummary(p.save);
      body.append(note(`This replaces your current game (${species}/${COUNTED_SPECIES.length} species, ${coins} coins). Continue?`, COLORS.text));
      body.append(
        row(
          woodButton('Yes, load it', () => {
            store.applyImport(p.save, p.profile);
            panel.close();
          }, { variant: 'gold' }),
          cancel,
        ),
      );
    } else {
      body.append(note('Start over? Your fish log, coins and rods will be gone.', COLORS.text));
      body.append(
        row(
          woodButton('Yes, start over', () => {
            store.startOver();
            panel.close();
          }, { variant: 'gold' }),
          cancel,
        ),
      );
    }
  }

  function buildMain(body: HTMLElement): void {
    if (store.sandbox) body.append(note('DEV sandbox: changes here are not saved', COLORS.amber));
    else if (!store.canSave()) body.append(note("Can't save on this device; use Export to keep your progress.", COLORS.amber));

    body.append(sectionTitle('Sound'));
    const sounds = store.soundSettings();
    const vibeResult = note('', COLORS.dim);
    body.append(
      volumeRow(
        'Sounds',
        sounds.sfx,
        (v) => store.setSoundSettings({ ...store.soundSettings(), sfx: v }),
        () => sound.play('coin'), // a sample at the new level
      ),
      volumeRow(
        'Ambience',
        sounds.ambience,
        (v) => store.setSoundSettings({ ...store.soundSettings(), ambience: v }),
        () => undefined, // the ambience itself is the sample
      ),
      // Vibration (A3): on by default; a short buzz confirms it when switched on.
      row(
        woodButton(`Vibration: ${sounds.haptics ? 'On' : 'Off'}`, () => {
          const on = !store.soundSettings().haptics;
          store.setSoundSettings({ ...store.soundSettings(), haptics: on });
          if (on) vibrate(HAPTICS.hooked);
          panel.refresh();
        }),
        woodButton('Test', () => {
          const r = testVibration();
          vibeResult.textContent =
            r === 'missing'
              ? 'This browser has no vibration (iPhone, Firefox and some others).'
              : r === 'refused'
                ? 'The browser refused to vibrate. Check its site settings.'
                : 'Sent a buzz. Nothing felt? Check the phone\'s vibration settings.';
        }),
      ),
      vibeResult,
    );

    // Catch style (slice 28): the classic catch bar or the feel-the-line fight; read when a fight starts, saved with the device settings.
    body.append(sectionTitle('Fishing'));
    const line = sounds.catchStyle === 'line';
    body.append(
      row(
        woodButton(`Catch style: ${line ? 'Line' : 'Classic'}`, () => {
          store.setSoundSettings({ ...store.soundSettings(), catchStyle: line ? 'classic' : 'line', catchStylePicked: true });
          panel.refresh();
        }),
      ),
      note(line ? 'Line: hold to reel, let go when the fish pulls. Keep the line out of the red.' : 'Classic: hold to raise the bar and keep the fish inside it.', COLORS.dim),
    );
    if (store.catchStyleFlag?.()) body.append(note(`The dev flag ?catch=${store.catchStyleFlag()} is on for this session.`, COLORS.amber));

    // Language (slice 44): the label is in the language it names; switching saves the choice and the game, then reloads. Dev only until B5.
    if (languageSwitchVisible()) {
      body.append(
        row(
          woodButton(tr('settings.language', { name: tr(`settings.languageName.${language()}` as LineKey) }), () => {
            const to = language() === 'en' ? 'pl' : 'en';
            store.setSoundSettings({ ...store.soundSettings(), lang: to });
            reloadInLanguage(to, store.sandbox);
          }),
        ),
      );
    }

    // The wardrobe (slice 48): the Christmas clothes and decorations to put on and off.
    if (store.openWardrobe) {
      const open = store.openWardrobe.bind(store);
      body.append(
        row(
          woodButton(tr('xmas.wardrobe.row'), () => {
            panel.close();
            open();
          }),
        ),
      );
    }

    body.append(sectionTitle('Names'));
    // The three fields of the first-launch card, plus a button that keeps the typing (nothing is lost on a refresh).
    const names = nameFields(store.profile());
    const saved = note('', COLORS.gold);
    body.append(...names.nodes);
    body.append(
      row(
        woodButton('Save names', () => {
          store.saveNames(names.read());
          saved.textContent = 'Names saved';
        }, { variant: 'wood' }),
      ),
      saved,
    );

    // The code boxes are the scariest thing in the game: folded behind a wood button until asked for.
    const saveBox = el('div', '');
    saveBox.append(sectionTitle('Export'));
    saveBox.append(note('Copy this code to keep your game or move it to another device.'));
    const code = store.exportCode();
    const out = textArea(true);
    out.value = code;
    saveBox.append(out);
    const copied = () => {
      copyBtn.textContent = 'Copied!';
      status.textContent = '';
    };
    const copyBtn = woodButton('Copy', () => {
      // Last resort: select the text so a long-press shows the system Copy menu.
      const manual = () => {
        selectAll(out);
        copyNote = 'Press and hold the code, then Copy';
        status.textContent = copyNote;
      };
      const legacy = () => (execCopy(out) ? copied() : manual());
      const clip = window.isSecureContext ? navigator.clipboard : undefined;
      if (!clip?.writeText) return legacy();
      clip.writeText(code).then(copied, legacy);
    });
    const status = note(copyNote, COLORS.gold);
    saveBox.append(row(copyBtn), status);

    saveBox.append(sectionTitle('Import'));
    const inp = textArea(false);
    inp.placeholder = 'Paste a code here';
    inp.value = importText;
    inp.addEventListener('input', () => (importText = inp.value));
    saveBox.append(inp);
    const msg = note(importMessage, COLORS.amber);
    saveBox.append(
      row(
        woodButton('Load', () => {
          const r = decodeSaveCode(inp.value);
          if (!r.ok) {
            importMessage = IMPORT_ERRORS[r.reason];
            msg.textContent = importMessage;
            return;
          }
          importMessage = '';
          importText = '';
          pending = { kind: 'import', save: r.save, profile: r.profile };
          panel.refresh();
        }),
      ),
      msg,
    );

    body.append(sectionTitle('Save code'));
    if (saveOpen) body.append(saveBox);
    body.append(
      row(
        woodButton(saveOpen ? 'Hide save code' : 'Save code...', () => {
          saveOpen = !saveOpen;
          panel.refresh();
        }, { variant: 'wood' }),
      ),
    );

    // Something wrong? A text block (version, device, errors) for the developer; stays on the device until she pastes it.
    body.append(sectionTitle('Trouble?'));
    const diagStatus = note('', COLORS.gold);
    body.append(
      row(
        woodButton('Copy diagnostic log', () => {
          void copyText(buildDiagnosticText()).then((ok) => (diagStatus.textContent = ok ? 'Copied' : "Couldn't copy on this device"));
        }),
      ),
      diagStatus,
    );

    body.append(sectionTitle('Start over'));
    body.append(
      row(
        woodButton('Start over…', () => {
          pending = { kind: 'startOver' };
          panel.refresh();
        }),
      ),
    );
  }

  return panel;
}
