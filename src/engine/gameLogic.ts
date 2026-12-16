import { CONSUMABLE_MAP, PLANET_DEFS, SPECTRAL_DEFS, TAROT_DEFS } from '../data/consumables';
import { JOKER_DEFS, JOKER_MAP } from '../data/jokers';
import {
  BOSS_BLIND_DEFS,
  BOSS_BLIND_MAP,
  SKIP_TAG_DEFS,
  VOUCHER_DEFS,
  VOUCHER_MAP,
  getAnteBaseChips,
} from '../data/vouchers_blinds_decks';
import {
  BoosterPack,
  CashOutBreakdown,
  ConsumableInstance,
  Edition,
  Enhancement,
  JokerInstance,
  JokerRarity,
  PackKind,
  PackSize,
  PlayingCard,
  PokerHandType,
  Rank,
  RunState,
  Seal,
  ShopItem,
  Suit,
} from '../types/game';
import { SeededRNG, generateSeedString, nextUid } from '../utils/rng';
import { POKER_HAND_ORDER, createInitialHandLevels, isFaceCard } from './poker';
import { loadProgress } from './progression';
import { resolveEffectiveJokerDefId } from './scoring';

const ALL_SUITS: Suit[] = ['spades', 'hearts', 'clubs', 'diamonds'];
const ALL_RANKS: Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

export function buildStartingDeck(deckId: string, rng?: SeededRNG): PlayingCard[] {
  const cards: PlayingCard[] = [];
  if (deckId === 'erratic' && rng) {
    for (let i = 0; i < 52; i++) {
      cards.push({
        id: nextUid('c'),
        suit: rng.pick(ALL_SUITS),
        rank: rng.pick(ALL_RANKS),
        enhancement: 'none',
        edition: 'base',
        seal: 'none',
        bonusChips: 0,
      });
    }
    return cards;
  }

  if (deckId === 'checkered') {
    for (let copy = 0; copy < 2; copy++) {
      for (const suit of ['spades', 'hearts'] as Suit[]) {
        for (const rank of ALL_RANKS) {
          cards.push({
            id: nextUid('c'),
            suit,
            rank,
            enhancement: 'none',
            edition: 'base',
            seal: 'none',
            bonusChips: 0,
          });
        }
      }
    }
    return cards;
  }

  for (const suit of ALL_SUITS) {
    for (const rank of ALL_RANKS) {
      if (deckId === 'abandoned' && (rank === 11 || rank === 12 || rank === 13)) {
        continue;
      }
      cards.push({
        id: nextUid('c'),
        suit,
        rank,
        enhancement: 'none',
        edition: 'base',
        seal: 'none',
        bonusChips: 0,
      });
    }
  }
  return cards;
}

export function pickBossForAnte(ante: number, rng: SeededRNG, excludeId?: string): string {
  if (ante % 8 === 0) {
    const showdown = BOSS_BLIND_DEFS.filter((b) => b.minAnte === 8 && b.id !== excludeId);
    return rng.pick(showdown).id;
  }
  const pool = BOSS_BLIND_DEFS.filter((b) => b.minAnte < 8 && b.minAnte <= ante && b.id !== excludeId);
  return rng.pick(pool.length > 0 ? pool : BOSS_BLIND_DEFS).id;
}

export function isBossEffectActive(state: RunState): boolean {
  if (state.blindIndex !== 2) return false;
  if (state.bossDisabledThisRound) return false;
  if (state.jokers.some((j) => !j.debuffed && j.defId === 'chicot')) return false;
  return true;
}

export function getMinMoney(state: RunState): number {
  const ccCount = state.jokers.filter((j) => !j.debuffed && j.defId === 'credit_card').length;
  return -20 * ccCount;
}

export function getEffectiveHandSize(state: RunState): number {
  let size = state.handSize + (state.tempHandSizeBonus ?? 0);
  for (const j of state.jokers) {
    if (j.debuffed) continue;
    if (j.defId === 'juggler') size += 1;
    else if (j.defId === 'troubadour') size += 2;
    else if (j.defId === 'merry_andy') size -= 1;
    else if (j.defId === 'stuntman') size -= 2;
    else if (j.defId === 'turtle_bean') size += Math.max(0, j.stateValue);
  }
  if (isBossEffectActive(state) && state.bossBlindId === 'the_manacle') {
    size -= 1;
  }
  return Math.max(1, size);
}

export function createNewRun(deckId: string, stakeId: string, rawSeed?: string): RunState {
  const seed = rawSeed && rawSeed.trim().length > 0 ? rawSeed.trim().toUpperCase().slice(0, 12) : generateSeedString();
  const rng = new SeededRNG(seed);

  const hasBlueStakePenalty = ['blue', 'purple', 'orange', 'gold'].includes(stakeId);
  const baseHands = deckId === 'blue' ? 5 : deckId === 'black' ? 3 : 4;
  const baseDiscards = Math.max(1, (deckId === 'red' ? 4 : 3) - (hasBlueStakePenalty ? 1 : 0));
  const maxJokers = deckId === 'black' ? 6 : deckId === 'painted' ? 4 : 5;
  const handSize = deckId === 'painted' ? 10 : 8;
  const money = deckId === 'yellow' ? 14 : 4;

  const startingVouchers: string[] = [];
  let maxConsumables = 2;
  const startingConsumables: ConsumableInstance[] = [];

  if (deckId === 'magic') {
    startingVouchers.push('crystal_ball');
    maxConsumables += 1;
    startingConsumables.push(
      { uid: nextUid('con'), defId: 'the_fool', edition: 'base' },
      { uid: nextUid('con'), defId: 'the_fool', edition: 'base' }
    );
  } else if (deckId === 'nebula') {
    startingVouchers.push('telescope');
    maxConsumables = Math.max(1, maxConsumables - 1);
  } else if (deckId === 'ghost') {
    startingConsumables.push({ uid: nextUid('con'), defId: 'hex', edition: 'base' });
  } else if (deckId === 'zodiac') {
    startingVouchers.push('tarot_merchant', 'planet_merchant', 'overstock');
  }

  const fullDeck = buildStartingDeck(deckId, rng);
  const smallTag = rng.pick(SKIP_TAG_DEFS).id;
  const bigTag = rng.pick(SKIP_TAG_DEFS.filter((t) => t.id !== smallTag)).id;
  const bossId = pickBossForAnte(1, rng);
  const sampleCard = rng.pick(fullDeck);

  return {
    seed,
    rngState: rng.state,
    screen: 'BLIND_SELECT',
    deckId,
    stakeId,
    ante: 1,
    round: 0,
    blindIndex: 0,
    smallBlindTagId: smallTag,
    bigBlindTagId: bigTag,
    bossBlindId: bossId,
    bossRerolledThisAnte: false,
    bossDisabledThisRound: false,
    skippedBlindsThisAnte: [],
    endlessMode: false,

    money,
    roundScore: 0,
    targetScore: getAnteBaseChips(1, stakeId, deckId),

    baseHands,
    baseDiscards,
    handSize,
    tempHandSizeBonus: 0,
    maxJokers,
    maxConsumables,
    startingDeckSize: fullDeck.length,

    handsLeft: baseHands,
    discardsLeft: baseDiscards,
    handsPlayedThisRound: 0,
    discardsUsedThisRound: 0,
    lastHandTypeThisRound: null,
    playedHandTypesThisRound: [],
    lastConsumableUsedId: null,
    mostPlayedHand: 'High Card',

    tarotsUsedCount: 0,
    planetsUsedIds: [],
    grosMichelExtinct: false,
    ectoplasmUsedCount: 0,
    toDoHand: rng.pick(POKER_HAND_ORDER.slice(3)),
    mailInRank: rng.pick(ALL_RANKS),
    ancientSuit: rng.pick(ALL_SUITS),
    castleSuit: rng.pick(ALL_SUITS),
    idolRank: sampleCard.rank,
    idolSuit: sampleCard.suit,
    hitTheRoadMult: 0,

    fullDeck,
    drawPile: [],
    hand: [],
    discardPile: [],
    playedCards: [],

    jokers: [],
    consumables: startingConsumables,
    vouchers: startingVouchers,
    activeTags: [],

    handLevels: createInitialHandLevels(),

    shopItems: [],
    shopVoucherId: null,
    anteVoucherSpawned: false,
    shopPacks: [],
    rerollCost: 5,
    freeRerollsLeft: 0,
    shopDiscountApplied: false,

    openPack: null,
    pendingPacks: [],
    cashOut: null,
    stats: {
      handsPlayed: 0,
      cardsDiscarded: 0,
      unusedDiscards: 0,
      bestHandScore: 0,
      bestHandName: '-',
      jokersBought: 0,
      rerollsUsed: 0,
      blindsDefeated: 0,
      blindsSkipped: 0,
    },
    sortMode: 'rank',
  };
}

export function getEffectiveMaxJokers(state: RunState): number {
  const negCount = state.jokers.filter((j) => j.edition === 'negative').length;
  return state.maxJokers + negCount;
}

