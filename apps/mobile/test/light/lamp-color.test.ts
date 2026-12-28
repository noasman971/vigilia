import type { LiturgicalColor } from '@vigilia/liturgy-engine';
import { describe, expect, it } from 'vitest';
import { describeScreenShape, selectScreenMargins } from '../../src/layout/screen-shape.ts';
import {
  computeLampStrength,
  describeHalo,
  describeLampDot,
  fadeColor,
  type LampBase,
  type LampSetting,
} from '../../src/light/lamp-color.ts';
import { PRAYER_SIZES, SETTING_CHOICES } from '../../src/preferences/settings.ts';
import { describeReadingColumn } from '../../src/reading/reading-column.ts';
import { COLORS, THEME_NAMES } from '../../src/theme/tokens.ts';

const LIT_COLORS = ['violet', 'white', 'red', 'green', 'rose'] as const satisfies readonly LiturgicalColor[];
const BASES = ['background', 'blockLit'] as const satisfies readonly LampBase[];

/** Fenêtres essayées : petit téléphone, téléphone courant, tablette ; réglage du téléphone de 1 à 2. */
const WINDOWS = [320, 360, 390, 430, 768, 1024].flatMap((width) =>
  [1, 1.15, 1.3, 1.5, 2].map((fontScale) => ({ width, height: width * 2, fontScale })),
);

const EVERY_LAYOUT = WINDOWS.flatMap((window) =>
  PRAYER_SIZES.flatMap((prayerSize) =>
    SETTING_CHOICES.hand.flatMap((hand) =>
      SETTING_CHOICES.language.map((language) => {
        const shape = describeScreenShape(window, prayerSize);
        const { nearbyInk, haloRadius } = describeReadingColumn(shape, { hand, language, prayerSize });
        return { ink: nearbyInk, radius: haloRadius };
      }),
    ),
  ),
);

/** Chaque distance du texte à la lampe qu'une page de lecture peut donner, une seule fois. */
const LAYOUTS = [...new Map(EVERY_LAYOUT.map((layout) => [JSON.stringify(layout), layout])).values()];

const readChannels = (hex: string) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));

