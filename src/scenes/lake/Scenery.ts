import Phaser from 'phaser';
import { PEOPLE_SCALE, figure, createFeatureTextures, ensureSignTexture, repaintSky, TEX, winterBottomColor, ensureTrophyBoardTexture } from '../../art/textures';
import { Z } from '../layers';
import { multiply } from '../fxMath';
import { CampView, POST_BASES, type CampFrame, type Firefly } from '../CampView';
import { GLINT_N, WeatherView, type Sparkle, type UnderWaterHook, type WeatherFrame } from '../WeatherView';
import { OutfitView } from '../OutfitView';
import { PartyView } from '../PartyView';
import { XmasWorld } from '../XmasWorld';
import { inWinter } from '../../core/christmas/season';
import { showBottleCard } from '../../ui/bottleCard';
import { StoryView } from '../StoryView';
import { lineText } from '../../core/story/story';
import { FinaleView } from '../FinaleView';
import { boatNote, claimBoat, claimStar } from '../../core/moments/moments';
import { MomentsView } from '../MomentsView';
import { sound } from '../../audio/sound';
import { cssColor, lerpColor, letterboxBands, moonArc, sunArc, type DayLook } from '../../art/dayCycle';
import { distanceToY, FAR_SHORE_Y, NEAR_SHORE_TOP, SHORE_Y, W } from '../../art/layout';
import { PAL } from '../../art/palette';
import { mulberry32 } from '../../art/raster';
import { ALEX_CENTRE_X, ALEX_HANDS_KEY, SHOW_OFF_FISH_ANCHOR, alexKey } from '../../art/characters';
import { fishKey } from '../../art/fishArt';
import { carKey } from '../../art/carArt';
import { DanceView } from '../DanceView';
import { featurePlacements } from '../../art/featureArt';
import { shadowField, type Shadow } from '../../core/shadows';
import { ShadowView } from '../ShadowView';
import { BOAT_NOTE } from '../../core/data/rare';
import { SpinView } from '../SpinView';
import { CatchBarView } from '../CatchBarView';
import { LineFightView } from '../LineFightView';
import { inDockBed, bowlHasFood, trophyCheer } from '../companions/behaviour';
import { CompanionView } from '../companions/CompanionView';
import { enqueueToast } from '../../core/toastQueue';
import { ALEX_POS } from './shared';
import type { LakeScene } from '../LakeScene';

/** What this part reads and calls on the lake scene. */
type Host = Phaser.Scene & Pick<
  LakeScene,
  | 'action' | 'camp' | 'carPos' | 'chapters' | 'clock' | 'companions' | 'elapsed' | 'finale' | 'fishShadows' | 'happenings' | 'hud' | 'loc' | 'moments'
  | 'outfit' | 'panel' | 'place' | 'player' | 'rig' | 'riverFlowRate' | 'season' | 'setPlayer' | 'shoreArt' | 'spin' | 'spots' | 'state' | 'story'
  | 'swallowUp' | 'today' | 'weather' | 'windows'
>;

/** The picture of the place: built once, then tinted by the hour and the weather. */
export class Scenery {
  // Scenery images (tinted by the day cycle).
  private sunImg!: Phaser.GameObjects.Image;
  private moonImg!: Phaser.GameObjects.Image;
  private cloudImgs: { img: Phaser.GameObjects.Image; y: number; speed: number; x: number }[] = [];
  private waterImg!: Phaser.GameObjects.Image;
  private reflectionImg!: Phaser.GameObjects.Image;
  private worldImgs: Phaser.GameObjects.Image[] = [];
  /** Drift clock of the water dashes: runs slower while the lake is still. */
  driftT = 0;
  // Per-frame graphics layers.
  private stars!: Phaser.GameObjects.Graphics;
  private waterGlow!: Phaser.GameObjects.Graphics;
  /** The water's sparkles, the river's foam and rope, the rain and the fog (WeatherView). */
  weatherView!: WeatherView;
  private starPoints: { x: number; y: number; phase: number; big: boolean }[] = [];
  private sparkles: Sparkle[] = [];
  private flies: Firefly[] = [];
  private glintSpeed: number[] = [];
  private glintPhase: number[] = [];
  lastSkyKey = -1;
  private lastGlowKey = -1;
  /** The stones' picture (Quiet Lake only). */
  private stonesImg: Phaser.GameObjects.Image | null = null;
  /** The quarry's own layers, drawn inside the water pass between the rain rings and the glitter (see WeatherView.drawWaterFx). */
  readonly underWaterFx: UnderWaterHook = (t, lightLevel, still, rainVis, sparkleColor) => {
    const worldTint = this.weatherView.frame.look.worldTint;
    this.h.fishShadows.shadowView?.draw(this.h.fishShadows.shadows, (sh: Shadow) => this.h.fishShadows.shadowClarity(sh.life, sh.phase), (c: number) => multiply(c, worldTint));
    this.h.place.drawUnderWater(t, lightLevel * still * (1 - 0.7 * rainVis) * (1 - 0.5 * this.h.weather.weatherVis('fog')), worldTint, sparkleColor);
  };

