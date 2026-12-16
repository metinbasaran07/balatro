import { HandLevelInfo, JokerInstance, PlayingCard, PokerHandType, Suit } from '../types/game';

export const POKER_HAND_ORDER: PokerHandType[] = [
  'Flush Five',
  'Flush House',
  'Five of a Kind',
  'Straight Flush',
  'Four of a Kind',
  'Full House',
  'Flush',
  'Straight',
  'Three of a Kind',
  'Two Pair',
  'Pair',
  'High Card',
];

export function createInitialHandLevels(): Record<PokerHandType, HandLevelInfo> {
  return {
    'Flush Five': { hand: 'Flush Five', level: 1, baseChips: 160, baseMult: 16, chipGain: 50, multGain: 3, timesPlayed: 0 },
    'Flush House': { hand: 'Flush House', level: 1, baseChips: 140, baseMult: 14, chipGain: 40, multGain: 4, timesPlayed: 0 },
    'Five of a Kind': { hand: 'Five of a Kind', level: 1, baseChips: 120, baseMult: 12, chipGain: 35, multGain: 3, timesPlayed: 0 },
    'Straight Flush': { hand: 'Straight Flush', level: 1, baseChips: 100, baseMult: 8, chipGain: 40, multGain: 4, timesPlayed: 0 },
    'Four of a Kind': { hand: 'Four of a Kind', level: 1, baseChips: 60, baseMult: 7, chipGain: 30, multGain: 3, timesPlayed: 0 },
    'Full House': { hand: 'Full House', level: 1, baseChips: 40, baseMult: 4, chipGain: 25, multGain: 2, timesPlayed: 0 },
    'Flush': { hand: 'Flush', level: 1, baseChips: 35, baseMult: 4, chipGain: 15, multGain: 2, timesPlayed: 0 },
    'Straight': { hand: 'Straight', level: 1, baseChips: 30, baseMult: 4, chipGain: 30, multGain: 3, timesPlayed: 0 },
    'Three of a Kind': { hand: 'Three of a Kind', level: 1, baseChips: 30, baseMult: 3, chipGain: 20, multGain: 2, timesPlayed: 0 },
    'Two Pair': { hand: 'Two Pair', level: 1, baseChips: 20, baseMult: 2, chipGain: 20, multGain: 1, timesPlayed: 0 },
    'Pair': { hand: 'Pair', level: 1, baseChips: 10, baseMult: 2, chipGain: 15, multGain: 1, timesPlayed: 0 },
    'High Card': { hand: 'High Card', level: 1, baseChips: 5, baseMult: 1, chipGain: 10, multGain: 1, timesPlayed: 0 },
  };
}

export function getHandStats(info: HandLevelInfo): { chips: number; mult: number } {
  const lvlBonus = Math.max(0, info.level - 1);
  return {
    chips: info.baseChips + lvlBonus * info.chipGain,
    mult: info.baseMult + lvlBonus * info.multGain,
  };
}

export function getCardBaseChips(card: PlayingCard): number {
  if (card.enhancement === 'stone') return 50 + card.bonusChips;
  let val = 0;
  if (card.rank === 14) val = 11;
  else if (card.rank >= 10) val = 10;
  else val = card.rank;
  return val + card.bonusChips;
}

export function isFaceCard(card: PlayingCard, hasPareidolia: boolean): boolean {
  if (card.enhancement === 'stone') return false;
  if (hasPareidolia) return true;
  return card.rank === 11 || card.rank === 12 || card.rank === 13;
}

export function cardMatchesSuit(
  card: PlayingCard,
  targetSuit: Suit,
  hasSmeared: boolean
): boolean {
  if (card.enhancement === 'stone') return false;
  if (card.debuffed) return false;
  if (card.enhancement === 'wild') return true;
  if (card.suit === targetSuit) return true;
  if (hasSmeared) {
    if ((card.suit === 'hearts' || card.suit === 'diamonds') && (targetSuit === 'hearts' || targetSuit === 'diamonds')) {
      return true;
    }
    if ((card.suit === 'spades' || card.suit === 'clubs') && (targetSuit === 'spades' || targetSuit === 'clubs')) {
      return true;
    }
  }
  return false;
}