export function getEffectiveMaxConsumables(state: RunState): number {
  const negCount = state.consumables.filter((c) => c.edition === 'negative').length;
  return state.maxConsumables + negCount;
}

export function getUnlockedPlanets(state: RunState) {
  return PLANET_DEFS.filter((p) => {
    if (!p.planetHand) return true;
    if (
      p.planetHand === 'Five of a Kind' ||
      p.planetHand === 'Flush House' ||
      p.planetHand === 'Flush Five'
    ) {
      return (state.handLevels[p.planetHand]?.timesPlayed ?? 0) > 0;
    }
    return true;
  });
}

export function sortCards(cards: PlayingCard[], mode: 'rank' | 'suit'): PlayingCard[] {
  const suitOrder: Record<Suit, number> = { spades: 0, hearts: 1, clubs: 2, diamonds: 3 };
  return [...cards].sort((a, b) => {
    if (a.enhancement === 'stone' && b.enhancement !== 'stone') return 1;
    if (b.enhancement === 'stone' && a.enhancement !== 'stone') return -1;
    if (mode === 'rank') {
      if (b.rank !== a.rank) return b.rank - a.rank;
      return suitOrder[a.suit] - suitOrder[b.suit];
    } else {
      if (suitOrder[a.suit] !== suitOrder[b.suit]) return suitOrder[a.suit] - suitOrder[b.suit];
      return b.rank - a.rank;
    }
  });
}

export function applyBossDebuffsToCard(card: PlayingCard, state: RunState, hasPareidolia: boolean): PlayingCard {
  if (!isBossEffectActive(state)) return { ...card, debuffed: false };
  const boss = state.bossBlindId;
  let debuffed = false;

  const isSuit = (s: Suit) => card.enhancement !== 'stone' && (card.enhancement === 'wild' || card.suit === s);
  const isFace = card.enhancement !== 'stone' && (hasPareidolia || (card.rank >= 11 && card.rank <= 13));

  if (boss === 'the_club' && isSuit('clubs')) debuffed = true;
  if (boss === 'the_goad' && isSuit('spades')) debuffed = true;
  if (boss === 'the_window' && isSuit('diamonds')) debuffed = true;
  if (boss === 'the_head' && isSuit('hearts')) debuffed = true;
  if (boss === 'the_plant' && isFace) debuffed = true;
  if (boss === 'the_pillar' && card.playedThisAnte) debuffed = true;
  if (boss === 'verdant_leaf') debuffed = true;

  return { ...card, debuffed };
}

export function drawCardsToHand(
  drawPile: PlayingCard[],
  currentHand: PlayingCard[],
  count: number,
  state: RunState,
  rng: SeededRNG,
  isFirstDraw: boolean
): { drawPile: PlayingCard[]; hand: PlayingCard[] } {
  const nextDraw = [...drawPile];
  const nextHand = [...currentHand];
  const bossActive = isBossEffectActive(state);
  const boss = state.bossBlindId;
  const hasPareidolia = state.jokers.some((j) => !j.debuffed && j.defId === 'pareidolia');

  for (let i = 0; i < count; i++) {
    if (nextDraw.length === 0) break;
    const raw = nextDraw.shift()!;
    let c = applyBossDebuffsToCard(raw, state, hasPareidolia);
    let faceDown = false;
    if (bossActive) {
      if (boss === 'the_house' && isFirstDraw) faceDown = true;
      if (boss === 'the_fish' && !isFirstDraw) faceDown = true;
      if (boss === 'the_wheel' && rng.chance(1, 7)) faceDown = true;
      if (boss === 'the_mark' && isFaceCard(c, hasPareidolia)) faceDown = true;
    }
    c = { ...c, faceDown };
    nextHand.push(c);
  }

  return {
    drawPile: nextDraw,
    hand: sortCards(nextHand, state.sortMode),
  };
}

export function getBlindTargetScore(state: RunState, blindIdx: 0 | 1 | 2): number {
  const base = getAnteBaseChips(state.ante, state.stakeId, state.deckId);
  if (blindIdx === 0) return base;
  if (blindIdx === 1) return Math.floor(base * 1.5);
  const bossDef = BOSS_BLIND_MAP[state.bossBlindId];
  let mult = bossDef?.multiplier ?? 2;
  const disabledByChicotOrLuchador =
    state.bossDisabledThisRound || state.jokers.some((j) => !j.debuffed && j.defId === 'chicot');
  if (disabledByChicotOrLuchador && (state.bossBlindId === 'the_wall' || state.bossBlindId === 'violet_vessel')) {
    mult = 2;
  }
  return Math.floor(base * mult);
}

export function startBlind(state: RunState): RunState {
  const rng = new SeededRNG(state.rngState);
  let nextJokers = state.jokers.map((j) => ({ ...j }));
  const nextFullDeck = [...state.fullDeck];
  const nextConsumables = [...state.consumables];

  const hasChicot = nextJokers.some((j) => !j.debuffed && j.defId === 'chicot');
  const bossActive = state.blindIndex === 2 && !hasChicot;
  const boss = state.bossBlindId;

  // On-blind-selected Joker triggers:
  // 1. Ceremonial Dagger: destroys Joker to the right and adds double its sell value
  const toDestroyUids = new Set<string>();
  for (let i = 0; i < nextJokers.length; i++) {
    const j = nextJokers[i];
    if (!j.debuffed && j.defId === 'ceremonial_dagger' && i + 1 < nextJokers.length) {
      const right = nextJokers[i + 1];
      if (!right.eternal && !toDestroyUids.has(right.uid)) {
        j.stateValue += getJokerSellValue(right) * 2;
        toDestroyUids.add(right.uid);
      }
    }
  }
  if (toDestroyUids.size > 0) {
    nextJokers = nextJokers.filter((j) => !toDestroyUids.has(j.uid));
  }

  // 2. Madness (Small or Big Blind): +X0.5 Mult and destroy random other Joker
  if (state.blindIndex < 2) {
    const madnessUids = nextJokers.filter((j) => !j.debuffed && j.defId === 'madness').map((j) => j.uid);
    for (const mUid of madnessUids) {
      const m = nextJokers.find((j) => j.uid === mUid);
      if (!m) continue;
      m.stateValue = Math.round((m.stateValue + 0.5) * 10000) / 10000;
      const candidates = nextJokers.filter((o) => o.uid !== m.uid && !o.eternal);
      if (candidates.length > 0) {
        const victim = rng.pick(candidates);
        nextJokers = nextJokers.filter((o) => o.uid !== victim.uid);
      }
    }
  }

  // 3. Marble Joker: adds 1 Stone card to deck (Blueprint/Brainstorm compatible)
  const marbleCount = nextJokers.filter((_, ji) => !nextJokers[ji].debuffed && resolveEffectiveJokerDefId(nextJokers, ji) === 'marble_joker').length;
  for (let i = 0; i < marbleCount; i++) {
    nextFullDeck.push({
      id: nextUid('stone'),
      suit: rng.pick(ALL_SUITS),
      rank: rng.pick(ALL_RANKS),
      enhancement: 'stone',
      edition: 'base',
      seal: 'none',
      bonusChips: 0,
    });
    nextJokers = nextJokers.map((j) =>
      !j.debuffed && j.defId === 'hologram' ? { ...j, stateValue: Math.round((j.stateValue + 0.25) * 10000) / 10000 } : j
    );
  }

  // 4. Riff-Raff: creates up to 2 Common Jokers (Blueprint/Brainstorm compatible)
  const riffCount = nextJokers.filter((_, ji) => !nextJokers[ji].debuffed && resolveEffectiveJokerDefId(nextJokers, ji) === 'riff_raff').length;
  const hasShowman = nextJokers.some((j) => !j.debuffed && j.defId === 'showman');
  for (let r = 0; r < riffCount * 2; r++) {
    if (nextJokers.length < getEffectiveMaxJokers({ ...state, jokers: nextJokers })) {
      const def = pickRandomJokerDef(rng, 'Common', new Set(nextJokers.map((jk) => jk.defId)), state.grosMichelExtinct, hasShowman);
      const stickers = rollStakeStickers(def.id, state.stakeId, rng);
      nextJokers.push(createJokerInstance(def.id, 'base', stickers.eternal, stickers.perishableRoundsLeft, stickers.rental));
    }
  }

  // 5. Cartomancer: creates Tarot when Blind is selected (Blueprint/Brainstorm compatible)
  const cartoCount = nextJokers.filter((_, ji) => !nextJokers[ji].debuffed && resolveEffectiveJokerDefId(nextJokers, ji) === 'cartomancer').length;
  for (let i = 0; i < cartoCount; i++) {
    if (nextConsumables.length < getEffectiveMaxConsumables({ ...state, consumables: nextConsumables })) {
      nextConsumables.push({
        uid: nextUid('tarot'),
        defId: rng.pick(TAROT_DEFS).id,
        edition: 'base',
      });
    }
  }

  // Calculate Hands & Discards including Troubadour, Burglar, Drunkard, Merry Andy
  let handsLeft = state.baseHands;
  let discardsLeft = state.baseDiscards;

  for (const j of nextJokers) {
    if (j.debuffed) continue;
    if (j.defId === 'troubadour') handsLeft = Math.max(1, handsLeft - 1);
    if (j.defId === 'drunkard') discardsLeft += 1;
    if (j.defId === 'merry_andy') discardsLeft += 3;
  }

  // The Needle sets hands to 1 BEFORE Burglar adds +3 hands
  if (bossActive && boss === 'the_needle') handsLeft = 1;

  const burglarCount = nextJokers.filter((_, ji) => !nextJokers[ji].debuffed && resolveEffectiveJokerDefId(nextJokers, ji) === 'burglar').length;
  if (burglarCount > 0) {
    handsLeft += burglarCount * 3;
    discardsLeft = 0;
  }

  if (bossActive && boss === 'the_water') discardsLeft = 0;

  const tempState: RunState = {
    ...state,
    jokers: nextJokers,
    fullDeck: nextFullDeck,
    bossDisabledThisRound: hasChicot,
  };

  const effectiveHandSize = getEffectiveHandSize(tempState);
  const shuffled = rng.shuffle(nextFullDeck).map((c) => ({ ...c, faceDown: false, debuffed: false }));

  // 6. Certificate: add random playing card with random seal directly to hand (Blueprint/Brainstorm compatible)
  const certCards: PlayingCard[] = [];
  const certCount = nextJokers.filter((_, ji) => !nextJokers[ji].debuffed && resolveEffectiveJokerDefId(nextJokers, ji) === 'certificate').length;
  const hasPareidolia = nextJokers.some((j) => !j.debuffed && j.defId === 'pareidolia');
  for (let i = 0; i < certCount; i++) {
    const newCard: PlayingCard = {
      id: nextUid('cert'),
      suit: rng.pick(ALL_SUITS),
      rank: rng.pick(ALL_RANKS),
      enhancement: 'none',
      edition: 'base',
      seal: rng.pick(['gold', 'red', 'blue', 'purple'] as Seal[]),
      bonusChips: 0,
    };
    nextFullDeck.push(newCard);
    certCards.push(applyBossDebuffsToCard(newCard, tempState, hasPareidolia));
    nextJokers = nextJokers.map((j) =>
      !j.debuffed && j.defId === 'hologram' ? { ...j, stateValue: Math.round((j.stateValue + 0.25) * 10000) / 10000 } : j
    );
  }

  const { drawPile, hand } = drawCardsToHand(shuffled, certCards, effectiveHandSize, tempState, rng, true);

  // Amber Acorn flips all Jokers face-down and shuffles them
  if (bossActive && boss === 'amber_acorn' && nextJokers.length > 0) {
    nextJokers = rng.shuffle(nextJokers).map((j) => ({ ...j, faceDown: true }));
  } else {
    nextJokers = nextJokers.map((j) => ({ ...j, faceDown: false }));
  }

  return {
    ...tempState,
    rngState: rng.state,
    screen: 'PLAYING',
    round: state.round + 1,
    roundScore: 0,
    targetScore: getBlindTargetScore(tempState, state.blindIndex),
    handsLeft,
    discardsLeft,
    handsPlayedThisRound: 0,
    discardsUsedThisRound: 0,
    hitTheRoadMult: 0,
    lastHandTypeThisRound: null,
    playedHandTypesThisRound: [],
    drawPile,
    hand,
    discardPile: [],
    playedCards: [],
    consumables: nextConsumables,
    jokers: nextJokers,
    maxJokersHeld: Math.max(state.maxJokersHeld ?? 0, nextJokers.length),
    heartsPlayedIdsThisRound: [],
  };
}

