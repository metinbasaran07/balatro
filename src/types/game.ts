export type Suit = 'spades' | 'hearts' | 'clubs' | 'diamonds';
export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14; // 11=J, 12=Q, 13=K, 14=A

export type Enhancement =
  | 'none'
  | 'bonus'
  | 'mult'
  | 'wild'
  | 'glass'
  | 'steel'
  | 'stone'
  | 'gold'
  | 'lucky';

export type Edition = 'base' | 'foil' | 'holo' | 'polychrome' | 'negative';

export type Seal = 'none' | 'gold' | 'red' | 'blue' | 'purple';

export interface PlayingCard {
  id: string;
  suit: Suit;
  rank: Rank;
  enhancement: Enhancement;
  edition: Edition;
  seal: Seal;
  bonusChips: number; // permanent bonus chips e.g. from Hiker
  debuffed?: boolean;
  faceDown?: boolean;
  playedThisAnte?: boolean;
}

export type PokerHandType =
  | 'Flush Five'
  | 'Flush House'
  | 'Five of a Kind'
  | 'Straight Flush'
  | 'Four of a Kind'
  | 'Full House'
  | 'Flush'
  | 'Straight'
  | 'Three of a Kind'
  | 'Two Pair'
  | 'Pair'
  | 'High Card';

export interface HandLevelInfo {
  hand: PokerHandType;
  level: number;
  baseChips: number;
  baseMult: number;
  chipGain: number;
  multGain: number;
  timesPlayed: number;
}

export type JokerRarity = 'Common' | 'Uncommon' | 'Rare' | 'Legendary';

export interface JokerDef {
  id: string;
  nr: number;
  name: string;
  nameTr: string;
  rarity: JokerRarity;
  cost: number;
  description: string;
  descriptionTr: string;
  image: string;
  palette: [string, string, string];
  scalingInit?: number;
  scalingInit2?: number;
}

export interface JokerInstance {
  uid: string;
  defId: string;
  edition: Edition;
  eternal: boolean;
  perishableRoundsLeft?: number; // Orange/Gold Stake: 5 rounds before debuffed
  debuffed?: boolean;
  rental?: boolean; // Gold Stake: $1 buy/sell, -$3 end of round
  faceDown?: boolean; // Amber Acorn Boss Blind
  sellBonus: number; // e.g., Egg, Gift Card
  stateValue: number; // primary scaling value
  stateValue2?: number; // secondary counter e.g. Yorick discards left
}

export type ConsumableKind = 'tarot' | 'planet' | 'spectral';

export interface ConsumableDef {
  id: string;
  kind: ConsumableKind;
  name: string;
  nameTr: string;
  cost: number;
  description: string;
  descriptionTr: string;
  image: string;
  targetMin?: number;
  targetMax?: number;
  planetHand?: PokerHandType;
  palette: [string, string];
}

export interface ConsumableInstance {
  uid: string;
  defId: string;
  edition: Edition;
  sellBonus?: number;
}

export interface VoucherDef {
  id: string;
  name: string;
  nameTr: string;
  cost: number;
  description: string;
  descriptionTr: string;
  image: string;
  palette: [string, string];
  requires?: string;
}

export type BlindType = 'Small' | 'Big' | 'Boss';

export interface BossBlindDef {
  id: string;
  name: string;
  nameTr: string;
  description: string;
  descriptionTr: string;
  image: string;
  minAnte: number;
  multiplier: number;
  color: string;
}

export interface SkipTagDef {
  id: string;
  name: string;
  nameTr: string;
  description: string;
  descriptionTr: string;
  image: string;
  color: string;
}

export interface DeckDef {
  id: string;
  name: string;
  nameTr: string;
  description: string;
  descriptionTr: string;
  image: string;
  color: string;
  accent: string;
}

export interface StakeDef {
  id: string;
  name: string;
  nameTr: string;
  description: string;
  descriptionTr: string;
  image: string;
  color: string;
}

export type PackKind = 'Arcana' | 'Celestial' | 'Standard' | 'Buffoon' | 'Spectral';
export type PackSize = 'Normal' | 'Jumbo' | 'Mega';

export interface BoosterPack {
  uid: string;
  kind: PackKind;
  size: PackSize;
  cost: number;
  choices: number;
  picks: number;
  variant?: number;
}

export interface ShopItem {
  uid: string;
  type: 'joker' | 'consumable' | 'playing_card';
  joker?: JokerInstance;
  consumable?: ConsumableInstance;
  playingCard?: PlayingCard;
  cost: number;
  sold: boolean;
}