export interface EvaluatedHand {
  handType: PokerHandType;
  scoringCardIds: Set<string>;
  containedHands: Set<PokerHandType>; // e.g. Full House contains Three of a Kind and Pair
}

function findFlushCards(cards: PlayingCard[], minLen: number, hasSmeared: boolean): PlayingCard[] | null {
  const nonStone = cards.filter((c) => c.enhancement !== 'stone');
  if (nonStone.length < minLen) return null;

  const suits: Suit[] = ['spades', 'hearts', 'clubs', 'diamonds'];
  for (const s of suits) {
    const matched = nonStone.filter((c) => {
      if (c.enhancement === 'wild') return true;
      if (c.suit === s) return true;
      if (hasSmeared) {
        if ((s === 'hearts' || s === 'diamonds') && (c.suit === 'hearts' || c.suit === 'diamonds')) return true;
        if ((s === 'spades' || s === 'clubs') && (c.suit === 'spades' || c.suit === 'clubs')) return true;
      }
      return false;
    });
    if (matched.length >= minLen) {
      return matched;
    }
  }
  return null;
}

function findStraightCards(cards: PlayingCard[], minLen: number, hasShortcut: boolean): PlayingCard[] | null {
  const nonStone = cards.filter((c) => c.enhancement !== 'stone');
  if (nonStone.length < minLen) return null;

  // Map distinct ranks
  const byRank = new Map<number, PlayingCard[]>();
  for (const c of nonStone) {
    const arr = byRank.get(c.rank) ?? [];
    arr.push(c);
    byRank.set(c.rank, arr);
    if (c.rank === 14) {
      // Ace can also act as 1
      const lowArr = byRank.get(1) ?? [];
      lowArr.push(c);
      byRank.set(1, lowArr);
    }
  }

  const ranksDesc = Array.from(byRank.keys()).sort((a, b) => b - a);
  const maxStep = hasShortcut ? 2 : 1;

  for (let startIdx = 0; startIdx < ranksDesc.length; startIdx++) {
    const chainRanks: number[] = [ranksDesc[startIdx]];
    let prev = ranksDesc[startIdx];
    for (let j = startIdx + 1; j < ranksDesc.length; j++) {
      const curr = ranksDesc[j];
      const diff = prev - curr;
      if (diff >= 1 && diff <= maxStep) {
        chainRanks.push(curr);
        prev = curr;
        if (chainRanks.length >= minLen) {
          // Return cards matching those ranks (avoid duplicating Ace if both 14 and 1 somehow, though impossible in length <= 5)
          const usedIds = new Set<string>();
          const result: PlayingCard[] = [];
          for (const r of chainRanks) {
            const list = byRank.get(r) ?? [];
            const pick = list.find((c) => !usedIds.has(c.id)) ?? list[0];
            if (pick && !usedIds.has(pick.id)) {
              usedIds.add(pick.id);
              result.push(pick);
            }
          }
          if (result.length >= minLen) return result;
        }
      }
    }
  }
  return null;
}