export function rollEdition(rng: SeededRNG, editionMult = 1, allowNegative = true): Edition {
  const roll = rng.next();
  if (allowNegative && roll < 0.003 * editionMult) return 'negative';
  if (roll < 0.009 * editionMult) return 'polychrome';
  if (roll < 0.025 * editionMult) return 'holo';
  if (roll < 0.055 * editionMult) return 'foil';
  return 'base';
}

const NO_ETERNAL_JOKERS = new Set([
  'gros_michel', 'cavendish', 'ice_cream', 'seltzer', 'popcorn',
  'turtle_bean', 'mr_bones', 'diet_cola', 'luchador', 'invisible_joker',
]);

const NO_PERISHABLE_JOKERS = new Set([
  'ceremonial_dagger', 'ride_the_bus', 'runner', 'ice_cream', 'green_joker',
  'red_card', 'madness', 'square_joker', 'vampire', 'hologram',
  'constellation', 'rocket', 'obelisk', 'turtle_bean', 'flash_card',
  'popcorn', 'spare_trousers', 'campfire', 'seltzer', 'castle',
  'glass_joker', 'wee_joker', 'hit_the_road', 'canio', 'yorick',
  'egg', 'lucky_cat',
]);

export function rollStakeStickers(defId: string, stakeId: string, rng: SeededRNG): {
  eternal: boolean;
  perishableRoundsLeft?: number;
  rental: boolean;
} {
  const hasEternalStake = ['black', 'blue', 'purple', 'orange', 'gold'].includes(stakeId);
  const hasPerishableStake = ['orange', 'gold'].includes(stakeId);
  const hasRentalStake = stakeId === 'gold';

  let eternal = false;
  let perishableRoundsLeft: number | undefined = undefined;

  if (hasEternalStake && !NO_ETERNAL_JOKERS.has(defId) && rng.chance(3, 10)) {
    eternal = true;
  } else if (hasPerishableStake && !NO_PERISHABLE_JOKERS.has(defId) && rng.chance(3, 10)) {
    perishableRoundsLeft = 5;
  }

  const rental = hasRentalStake && rng.chance(3, 10);
  return { eternal, perishableRoundsLeft, rental };
}

export function createJokerInstance(
  defId: string,
  edition: Edition = 'base',
  eternal = false,
  perishableRoundsLeft?: number,
  rental = false
): JokerInstance {
  const def = JOKER_MAP[defId];
  return {
    uid: nextUid('jk'),
    defId,
    edition,
    eternal,
    perishableRoundsLeft,
    debuffed: false,
    rental,
    faceDown: false,
    sellBonus: 0,
    stateValue: def?.scalingInit ?? 0,
    stateValue2: def?.scalingInit2 ?? 0,
  };
}

export function pickRandomJokerDef(
  rng: SeededRNG,
  forcedRarity?: JokerRarity,
  excludeIds = new Set<string>(),
  grosMichelExtinct = false,
  hasShowman = false,
  unlockedJokerIds?: Set<string>
) {
  const unlocked = unlockedJokerIds ?? new Set(loadProgress().unlockedJokers);
  let pool = JOKER_DEFS.filter((j) => {
    if (j.rarity === 'Legendary' && forcedRarity !== 'Legendary') return false;
    if (j.rarity !== 'Legendary' && !unlocked.has(j.id)) return false;
    if (j.id === 'cavendish' && !grosMichelExtinct) return false;
    if (forcedRarity && j.rarity !== forcedRarity) return false;
    if (!hasShowman && excludeIds.has(j.id)) return false;
    return true;
  });
  if (pool.length === 0) {
    pool = JOKER_DEFS.filter((j) => j.rarity !== 'Legendary' && unlocked.has(j.id));
  }
  if (pool.length === 0) {
    pool = JOKER_DEFS.filter((j) => j.rarity !== 'Legendary');
  }
  if (forcedRarity) {
    return rng.pick(pool);
  }
  const r = rng.next();
  const targetRarity: JokerRarity = r < 0.7 ? 'Common' : r < 0.95 ? 'Uncommon' : 'Rare';
  const rPool = pool.filter((j) => j.rarity === targetRarity);
  return rng.pick(rPool.length > 0 ? rPool : pool);
}

export function getShopDiscountFactor(vouchers: string[]): number {
  if (vouchers.includes('liquidation')) return 0.5;
  if (vouchers.includes('clearance_sale')) return 0.75;
  return 1;
}

export function getJokerBuyCost(joker: JokerInstance, vouchersOrSale: boolean | string[]): number {
  if (joker.rental) return 1;
  const def = JOKER_MAP[joker.defId];
  let cost = def?.cost ?? 4;
  if (joker.edition === 'foil') cost += 2;
  if (joker.edition === 'holo') cost += 3;
  if (joker.edition === 'polychrome' || joker.edition === 'negative') cost += 5;
  const factor = Array.isArray(vouchersOrSale)
    ? getShopDiscountFactor(vouchersOrSale)
    : vouchersOrSale
      ? 0.75
      : 1;
  if (factor < 1) cost = Math.max(1, Math.floor(cost * factor));
  return cost;
}

export function getJokerSellValue(joker: JokerInstance): number {
  if (joker.rental) return 1;
  const def = JOKER_MAP[joker.defId];
  let base = def?.cost ?? 4;
  if (joker.edition === 'foil') base += 2;
  if (joker.edition === 'holo') base += 3;
  if (joker.edition === 'polychrome' || joker.edition === 'negative') base += 5;
  return Math.max(1, Math.floor(base / 2)) + joker.sellBonus;
}