export interface OpenPackState {
  pack: BoosterPack;
  picksRemaining: number;
  options: Array<{
    uid: string;
    type: 'joker' | 'consumable' | 'playing_card';
    joker?: JokerInstance;
    consumable?: ConsumableInstance;
    playingCard?: PlayingCard;
    taken: boolean;
  }>;
}

export type GameScreen =
  | 'TITLE'
  | 'BLIND_SELECT'
  | 'PLAYING'
  | 'CASH_OUT'
  | 'SHOP'
  | 'GAME_OVER'
  | 'VICTORY';

export interface ScoringStep {
  sourceType: 'base' | 'card' | 'held_card' | 'joker' | 'edition' | 'glass_break' | 'plasma_balance' | 'boss_effect';
  sourceUid?: string;
  secondaryUid?: string;
  label: string;
  deltaChips?: number;
  deltaMult?: number;
  multFactor?: number;
  deltaMoney?: number;
  chipsAfter: number;
  multAfter: number;
  triggerKind: 'chips' | 'mult' | 'xmult' | 'money' | 'again' | 'shatter' | 'balance';
}

export interface CashOutBreakdown {
  blindReward: number;
  handsReward: number;
  discardsReward: number;
  interestReward: number;
  rentalFees?: number;
  jokerRewards: Array<{ name: string; amount: number }>;
  tagRewards: Array<{ name: string; amount: number }>;
  total: number;
}

export interface GameSettings {
  language: 'en' | 'tr';
  crtEnabled: boolean;
  highContrastSuits: boolean;
  soundEnabled: boolean;
  musicEnabled?: boolean;
  volume: number;
  gameSpeed: 1 | 2 | 4;
}

export interface RunStats {
  handsPlayed: number;
  cardsPlayed?: number;
  cardsDiscarded: number;
  cardsPurchased?: number;
  unusedDiscards?: number;
  bestHandScore: number;
  bestHandName: string;
  jokersBought: number;
  rerollsUsed: number;
  blindsDefeated: number;
  blindsSkipped: number;
}

export interface RunState {
  seed: string;
  rngState: number;
  screen: GameScreen;
  deckId: string;
  stakeId: string;
  ante: number;
  round: number;
  blindIndex: 0 | 1 | 2;
  smallBlindTagId: string;
  bigBlindTagId: string;
  bossBlindId: string;
  bossRerolledThisAnte: boolean;
  bossDisabledThisRound: boolean;
  skippedBlindsThisAnte?: number[];
  endlessMode: boolean;

  money: number;
  roundScore: number;
  targetScore: number;

  baseHands: number;
  baseDiscards: number;
  handSize: number;
  tempHandSizeBonus?: number;
  maxJokers: number;
  maxConsumables: number;
  startingDeckSize: number;

  handsLeft: number;
  discardsLeft: number;
  handsPlayedThisRound: number;
  discardsUsedThisRound: number;
  lastHandTypeThisRound: PokerHandType | null;
  playedHandTypesThisRound: PokerHandType[];
  lastConsumableUsedId: string | null;
  mostPlayedHand: PokerHandType;

  // Dynamic Joker trackers
  tarotsUsedCount: number;
  planetsUsedIds: string[];
  grosMichelExtinct: boolean;
  ectoplasmUsedCount?: number;
  toDoHand: PokerHandType;
  mailInRank: Rank;
  ancientSuit: Suit;
  castleSuit: Suit;
  idolRank: Rank;
  idolSuit: Suit;
  hitTheRoadMult: number;

  fullDeck: PlayingCard[];
  drawPile: PlayingCard[];
  hand: PlayingCard[];
  discardPile: PlayingCard[];
  playedCards: PlayingCard[];

  jokers: JokerInstance[];
  consumables: ConsumableInstance[];
  vouchers: string[];
  activeTags: string[];

  handLevels: Record<PokerHandType, HandLevelInfo>;

  shopItems: ShopItem[];
  shopVoucherId: string | null;
  shopExtraVoucherIds?: string[];
  anteVoucherSpawned?: boolean;
  shopPacks: BoosterPack[];
  rerollCost: number;
  freeRerollsLeft: number;
  shopDiscountApplied: boolean;

  openPack: OpenPackState | null;
  pendingPacks?: BoosterPack[];
  cashOut: CashOutBreakdown | null;
  stats: RunStats;
  sortMode: 'rank' | 'suit';
  maxJokersHeld?: number;
  heartsPlayedIdsThisRound?: string[];
}
