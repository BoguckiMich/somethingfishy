import { describe, expect, it } from 'vitest';
import { SPECIES } from '../core/data/fish';
import { FISH_ART, FISH_LARGE } from './fishSprites';
import { FISH_CLASSES, FISH_ICON_WIDTH_RANGE, fishIcon, fishSilhouette, fishVariant } from './fishVariants';
import { PAL } from './palette';
import { TRANSPARENT, type Sprite } from './pixelGrid';

const IDS = SPECIES.map((s) => s.id);
const colorsOf = (s: Sprite) => new Set(Array.from(s.pixels).filter((c) => c !== TRANSPARENT));
const opaque = (s: Sprite) => Array.from(s.pixels).map((c) => c !== TRANSPARENT);

/** The quarry's trophies and legendary (slice 35e) are drawn big on purpose: they may be wider than the pike. */
const BIG_UNIQUE = ['glassPike', 'miner', 'ironjaw', 'harbourmaster', 'silverKing', 'oldFlat', 'otherAngler', 'frostjaw', 'firstborn'];
/** The sea's two long fish (slice 51b): the garfish (needle and beak) and the conger eel are as wide as the biggest lake fish. */
const LONG_SEA = ['garfish', 'conger'];

describe('large fish sprites', () => {
  it('has hand art for every species in the roster', () => {
    for (const id of IDS) expect(FISH_LARGE[id], id).toBeDefined();
    expect(Object.keys(FISH_LARGE).sort()).toEqual([...IDS].sort());
  });

  it('are outlined, contain their eye, and never use the outline colour inside', () => {
    for (const id of IDS) {
      const art = FISH_ART[id];
      expect(Object.values(art.colors), id).not.toContain(PAL.outline);
      const s = FISH_LARGE[id];
      expect(colorsOf(s).has(PAL.outline), id).toBe(true);
      expect(colorsOf(s).has(art.colors[art.eye]), id).toBe(true);
    }
  });

  it('roughly follow real size (px width incl. outline) and the roster order', () => {
    const w = (id: string) => FISH_LARGE[id].width;
    const want: Record<string, number> = { bleak: 18, roach: 22, rudd: 22, perch: 22, crucian: 20, tench: 28, bream: 30, carp: 34, zander: 34, ide: 26, asp: 34, burbot: 38, eel: 40, pike: 40, catfish: 44, pale: 52, goldenTench: 28, mossback: 38, silverGhost: 22, trout: 28, grayling: 28, nase: 24, chub: 26, barbel: 34, vimba: 26, lantern: 30, barbelKing: 38, ferryPike: 38, ferryman: 48, orfe: 28, ruffe: 21, vendace: 25, whitefish: 31, lamprey: 38, oldCopper: 38, glassPike: 46, miner: 46, ironjaw: 52, herring: 28, mackerel: 34, flounder: 32, garfish: 46, seabass: 38, cod: 39, conger: 46, harbourmaster: 44, silverKing: 42, oldFlat: 46, otherAngler: 46, frostjaw: 46, firstborn: 52, blindCrucian: 20, glowGudgeon: 21, caveCatfish: 35 };
    for (const id of IDS) expect(Math.abs(w(id) - want[id]), id).toBeLessThanOrEqual(3);
    for (const id of IDS) if (id !== 'bleak') expect(w('bleak')).toBeLessThan(w(id));
    for (const big of ['catfish', 'pike', 'eel']) for (const id of IDS) if (!['catfish', 'pike', 'eel', 'pale', 'ferryman', ...BIG_UNIQUE, ...LONG_SEA].includes(id)) expect(w(big)).toBeGreaterThan(w(id));
    for (const id of IDS) if (id !== 'pale' && id !== 'ironjaw') expect(w('pale')).toBeGreaterThanOrEqual(w(id)); // the biggest fish of all (the Ironjaw, a chunky placoderm, ties it)
    expect(w('catfish')).toBeGreaterThanOrEqual(w('pike'));
  });
});

describe('fish variants', () => {
  it('every species has all three size classes, an icon and a silhouette', () => {
    for (const id of IDS) {
      for (const cls of FISH_CLASSES) expect(fishVariant(id, cls).width, `${id}/${cls}`).toBeGreaterThan(0);
      expect(fishIcon(id).width).toBeGreaterThan(0);
      expect(fishSilhouette(id).width).toBeGreaterThan(0);
    }
  });

  it('medium is about 75% and small about 55% of the large width, icon 18-34 wide', () => {
    for (const id of IDS) {
      const large = fishVariant(id, 2).width;
      expect(large).toBe(FISH_LARGE[id].width);
      expect(Math.abs(fishVariant(id, 1).width - large * 0.75), id).toBeLessThanOrEqual(2);
      expect(Math.abs(fishVariant(id, 0).width - large * 0.55), id).toBeLessThanOrEqual(2);
      expect(fishIcon(id).width).toBeGreaterThanOrEqual(FISH_ICON_WIDTH_RANGE[0]);
      expect(fishIcon(id).width).toBeLessThanOrEqual(FISH_ICON_WIDTH_RANGE[1]);
    }
  });

  it('stay crisp: only colours of the large sprite, with outline and eye kept', () => {
    for (const id of IDS) {
      const art = FISH_ART[id];
      const src = colorsOf(FISH_LARGE[id]);
      const variants = [fishVariant(id, 0), fishVariant(id, 1), fishIcon(id)];
      for (const v of variants) {
        for (const c of colorsOf(v)) expect(src.has(c), id).toBe(true);
        expect(colorsOf(v).has(PAL.outline), id).toBe(true);
        expect(colorsOf(v).has(art.colors[art.eye]), `${id} eye`).toBe(true);
      }
    }
  });

  it('keep a closed outline (no body pixel touches transparency)', () => {
    for (const id of IDS) {
      const thin = new Set(Object.entries(FISH_ART[id].colors).filter(([k]) => FISH_ART[id].thin?.includes(k)).map(([, v]) => v));
      for (const v of [fishVariant(id, 0), fishVariant(id, 1), fishVariant(id, 2), fishIcon(id)]) {
        const at = (x: number, y: number) => (x < 0 || y < 0 || x >= v.width || y >= v.height ? TRANSPARENT : v.pixels[y * v.width + x]);
        for (let y = 0; y < v.height; y++) {
          for (let x = 0; x < v.width; x++) {
            const c = at(x, y);
            if (c === TRANSPARENT || c === PAL.outline || thin.has(c)) continue;
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) expect(at(x + dx, y + dy), `${id} ${x},${y}`).not.toBe(TRANSPARENT);
          }
        }
      }
    }
  }, 30_000);

  it('keep the size order in every class: bleak smallest, catfish/pike/eel biggest', () => {
    for (const cls of FISH_CLASSES) {
      const w = (id: string) => fishVariant(id, cls).width;
      for (const id of IDS) if (id !== 'bleak') expect(w('bleak'), `${cls} ${id}`).toBeLessThanOrEqual(w(id));
      for (const big of ['catfish', 'pike', 'eel']) for (const id of IDS) if (!['catfish', 'pike', 'eel', 'pale', 'ferryman', ...BIG_UNIQUE, ...LONG_SEA].includes(id)) expect(w(big), `${cls} ${big}>${id}`).toBeGreaterThan(w(id));
    }
  });

  it('silhouette keeps the alpha mask of the large sprite in one flat colour', () => {
    for (const id of IDS) {
      const sil = fishSilhouette(id);
      expect(opaque(sil)).toEqual(opaque(FISH_LARGE[id]));
      expect(colorsOf(sil).size).toBe(1);
    }
  });
});