export function getConsumableSellValue(item: ConsumableInstance): number {
  const def = CONSUMABLE_MAP[item.defId];
  return Math.max(1, Math.floor((def?.cost ?? 3) / 2)) + (item.sellBonus ?? 0);
}

const PACK_VARIANT_COUNTS: Record<PackKind, Record<PackSize, number>> = {
  Arcana: { Normal: 4, Jumbo: 2, Mega: 2 },
  Celestial: { Normal: 4, Jumbo: 2, Mega: 2 },
  Standard: { Normal: 4, Jumbo: 2, Mega: 2 },
  Buffoon: { Normal: 2, Jumbo: 1, Mega: 1 },
  Spectral: { Normal: 2, Jumbo: 1, Mega: 1 },
};

export function generateBoosterPack(
  rng: SeededRNG,
  discountFactor: number | boolean,
  hasAstronomer: boolean
): BoosterPack {
  const roll = rng.next();
  let kind: PackKind = 'Arcana';
  if (roll < 0.28) kind = 'Arcana';
  else if (roll < 0.54) kind = 'Celestial';
  else if (roll < 0.78) kind = 'Standard';
  else if (roll < 0.93) kind = 'Buffoon';
  else kind = 'Spectral';

  const sizeRoll = rng.next();
  let size: PackSize = 'Normal';
  if (sizeRoll < 0.62) size = 'Normal';
  else if (sizeRoll < 0.88) size = 'Jumbo';
  else size = 'Mega';

  let cost = size === 'Normal' ? 4 : size === 'Jumbo' ? 6 : 8;
  const factor = typeof discountFactor === 'number' ? discountFactor : discountFactor ? 0.75 : 1;
  if (factor < 1) cost = Math.max(1, Math.floor(cost * factor));
  if (kind === 'Celestial' && hasAstronomer) cost = 0;

  const choices = kind === 'Buffoon' || kind === 'Spectral' ? (size === 'Normal' ? 2 : 4) : size === 'Normal' ? 3 : 5;
  const picks = size === 'Mega' ? 2 : 1;
  const maxVar = PACK_VARIANT_COUNTS[kind][size];
  const variant = rng.int(1, maxVar);

  return {
    uid: nextUid('pack'),
    kind,
    size,
    cost,
    choices,
    picks,
    variant,
  };
}

export function buildShopItems(state: RunState, rng: SeededRNG, isInitialShop: boolean): { items: ShopItem[]; consumedTags: string[] } {
  const hasOverstock = state.vouchers.includes('overstock');
  const hasOverstockPlus = state.vouchers.includes('overstock_plus');
  const discountFactor = getShopDiscountFactor(state.vouchers);
  const editionMult = state.vouchers.includes('glow_up') ? 4 : state.vouchers.includes('hone') ? 2 : 1;
  const hasAstronomer = state.jokers.some((j) => !j.debuffed && j.defId === 'astronomer');
  const hasTarotTycoon = state.vouchers.includes('tarot_tycoon');
  const hasTarotMerchant = state.vouchers.includes('tarot_merchant');
  const hasPlanetTycoon = state.vouchers.includes('planet_tycoon');
  const hasPlanetMerchant = state.vouchers.includes('planet_merchant');
  const hasMagicTrick = state.vouchers.includes('magic_trick');
  const hasIllusion = state.vouchers.includes('illusion');
  const hasShowman = state.jokers.some((j) => !j.debuffed && j.defId === 'showman');
  const ownedJokerIds = new Set(state.jokers.map((j) => j.defId));
  const slotCount = 2 + (hasOverstock ? 1 : 0) + (hasOverstockPlus ? 1 : 0);
  const items: ShopItem[] = [];
  const consumedTags: string[] = [];
  const unlockedPlanets = getUnlockedPlanets(state);

  const hasCoupon = isInitialShop && state.activeTags.includes('coupon_tag');
  if (hasCoupon) consumedTags.push('coupon_tag');

  const tagEffects: Array<{ rarity?: JokerRarity; edition?: Edition; tagId: string }> = [];
  if (isInitialShop) {
    for (const tid of state.activeTags) {
      if (tid === 'uncommon_tag') tagEffects.push({ rarity: 'Uncommon', tagId: tid });
      else if (tid === 'rare_tag') tagEffects.push({ rarity: 'Rare', tagId: tid });
      else if (tid === 'foil_tag') tagEffects.push({ edition: 'foil', tagId: tid });
      else if (tid === 'holo_tag') tagEffects.push({ edition: 'holo', tagId: tid });
      else if (tid === 'poly_tag') tagEffects.push({ edition: 'polychrome', tagId: tid });
      else if (tid === 'negative_tag') tagEffects.push({ edition: 'negative', tagId: tid });
    }
  }

  const wJoker = 20;
  const wTarot = hasTarotTycoon ? 16 : hasTarotMerchant ? 8 : 4;
  const wPlanet = hasPlanetTycoon ? 16 : hasPlanetMerchant ? 8 : 4;
  const wPlaying = hasMagicTrick ? 4 : 0;
  const wSpectral = state.deckId === 'ghost' ? 2 : 0;
  const totalWeight = wJoker + wTarot + wPlanet + wPlaying + wSpectral;

  for (let i = 0; i < slotCount; i++) {
    const tag = tagEffects[i];
    if (tag) {
      consumedTags.push(tag.tagId);
      const def = pickRandomJokerDef(rng, tag.rarity, ownedJokerIds, state.grosMichelExtinct, hasShowman);
      if (!hasShowman) ownedJokerIds.add(def.id);
      const edition = tag.edition ?? rollEdition(rng, editionMult);
      const stickers = rollStakeStickers(def.id, state.stakeId, rng);
      const joker = createJokerInstance(
        def.id,
        edition === 'negative' && tag.edition !== 'negative' ? 'base' : edition,
        stickers.eternal,
        stickers.perishableRoundsLeft,
        stickers.rental
      );
      items.push({ uid: nextUid('shop'), type: 'joker', joker, cost: 0, sold: false });
      continue;
    }

    const roll = rng.next() * totalWeight;
    if (roll < wJoker) {
      const def = pickRandomJokerDef(rng, undefined, ownedJokerIds, state.grosMichelExtinct, hasShowman);
      if (!hasShowman) ownedJokerIds.add(def.id);
      const edition = rollEdition(rng, editionMult);
      const stickers = rollStakeStickers(def.id, state.stakeId, rng);
      const joker = createJokerInstance(
        def.id,
        edition,
        stickers.eternal,
        stickers.perishableRoundsLeft,
        stickers.rental
      );
      const cost = hasCoupon ? 0 : getJokerBuyCost(joker, state.vouchers);
      items.push({ uid: nextUid('shop'), type: 'joker', joker, cost, sold: false });
    } else if (roll < wJoker + wTarot) {
      const def = rng.pick(TAROT_DEFS);
      const cost = hasCoupon ? 0 : discountFactor < 1 ? Math.max(1, Math.floor(def.cost * discountFactor)) : def.cost;
      items.push({
        uid: nextUid('shop'),
        type: 'consumable',
        consumable: { uid: nextUid('con'), defId: def.id, edition: 'base' },
        cost,
        sold: false,
      });
    } else if (roll < wJoker + wTarot + wPlanet) {
      const def = rng.pick(unlockedPlanets);
      let cost = discountFactor < 1 ? Math.max(1, Math.floor(def.cost * discountFactor)) : def.cost;
      if (hasAstronomer || hasCoupon) cost = 0;
      items.push({
        uid: nextUid('shop'),
        type: 'consumable',
        consumable: { uid: nextUid('con'), defId: def.id, edition: 'base' },
        cost,
        sold: false,
      });
    } else if (roll < wJoker + wTarot + wPlanet + wPlaying) {
      const enhPool: Enhancement[] = hasIllusion
        ? ['none', 'none', 'bonus', 'mult', 'wild', 'glass', 'steel', 'stone', 'gold', 'lucky']
        : ['none'];
      const sealPool: Seal[] = hasIllusion
        ? ['none', 'none', 'none', 'gold', 'red', 'blue', 'purple']
        : ['none'];
      const ed: Edition = hasIllusion && rng.chance(2, 5) ? rollEdition(rng, editionMult, false) : 'base';
      const card: PlayingCard = {
        id: nextUid('spc'),
        suit: rng.pick(ALL_SUITS),
        rank: rng.pick(ALL_RANKS),
        enhancement: rng.pick(enhPool),
        edition: ed,
        seal: rng.pick(sealPool),
        bonusChips: 0,
      };
      const baseCardCost = 1 + (card.enhancement !== 'none' ? 1 : 0) + (card.edition !== 'base' ? 2 : 0) + (card.seal !== 'none' ? 1 : 0);
      const cost = hasCoupon ? 0 : discountFactor < 1 ? Math.max(1, Math.floor(baseCardCost * discountFactor)) : baseCardCost;
      items.push({
        uid: nextUid('shop'),
        type: 'playing_card',
        playingCard: card,
        cost,
        sold: false,
      });
    } else {
      const spectralsShopPool = SPECTRAL_DEFS.filter((s) => s.id !== 'the_soul' && s.id !== 'black_hole');
      const def = rng.pick(spectralsShopPool);
      const cost = hasCoupon ? 0 : discountFactor < 1 ? Math.max(1, Math.floor(def.cost * discountFactor)) : def.cost;
      items.push({
        uid: nextUid('shop'),
        type: 'consumable',
        consumable: { uid: nextUid('con'), defId: def.id, edition: 'base' },
        cost,
        sold: false,
      });
    }
  }

  return { items, consumedTags };
}

