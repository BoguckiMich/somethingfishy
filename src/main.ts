import './i18n/boot'; // first: the language is set before any other file keeps a text
import Phaser from 'phaser';
import { langFlag, pageParams } from './urlParams';
import { language } from './i18n';
import { sound } from './audio/sound';
import { isSandbox } from './core/save';
import { installHarness } from './devHarness';
import { loadFonts } from './font';
import { pickRenderScale } from './renderScale';
import { LakeScene } from './scenes/LakeScene';
import { GlasshouseScene } from './scenes/GlasshouseScene';
import { TableScene } from './scenes/TableScene';
import { setupUpdateToast } from './ui/updateToast';
import { createBootGuard } from './core/errorLog';
import { installErrorLog, logError } from './errorLog';
import { installWebglRecovery } from './webglRecovery';
import { showBootError } from './ui/bootError';

export const GAME_WIDTH = 360;
export const GAME_HEIGHT = 640;

// Errors go to the local log (slice 38); any that arrive before the first frames show the boot error card.
const bootGuard = createBootGuard(() => showBootError());
installErrorLog((e) => bootGuard.fail(e));
// Dev only: ?debug=booterror shows the boot error card at once (pageParams is empty in production).
const bootErrorFlag = pageParams().get('debug') === 'booterror';
if (bootErrorFlag) showBootError();

// Sound unlocks on the first tap; dev-flag URLs (the sandbox) never write the settings.
let storage: Storage | undefined;
try {
  storage = window.localStorage;
} catch {
  storage = undefined;
}
sound.init(storage, !isSandbox([...pageParams().keys()]));

// A new device took the phone's language (`i18n/boot.ts`): keep it, so a later change of the volume does not switch it back.
if (!langFlag() && sound.current.lang !== language()) sound.set({ ...sound.current, lang: language() });

// Phaser draws text on a canvas, so the pixel font must be ready before any text is created.
setupUpdateToast();

/** The font came after the game had started: the text already on the canvas is drawn again with it. */
let game: Phaser.Game | undefined;
function redrawTexts(): void {
  for (const scene of game?.scene.getScenes(true) ?? []) for (const o of scene.children.list) if (o instanceof Phaser.GameObjects.Text) o.style.update(true); // measures the line height again too
}

if (!bootErrorFlag) void loadFonts(redrawTexts).then(() => {
  const k = pickRenderScale();
  game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_WIDTH * k, // backing store at device resolution; LakeScene zooms its camera by k
  height: GAME_HEIGHT * k,
  pixelArt: true,
  audio: { noAudio: true }, // all sound is ours (src/audio), none of it goes through Phaser
  backgroundColor: '#1b2b3a',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [LakeScene, GlasshouseScene, TableScene],
  });
  game.events.on(Phaser.Core.Events.POST_STEP, () => bootGuard.frame());
  game.events.once(Phaser.Core.Events.READY, () => installWebglRecovery(game!.canvas));
  game.events.once(Phaser.Core.Events.READY, () => installHarness(game!));
  // pixelArt makes the canvas nearest-neighbour; when the CSS size is not the backing size (non-integer
  // phone scale) a smooth resample keeps the hi-res text clean instead of dropping pixels.
  game.events.once(Phaser.Core.Events.READY, () => {
    const exact = Math.abs(Math.min(window.innerWidth / GAME_WIDTH, window.innerHeight / GAME_HEIGHT) * (window.devicePixelRatio || 1) - k) < 0.02;
    if (!exact) game!.canvas.style.imageRendering = 'auto';
  });
}).catch((e: unknown) => {
  // The game could not be created at all (WebGL missing, a bad scene, ...).
  logError('boot', e);
  showBootError();
});
