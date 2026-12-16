import { PLANET_DEFS, SPECTRAL_DEFS, TAROT_DEFS } from '../data/consumables';
import { JOKER_DEFS, JOKER_MAP } from '../data/jokers';
import {
  BOSS_BLIND_DEFS,
  DECK_DEFS,
  DECK_MAP,
  SKIP_TAG_DEFS,
  STAKE_DEFS,
  VOUCHER_DEFS,
  VOUCHER_MAP,
} from '../data/vouchers_blinds_decks';
import { PokerHandType, RunState } from '../types/game';

export const PROGRESS_STORAGE_KEY = 'balatro_clone_progress_v1';

export interface CumulativeProgressStats {
  runsLost: number;
  runsWon: number;
  handsPlayed: number;
  faceCardsPlayed: number;
  jokersSold: number;
  cardsSold: number;
  cardsPlayed: number;
  cardsDiscarded: number;
  shopSpent: number;
  vouchersRedeemed: number;
  rerollsUsed: number;
  tarotsUsed: number;
  planetsUsed: number;
  tarotsBought: number;
  planetsBought: number;
  playingCardsBought: number;
  blankRedeemed: number;
  consecutiveOneHandRounds: number;
  consecutiveMaxInterestRounds: number;
  bestHandChips: number;
  maxAnteReached: number;
  wonDecks: string[];
  wonStakes: string[];
}

export interface PlayerProgress {
  unlockedJokers: string[];
  unlockedVouchers: string[];
  unlockedDecks: string[];
  unlockedStakes: string[];

  discoveredJokers: string[];
  discoveredTarots: string[];
  discoveredPlanets: string[];
  discoveredSpectrals: string[];
  discoveredVouchers: string[];
  discoveredTags: string[];
  discoveredBosses: string[];

  stats: CumulativeProgressStats;
}

export interface UnlockRequirementMeta {
  en: string;
  tr: string;
  progress?: (p: PlayerProgress) => { current: number; target: number };
}

export interface NewlyUnlockedItem {
  kind: 'joker' | 'voucher' | 'deck' | 'stake';
  id: string;
  name: string;
  nameTr: string;
}