function measureLuminance(channels: readonly number[]): number {
  const [red, green, blue] = channels.map((channel) => {
    const share = channel / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/**
 * Contraste d'une encre à `distance` de la lampe, refait depuis le dégradé que l'écran reçoit : lecture des
 * paliers, opacité à cet endroit, couleur posée sur la surface. Rien n'est repris du module.
 */
function measureOnScreen(
  setting: LampSetting,
  surface: LampBase,
  ink: 'rubric' | 'inkSoft',
  distance: number,
) {
  const colors = COLORS[setting.theme];
  const stops = [...(describeHalo(setting) ?? '').matchAll(/rgba\(([\d.,]+)\) (\d+)%/g)].map((stop) => {
    const [red, green, blue, alpha] = stop[1]!.split(',').map(Number) as [number, number, number, number];
    return { glow: [red, green, blue], alpha, place: (Number(stop[2]) / 100) * setting.radius };
  });
  const next = stops.findIndex(({ place }) => place >= distance);
  const to = stops[Math.max(next, 1)]!;
  const from = stops[Math.max(next, 1) - 1]!;
  const share = (distance - from.place) / (to.place - from.place);
  const alpha = next === -1 ? 0 : from.alpha + share * (to.alpha - from.alpha);
  const under = readChannels(colors[surface]).map((channel, index) =>
    Math.round(channel * (1 - alpha) + from.glow[index]! * alpha),
  );
  const [low, high] = [measureLuminance(readChannels(colors[ink])), measureLuminance(under)].sort(
    (x, y) => x - y,
  ) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

describe('la lampe en lecture', () => {
  it.each(THEME_NAMES)('garde 4,5:1 aux signes rouges et à l’encre secondaire, thème %s', (theme) => {
    const settings = LAYOUTS.flatMap((layout) =>
      LIT_COLORS.flatMap((color) => BASES.map((base) => ({ theme, color, base, ...layout }))),
    );
    // La nappe s'arrête aux bords de la partie : le halo passe aussi sur le fond.
    const contrasts = settings.flatMap((setting) =>
      BASES.filter((surface) => surface === setting.base || setting.base === 'blockLit').flatMap(
        (surface) => [
          measureOnScreen(setting, surface, 'rubric', setting.ink.rubric ?? 0),
          measureOnScreen(setting, surface, 'inkSoft', setting.ink.inkSoft),
        ],
      ),
    );
    expect(Math.min(...settings.map(computeLampStrength))).toBeGreaterThan(0);
    expect(Math.min(...contrasts)).toBeGreaterThanOrEqual(4.5);
    expect(settings.length).toBeGreaterThan(500);
  });

  // Distances de l'étude (section 1.3) : signes à 27 dp, encre secondaire à 47 dp, rayon de 114 dp.
  const study = { radius: 114, ink: { rubric: 27, inkSoft: 47 } };
  /** Force de la maquette pour une page qu'on lit ; un jour blanc, en clair, demande plus. */
  const readWanted = (theme: LampSetting['theme'], color: LiturgicalColor) =>
    theme === 'light' ? (color === 'white' ? 0.78 : 0.34) : theme === 'dark' ? 0.3 : 0.21;

  it('a la force de la maquette, et ne la baisse que d’autant que le contraste le demande', () => {
    const lowered: string[] = [];
    for (const theme of THEME_NAMES) {
      for (const color of LIT_COLORS) {
        for (const base of BASES) {
          const setting = { theme, color, base, ...study };
          const strength = computeLampStrength(setting);
          const name = `${theme} ${color} ${base}`;
          expect(strength, name).toBeLessThanOrEqual(readWanted(theme, color));
          if (strength === readWanted(theme, color)) continue;
          lowered.push(name);
          const least = Math.min(
            ...BASES.filter((surface) => surface === base || base === 'blockLit').flatMap((surface) => [
              measureOnScreen(setting, surface, 'rubric', 27),
              measureOnScreen(setting, surface, 'inkSoft', 47),
            ]),
          );
          // 4,5:1, plus la marge d'arrondi et un pas de la recherche : pas plus sombre qu'il ne faut.
          expect(least, name).toBeLessThan(4.62);
        }
      }
    }
    // En clair, le fond crème laisse la force de la maquette ; « Église » a le moins de réserve.
    expect(lowered.filter((name) => name.startsWith('light'))).toEqual([]);
    expect(lowered.filter((name) => name.startsWith('church')).length).toBeGreaterThan(0);
  });
});

describe('le halo', () => {
  const far = { radius: 226, base: 'background' } as const;

  it("a la force de la maquette loin du petit texte, et s'éteint en noir", () => {
    expect(computeLampStrength({ theme: 'dark', color: 'violet', ...far })).toBe(0.42);
    expect(computeLampStrength({ theme: 'church', color: 'white', ...far })).toBe(0.26);
    expect(computeLampStrength({ theme: 'light', color: 'white', ...far })).toBe(0.78);
    expect(describeHalo({ theme: 'light', color: 'black', ...far })).toBeNull();
  });

  it.each(THEME_NAMES)('à l’installation, garde 4,5:1 à l’encre secondaire, thème %s', (theme) => {
    for (const { width, height, fontScale } of WINDOWS) {
      const { rail, margin, threadX } = selectScreenMargins(
        describeScreenShape({ width, height, fontScale }, 20),
      );
      const inkSoft = rail + margin - threadX;
      const radius = Math.min(width * 0.58, height * 0.34);
      for (const color of LIT_COLORS) {
        const setting = { theme, color, base: 'background', radius, ink: { inkSoft, rubric: null } } as const;
        expect(measureOnScreen(setting, 'background', 'inkSoft', inkSoft)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('fond la couleur avec le fond : en clair elle l’assombrit, dans le noir elle l’éclaire', () => {
    // #f4efe4 × #4d2569, puis #0a0705 et #a06884 en « screen ».
    expect(describeHalo({ theme: 'light', color: 'violet', ...far })).toBe(
      'radial-gradient(circle closest-side, rgba(74,35,94,0.34) 0%, rgba(74,35,94,0.1428) 34%, ' +
        'rgba(74,35,94,0.0408) 66%, rgba(74,35,94,0) 100%)',
    );
    expect(describeHalo({ theme: 'church', color: 'violet', ...far })).toContain('rgba(164,108,134,0.26) 0%');
  });

  it('finit dans sa propre couleur, pas dans du noir transparent', () => {
    expect(fadeColor('#fffefb', 0)).toBe('rgba(255,254,251,0)');
  });
});

describe('la pastille', () => {
  it('porte la couleur du jour, cernée', () => {
    expect(describeLampDot('light', 'white')).toEqual({ fill: '#fffdf7', border: COLORS.light.contour });
    // 55 % de #a78be0 et 45 % de #ece3d0.
    expect(describeLampDot('dark', 'violet')).toEqual({ fill: '#a78be0', border: 'rgba(198,179,217,1)' });
  });

  it('est éteinte en noir : le fond, cerné', () => {
    const { background, contour } = COLORS.church;
    expect(describeLampDot('church', 'black')).toEqual({ fill: background, border: contour });
  });
});