  constructor(private readonly h: Host) {}

  /** Static scenery: placed once; only tints and a few small effects change afterwards. */
  buildScenery(): void {
    const img = (key: string, x: number, y: number, depth: number, tinted = true) => {
      const i = this.h.add.image(x, y, key).setOrigin(0, 0).setDepth(depth);
      if (tinted) this.worldImgs.push(i);
      return i;
    };

    img(TEX.sky, 0, 0, Z.sky, false);
    this.stars = this.h.add.graphics().setDepth(Z.stars);
    this.sunImg = this.h.add.image(0, 0, TEX.sun).setDepth(Z.celestial);
    this.moonImg = this.h.add.image(0, 0, TEX.moon).setDepth(Z.celestial);

    const cloudSpecs = [
      { key: TEX.clouds[0], x: 40, y: 34, speed: 3 },
      { key: TEX.clouds[1], x: 210, y: 62, speed: 2 },
      { key: TEX.clouds[2], x: 300, y: 18, speed: 4 },
    ];
    for (const c of cloudSpecs) {
      const i = this.h.add.image(c.x, c.y, c.key).setOrigin(0, 0).setDepth(Z.clouds);
      this.cloudImgs.push({ img: i, x: c.x, y: c.y, speed: c.speed });
    }

    const place = this.h.place.look;
    place.textures?.(this.h);
    img(place.farShore, 0, place.farShoreAt.y, place.farShoreAt.depth);
    this.waterImg = img(place.water, 0, FAR_SHORE_Y, Z.water, false);
    this.waterGlow = this.h.add.graphics().setDepth(Z.waterGlow);
    this.reflectionImg = this.h.add.image(0, place.reflectionAt.y, place.reflection[0]).setOrigin(0, 0).setDepth(Z.reflection).setAlpha(place.reflectionAt.alpha);
    // The water's sparkles, eerie wash, the river's foam and rope, and the weather's fog and rain layers (the layout arrays are filled further down).
    this.weatherView = new WeatherView(this.h, this.h.loc.background === 'river', { sparkles: this.sparkles, glintSpeed: this.glintSpeed, glintPhase: this.glintPhase }, this.weatherFrame(this.h.weather.look2(), {} as WeatherFrame));

    for (const [key, x, y] of place.decor) {
      const i = this.h.add.image(x, y, key).setOrigin(0, key === TEX.reed ? 1 : 0).setDepth(Z.waterDecor);
      this.worldImgs.push(i);
    }

    this.buildFeatures();

    img(place.nearShore, 0, NEAR_SHORE_TOP, Z.nearShore);
    img(place.dock, this.h.spots.dock.x, this.h.spots.dock.y, Z.dock);
    this.h.place.build((i) => this.worldImgs.push(i));
    // The fish shadows (slice 35c) swim under the shimmer (waterFx + 0.2) and above the water and its reflection.
    if (this.h.loc.shadowBands) {
      this.h.fishShadows.shadowArea = shadowField(this.h.loc, distanceToY, 30, 330, (x, y) => place.onWater?.(Math.round(x), Math.round(y), 4) ?? true);
      this.h.fishShadows.shadowView = new ShadowView(this.h, Z.waterFx + 0.1);
    }
    // Dock posts standing in the water.
    for (const [x, base] of place.post ? POST_BASES : []) {
      const p = this.h.add.image(x, base, place.post!).setOrigin(0.5, 1).setDepth(Z.posts);
      this.worldImgs.push(p);
    }
    if (!place.sky) {
      this.sunImg.setVisible(false);
      this.moonImg.setVisible(false);
      this.stars.setVisible(false);
      for (const c of this.cloudImgs) c.img.setVisible(false);
    }
    this.h.camp = new CampView(this.h.spots, this.flies, (...imgs) => this.worldImgs.push(...imgs), this.campFrame(this.h.weather.look2(), 0, {} as CampFrame));
    this.h.camp.addPostLayer(this.h);

    this.h.rig.alexImg = this.h.add.image(ALEX_POS.x, ALEX_POS.y, figure(this.h, alexKey('forward', 0))).setOrigin(0, 0).setScale(PEOPLE_SCALE).setDepth(Z.angler);
    this.worldImgs.push(this.h.rig.alexImg);
    this.h.rig.showOffFish = this.h.add
      .image(ALEX_POS.x + SHOW_OFF_FISH_ANCHOR.x, ALEX_POS.y + SHOW_OFF_FISH_ANCHOR.y, fishKey('perch', 0))
      .setOrigin(0, 0)
      .setDepth(Z.angler + 0.5)
      .setVisible(false);
    this.worldImgs.push(this.h.rig.showOffFish);
    // Her hands go over the fish so they grip it.
    this.h.rig.showOffHands = this.h.add.image(ALEX_POS.x, ALEX_POS.y, figure(this.h, ALEX_HANDS_KEY)).setOrigin(0, 0).setScale(PEOPLE_SCALE).setDepth(Z.angler + 0.6).setVisible(false);
    this.worldImgs.push(this.h.rig.showOffHands);
    this.h.companions = new CompanionView(this.h, this.h.spots);
    this.h.weather.danceView = new DanceView(this.h, this.h.spots.camp.fire);
    // The car's shadow and picture, the lantern and its glow, the fade.
    this.h.shoreArt.carFx = this.h.add.graphics().setDepth(Z.postFx - 0.2);
    this.h.shoreArt.carImg = this.h.add.image(this.h.carPos.x, this.h.carPos.y, carKey('closed')).setOrigin(0, 0).setDepth(Z.postFx).setVisible(!this.h.loc.cave);
    this.worldImgs.push(this.h.shoreArt.carImg);
    this.h.outfit = new OutfitView(this.h, () => undefined);
    this.h.outfit.setPlayer(this.h.player);
    this.h.season.xmasWorld = new XmasWorld(this.h, { background: this.h.loc.background, postBases: POST_BASES, addWorld: (i) => this.worldImgs.push(i) });
    this.h.season.party = new PartyView(this.h, {
      sayPajkel: (text) => this.h.companions.say(text),
      sayAlex: () => undefined,
      partyHats: () => this.h.outfit.partyOn(),
      dogCheer: () => trophyCheer(this.h.companions.state),
      dogHeart: () => this.h.companions.heart(),
      dogAt: () => {
        const d = this.h.companions.state.dog;
        return { x: d.x, y: d.y, face: d.face };
      },
      alexHead: () => ({ x: ALEX_POS.x + ALEX_CENTRE_X, y: ALEX_POS.y + 11 }),
    });
    this.h.camp.addLantern(this.h);
    this.h.shoreArt.crateImg = this.h.add.image(this.h.spots.crate.x, this.h.spots.crate.y, TEX.crate).setOrigin(0.5, 1).setDepth(Z.angler - 0.2);
    this.worldImgs.push(this.h.shoreArt.crateImg);
    this.h.shoreArt.crateFx = this.h.add.graphics().setDepth(Z.angler - 0.1);
    // The skipping stones (slice 26): where the place has them (Quiet Lake), flat grey pebbles on the shore.
    this.stonesImg = this.h.spots.stones ? this.h.add.image(this.h.spots.stones.x, this.h.spots.stones.y, TEX.stones).setOrigin(0, 0).setDepth(Z.angler - 0.25) : null;
    if (this.stonesImg) this.worldImgs.push(this.stonesImg);
    this.h.shoreArt.signImg = this.h.add.image(this.h.spots.sign.x, this.h.spots.sign.y, ensureSignTexture(this.h, this.h.shoreArt.signLook())).setOrigin(0.5, 1).setDepth(Z.angler - 0.2);
    this.worldImgs.push(this.h.shoreArt.signImg);
    this.h.shoreArt.trophyImg = this.h.add.image(this.h.spots.trophy.x, this.h.spots.trophy.y, ensureTrophyBoardTexture(this.h, [])).setOrigin(0.5, 1).setDepth(Z.angler - 0.2).setVisible(false);
    this.worldImgs.push(this.h.shoreArt.trophyImg);
    this.h.shoreArt.glintFx = this.h.add.graphics().setDepth(Z.angler + 0.45);
    this.h.camp.addCamp(this.h);
    if (place.camp) this.h.camp.addSoftLight(this.h, place.glitter ? (x, y) => place.onWater?.(x, y, 3) ?? true : null);
    this.h.action = this.h.add.graphics().setDepth(Z.action);
    this.h.rig.bobberImg = this.h.add.image(0, 0, TEX.bobber).setDepth(Z.bobber).setVisible(false);
    this.h.camp.addFireflyLayer(this.h);
    this.h.rig.catchBar = new CatchBarView(this.h);
    this.h.rig.lineView = new LineFightView(this.h);
    this.h.spin = new SpinView(this.h, { toast: (t) => this.h.hud.showToast(t), queueToast: (t) => (this.h.hud.pendingToasts = enqueueToast(this.h.hud.pendingToasts, t)) });
    this.h.moments = new MomentsView(
      this.h,
      {
        sfx: (name) => sound.play(name),
        claimStar: () => {
          const r = claimStar(this.h.player, Math.random);
          this.h.setPlayer(r.player);
          return r.coins;
        },
        openBottle: () => this.h.happenings.openBottleCard(),
        claimBoat: () => {
          const r = claimBoat(this.h.player, Math.random);
          this.h.setPlayer(r.player);
          // An empty boat may hold a folded hint about a river trophy (slice 25f); the card needs her idle, else it was only a boat.
          const text = r.worms === 0 && this.h.state.kind === 'idle' && !this.h.panel ? boatNote(this.h.player.log, this.h.loc.id, Math.random) : undefined;
          if (text) {
            this.h.swallowUp = false;
            this.h.panel = showBottleCard({ noteId: 'boat', text, worms: 0 }, () => (this.h.panel = null), BOAT_NOTE.title);
          }
          return { worms: r.worms, note: !!text };
        },
        claimFossil: () => this.h.happenings.openFossilCard(false),
        claimRockFind: (find) => this.h.happenings.claimRockFind(find),
        holdBeam: (ms) => this.h.place.holdBeam(ms),
      },
      Math.random,
    );

    this.h.story = new StoryView(this.h, {
      sfx: (name) => sound.play(name),
      tapBottle: () => this.h.chapters.openStoryBottle(),
      finished: (seen) => this.h.chapters.storyFinished(seen),
      tapFossil: () => this.h.chapters.openStoryFossil(),
    });

    this.h.finale = new FinaleView(this.h, {
      sfx: (name) => sound.play(name),
      say: () => this.h.companions.say(lineText('s5') ?? ''),
      tapped: () => this.h.chapters.openFinaleCards(),
      finished: () => undefined,
    });

    // Fixed random layouts for stars, sparkles and fireflies.
    const rnd = mulberry32(77);
    for (let i = 0; i < 46; i++) {
      this.starPoints.push({ x: Math.floor(rnd() * W), y: 3 + Math.floor(rnd() * 112), phase: rnd() * 6.28, big: i % 9 === 0 });
    }
    for (let i = 0; i < GLINT_N; i++) {
      this.glintSpeed.push(1.5 + rnd() * 3);
      this.glintPhase.push(rnd() * 6.28);
    }
    for (let i = 0; i < 46; i++) {
      const sp = {
        x: Math.floor(rnd() * W),
        y: FAR_SHORE_Y + 10 + Math.floor(Math.pow(rnd(), 0.8) * (SHORE_Y - FAR_SHORE_Y - 24)),
        phase: rnd() * 6.28,
        speed: 0.8 + rnd() * 1.6,
      };
      if (place.onWater && !place.onWater(sp.x, sp.y, 3)) continue;
      this.sparkles.push(sp);
    }
    for (let i = 0; i < 16; i++) {
      this.flies.push({
        x: rnd() * W,
        y: 468 + rnd() * 150,
        ax: 8 + rnd() * 16,
        ay: 5 + rnd() * 10,
        sx: 0.3 + rnd() * 0.5,
        sy: 0.4 + rnd() * 0.6,
        phase: rnd() * 6.28,
        blink: 0.8 + rnd() * 1.2,
      });
    }
  }