export const JOKER_UNLOCK_TASKS: Record<string, UnlockRequirementMeta> = {
  golden_ticket: {
    en: 'Play a 5 card hand that contains only Gold cards',
    tr: 'Sadece Altın kartlardan oluşan 5 kartlı bir el oyna',
  },
  mr_bones: {
    en: 'Lose 5 runs',
    tr: '5 oyun kaybet',
    progress: (p) => ({ current: Math.min(5, p.stats.runsLost), target: 5 }),
  },
  acrobat: {
    en: 'Play 200 hands',
    tr: 'Toplam 200 el oyna',
    progress: (p) => ({ current: Math.min(200, p.stats.handsPlayed), target: 200 }),
  },
  sock_and_buskin: {
    en: 'Play a total of 300 face cards',
    tr: 'Toplam 300 resimli kart (J, Q, K) oyna',
    progress: (p) => ({ current: Math.min(300, p.stats.faceCardsPlayed), target: 300 }),
  },
  swashbuckler: {
    en: 'Sell a total of 20 Joker cards',
    tr: 'Toplam 20 Joker kartı sat',
    progress: (p) => ({ current: Math.min(20, p.stats.jokersSold), target: 20 }),
  },
  troubadour: {
    en: 'Win 5 consecutive rounds by playing only 1 hand',
    tr: 'Üst üste 5 turu tek el oynayarak kazan',
    progress: (p) => ({ current: Math.min(5, p.stats.consecutiveOneHandRounds), target: 5 }),
  },
  certificate: {
    en: 'Have a Gold card with a Gold Seal',
    tr: 'Altın Mühürlü bir Altın Karta sahip ol',
  },
  smeared_joker: {
    en: 'Have at least 3 Wild Cards in your deck',
    tr: 'Destende en az 3 Joker Renk Kartı (Wild) bulundur',
  },
  throwback: {
    en: 'Continue a saved run from the main menu',
    tr: 'Ana menüden kayıtlı bir oyuna devam et',
  },
  hanging_chad: {
    en: 'Beat a Boss Blind with a High Card',
    tr: 'Bir Patron Körü Yüksek Kart (High Card) ile yen',
  },
  rough_gem: {
    en: 'Have at least 30 Diamonds in your deck',
    tr: 'Destende en az 30 Karo kartı bulundur',
  },
  bloodstone: {
    en: 'Have at least 30 Hearts in your deck',
    tr: 'Destende en az 30 Kupa kartı bulundur',
  },
  arrowhead: {
    en: 'Have at least 30 Spades in your deck',
    tr: 'Destende en az 30 Maça kartı bulundur',
  },
  onyx_agate: {
    en: 'Have at least 30 Clubs in your deck',
    tr: 'Destende en az 30 Sinek kartı bulundur',
  },
  glass_joker: {
    en: 'Have at least 5 Glass Cards in your deck',
    tr: 'Destende en az 5 Cam Kart bulundur',
  },
  showman: {
    en: 'Reach Ante level 4',
    tr: '4. Ante seviyesine ulaş',
    progress: (p) => ({ current: Math.min(4, p.stats.maxAnteReached), target: 4 }),
  },
  flower_pot: {
    en: 'Reach Ante level 8',
    tr: '8. Ante seviyesine ulaş',
    progress: (p) => ({ current: Math.min(8, p.stats.maxAnteReached), target: 8 }),
  },
  blueprint: {
    en: 'Win a run',
    tr: 'Bir oyun kazan (8. Ante Patronu yen)',
    progress: (p) => ({ current: Math.min(1, p.stats.runsWon), target: 1 }),
  },
  wee_joker: {
    en: 'Win a run in 18 or fewer rounds',
    tr: '18 veya daha az turda bir oyun kazan',
  },
  merry_andy: {
    en: 'Win a run in 12 or fewer rounds',
    tr: '12 veya daha az turda bir oyun kazan',
  },
  oops_all_6s: {
    en: 'In one hand, earn at least 10,000 Chips',
    tr: 'Tek elde en az 10.000 Fiş kazan',
    progress: (p) => ({ current: Math.min(10000, p.stats.bestHandChips), target: 10000 }),
  },
  the_idol: {
    en: 'In one hand, earn at least 1,000,000 Chips',
    tr: 'Tek elde en az 1.000.000 Fiş kazan',
    progress: (p) => ({ current: Math.min(1000000, p.stats.bestHandChips), target: 1000000 }),
  },
  seeing_double: {
    en: 'Play a hand that contains four 7 of Clubs',
    tr: 'İçinde 4 adet Sinek 7 bulunan bir el oyna',
  },
  matador: {
    en: 'Defeat a Boss Blind in 1 hand without using any discards',
    tr: 'Hiç çöp atmadan tek elde bir Patron Körü yen',
  },
  hit_the_road: {
    en: 'Discard 5 Jacks at the same time',
    tr: 'Aynı anda 5 Vale (J) kartı at',
  },
  the_duo: {
    en: 'Win a run without playing a Pair',
    tr: 'Hiç Çift (Pair) oynamadan bir oyun kazan',
  },
  the_trio: {
    en: 'Win a run without playing a Three of a Kind',
    tr: 'Hiç Üçlü (Three of a Kind) oynamadan bir oyun kazan',
  },
  the_family: {
    en: 'Win a run without playing a Four of a Kind',
    tr: 'Hiç Dörtlü (Four of a Kind) oynamadan bir oyun kazan',
  },
  the_order: {
    en: 'Win a run without playing a Straight',
    tr: 'Hiç Kent (Straight) oynamadan bir oyun kazan',
  },
  the_tribe: {
    en: 'Win a run without playing a Flush',
    tr: 'Hiç Floş (Flush) oynamadan bir oyun kazan',
  },
  stuntman: {
    en: 'In one hand, earn at least 100,000,000 Chips',
    tr: 'Tek elde en az 100.000.000 Fiş kazan',
    progress: (p) => ({ current: Math.min(100000000, p.stats.bestHandChips), target: 100000000 }),
  },
  invisible_joker: {
    en: 'Win a run without ever having more than 4 Jokers',
    tr: 'Hiç 4’ten fazla Jokere sahip olmadan bir oyun kazan',
  },
  brainstorm: {
    en: 'Discard a Royal Flush',
    tr: 'Bir Royal Floş (A-K-Q-J-10 aynı renk) elini çöpe at',
  },
  satellite: {
    en: 'Have $400 or more',
    tr: 'Aynı anda $400 veya daha fazla paraya sahip ol',
  },
  shoot_the_moon: {
    en: 'Play every Heart in your deck in a single round',
    tr: 'Destendeki tüm Kupa kartlarını tek bir turda oyna',
  },
  drivers_license: {
    en: 'Enhance 16 cards in your deck',
    tr: 'Destende 16 geliştirilmiş karta sahip ol',
  },
  cartomancer: {
    en: 'Discover every Tarot card',
    tr: 'Tüm Tarot kartlarını keşfet',
    progress: (p) => ({ current: p.discoveredTarots.length, target: TAROT_DEFS.length }),
  },
  astronomer: {
    en: 'Discover every Planet card',
    tr: 'Tüm Gezegen kartlarını keşfet',
    progress: (p) => ({ current: p.discoveredPlanets.length, target: PLANET_DEFS.length }),
  },
  burnt_joker: {
    en: 'Sell a total of 50 cards',
    tr: 'Toplam 50 kart sat',
    progress: (p) => ({ current: Math.min(50, p.stats.cardsSold), target: 50 }),
  },
  bootstraps: {
    en: 'Have at least 2 Polychrome Jokers at the same time',
    tr: 'Aynı anda en az 2 Polikrom Jokere sahip ol',
  },
};