export function enterShop(state: RunState): RunState {
  const rng = new SeededRNG(state.rngState);
  const discountFactor = getShopDiscountFactor(state.vouchers);
  const hasAstronomer = state.jokers.some((j) => !j.debuffed && j.defId === 'astronomer');
  const rerollReduction =
    (state.vouchers.includes('reroll_surplus') ? 2 : 0) +
    (state.vouchers.includes('reroll_glut') ? 2 : 0);

  const { items, consumedTags } = buildShopItems(state, rng, true);
  const hasCoupon = consumedTags.includes('coupon_tag');

  let voucherId = state.shopVoucherId;
  let anteVoucherSpawned = state.anteVoucherSpawned ?? false;
  const remainingTags = state.activeTags.filter((t) => !consumedTags.includes(t));
  const hasVoucherTag = remainingTags.includes('voucher_tag');
  let consumedVoucherTag = false;

  const unlockedVouchers = new Set(loadProgress().unlockedVouchers);
  if (!voucherId && !anteVoucherSpawned) {
    const availVouchers = VOUCHER_DEFS.filter(
      (v) =>
        unlockedVouchers.has(v.id) &&
        !state.vouchers.includes(v.id) &&
        (!v.requires || state.vouchers.includes(v.requires))
    );
    if (availVouchers.length > 0) {
      voucherId = rng.pick(availVouchers).id;
      anteVoucherSpawned = true;
    }
  } else if (!voucherId && hasVoucherTag) {
    const availVouchers = VOUCHER_DEFS.filter(
      (v) =>
        unlockedVouchers.has(v.id) &&
        !state.vouchers.includes(v.id) &&
        (!v.requires || state.vouchers.includes(v.requires))
    );
    if (availVouchers.length > 0) {
      voucherId = rng.pick(availVouchers).id;
      consumedVoucherTag = true;
    }
  }

  const finalTags = remainingTags.filter((t) => t !== 'd6_tag' && (!consumedVoucherTag || t !== 'voucher_tag'));

  const packs: BoosterPack[] = [
    generateBoosterPack(rng, discountFactor, hasAstronomer),
    generateBoosterPack(rng, discountFactor, hasAstronomer),
  ].map((p) => (hasCoupon ? { ...p, cost: 0 } : p));

  const chaosCount = state.jokers.filter((j) => !j.debuffed && j.defId === 'chaos_the_clown').length;
  const hasD6 = state.activeTags.includes('d6_tag');
  const baseReroll = Math.max(1, 5 - rerollReduction);

  return {
    ...state,
    rngState: rng.state,
    screen: 'SHOP',
    tempHandSizeBonus: 0,
    shopItems: items,
    shopVoucherId: voucherId,
    anteVoucherSpawned,
    shopPacks: packs,
    rerollCost: hasD6 ? 0 : baseReroll,
    freeRerollsLeft: chaosCount,
    activeTags: finalTags,
    cashOut: null,
  };
}

export function generatePackOptions(pack: BoosterPack, state: RunState, rng: SeededRNG) {
  const editionMult = state.vouchers.includes('glow_up') ? 4 : state.vouchers.includes('hone') ? 2 : 1;
  const hasOmenGlobe = state.vouchers.includes('omen_globe');
  const hasShowman = state.jokers.some((j) => !j.debuffed && j.defId === 'showman');
  const options: NonNullable<RunState['openPack']>['options'] = [];
  const usedIds = new Set<string>();
  const unlockedPlanets = getUnlockedPlanets(state);
  const normalSpectrals = SPECTRAL_DEFS.filter((s) => s.id !== 'the_soul' && s.id !== 'black_hole');

  for (let i = 0; i < pack.choices; i++) {
    if (pack.kind === 'Arcana') {
      if (rng.chance(3, 1000)) {
        options.push({ uid: nextUid('po'), type: 'consumable', consumable: { uid: nextUid('c'), defId: 'the_soul', edition: 'base' }, taken: false });
      } else if (hasOmenGlobe && rng.chance(1, 5)) {
        const pool = hasShowman ? normalSpectrals : normalSpectrals.filter((s) => !usedIds.has(s.id));
        const def = rng.pick(pool.length > 0 ? pool : normalSpectrals);
        usedIds.add(def.id);
        options.push({ uid: nextUid('po'), type: 'consumable', consumable: { uid: nextUid('c'), defId: def.id, edition: 'base' }, taken: false });
      } else {
        const pool = hasShowman ? TAROT_DEFS : TAROT_DEFS.filter((t) => !usedIds.has(t.id));
        const def = rng.pick(pool.length > 0 ? pool : TAROT_DEFS);
        usedIds.add(def.id);
        options.push({ uid: nextUid('po'), type: 'consumable', consumable: { uid: nextUid('c'), defId: def.id, edition: 'base' }, taken: false });
      }
    } else if (pack.kind === 'Celestial') {
      if (rng.chance(3, 1000)) {
        options.push({ uid: nextUid('po'), type: 'consumable', consumable: { uid: nextUid('c'), defId: 'black_hole', edition: 'base' }, taken: false });
      } else if (i === 0 && state.vouchers.includes('telescope')) {
        const def = PLANET_DEFS.find((p) => p.planetHand === state.mostPlayedHand) ?? rng.pick(unlockedPlanets);
        usedIds.add(def.id);
        options.push({ uid: nextUid('po'), type: 'consumable', consumable: { uid: nextUid('c'), defId: def.id, edition: 'base' }, taken: false });
      } else {
        const pool = hasShowman ? unlockedPlanets : unlockedPlanets.filter((p) => !usedIds.has(p.id));
        const def = rng.pick(pool.length > 0 ? pool : unlockedPlanets);
        usedIds.add(def.id);
        options.push({ uid: nextUid('po'), type: 'consumable', consumable: { uid: nextUid('c'), defId: def.id, edition: 'base' }, taken: false });
      }
    } else if (pack.kind === 'Spectral') {
      if (rng.chance(3, 1000)) {
        options.push({ uid: nextUid('po'), type: 'consumable', consumable: { uid: nextUid('c'), defId: 'the_soul', edition: 'base' }, taken: false });
      } else if (rng.chance(3, 1000)) {
        options.push({ uid: nextUid('po'), type: 'consumable', consumable: { uid: nextUid('c'), defId: 'black_hole', edition: 'base' }, taken: false });
      } else {
        const pool = hasShowman ? normalSpectrals : normalSpectrals.filter((s) => !usedIds.has(s.id));
        const def = rng.pick(pool.length > 0 ? pool : normalSpectrals);
        usedIds.add(def.id);
        options.push({ uid: nextUid('po'), type: 'consumable', consumable: { uid: nextUid('c'), defId: def.id, edition: 'base' }, taken: false });
      }
    } else if (pack.kind === 'Buffoon') {
      const owned = new Set([...state.jokers.map((j) => j.defId), ...usedIds]);
      const def = pickRandomJokerDef(rng, undefined, owned, state.grosMichelExtinct, hasShowman);
      usedIds.add(def.id);
      const edition = rollEdition(rng, editionMult);
      const stickers = rollStakeStickers(def.id, state.stakeId, rng);
      options.push({
        uid: nextUid('po'),
        type: 'joker',
        joker: createJokerInstance(def.id, edition, stickers.eternal, stickers.perishableRoundsLeft, stickers.rental),
        taken: false,
      });
    } else {
      const suit = rng.pick(ALL_SUITS);
      const rank = rng.pick(ALL_RANKS);
      const enhancements: Enhancement[] = ['none', 'none', 'none', 'bonus', 'mult', 'wild', 'glass', 'steel', 'stone', 'gold', 'lucky'];
      const seals: Seal[] = ['none', 'none', 'none', 'none', 'gold', 'red', 'blue', 'purple'];
      const card: PlayingCard = {
        id: nextUid('pc'),
        suit,
        rank,
        enhancement: rng.pick(enhancements),
        edition: rollEdition(rng, editionMult, false),
        seal: rng.pick(seals),
        bonusChips: 0,
      };
      options.push({ uid: nextUid('po'), type: 'playing_card', playingCard: card, taken: false });
    }
  }

  let handForPack = state.hand;
  if ((pack.kind === 'Arcana' || pack.kind === 'Spectral') && handForPack.length === 0) {
    const shuffled = rng.shuffle(state.fullDeck);
    handForPack = sortCards(shuffled.slice(0, getEffectiveHandSize(state)), state.sortMode);
  }

  return {
    openPack: {
      pack,
      picksRemaining: pack.picks,
      options,
    },
    hand: handForPack,
  };
}