export function evaluatePokerHand(cards: PlayingCard[], jokers: JokerInstance[]): EvaluatedHand {
  const hasFourFingers = jokers.some((j) => j.defId === 'four_fingers');
  const hasShortcut = jokers.some((j) => j.defId === 'shortcut');
  const hasSmeared = jokers.some((j) => j.defId === 'smeared_joker');
  const hasSplash = jokers.some((j) => j.defId === 'splash');

  const minFlushLen = hasFourFingers ? 4 : 5;
  const minStraightLen = hasFourFingers ? 4 : 5;

  const nonStone = cards.filter((c) => c.enhancement !== 'stone');
  const rankGroups = new Map<number, PlayingCard[]>();
  for (const c of nonStone) {
    const g = rankGroups.get(c.rank) ?? [];
    g.push(c);
    rankGroups.set(c.rank, g);
  }

  const groupsSorted = Array.from(rankGroups.values()).sort((a, b) => {
    if (b.length !== a.length) return b.length - a.length;
    return b[0].rank - a[0].rank;
  });

  const flushCards = findFlushCards(cards, minFlushLen, hasSmeared);
  const straightCards = findStraightCards(cards, minStraightLen, hasShortcut);

  const hasFive = groupsSorted.length > 0 && groupsSorted[0].length >= 5;
  const hasFour = groupsSorted.length > 0 && groupsSorted[0].length >= 4;
  const hasThree = groupsSorted.length > 0 && groupsSorted[0].length >= 3;
  const hasTwoPair = groupsSorted.length >= 2 && groupsSorted[0].length >= 2 && groupsSorted[1].length >= 2;
  const hasFullHouse = groupsSorted.length >= 2 && groupsSorted[0].length >= 3 && groupsSorted[1].length >= 2;
  const hasPair = groupsSorted.length > 0 && groupsSorted[0].length >= 2;

  const containedHands = new Set<PokerHandType>(['High Card']);
  if (hasPair) containedHands.add('Pair');
  if (hasTwoPair) containedHands.add('Two Pair');
  if (hasThree) containedHands.add('Three of a Kind');
  if (straightCards) containedHands.add('Straight');
  if (flushCards) containedHands.add('Flush');
  if (hasFullHouse) containedHands.add('Full House');
  if (hasFour) containedHands.add('Four of a Kind');
  if (flushCards && straightCards) containedHands.add('Straight Flush');
  if (hasFive) containedHands.add('Five of a Kind');
  if (flushCards && hasFullHouse) containedHands.add('Flush House');
  if (flushCards && hasFive) containedHands.add('Flush Five');

  let handType: PokerHandType = 'High Card';
  let coreScoring: PlayingCard[] = [];

  if (flushCards && hasFive) {
    handType = 'Flush Five';
    coreScoring = cards.filter((c) => c.enhancement !== 'stone');
  } else if (flushCards && hasFullHouse) {
    handType = 'Flush House';
    coreScoring = [...groupsSorted[0], ...groupsSorted[1]];
  } else if (hasFive) {
    handType = 'Five of a Kind';
    coreScoring = groupsSorted[0];
  } else if (flushCards && straightCards) {
    handType = 'Straight Flush';
    const union = new Map<string, PlayingCard>();
    flushCards.forEach((c) => union.set(c.id, c));
    straightCards.forEach((c) => union.set(c.id, c));
    coreScoring = Array.from(union.values());
  } else if (hasFour) {
    handType = 'Four of a Kind';
    coreScoring = groupsSorted[0];
  } else if (hasFullHouse) {
    handType = 'Full House';
    coreScoring = [...groupsSorted[0], ...groupsSorted[1]];
  } else if (flushCards) {
    handType = 'Flush';
    coreScoring = flushCards;
  } else if (straightCards) {
    handType = 'Straight';
    coreScoring = straightCards;
  } else if (hasThree) {
    handType = 'Three of a Kind';
    coreScoring = groupsSorted[0];
  } else if (hasTwoPair) {
    handType = 'Two Pair';
    coreScoring = [...groupsSorted[0], ...groupsSorted[1]];
  } else if (hasPair) {
    handType = 'Pair';
    coreScoring = groupsSorted[0];
  } else {
    handType = 'High Card';
    if (nonStone.length > 0) {
      const highest = [...nonStone].sort((a, b) => b.rank - a.rank)[0];
      coreScoring = [highest];
    }
  }

  const scoringCardIds = new Set<string>(coreScoring.map((c) => c.id));
  // Stone cards always score, and Splash makes every played card score
  for (const c of cards) {
    if (c.enhancement === 'stone' || hasSplash) {
      scoringCardIds.add(c.id);
    }
  }

  return {
    handType,
    scoringCardIds,
    containedHands,
  };
}