export const VOUCHER_UNLOCK_TASKS: Record<string, UnlockRequirementMeta> = {
  overstock_plus: {
    en: 'Spend a total of $2,500 at the shop',
    tr: 'Dükkanda toplam $2.500 harca',
    progress: (p) => ({ current: Math.min(2500, p.stats.shopSpent), target: 2500 }),
  },
  liquidation: {
    en: 'Redeem at least 10 Vouchers',
    tr: 'Toplam 10 Kupon satın al',
    progress: (p) => ({ current: Math.min(10, p.stats.vouchersRedeemed), target: 10 }),
  },
  glow_up: {
    en: 'Have at least 5 Foil, Holographic, or Polychrome cards',
    tr: 'Aynı anda en az 5 Parlak, Holografik veya Polikrom karta sahip ol',
  },
  reroll_glut: {
    en: 'Reroll the shop a total of 100 times',
    tr: 'Dükkanı toplam 100 kez yenile',
    progress: (p) => ({ current: Math.min(100, p.stats.rerollsUsed), target: 100 }),
  },
  omen_globe: {
    en: 'Use a total of 25 Tarot cards',
    tr: 'Toplam 25 Tarot kartı kullan',
    progress: (p) => ({ current: Math.min(25, p.stats.tarotsUsed), target: 25 }),
  },
  observatory: {
    en: 'Use a total of 25 Planet cards',
    tr: 'Toplam 25 Gezegen kartı kullan',
    progress: (p) => ({ current: Math.min(25, p.stats.planetsUsed), target: 25 }),
  },
  nacho_tong: {
    en: 'Play a total of 2,500 cards',
    tr: 'Toplam 2.500 kart oyna',
    progress: (p) => ({ current: Math.min(2500, p.stats.cardsPlayed), target: 2500 }),
  },
  recyclomancy: {
    en: 'Discard a total of 2,500 cards',
    tr: 'Toplam 2.500 kart çöpe at',
    progress: (p) => ({ current: Math.min(2500, p.stats.cardsDiscarded), target: 2500 }),
  },
  tarot_tycoon: {
    en: 'Buy a total of 50 Tarot cards from the shop',
    tr: 'Dükkandan toplam 50 Tarot kartı al',
    progress: (p) => ({ current: Math.min(50, p.stats.tarotsBought), target: 50 }),
  },
  planet_tycoon: {
    en: 'Buy a total of 50 Planet cards from the shop',
    tr: 'Dükkandan toplam 50 Gezegen kartı al',
    progress: (p) => ({ current: Math.min(50, p.stats.planetsBought), target: 50 }),
  },
  money_tree: {
    en: 'Max out interest earnings for 10 consecutive rounds',
    tr: 'Üst üste 10 tur maksimum faiz geliri elde et',
    progress: (p) => ({ current: Math.min(10, p.stats.consecutiveMaxInterestRounds), target: 10 }),
  },
  illusion: {
    en: 'Buy a total of 20 Playing cards from the shop',
    tr: 'Dükkandan toplam 20 oyun kartı satın al',
    progress: (p) => ({ current: Math.min(20, p.stats.playingCardsBought), target: 20 }),
  },
  antimatter: {
    en: 'Redeem Blank 10 total times',
    tr: 'Boş Kuponu (Blank) toplam 10 kez al',
    progress: (p) => ({ current: Math.min(10, p.stats.blankRedeemed), target: 10 }),
  },
  palette: {
    en: 'Reduce your hand size down to 5 cards',
    tr: 'El boyutunu 5 karta veya daha altına düşür',
  },
  retcon: {
    en: 'Discover 25 Blinds',
    tr: '25 farklı Kör keşfet',
    progress: (p) => ({ current: Math.min(25, p.discoveredBosses.length), target: 25 }),
  },
  petroglyph: {
    en: 'Reach Ante level 12',
    tr: '12. Ante seviyesine ulaş',
    progress: (p) => ({ current: Math.min(12, p.stats.maxAnteReached), target: 12 }),
  },
};