  /** The pictures of the place's water features (slice 54): scenery on the water, tinted with the rest of the world, a few of them pulsing slowly. */
  private buildFeatures(): void {
    const features = this.h.loc.features;
    if (!features || this.h.place.look.featuresPainted) return;
    const bend = (x: number) => this.h.place.bend(x);
    const placements = features.flatMap((f) => featurePlacements(f, bend));
    createFeatureTextures(this.h, placements);
    for (const p of placements) {
      const i = this.h.add.image(p.x, p.y, p.key).setOrigin(p.origin === 'bottomMiddle' ? 0.5 : 0, p.origin === 'topLeft' ? 0 : 1).setDepth(Z.waterDecor + (p.z ?? 0)).setAlpha(p.alpha ?? 1).setFlipX(p.flipX === true);
      this.worldImgs.push(i);
      if (p.pulse) this.h.tweens.add({ targets: i, alpha: p.pulse.to, duration: p.pulse.periodMs, delay: p.pulse.delayMs, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }

  /** Sky, sun, moon, clouds, stars and every tint for the current time of day. */
  applyLook(look: DayLook): void {
    // Repaint the sky gradient when its colours moved (about every 2 in-game minutes).
    const skyKey = Math.floor(this.h.clock.minute / 2) * 64 + Math.round(this.h.weather.weatherBlend * 40);
    if (skyKey !== this.lastSkyKey) {
      this.lastSkyKey = skyKey;
      repaintSky(this.h, look.skyTop, look.skyBottom);
      this.paintBands(look);
    }
    const glowKey = Math.floor(this.h.clock.minute / 4);
    if (glowKey !== this.lastGlowKey) {
      this.lastGlowKey = glowKey;
      this.waterGlow.clear();
      const bands = this.h.place.look.sky ? 22 : 0;
      for (let i = 0; i < bands; i++) {
        const a = 0.46 * Math.pow(1 - i / bands, 2.2);
        this.waterGlow.fillStyle(look.skyBottom, a).fillRect(0, FAR_SHORE_Y + i * 11, W, 11);
      }
    }

    for (const i of this.worldImgs) i.setTint(look.worldTint);
    this.waterImg.setTint(look.waterTint);
    this.reflectionImg.setTint(look.waterTint);
    this.reflectionImg.setTexture(this.h.place.look.reflection[Math.floor(this.h.elapsed / 650) % 3]);
    this.h.place.tint(look);

    // Sun and moon on their arcs, rising behind the hills.
    const horizonY = this.h.place.look.horizonY;
    const topY = 26;
    const sun = sunArc(this.h.clock.minute);
    this.sunImg
      .setPosition(Math.round(sun.x * W), Math.round(horizonY - sun.height * (horizonY - topY)))
      .setAlpha(look.sunAlpha * this.h.weather.skyClear())
      .setTint(lerpColor(0xffffff, 0xff9c5a, Math.max(0, 1 - sun.height * 2.4)));
    const moon = moonArc(this.h.clock.minute);
    this.moonImg
      .setPosition(Math.round(moon.x * W), Math.round(horizonY - moon.height * (horizonY - topY)))
      .setAlpha(look.moonAlpha * this.h.weather.skyClear());

    for (const c of this.cloudImgs) {
      const x = ((c.x + (this.h.elapsed / 1000) * c.speed * (1 + 1.2 * this.h.weather.weatherVis('windy'))) % (W + 80)) - 60;
      c.img.setPosition(Math.round(x), c.y).setTint(look.cloudTint).setAlpha(0.94 - look.starAlpha * 0.3);
    }

    // Twinkling stars.
    const sg = this.stars;
    sg.clear();
    if (look.starAlpha > 0.02) {
      for (const st of this.starPoints) {
        const tw = 0.55 + 0.45 * Math.sin(this.h.elapsed / 600 + st.phase);
        const a = look.starAlpha * tw * this.h.weather.skyClear();
        sg.fillStyle(PAL.white, a).fillRect(st.x, st.y, 1, 1);
        if (st.big) {
          sg.fillStyle(PAL.white, a * 0.5);
          sg.fillRect(st.x - 1, st.y, 1, 1).fillRect(st.x + 1, st.y, 1, 1).fillRect(st.x, st.y - 1, 1, 1).fillRect(st.x, st.y + 1, 1, 1);
        }
      }
    }
  }

  /**
   * Tall phones (slice 22c): the page around the 360 x 640 game is painted like the world, the sky's top colour
   * above and the grass below, so the letterbox bands read as more lake instead of a navy strip.
   */
  private paintBands(look: DayLook): void {
    try {
      const b = letterboxBands(look, this.h.place.groundColor() ?? (inWinter(this.h.today) ? winterBottomColor(this.h.place.look.nearShore) : undefined));
      const css = `linear-gradient(to bottom, ${cssColor(b.top)} 50%, ${cssColor(b.bottom)} 50%)`;
      document.documentElement.style.background = css;
      document.body.style.background = css;
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', cssColor(b.top));
    } catch {
      // no DOM or a locked-down page: the bands just stay navy
    }
  }

  /** Writes this frame's numbers into the water and weather view's frame (the view never reads the scene). */
  weatherFrame(look: DayLook, f: WeatherFrame): WeatherFrame {
    f.look = look;
    f.elapsed = this.h.elapsed;
    f.minute = this.h.clock.minute;
    f.background = this.h.loc.background;
    f.weatherId = this.h.weather.weatherId();
    f.weatherBlend = this.h.weather.weatherBlend;
    f.rainVis = this.h.weather.weatherVis('rain');
    f.snowy = !this.h.loc.cave && (this.h.loc.ice === true || inWinter(this.h.today));
    f.fogVis = this.h.weather.weatherVis('fog');
    f.windyVis = this.h.weather.weatherVis('windy');
    f.skyClear = this.h.weather.skyClear();
    f.eerieCalm = this.h.windows.eerieCalm;
    f.eerieTint = this.h.windows.eerieTint;
    f.noonK = this.h.windows.noonK;
    f.driftT = this.driftT;
    f.riverFlowRate = this.h.riverFlowRate();
    f.ferryProgress = this.h.windows.ferryNow.progress;
    f.ferrySway = this.h.windows.ferryNow.sway;
    return f;
  }

  /** Writes this frame's numbers into the camp view's frame (the view never reads the scene). */
  campFrame(look: DayLook, deltaMs: number, f: CampFrame): CampFrame {
    f.look = look;
    f.deltaMs = deltaMs;
    f.elapsed = this.h.elapsed;
    f.minute = this.h.clock.minute;
    // Underground there is no camp and no dock lantern of the camp's own (the cave view draws hers).
    f.player = this.h.loc.cave ? { ...this.h.player, camp: [], nightKit: false } : this.h.player;
    f.underground = this.h.loc.cave === true;
    f.weatherId = this.h.weather.weatherId();
    f.rainVis = this.h.weather.weatherVis('rain');
    f.eerieCalm = this.h.windows.eerieCalm;
    const comp = this.h.companions?.state;
    f.bowlHasFood = comp ? bowlHasFood(comp) : false;
    f.bedOccupied = comp ? inDockBed(comp) : false;
    // During the weather dance the real Pajkel is hidden: sort the camp's fire by its own feet, so the dancer (DanceView, behind or in front by his angle) goes round it.
    f.pajY = this.h.weather.dance ? this.h.spots.camp.fire.y + 1 : comp ? comp.paj.y : 0;
    f.trophyBoard = this.h.shoreArt.trophyImg?.visible === true;
    f.quarry = this.h.loc.background === 'quarry';
    return f;
  }
}