export function computeCashOut(state: RunState): {
  breakdown: CashOutBreakdown;
  updatedJokers: JokerInstance[];
  updatedConsumables: ConsumableInstance[];
  generatedPlanets: ConsumableInstance[];
  remainingTags: string[];
  destroyedJokerNames: string[];
  grosMichelWentExtinct: boolean;
  nextTargets: {
    toDoHand: PokerHandType;
    mailInRank: Rank;
    ancientSuit: Suit;
    castleSuit: Suit;
    idolRank: Rank;
    idolSuit: Suit;
  };
} {
  const rng = new SeededRNG(state.rngState);
  const blindRewards = [3, 4, 5];
  let blindReward = blindRewards[state.blindIndex];
  if (state.blindIndex === 0 && state.stakeId !== 'white') {
    blindReward = 0;
  }

  const isGreenDeck = state.deckId === 'green';
  const handsReward = state.handsLeft * (isGreenDeck ? 2 : 1);
  const discardsReward = isGreenDeck ? state.discardsLeft : 0;

  // Rental Jokers cost $3 at the end of every round BEFORE interest
  const rentalFees = state.jokers.filter((j) => j.rental).length * 3;
  const moneyAfterRentals = state.money - rentalFees;

  let interestReward = 0;
  if (!isGreenDeck) {
    const interestCap = state.vouchers.includes('money_tree')
      ? 20
      : state.vouchers.includes('seed_money')
        ? 10
        : 5;
    const baseUnits = Math.min(interestCap, Math.floor(Math.max(0, moneyAfterRentals) / 5));
    const toTheMoonCount = state.jokers.filter((j) => !j.debuffed && j.defId === 'to_the_moon').length;
    interestReward = baseUnits * (1 + toTheMoonCount);
  }

  const oopsCount = state.jokers.filter((j) => !j.debuffed && j.defId === 'oops_all_6s').length;
  const probMult = Math.pow(2, oopsCount);

  const jokerRewards: Array<{ name: string; amount: number }> = [];
  const tagRewards: Array<{ name: string; amount: number }> = [];
  const destroyedJokerNames: string[] = [];
  const updatedJokers: JokerInstance[] = [];
  let grosMichelWentExtinct = false;

  const hasGiftCard = state.jokers.some((j) => !j.debuffed && j.defId === 'gift_card');
  const giftBonus = state.jokers.filter((j) => !j.debuffed && j.defId === 'gift_card').length;

  for (const rawJ of state.jokers) {
    const j = { ...rawJ, faceDown: false };
    const def = JOKER_MAP[j.defId];
    if (hasGiftCard) {
      j.sellBonus += giftBonus;
    }

    if (!j.debuffed) {
      if (j.defId === 'golden_joker') {
        jokerRewards.push({ name: def.name, amount: 4 });
      } else if (j.defId === 'cloud_9') {
        const nines = state.fullDeck.filter((c) => c.enhancement !== 'stone' && c.rank === 9).length;
        if (nines > 0) jokerRewards.push({ name: def.name, amount: nines });
      } else if (j.defId === 'rocket') {
        const amt = Math.max(1, j.stateValue);
        jokerRewards.push({ name: def.name, amount: amt });
        if (state.blindIndex === 2) {
          j.stateValue = amt + 2;
        }
      } else if (j.defId === 'delayed_gratification' && state.discardsUsedThisRound === 0) {
        const amt = state.discardsLeft * 2;
        if (amt > 0) jokerRewards.push({ name: def.name, amount: amt });
      } else if (j.defId === 'satellite') {
        if (state.planetsUsedIds.length > 0) {
          jokerRewards.push({ name: def.name, amount: state.planetsUsedIds.length });
        }
      }

      // End of round Joker scaling / decay
      if (j.defId === 'egg') {
        j.sellBonus += 3;
      } else if (j.defId === 'invisible_joker') {
        j.stateValue = Math.min(2, j.stateValue + 1);
      } else if (j.defId === 'campfire' && state.blindIndex === 2) {
        j.stateValue = 1;
      } else if (j.defId === 'turtle_bean') {
        j.stateValue -= 1;
        if (j.stateValue <= 0 && !j.eternal) {
          destroyedJokerNames.push(def.name);
          continue;
        }
      } else if (j.defId === 'popcorn') {
        j.stateValue = Math.max(0, j.stateValue - 4);
        if (j.stateValue <= 0 && !j.eternal) {
          destroyedJokerNames.push(def.name);
          continue;
        }
      } else if (j.defId === 'gros_michel' && !j.eternal && rng.chance(1 * probMult, 6)) {
        destroyedJokerNames.push(def.name);
        grosMichelWentExtinct = true;
        continue;
      } else if (j.defId === 'cavendish' && !j.eternal && rng.chance(1 * probMult, 1000)) {
        destroyedJokerNames.push(def.name);
        continue;
      }
    }

    // Perishable sticker countdown (debuffs at 0 rounds left)
    if (j.perishableRoundsLeft !== undefined && j.perishableRoundsLeft > 0) {
      j.perishableRoundsLeft -= 1;
      if (j.perishableRoundsLeft <= 0) {
        j.debuffed = true;
      }
    }

    updatedJokers.push(j);
  }

  // Gold cards held in hand give $3 each (plus Mime / Red Seal!)
  const mimeCount = state.jokers.filter((j) => !j.debuffed && j.defId === 'mime').length;
  let goldHeldTotal = 0;
  for (const hc of state.hand) {
    if (!hc.debuffed && hc.enhancement === 'gold') {
      const triggers = 1 + mimeCount + (hc.seal === 'red' ? 1 : 0);
      goldHeldTotal += 3 * triggers;
    }
  }
  if (goldHeldTotal > 0) {
    jokerRewards.push({ name: 'Gold Cards in Hand', amount: goldHeldTotal });
  }

  const updatedConsumables = state.consumables.map((c) =>
    hasGiftCard ? { ...c, sellBonus: (c.sellBonus ?? 0) + giftBonus } : c
  );

  let remainingTags = [...state.activeTags];
  if (state.blindIndex === 2 && remainingTags.includes('investment_tag')) {
    const count = remainingTags.filter((t) => t === 'investment_tag').length;
    tagRewards.push({ name: 'Investment Tag', amount: 25 * count });
    remainingTags = remainingTags.filter((t) => t !== 'investment_tag');
  }
  if (state.blindIndex === 2 && state.deckId === 'anaglyph') {
    remainingTags.push('double_tag');
  }

  const generatedPlanets: ConsumableInstance[] = [];
  if (state.lastHandTypeThisRound) {
    const planetDef = PLANET_DEFS.find((p) => p.planetHand === state.lastHandTypeThisRound);
    if (planetDef) {
      let slotsFree =
        getEffectiveMaxConsumables({ ...state, consumables: updatedConsumables }) -
        updatedConsumables.length;
      for (const c of state.hand) {
        if (c.seal === 'blue' && !c.debuffed && slotsFree > 0) {
          const triggers = 1 + mimeCount;
          for (let t = 0; t < triggers && slotsFree > 0; t++) {
            generatedPlanets.push({ uid: nextUid('pl'), defId: planetDef.id, edition: 'base' });
            slotsFree -= 1;
          }
        }
      }
    }
  }

  const total =
    blindReward +
    handsReward +
    discardsReward +
    interestReward +
    jokerRewards.reduce((s, r) => s + r.amount, 0) +
    tagRewards.reduce((s, r) => s + r.amount, 0) -
    rentalFees;

  const nonStoneDeck = state.fullDeck.filter((c) => c.enhancement !== 'stone');
  const idolCard = nonStoneDeck.length > 0 ? rng.pick(nonStoneDeck) : { rank: 14 as Rank, suit: 'spades' as Suit };
  const otherSuits = ALL_SUITS.filter((s) => s !== state.ancientSuit);
  const toDoPool = POKER_HAND_ORDER.slice(3).filter((h) => h !== state.toDoHand);

  return {
    breakdown: {
      blindReward,
      handsReward,
      discardsReward,
      interestReward,
      rentalFees: rentalFees > 0 ? rentalFees : undefined,
      jokerRewards,
      tagRewards,
      total,
    },
    updatedJokers,
    updatedConsumables,
    generatedPlanets,
    remainingTags,
    destroyedJokerNames,
    grosMichelWentExtinct,
    nextTargets: {
      toDoHand: rng.pick(toDoPool.length > 0 ? toDoPool : POKER_HAND_ORDER.slice(3)),
      mailInRank: nonStoneDeck.length > 0 ? rng.pick(nonStoneDeck).rank : rng.pick(ALL_RANKS),
      ancientSuit: rng.pick(otherSuits),
      castleSuit: nonStoneDeck.length > 0 ? rng.pick(nonStoneDeck).suit : rng.pick(ALL_SUITS),
      idolRank: idolCard.rank,
      idolSuit: idolCard.suit,
    },
  };
}