export const DECK_UNLOCK_TASKS: Record<string, UnlockRequirementMeta> = {
  blue: {
    en: 'Discover at least 20 items from your collection',
    tr: 'Koleksiyondan en az 20 öğe keşfet',
    progress: (p) => ({ current: Math.min(20, getTotalDiscoveredCount(p)), target: 20 }),
  },
  yellow: {
    en: 'Discover at least 50 items from your collection',
    tr: 'Koleksiyondan en az 50 öğe keşfet',
    progress: (p) => ({ current: Math.min(50, getTotalDiscoveredCount(p)), target: 50 }),
  },
  green: {
    en: 'Discover at least 75 items from your collection',
    tr: 'Koleksiyondan en az 75 öğe keşfet',
    progress: (p) => ({ current: Math.min(75, getTotalDiscoveredCount(p)), target: 75 }),
  },
  black: {
    en: 'Discover at least 100 items from your collection',
    tr: 'Koleksiyondan en az 100 öğe keşfet',
    progress: (p) => ({ current: Math.min(100, getTotalDiscoveredCount(p)), target: 100 }),
  },
  magic: {
    en: 'Win a run with the Red Deck',
    tr: 'Kırmızı Deste ile bir oyun kazan',
  },
  nebula: {
    en: 'Win a run with the Blue Deck',
    tr: 'Mavi Deste ile bir oyun kazan',
  },
  ghost: {
    en: 'Win a run with the Yellow Deck',
    tr: 'Sarı Deste ile bir oyun kazan',
  },
  abandoned: {
    en: 'Win a run with the Green Deck',
    tr: 'Yeşil Deste ile bir oyun kazan',
  },
  checkered: {
    en: 'Win a run with the Black Deck',
    tr: 'Siyah Deste ile bir oyun kazan',
  },
  zodiac: {
    en: 'Win a run on Red Stake or higher',
    tr: 'Kırmızı Bahis veya üstü zorlukta bir oyun kazan',
  },
  painted: {
    en: 'Win a run on Green Stake or higher',
    tr: 'Yeşil Bahis veya üstü zorlukta bir oyun kazan',
  },
  anaglyph: {
    en: 'Win a run on Black Stake or higher',
    tr: 'Siyah Bahis veya üstü zorlukta bir oyun kazan',
  },
  plasma: {
    en: 'Win a run on Blue Stake or higher',
    tr: 'Mavi Bahis veya üstü zorlukta bir oyun kazan',
  },
  erratic: {
    en: 'Win a run on Orange Stake or higher',
    tr: 'Turuncu Bahis veya üstü zorlukta bir oyun kazan',
  },
};

export const STAKE_UNLOCK_TASKS: Record<string, UnlockRequirementMeta> = {
  red: { en: 'Win a run on White Stake', tr: 'Beyaz Bahis ile bir oyun kazan' },
  green: { en: 'Win a run on Red Stake', tr: 'Kırmızı Bahis ile bir oyun kazan' },
  black: { en: 'Win a run on Green Stake', tr: 'Yeşil Bahis ile bir oyun kazan' },
  blue: { en: 'Win a run on Black Stake', tr: 'Siyah Bahis ile bir oyun kazan' },
  purple: { en: 'Win a run on Blue Stake', tr: 'Mavi Bahis ile bir oyun kazan' },
  orange: { en: 'Win a run on Purple Stake', tr: 'Mor Bahis ile bir oyun kazan' },
  gold: { en: 'Win a run on Orange Stake', tr: 'Turuncu Bahis ile bir oyun kazan' },
};

const STAKE_ORDER = ['white', 'red', 'green', 'black', 'blue', 'purple', 'orange', 'gold'];

export function createDefaultProgress(): PlayerProgress {
  const defaultUnlockedJokers = JOKER_DEFS.filter((j) => !JOKER_UNLOCK_TASKS[j.id]).map((j) => j.id);
  const defaultUnlockedVouchers = VOUCHER_DEFS.filter((v) => !VOUCHER_UNLOCK_TASKS[v.id]).map((v) => v.id);

  return {
    unlockedJokers: defaultUnlockedJokers,
    unlockedVouchers: defaultUnlockedVouchers,
    unlockedDecks: ['red'],
    unlockedStakes: ['white'],

    discoveredJokers: [],
    discoveredTarots: [],
    discoveredPlanets: [],
    discoveredSpectrals: [],
    discoveredVouchers: [],
    discoveredTags: [],
    discoveredBosses: [],

    stats: {
      runsLost: 0,
      runsWon: 0,
      handsPlayed: 0,
      faceCardsPlayed: 0,
      jokersSold: 0,
      cardsSold: 0,
      cardsPlayed: 0,
      cardsDiscarded: 0,
      shopSpent: 0,
      vouchersRedeemed: 0,
      rerollsUsed: 0,
      tarotsUsed: 0,
      planetsUsed: 0,
      tarotsBought: 0,
      planetsBought: 0,
      playingCardsBought: 0,
      blankRedeemed: 0,
      consecutiveOneHandRounds: 0,
      consecutiveMaxInterestRounds: 0,
      bestHandChips: 0,
      maxAnteReached: 1,
      wonDecks: [],
      wonStakes: [],
    },
  };
}

