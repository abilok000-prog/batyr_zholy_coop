export type Outfit = 'shirt' | 'coat' | 'chapan-red' | 'chapan-moss' | 'chapan-steel';
export type Pose = 'idle' | 'walk' | 'cheer' | 'think' | 'wave';

export interface HeroOptions {
  /** true: девочка, иначе мальчик */
  girl?: boolean;
  /** null или неизвестное значение: мальчик `shirt`, девочка `coat` */
  outfit?: Outfit | string | null;
  /** по умолчанию `idle` */
  pose?: Pose;
  /** крутить пальцем по горизонтали; вертикальная прокрутка страницы остаётся */
  drag?: boolean;
  /** исходный поворот в радианах: 0 лицом к зрителю, плюс влево от героя */
  turn?: number;
  /** круглая подставка */
  floor?: boolean;
}

export interface MedalOptions {
  /** URL или data URL картинки медали (квадрат, круг с золотым ободом) */
  image?: string | null;
  /** 0..5: сколько частей обода горит; 0 — медаль приглушена, 5 — полный блеск */
  parts?: number;
  /** медленное вращение */
  spin?: boolean;
  /** true запускает вылет с искрами (около 1 с); каждый set({pop:true}) повторяет */
  pop?: boolean;
}

export interface Handle<T> {
  /** частичное обновление; после destroy() ничего не делает */
  set(options: Partial<T>): void;
  destroy(): void;
  /** true, когда нарисован первый кадр; false, если 3D недоступно или destroy() был раньше */
  readonly ready: Promise<boolean>;
}

/**
 * false, если WebGL2 недоступен. Ленивый: импорт ничего не создаёт,
 * проверка идёт при первом `await`/`then`.
 */
export const ready: Promise<boolean>;
export const OUTFITS: readonly Outfit[];

/**
 * Рисует в canvas, который добавляется внутрь `el` и занимает его целиком. У `el` должен быть размер.
 * После первого кадра на `el` появляется атрибут `data-zhol3d="on"`: по нему удобно прятать запасную картинку.
 */
export function hero(el: HTMLElement | null, options?: HeroOptions): Handle<HeroOptions>;
export function medal(el: HTMLElement | null, options?: MedalOptions): Handle<MedalOptions>;

/** Отладка: счётчики видеопамяти и расписания. Странице не нужен, состав может меняться. */
export function _info(): Record<string, unknown>;