export function applyConsumableEffect(
  state: RunState,
  defId: string,
  selectedCardIds: string[]
): { nextState: RunState; message?: string; success: boolean } {
  const def = CONSUMABLE_MAP[defId];
  if (!def) return { nextState: state, success: false };

  const rng = new SeededRNG(state.rngState);
  const next = { ...state };
  const targetMin = def.targetMin ?? 0;
  const targetMax = def.targetMax ?? 0;

  if (targetMin > 0 && (selectedCardIds.length < targetMin || selectedCardIds.length > targetMax)) {
    return { nextState: state, success: false, message: `Select ${targetMin === targetMax ? targetMin : `${targetMin}-${targetMax}`} card(s)` };
  }

  const hasPareidolia = next.jokers.some((j) => !j.debuffed && j.defId === 'pareidolia');
  const hasShowman = next.jokers.some((j) => !j.debuffed && j.defId === 'showman');
  const unlockedPlanets = getUnlockedPlanets(next);

  const selectedSet = new Set(selectedCardIds);
  const updateSelectedCards = (fn: (c: PlayingCard, idx: number) => PlayingCard) => {
    let idx = 0;
    const mapCard = (c: PlayingCard) => (selectedSet.has(c.id) ? fn(c, idx++) : c);
    next.hand = next.hand.map(mapCard);
    next.fullDeck = next.fullDeck.map((c) => (selectedSet.has(c.id) ? fn(c, 0) : c));
  };

  if (def.kind === 'planet' && def.planetHand) {
    const cur = next.handLevels[def.planetHand];
    next.handLevels = {
      ...next.handLevels,
      [def.planetHand]: { ...cur, level: cur.level + 1 },
    };
    next.jokers = next.jokers.map((j) =>
      !j.debuffed && j.defId === 'constellation'
        ? { ...j, stateValue: Math.round((j.stateValue + 0.1) * 10000) / 10000 }
        : j
    );
    if (!next.planetsUsedIds.includes(defId)) {
      next.planetsUsedIds = [...next.planetsUsedIds, defId];
    }
    next.lastConsumableUsedId = defId;
  } else if (defId === 'black_hole') {
    const updatedLevels = { ...next.handLevels };
    (Object.keys(updatedLevels) as PokerHandType[]).forEach((h) => {
      updatedLevels[h] = { ...updatedLevels[h], level: updatedLevels[h].level + 1 };
    });
    next.handLevels = updatedLevels;
  } else if (defId === 'the_fool') {
    if (!next.lastConsumableUsedId || next.lastConsumableUsedId === 'the_fool') {
      return { nextState: state, success: false, message: 'No previous Tarot or Planet used' };
    }
    if (next.consumables.length >= getEffectiveMaxConsumables(next)) {
      return { nextState: state, success: false, message: 'No consumable slots' };
    }
    next.consumables = [
      ...next.consumables,
      { uid: nextUid('con'), defId: next.lastConsumableUsedId, edition: 'base' },
    ];
  } else if (defId === 'the_magician') {
    updateSelectedCards((c) => ({ ...c, enhancement: 'lucky' }));
  } else if (defId === 'the_empress') {
    updateSelectedCards((c) => ({ ...c, enhancement: 'mult' }));
  } else if (defId === 'the_hierophant') {
    updateSelectedCards((c) => ({ ...c, enhancement: 'bonus' }));
  } else if (defId === 'the_lovers') {
    updateSelectedCards((c) => ({ ...c, enhancement: 'wild' }));
  } else if (defId === 'the_chariot') {
    updateSelectedCards((c) => ({ ...c, enhancement: 'steel' }));
  } else if (defId === 'justice') {
    updateSelectedCards((c) => ({ ...c, enhancement: 'glass' }));
  } else if (defId === 'the_devil') {
    updateSelectedCards((c) => ({ ...c, enhancement: 'gold' }));
  } else if (defId === 'the_tower') {
    updateSelectedCards((c) => ({ ...c, enhancement: 'stone' }));
  } else if (defId === 'the_star') {
    updateSelectedCards((c) => ({ ...c, suit: 'diamonds' }));
  } else if (defId === 'the_moon') {
    updateSelectedCards((c) => ({ ...c, suit: 'clubs' }));
  } else if (defId === 'the_sun') {
    updateSelectedCards((c) => ({ ...c, suit: 'hearts' }));
  } else if (defId === 'the_world') {
    updateSelectedCards((c) => ({ ...c, suit: 'spades' }));
  } else if (defId === 'strength') {
    updateSelectedCards((c) => ({ ...c, rank: (c.rank === 14 ? 2 : c.rank + 1) as Rank }));
  } else if (defId === 'the_hanged_man') {
    const destroyedFaces = next.hand.filter((c) => selectedSet.has(c.id) && isFaceCard(c, hasPareidolia)).length;
    next.hand = next.hand.filter((c) => !selectedSet.has(c.id));
    next.fullDeck = next.fullDeck.filter((c) => !selectedSet.has(c.id));
    if (destroyedFaces > 0) {
      next.jokers = next.jokers.map((j) =>
        !j.debuffed && j.defId === 'canio' ? { ...j, stateValue: j.stateValue + destroyedFaces } : j
      );
    }
  } else if (defId === 'death') {
    const idxA = next.hand.findIndex((c) => c.id === selectedCardIds[0]);
    const idxB = next.hand.findIndex((c) => c.id === selectedCardIds[1]);
    if (idxA < 0 || idxB < 0 || idxA === idxB) return { nextState: state, success: false };
    const leftId = idxA < idxB ? selectedCardIds[0] : selectedCardIds[1];
    const rightCard = idxA < idxB ? next.hand[idxB] : next.hand[idxA];
    const cloneFields = {
      suit: rightCard.suit,
      rank: rightCard.rank,
      enhancement: rightCard.enhancement,
      edition: rightCard.edition,
      seal: rightCard.seal,
      bonusChips: rightCard.bonusChips,
    };
    next.hand = next.hand.map((c) => (c.id === leftId ? { ...c, ...cloneFields } : c));
    next.fullDeck = next.fullDeck.map((c) => (c.id === leftId ? { ...c, ...cloneFields } : c));
  } else if (defId === 'the_hermit') {
    next.money += Math.min(20, Math.max(0, next.money));
  } else if (defId === 'temperance') {
    const totalSell = next.jokers.reduce((sum, j) => sum + getJokerSellValue(j), 0);
    next.money += Math.min(50, totalSell);
  } else if (defId === 'the_high_priestess') {
    const addCount = Math.max(0, Math.min(2, getEffectiveMaxConsumables(next) - next.consumables.length));
    const created: ConsumableInstance[] = [];
    for (let i = 0; i < addCount; i++) {
      created.push({ uid: nextUid('pl'), defId: rng.pick(unlockedPlanets).id, edition: 'base' });
    }
    next.consumables = [...next.consumables, ...created];
  } else if (defId === 'the_emperor') {
    const addCount = Math.max(0, Math.min(2, getEffectiveMaxConsumables(next) - next.consumables.length));
    const created: ConsumableInstance[] = [];
    for (let i = 0; i < addCount; i++) {
      created.push({ uid: nextUid('tr'), defId: rng.pick(TAROT_DEFS).id, edition: 'base' });
    }
    next.consumables = [...next.consumables, ...created];
  } else if (defId === 'wheel_of_fortune') {
    const eligible = next.jokers.filter((j) => j.edition === 'base');
    if (eligible.length === 0) return { nextState: state, success: false, message: 'No eligible Joker' };
    const oops = next.jokers.filter((j) => !j.debuffed && j.defId === 'oops_all_6s').length;
    if (rng.chance(Math.pow(2, oops), 4)) {
      const target = rng.pick(eligible);
      const ed = rng.pick(['foil', 'holo', 'polychrome'] as Edition[]);
      next.jokers = next.jokers.map((j) => (j.uid === target.uid ? { ...j, edition: ed } : j));
    } else {
      next.rngState = rng.state;
      next.tarotsUsedCount += 1;
      next.lastConsumableUsedId = defId;
      return { nextState: next, success: true, message: 'Nope!' };
    }
  } else if (defId === 'judgement') {
    if (next.jokers.length >= getEffectiveMaxJokers(next)) {
      return { nextState: state, success: false, message: 'No Joker slots' };
    }
    const jDef = pickRandomJokerDef(rng, undefined, new Set(next.jokers.map((j) => j.defId)), next.grosMichelExtinct, hasShowman);
    next.jokers = [...next.jokers, createJokerInstance(jDef.id, 'base', false)];
  } else if (defId === 'the_soul') {
    if (next.jokers.length >= getEffectiveMaxJokers(next)) {
      return { nextState: state, success: false, message: 'No Joker slots' };
    }
    const jDef = pickRandomJokerDef(rng, 'Legendary', new Set(next.jokers.map((j) => j.defId)), next.grosMichelExtinct, hasShowman);
    next.jokers = [...next.jokers, createJokerInstance(jDef.id, 'base', false)];
  } else if (defId === 'wraith') {
    if (next.jokers.length >= getEffectiveMaxJokers(next)) {
      return { nextState: state, success: false, message: 'No Joker slots' };
    }
    const jDef = pickRandomJokerDef(rng, 'Rare', new Set(next.jokers.map((j) => j.defId)), next.grosMichelExtinct, hasShowman);
    next.jokers = [...next.jokers, createJokerInstance(jDef.id, 'base', false)];
    next.money = 0;
  } else if (defId === 'talisman') {
    updateSelectedCards((c) => ({ ...c, seal: 'gold' }));
  } else if (defId === 'deja_vu') {
    updateSelectedCards((c) => ({ ...c, seal: 'red' }));
  } else if (defId === 'trance') {
    updateSelectedCards((c) => ({ ...c, seal: 'blue' }));
  } else if (defId === 'medium') {
    updateSelectedCards((c) => ({ ...c, seal: 'purple' }));
  } else if (defId === 'aura') {
    const targetCard = next.hand.find((c) => c.id === selectedCardIds[0]);
    if (targetCard && targetCard.edition !== 'base') {
      return { nextState: state, success: false, message: 'Card already has an edition' };
    }
    const ed = rng.pick(['foil', 'holo', 'polychrome'] as Edition[]);
    updateSelectedCards((c) => ({ ...c, edition: ed }));
  } else if (defId === 'sigil') {
    const s = rng.pick(ALL_SUITS);
    const handIds = new Set(next.hand.map((c) => c.id));
    next.hand = next.hand.map((c) => ({ ...c, suit: s }));
    next.fullDeck = next.fullDeck.map((c) => (handIds.has(c.id) ? { ...c, suit: s } : c));
  } else if (defId === 'ouija') {
    const r = rng.pick(ALL_RANKS);
    const handIds = new Set(next.hand.map((c) => c.id));
    next.hand = next.hand.map((c) => ({ ...c, rank: r }));
    next.fullDeck = next.fullDeck.map((c) => (handIds.has(c.id) ? { ...c, rank: r } : c));
    next.handSize = Math.max(1, next.handSize - 1);
  } else if (defId === 'ectoplasm') {
    const eligible = next.jokers.filter((j) => j.edition === 'base');
    if (eligible.length === 0) return { nextState: state, success: false, message: 'No eligible Joker' };
    const target = rng.pick(eligible);
    const nextUsedCount = (next.ectoplasmUsedCount ?? 0) + 1;
    next.jokers = next.jokers.map((j) => (j.uid === target.uid ? { ...j, edition: 'negative' } : j));
    next.handSize = Math.max(1, next.handSize - nextUsedCount);
    next.ectoplasmUsedCount = nextUsedCount;
  } else if (defId === 'immolate') {
    const shuffledHand = rng.shuffle(next.hand);
    const toDestroy = new Set(shuffledHand.slice(0, 5).map((c) => c.id));
    const destroyedFaces = next.hand.filter((c) => toDestroy.has(c.id) && isFaceCard(c, hasPareidolia)).length;
    next.hand = next.hand.filter((c) => !toDestroy.has(c.id));
    next.fullDeck = next.fullDeck.filter((c) => !toDestroy.has(c.id));
    next.money += 20;
    if (destroyedFaces > 0) {
      next.jokers = next.jokers.map((j) =>
        !j.debuffed && j.defId === 'canio' ? { ...j, stateValue: j.stateValue + destroyedFaces } : j
      );
    }
  } else if (defId === 'ankh') {
    if (next.jokers.length === 0) return { nextState: state, success: false };
    const target = rng.pick(next.jokers);
    const copy: JokerInstance = { ...target, uid: nextUid('jk'), edition: target.edition === 'negative' ? 'base' : target.edition };
    const kept = next.jokers.filter((j) => j.uid === target.uid || j.eternal);
    next.jokers = [...kept, copy];
  } else if (defId === 'hex') {
    const eligible = next.jokers.filter((j) => j.edition === 'base');
    if (eligible.length === 0) return { nextState: state, success: false, message: 'No eligible Joker' };
    const target = rng.pick(eligible);
    next.jokers = next.jokers
      .filter((j) => j.uid === target.uid || j.eternal)
      .map((j) => (j.uid === target.uid ? { ...j, edition: 'polychrome' } : j));
  } else if (defId === 'familiar' || defId === 'grim' || defId === 'incantation') {
    if (next.hand.length === 0) return { nextState: state, success: false, message: 'No cards in hand' };
    const victim = rng.pick(next.hand);
    const destroyedFaces = isFaceCard(victim, hasPareidolia) ? 1 : 0;
    next.hand = next.hand.filter((c) => c.id !== victim.id);
    next.fullDeck = next.fullDeck.filter((c) => c.id !== victim.id);
    if (destroyedFaces > 0) {
      next.jokers = next.jokers.map((j) =>
        !j.debuffed && j.defId === 'canio' ? { ...j, stateValue: j.stateValue + destroyedFaces } : j
      );
    }

    const enhancementsPool: Enhancement[] = ['bonus', 'mult', 'wild', 'glass', 'steel', 'gold', 'lucky'];
    const count = defId === 'familiar' ? 3 : defId === 'grim' ? 2 : 4;
    const rankPool: Rank[] =
      defId === 'familiar'
        ? [11, 12, 13]
        : defId === 'grim'
          ? [14]
          : [2, 3, 4, 5, 6, 7, 8, 9, 10];
    const added: PlayingCard[] = [];
    for (let i = 0; i < count; i++) {
      added.push({
        id: nextUid('spec_c'),
        suit: rng.pick(ALL_SUITS),
        rank: rng.pick(rankPool),
        enhancement: rng.pick(enhancementsPool),
        edition: 'base',
        seal: 'none',
        bonusChips: 0,
      });
    }
    next.hand = sortCards([...next.hand, ...added], next.sortMode);
    next.fullDeck = [...next.fullDeck, ...added];
    next.jokers = next.jokers.map((j) =>
      !j.debuffed && j.defId === 'hologram'
        ? { ...j, stateValue: Math.round((j.stateValue + count * 0.25) * 10000) / 10000 }
        : j
    );
  } else if (defId === 'cryptid') {
    const source = next.hand.find((c) => c.id === selectedCardIds[0]);
    if (!source) return { nextState: state, success: false };
    const c1: PlayingCard = { ...source, id: nextUid('c') };
    const c2: PlayingCard = { ...source, id: nextUid('c') };
    next.hand = sortCards([...next.hand, c1, c2], next.sortMode);
    next.fullDeck = [...next.fullDeck, c1, c2];
    next.jokers = next.jokers.map((j) =>
      !j.debuffed && j.defId === 'hologram'
        ? { ...j, stateValue: Math.round((j.stateValue + 0.5) * 10000) / 10000 }
        : j
    );
  }

  if (def.kind === 'tarot') {
    next.tarotsUsedCount += 1;
    if (defId !== 'the_fool') {
      next.lastConsumableUsedId = defId;
    }
  }

  next.rngState = rng.state;
  return { nextState: next, success: true };
}