export function createFullyUnlockedProgress(): PlayerProgress {
  const base = createDefaultProgress();
  return {
    ...base,
    unlockedJokers: JOKER_DEFS.map((j) => j.id),
    unlockedVouchers: VOUCHER_DEFS.map((v) => v.id),
    unlockedDecks: DECK_DEFS.map((d) => d.id),
    unlockedStakes: STAKE_DEFS.map((s) => s.id),
    discoveredJokers: JOKER_DEFS.map((j) => j.id),
    discoveredTarots: TAROT_DEFS.map((t) => t.id),
    discoveredPlanets: PLANET_DEFS.map((p) => p.id),
    discoveredSpectrals: SPECTRAL_DEFS.map((s) => s.id),
    discoveredVouchers: VOUCHER_DEFS.map((v) => v.id),
    discoveredTags: SKIP_TAG_DEFS.map((tg) => tg.id),
    discoveredBosses: BOSS_BLIND_DEFS.map((b) => b.id),
  };
}

export function loadProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return createDefaultProgress();
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    const def = createDefaultProgress();
    return {
      unlockedJokers: Array.from(new Set([...def.unlockedJokers, ...(parsed.unlockedJokers ?? [])])),
      unlockedVouchers: Array.from(new Set([...def.unlockedVouchers, ...(parsed.unlockedVouchers ?? [])])),
      unlockedDecks: Array.from(new Set([...def.unlockedDecks, ...(parsed.unlockedDecks ?? [])])),
      unlockedStakes: Array.from(new Set([...def.unlockedStakes, ...(parsed.unlockedStakes ?? [])])),
      discoveredJokers: parsed.discoveredJokers ?? [],
      discoveredTarots: parsed.discoveredTarots ?? [],
      discoveredPlanets: parsed.discoveredPlanets ?? [],
      discoveredSpectrals: parsed.discoveredSpectrals ?? [],
      discoveredVouchers: parsed.discoveredVouchers ?? [],
      discoveredTags: parsed.discoveredTags ?? [],
      discoveredBosses: parsed.discoveredBosses ?? [],
      stats: { ...def.stats, ...(parsed.stats ?? {}) },
    };
  } catch {
    return createDefaultProgress();
  }
}

export function saveProgress(p: PlayerProgress): void {
  try {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(p));
  } catch {
    // ignore storage errors
  }
}

export function getTotalDiscoveredCount(p: PlayerProgress): number {
  return (
    p.discoveredJokers.length +
    p.discoveredTarots.length +
    p.discoveredPlanets.length +
    p.discoveredSpectrals.length +
    p.discoveredVouchers.length +
    p.discoveredTags.length +
    p.discoveredBosses.length
  );
}

export function getTotalCollectionCount(): number {
  return (
    JOKER_DEFS.length +
    TAROT_DEFS.length +
    PLANET_DEFS.length +
    SPECTRAL_DEFS.length +
    VOUCHER_DEFS.length +
    SKIP_TAG_DEFS.length +
    BOSS_BLIND_DEFS.length
  );
}

export function isJokerUnlocked(id: string, p: PlayerProgress): boolean {
  return p.unlockedJokers.includes(id);
}

export function isVoucherUnlocked(id: string, p: PlayerProgress): boolean {
  return p.unlockedVouchers.includes(id);
}

export function isDeckUnlocked(id: string, p: PlayerProgress): boolean {
  return p.unlockedDecks.includes(id);
}

export function isStakeUnlocked(id: string, p: PlayerProgress): boolean {
  return p.unlockedStakes.includes(id);
}

export interface ProgressEventPayload {
  state?: RunState;
  handScore?: number;
  playedHandType?: PokerHandType;
  playedCardsCount?: number;
  playedFaceCardsCount?: number;
  playedAllGold5?: boolean;
  playedFourSevenClubs?: boolean;
  playedAllHeartsInDeckThisRound?: boolean;
  discardedCardsCount?: number;
  discardedJacksCount?: number;
  discardedRoyalFlush?: boolean;
  roundWonInOneHand?: boolean;
  bossDefeatedInOneHandNoDiscards?: boolean;
  bossDefeatedWithHighCard?: boolean;
  maxInterestReachedThisRound?: boolean;
  jokerSold?: boolean;
  cardSold?: boolean;
  shopSpentDelta?: number;
  voucherRedeemedId?: string;
  rerollUsed?: boolean;
  tarotUsed?: boolean;
  planetUsed?: boolean;
  tarotBought?: boolean;
  planetBought?: boolean;
  playingCardBought?: boolean;
  effectiveHandSize?: number;
  continuedSavedRun?: boolean;
  runWon?: boolean;
  runLost?: boolean;
  neverMoreThan4Jokers?: boolean;
}

export function applyProgressEvent(
  prev: PlayerProgress,
  ev: ProgressEventPayload
): { next: PlayerProgress; newlyUnlocked: NewlyUnlockedItem[] } {
  const nextStats: CumulativeProgressStats = {
    ...prev.stats,
    wonDecks: [...prev.stats.wonDecks],
    wonStakes: [...prev.stats.wonStakes],
  };

  if (ev.runLost) nextStats.runsLost += 1;
  if (ev.runWon) nextStats.runsWon += 1;
  if (ev.playedCardsCount) {
    nextStats.handsPlayed += 1;
    nextStats.cardsPlayed += ev.playedCardsCount;
  }
  if (ev.playedFaceCardsCount) nextStats.faceCardsPlayed += ev.playedFaceCardsCount;
  if (ev.discardedCardsCount) nextStats.cardsDiscarded += ev.discardedCardsCount;
  if (ev.jokerSold) {
    nextStats.jokersSold += 1;
    nextStats.cardsSold += 1;
  } else if (ev.cardSold) {
    nextStats.cardsSold += 1;
  }
  if (ev.shopSpentDelta && ev.shopSpentDelta > 0) nextStats.shopSpent += ev.shopSpentDelta;
  if (ev.voucherRedeemedId) {
    nextStats.vouchersRedeemed += 1;
    if (ev.voucherRedeemedId === 'blank') nextStats.blankRedeemed += 1;
  }
  if (ev.rerollUsed) nextStats.rerollsUsed += 1;
  if (ev.tarotUsed) nextStats.tarotsUsed += 1;
  if (ev.planetUsed) nextStats.planetsUsed += 1;
  if (ev.tarotBought) nextStats.tarotsBought += 1;
  if (ev.planetBought) nextStats.planetsBought += 1;
  if (ev.playingCardBought) nextStats.playingCardsBought += 1;
  if (ev.handScore && ev.handScore > nextStats.bestHandChips) {
    nextStats.bestHandChips = ev.handScore;
  }
  if (ev.roundWonInOneHand !== undefined) {
    nextStats.consecutiveOneHandRounds = ev.roundWonInOneHand ? nextStats.consecutiveOneHandRounds + 1 : 0;
  }
  if (ev.maxInterestReachedThisRound !== undefined) {
    nextStats.consecutiveMaxInterestRounds = ev.maxInterestReachedThisRound
      ? nextStats.consecutiveMaxInterestRounds + 1
      : 0;
  }

  const discJokers = new Set(prev.discoveredJokers);
  const discTarots = new Set(prev.discoveredTarots);
  const discPlanets = new Set(prev.discoveredPlanets);
  const discSpectrals = new Set(prev.discoveredSpectrals);
  const discVouchers = new Set(prev.discoveredVouchers);
  const discTags = new Set(prev.discoveredTags);
  const discBosses = new Set(prev.discoveredBosses);

  const s = ev.state;
  if (s) {
    if (s.ante > nextStats.maxAnteReached) nextStats.maxAnteReached = s.ante;
    for (const j of s.jokers) discJokers.add(j.defId);
    for (const c of s.consumables) {
      if (TAROT_DEFS.some((t) => t.id === c.defId)) discTarots.add(c.defId);
      else if (PLANET_DEFS.some((p) => p.id === c.defId)) discPlanets.add(c.defId);
      else if (SPECTRAL_DEFS.some((sp) => sp.id === c.defId)) discSpectrals.add(c.defId);
    }
    for (const pid of s.planetsUsedIds) discPlanets.add(pid);
    if (s.lastConsumableUsedId) {
      if (TAROT_DEFS.some((t) => t.id === s.lastConsumableUsedId)) discTarots.add(s.lastConsumableUsedId);
      else if (PLANET_DEFS.some((p) => p.id === s.lastConsumableUsedId)) discPlanets.add(s.lastConsumableUsedId);
      else if (SPECTRAL_DEFS.some((sp) => sp.id === s.lastConsumableUsedId)) discSpectrals.add(s.lastConsumableUsedId);
    }
    for (const v of s.vouchers) discVouchers.add(v);
    if (s.smallBlindTagId) discTags.add(s.smallBlindTagId);
    if (s.bigBlindTagId) discTags.add(s.bigBlindTagId);
    for (const tg of s.activeTags) discTags.add(tg);
    if (s.bossBlindId && BOSS_BLIND_DEFS.some((b) => b.id === s.bossBlindId)) {
      discBosses.add(s.bossBlindId);
    }

    if (ev.runWon) {
      if (!nextStats.wonDecks.includes(s.deckId)) nextStats.wonDecks.push(s.deckId);
      if (!nextStats.wonStakes.includes(s.stakeId)) nextStats.wonStakes.push(s.stakeId);
    }
  }

  const nextBase: PlayerProgress = {
    unlockedJokers: [...prev.unlockedJokers],
    unlockedVouchers: [...prev.unlockedVouchers],
    unlockedDecks: [...prev.unlockedDecks],
    unlockedStakes: [...prev.unlockedStakes],
    discoveredJokers: Array.from(discJokers),
    discoveredTarots: Array.from(discTarots),
    discoveredPlanets: Array.from(discPlanets),
    discoveredSpectrals: Array.from(discSpectrals),
    discoveredVouchers: Array.from(discVouchers),
    discoveredTags: Array.from(discTags),
    discoveredBosses: Array.from(discBosses),
    stats: nextStats,
  };

  const newlyUnlocked: NewlyUnlockedItem[] = [];
  const jokerSet = new Set(nextBase.unlockedJokers);
  const voucherSet = new Set(nextBase.unlockedVouchers);
  const deckSet = new Set(nextBase.unlockedDecks);
  const stakeSet = new Set(nextBase.unlockedStakes);

  const unlockJoker = (id: string) => {
    if (!jokerSet.has(id)) {
      jokerSet.add(id);
      const def = JOKER_MAP[id];
      if (def) newlyUnlocked.push({ kind: 'joker', id, name: def.name, nameTr: def.nameTr });
    }
  };
  const unlockVoucher = (id: string) => {
    if (!voucherSet.has(id)) {
      voucherSet.add(id);
      const def = VOUCHER_MAP[id];
      if (def) newlyUnlocked.push({ kind: 'voucher', id, name: def.name, nameTr: def.nameTr });
    }
  };
  const unlockDeck = (id: string) => {
    if (!deckSet.has(id)) {
      deckSet.add(id);
      const def = DECK_MAP[id];
      if (def) newlyUnlocked.push({ kind: 'deck', id, name: def.name, nameTr: def.nameTr });
    }
  };
  const unlockStake = (id: string) => {
    if (!stakeSet.has(id)) {
      stakeSet.add(id);
      const def = STAKE_DEFS.find((st) => st.id === id);
      if (def) newlyUnlocked.push({ kind: 'stake', id, name: def.name, nameTr: def.nameTr });
    }
  };

  // Cumulative Joker Unlocks
  if (ev.playedAllGold5) unlockJoker('golden_ticket');
  if (nextStats.runsLost >= 5) unlockJoker('mr_bones');
  if (nextStats.handsPlayed >= 200) unlockJoker('acrobat');
  if (nextStats.faceCardsPlayed >= 300) unlockJoker('sock_and_buskin');
  if (nextStats.jokersSold >= 20) unlockJoker('swashbuckler');
  if (nextStats.consecutiveOneHandRounds >= 5) unlockJoker('troubadour');
  if (ev.continuedSavedRun) unlockJoker('throwback');
  if (ev.bossDefeatedWithHighCard) unlockJoker('hanging_chad');
  if (nextStats.maxAnteReached >= 4) unlockJoker('showman');
  if (nextStats.maxAnteReached >= 8) unlockJoker('flower_pot');
  if (nextStats.runsWon >= 1) unlockJoker('blueprint');
  if (nextStats.bestHandChips >= 10000) unlockJoker('oops_all_6s');
  if (nextStats.bestHandChips >= 1000000) unlockJoker('the_idol');
  if (nextStats.bestHandChips >= 100000000) unlockJoker('stuntman');
  if (ev.playedFourSevenClubs) unlockJoker('seeing_double');
  if (ev.bossDefeatedInOneHandNoDiscards) unlockJoker('matador');
  if ((ev.discardedJacksCount ?? 0) >= 5) unlockJoker('hit_the_road');
  if (ev.discardedRoyalFlush) unlockJoker('brainstorm');
  if (ev.playedAllHeartsInDeckThisRound) unlockJoker('shoot_the_moon');
  if (discTarots.size >= TAROT_DEFS.length) unlockJoker('cartomancer');
  if (discPlanets.size >= PLANET_DEFS.length) unlockJoker('astronomer');
  if (nextStats.cardsSold >= 50) unlockJoker('burnt_joker');

  if (s) {
    if (s.fullDeck.some((c) => c.enhancement === 'gold' && c.seal === 'gold')) unlockJoker('certificate');
    if (s.fullDeck.filter((c) => c.enhancement === 'wild').length >= 3) unlockJoker('smeared_joker');
    if (s.fullDeck.filter((c) => c.enhancement !== 'stone' && c.suit === 'diamonds').length >= 30) unlockJoker('rough_gem');
    if (s.fullDeck.filter((c) => c.enhancement !== 'stone' && c.suit === 'hearts').length >= 30) unlockJoker('bloodstone');
    if (s.fullDeck.filter((c) => c.enhancement !== 'stone' && c.suit === 'spades').length >= 30) unlockJoker('arrowhead');
    if (s.fullDeck.filter((c) => c.enhancement !== 'stone' && c.suit === 'clubs').length >= 30) unlockJoker('onyx_agate');
    if (s.fullDeck.filter((c) => c.enhancement === 'glass').length >= 5) unlockJoker('glass_joker');
    if (s.money >= 400) unlockJoker('satellite');
    if (s.fullDeck.filter((c) => c.enhancement !== 'none').length >= 16) unlockJoker('drivers_license');
    if (s.jokers.filter((j) => j.edition === 'polychrome').length >= 2) unlockJoker('bootstraps');

    const editionCardCount =
      s.fullDeck.filter((c) => c.edition === 'foil' || c.edition === 'holo' || c.edition === 'polychrome').length +
      s.jokers.filter((j) => j.edition === 'foil' || j.edition === 'holo' || j.edition === 'polychrome').length;
    if (editionCardCount >= 5) unlockVoucher('glow_up');

    if (ev.runWon) {
      if (s.round <= 18) unlockJoker('wee_joker');
      if (s.round <= 12) unlockJoker('merry_andy');
      if ((s.handLevels['Pair']?.timesPlayed ?? 0) === 0) unlockJoker('the_duo');
      if ((s.handLevels['Three of a Kind']?.timesPlayed ?? 0) === 0) unlockJoker('the_trio');
      if ((s.handLevels['Four of a Kind']?.timesPlayed ?? 0) === 0) unlockJoker('the_family');
      if ((s.handLevels['Straight']?.timesPlayed ?? 0) === 0) unlockJoker('the_order');
      if ((s.handLevels['Flush']?.timesPlayed ?? 0) === 0) unlockJoker('the_tribe');
      if (ev.neverMoreThan4Jokers) unlockJoker('invisible_joker');
    }
  }

  // Tier 2 Voucher Unlocks
  if (nextStats.shopSpent >= 2500) unlockVoucher('overstock_plus');
  if (nextStats.vouchersRedeemed >= 10) unlockVoucher('liquidation');
  if (nextStats.rerollsUsed >= 100) unlockVoucher('reroll_glut');
  if (nextStats.tarotsUsed >= 25) unlockVoucher('omen_globe');
  if (nextStats.planetsUsed >= 25) unlockVoucher('observatory');
  if (nextStats.cardsPlayed >= 2500) unlockVoucher('nacho_tong');
  if (nextStats.cardsDiscarded >= 2500) unlockVoucher('recyclomancy');
  if (nextStats.tarotsBought >= 50) unlockVoucher('tarot_tycoon');
  if (nextStats.planetsBought >= 50) unlockVoucher('planet_tycoon');
  if (nextStats.consecutiveMaxInterestRounds >= 10) unlockVoucher('money_tree');
  if (nextStats.playingCardsBought >= 20) unlockVoucher('illusion');
  if (nextStats.blankRedeemed >= 10) unlockVoucher('antimatter');
  if (ev.effectiveHandSize !== undefined && ev.effectiveHandSize <= 5) unlockVoucher('palette');
  if (discBosses.size >= 25) unlockVoucher('retcon');
  if (nextStats.maxAnteReached >= 12) unlockVoucher('petroglyph');

  // Deck Unlocks
  const discoveredTotal = getTotalDiscoveredCount(nextBase);
  if (discoveredTotal >= 20) unlockDeck('blue');
  if (discoveredTotal >= 50) unlockDeck('yellow');
  if (discoveredTotal >= 75) unlockDeck('green');
  if (discoveredTotal >= 100) unlockDeck('black');

  if (nextStats.wonDecks.includes('red')) unlockDeck('magic');
  if (nextStats.wonDecks.includes('blue')) unlockDeck('nebula');
  if (nextStats.wonDecks.includes('yellow')) unlockDeck('ghost');
  if (nextStats.wonDecks.includes('green')) unlockDeck('abandoned');
  if (nextStats.wonDecks.includes('black')) unlockDeck('checkered');

  const hasStakeAtLeast = (minId: string) => {
    const minIdx = STAKE_ORDER.indexOf(minId);
    return nextStats.wonStakes.some((w) => STAKE_ORDER.indexOf(w) >= minIdx);
  };
  if (hasStakeAtLeast('red')) unlockDeck('zodiac');
  if (hasStakeAtLeast('green')) unlockDeck('painted');
  if (hasStakeAtLeast('black')) unlockDeck('anaglyph');
  if (hasStakeAtLeast('blue')) unlockDeck('plasma');
  if (hasStakeAtLeast('orange')) unlockDeck('erratic');

  // Stake Unlocks (winning Stake N unlocks Stake N+1)
  for (let i = 0; i < STAKE_ORDER.length - 1; i++) {
    if (nextStats.wonStakes.includes(STAKE_ORDER[i])) {
      unlockStake(STAKE_ORDER[i + 1]);
    }
  }

  const next: PlayerProgress = {
    ...nextBase,
    unlockedJokers: Array.from(jokerSet),
    unlockedVouchers: Array.from(voucherSet),
    unlockedDecks: Array.from(deckSet),
    unlockedStakes: Array.from(stakeSet),
  };
  saveProgress(next);
  return { next, newlyUnlocked };
}