export function applyVoucherEffect(state: RunState, voucherId: string): RunState {
  const next = { ...state, vouchers: [...state.vouchers, voucherId] };
  if (voucherId === 'crystal_ball') next.maxConsumables += 1;
  if (voucherId === 'grabber' || voucherId === 'nacho_tong') next.baseHands += 1;
  if (voucherId === 'wasteful' || voucherId === 'recyclomancy') next.baseDiscards += 1;
  if (voucherId === 'antimatter') next.maxJokers += 1;
  if (voucherId === 'paint_brush' || voucherId === 'palette') next.handSize += 1;
  if (voucherId === 'hieroglyph') {
    next.ante = Math.max(1, next.ante - 1);
    next.baseHands = Math.max(1, next.baseHands - 1);
  }
  if (voucherId === 'petroglyph') {
    next.ante = Math.max(1, next.ante - 1);
    next.baseDiscards = Math.max(1, next.baseDiscards - 1);
  }
  if (voucherId === 'reroll_surplus' || voucherId === 'reroll_glut') {
    next.rerollCost = Math.max(1, next.rerollCost - 2);
  }
  if (voucherId === 'clearance_sale' || voucherId === 'liquidation') {
    const mult = voucherId === 'liquidation' ? (state.vouchers.includes('clearance_sale') ? 2 / 3 : 0.5) : 0.75;
    next.shopItems = next.shopItems.map((it) => ({
      ...it,
      cost:
        it.cost === 0
          ? 0
          : it.type === 'joker' && it.joker?.rental
            ? 1
            : Math.max(1, Math.floor(it.cost * mult)),
    }));
    next.shopPacks = next.shopPacks.map((p) => ({
      ...p,
      cost: p.cost === 0 ? 0 : Math.max(1, Math.floor(p.cost * mult)),
    }));
  }
  void VOUCHER_MAP;
  return next;
}
