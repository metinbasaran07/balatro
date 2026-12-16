import { CONSUMABLE_MAP } from '../data/consumables';
import { JOKER_MAP } from '../data/jokers';
import {
  JokerInstance,
  PlayingCard,
  PokerHandType,
  RunState,
  ScoringStep,
  Suit,
} from '../types/game';
import { SeededRNG } from '../utils/rng';
import {
  cardMatchesSuit,
  evaluatePokerHand,
  getCardBaseChips,
  getHandStats,
  isFaceCard,
} from './poker';

export interface ScoreCalculationResult {
  handType: PokerHandType;
  scoringCardIds: Set<string>;
  steps: ScoringStep[];
  finalChips: number;
  finalMult: number;
  totalScore: number;
  moneyDelta: number;
  shatteredCardIds: string[];
  destroyedPlayedCardIds: string[];
  updatedJokers: JokerInstance[];
  updatedCards: Map<string, PlayingCard>;
  triggeredDna: boolean;
  triggeredVagabond: boolean;
  createTarotsCount: number;
  createSpectralsCount: number;
  upgradePlayedHand: boolean;
  armLevelDown: boolean;
  oxResetMoney: boolean;
}

function resolveEffectiveJokerDefId(
  jokers: JokerInstance[],
  index: number,
  visited = new Set<number>()
): string | null {
  if (visited.has(index)) return null;
  visited.add(index);
  const j = jokers[index];
  if (!j) return null;
  if (j.defId === 'blueprint') {
    if (index + 1 < jokers.length) {
      return resolveEffectiveJokerDefId(jokers, index + 1, visited);
    }
    return null;
  }
  if (j.defId === 'brainstorm') {
    if (jokers.length > 0 && index !== 0) {
      return resolveEffectiveJokerDefId(jokers, 0, visited);
    }
    return null;
  }
  return j.defId;
}

function resolveEffectiveJokerInstance(
  jokers: JokerInstance[],
  index: number,
  visited = new Set<number>()
): JokerInstance | null {
  if (visited.has(index)) return null;
  visited.add(index);
  const j = jokers[index];
  if (!j) return null;
  if (j.defId === 'blueprint') {
    if (index + 1 < jokers.length) {
      return resolveEffectiveJokerInstance(jokers, index + 1, visited);
    }
    return null;
  }
  if (j.defId === 'brainstorm') {
    if (jokers.length > 0 && index !== 0) {
      return resolveEffectiveJokerInstance(jokers, 0, visited);
    }
    return null;
  }
  return j;
}

function getSellVal(j: JokerInstance): number {
  const def = JOKER_MAP[j.defId];
  let base = def?.cost ?? 4;
  if (j.edition === 'foil') base += 2;
  if (j.edition === 'holo') base += 3;
  if (j.edition === 'polychrome' || j.edition === 'negative') base += 5;
  return Math.max(1, Math.floor(base / 2)) + j.sellBonus;
}

export function calculateHandScore(
  state: RunState,
  playedCards: PlayingCard[],
  heldCards: PlayingCard[],
  disabledJokerUid?: string | null
): ScoreCalculationResult {
  const rng = new SeededRNG(state.rngState);
  const jokers = state.jokers.map((j) => ({ ...j }));
  const updatedCards = new Map<string, PlayingCard>();
  const getCard = (c: PlayingCard) => updatedCards.get(c.id) ?? c;

  const isActive = (j: JokerInstance) => j.uid !== disabledJokerUid && !j.debuffed;
  const hasChicot = jokers.some((j) => isActive(j) && j.defId === 'chicot');
  const isBossActive = state.blindIndex === 2 && !state.bossDisabledThisRound && !hasChicot;
  const bossId = isBossActive ? state.bossBlindId : null;

  const hasPareidolia = jokers.some((j) => isActive(j) && j.defId === 'pareidolia');
  const hasSmeared = jokers.some((j) => isActive(j) && j.defId === 'smeared_joker');
  const oopsCount = jokers.filter((j) => isActive(j) && j.defId === 'oops_all_6s').length;
  const probMult = Math.pow(2, oopsCount);

  const evalResult = evaluatePokerHand(playedCards, jokers.filter(isActive));
  const handType = evalResult.handType;
  const handInfo = state.handLevels[handType];

  // Space Joker check (1 in 4 chance to upgrade played hand before scoring)
  let upgradePlayedHand = false;
  for (let ji = 0; ji < jokers.length; ji++) {
    if (!isActive(jokers[ji])) continue;
    if (resolveEffectiveJokerDefId(jokers, ji) === 'space_joker') {
      if (rng.chance(1 * probMult, 4)) {
        upgradePlayedHand = true;
      }
    }
  }

  const effectiveLevelInfo = upgradePlayedHand ? { ...handInfo, level: handInfo.level + 1 } : handInfo;
  const baseStats = getHandStats(effectiveLevelInfo);

  const steps: ScoringStep[] = [];
  let chips = baseStats.chips;
  let mult = baseStats.mult;
  let moneyDelta = 0;
  const shatteredCardIds: string[] = [];
  const destroyedPlayedCardIds: string[] = [];

  if (bossId === 'the_flint') {
    chips = Math.max(1, Math.floor(chips / 2));
    mult = Math.max(1, Math.floor(mult / 2));
    steps.push({
      sourceType: 'boss_effect',
      label: 'The Flint (Base /2)',
      chipsAfter: chips,
      multAfter: mult,
      triggerKind: 'balance',
    });
  }

  let armLevelDown = false;
  if (bossId === 'the_arm' && effectiveLevelInfo.level > 1) {
    armLevelDown = true;
    const lowerStats = getHandStats({ ...effectiveLevelInfo, level: effectiveLevelInfo.level - 1 });
    chips = lowerStats.chips;
    mult = lowerStats.mult;
  }

  let oxResetMoney = false;
  if (bossId === 'the_ox' && handType === state.mostPlayedHand && state.money > 0) {
    oxResetMoney = true;
  }

  if (bossId === 'the_tooth') {
    moneyDelta -= playedCards.length;
  }

  // Matador: $8 if played hand triggers Boss Blind ability
  if (bossId) {
    const anyDebuffedPlayed = playedCards.some((c) => c.debuffed);
    const bossTriggered =
      anyDebuffedPlayed ||
      bossId === 'the_hook' ||
      bossId === 'the_flint' ||
      bossId === 'the_tooth' ||
      bossId === 'the_fish' ||
      bossId === 'the_serpent' ||
      (bossId === 'the_arm' && handInfo.level > 1) ||
      (bossId === 'the_ox' && handType === state.mostPlayedHand);
    if (bossTriggered) {
      for (let ji = 0; ji < jokers.length; ji++) {
        if (!isActive(jokers[ji])) continue;
        if (resolveEffectiveJokerDefId(jokers, ji) === 'matador') {
          moneyDelta += 8;
          steps.push({
            sourceType: 'joker',
            sourceUid: jokers[ji].uid,
            label: '+$8',
            deltaMoney: 8,
            chipsAfter: chips,
            multAfter: mult,
            triggerKind: 'money',
          });
        }
      }
    }
  }

  const scoringCardsList = playedCards.filter((c) => evalResult.scoringCardIds.has(c.id));
  const hasScoringFace = scoringCardsList.some((c) => !c.debuffed && isFaceCard(c, hasPareidolia));

  let createTarotsCount = 0;
  let createSpectralsCount = 0;

  // Sixth Sense: if first hand is a single 6, destroy it and create Spectral
  if (
    state.handsPlayedThisRound === 0 &&
    playedCards.length === 1 &&
    playedCards[0].enhancement !== 'stone' &&
    playedCards[0].rank === 6 &&
    jokers.some((j) => isActive(j) && j.defId === 'sixth_sense')
  ) {
    destroyedPlayedCardIds.push(playedCards[0].id);
    createSpectralsCount += 1;
  }

  // Superposition: Ace + Straight -> Tarot
  const hasAcePlayed = playedCards.some((c) => c.enhancement !== 'stone' && c.rank === 14);
  if (hasAcePlayed && evalResult.containedHands.has('Straight')) {
    for (let ji = 0; ji < jokers.length; ji++) {
      if (isActive(jokers[ji]) && resolveEffectiveJokerDefId(jokers, ji) === 'superposition') {
        createTarotsCount += 1;
      }
    }
  }

  // Seance: Straight Flush -> Spectral
  if (evalResult.containedHands.has('Straight Flush')) {
    for (let ji = 0; ji < jokers.length; ji++) {
      if (isActive(jokers[ji]) && resolveEffectiveJokerDefId(jokers, ji) === 'seance') {
        createSpectralsCount += 1;
      }
    }
  }

  // To Do List: earn $4 if hand matches state.toDoHand
  if (handType === state.toDoHand) {
    for (let ji = 0; ji < jokers.length; ji++) {
      if (isActive(jokers[ji]) && resolveEffectiveJokerDefId(jokers, ji) === 'to_do_list') {
        moneyDelta += 4;
        steps.push({
          sourceType: 'joker',
          sourceUid: jokers[ji].uid,
          label: '+$4',
          deltaMoney: 4,
          chipsAfter: chips,
          multAfter: mult,
          triggerKind: 'money',
        });
      }
    }
  }

  // Pre-hand Joker scaling updates
  for (let i = 0; i < jokers.length; i++) {
    const j = jokers[i];
    if (!isActive(j)) continue;
    if (j.defId === 'green_joker') {
      j.stateValue += 1;
    } else if (j.defId === 'ride_the_bus') {
      if (hasScoringFace) j.stateValue = 0;
      else j.stateValue += 1;
    } else if (j.defId === 'runner' && evalResult.containedHands.has('Straight')) {
      j.stateValue += 15;
    } else if (j.defId === 'square_joker' && playedCards.length === 4) {
      j.stateValue += 4;
    } else if (j.defId === 'spare_trousers' && evalResult.containedHands.has('Two Pair')) {
      j.stateValue += 2;
    } else if (j.defId === 'obelisk') {
      if (handType === state.mostPlayedHand) {
        j.stateValue = 1;
      } else {
        j.stateValue = Number((j.stateValue + 0.2).toFixed(2));
      }
    } else if (j.defId === 'vampire') {
      let consumed = 0;
      for (const sc of scoringCardsList) {
        const cur = getCard(sc);
        if (!cur.debuffed && cur.enhancement !== 'none') {
          updatedCards.set(cur.id, { ...cur, enhancement: 'none' });
          consumed += 1;
        }
      }
      if (consumed > 0) {
        j.stateValue = Number((j.stateValue + consumed * 0.1).toFixed(2));
      }
    }
  }

  // Midas Mask: played face cards become Gold cards when scored
  if (jokers.some((j) => isActive(j) && j.defId === 'midas_mask')) {
    for (const sc of scoringCardsList) {
      const cur = getCard(sc);
      if (!cur.debuffed && isFaceCard(cur, hasPareidolia)) {
        updatedCards.set(cur.id, { ...cur, enhancement: 'gold' });
      }
    }
  }

  // Hiker: every played scoring card permanently gains +5 Chips when scored
  const hikerCount = jokers.filter((_, ji) => isActive(jokers[ji]) && resolveEffectiveJokerDefId(jokers, ji) === 'hiker').length;

  const triggeredDna =
    state.handsPlayedThisRound === 0 &&
    playedCards.length === 1 &&
    jokers.some((j) => isActive(j) && j.defId === 'dna');
  const triggeredVagabond =
    state.money <= 4 &&
    jokers.some((j) => isActive(j) && j.defId === 'vagabond');

  let photographUsed = false;
  const firstScoringId = scoringCardsList[0]?.id;

  // Score each played card in order
  for (const rawCard of scoringCardsList) {
    let card = getCard(rawCard);
    if (card.debuffed) {
      steps.push({
        sourceType: 'card',
        sourceUid: card.id,
        label: 'Debuffed',
        chipsAfter: chips,
        multAfter: mult,
        triggerKind: 'chips',
      });
      continue;
    }

    let triggers = 1;
    if (card.seal === 'red') triggers += 1;
    for (let ji = 0; ji < jokers.length; ji++) {
      if (!isActive(jokers[ji])) continue;
      const effId = resolveEffectiveJokerDefId(jokers, ji);
      if (effId === 'hanging_chad' && card.id === firstScoringId) triggers += 2;
      if (effId === 'sock_and_buskin' && isFaceCard(card, hasPareidolia)) triggers += 1;
      if (effId === 'hack' && card.enhancement !== 'stone' && [2, 3, 4, 5].includes(card.rank)) triggers += 1;
      if (effId === 'dusk' && state.handsLeft === 1) triggers += 1;
      if (effId === 'seltzer' && (resolveEffectiveJokerInstance(jokers, ji)?.stateValue ?? 0) > 0) triggers += 1;
    }

    for (let t = 0; t < triggers; t++) {
      if (hikerCount > 0) {
        card = { ...card, bonusChips: card.bonusChips + hikerCount * 5 };
        updatedCards.set(card.id, card);
      }

      let cChips = getCardBaseChips(card);
      if (card.enhancement === 'bonus') cChips += 30;
      chips += cChips;
      steps.push({
        sourceType: 'card',
        sourceUid: card.id,
        label: `+${cChips}`,
        deltaChips: cChips,
        chipsAfter: chips,
        multAfter: mult,
        triggerKind: 'chips',
      });

      if (card.enhancement === 'mult') {
        mult += 4;
        steps.push({ sourceType: 'card', sourceUid: card.id, label: '+4 Mult', deltaMult: 4, chipsAfter: chips, multAfter: mult, triggerKind: 'mult' });
      } else if (card.enhancement === 'glass') {
        mult = Number((mult * 2).toFixed(2));
        steps.push({ sourceType: 'card', sourceUid: card.id, label: 'X2 Mult', multFactor: 2, chipsAfter: chips, multAfter: mult, triggerKind: 'xmult' });
      } else if (card.enhancement === 'lucky') {
        if (rng.chance(1 * probMult, 5)) {
          mult += 20;
          steps.push({ sourceType: 'card', sourceUid: card.id, label: '+20 Mult', deltaMult: 20, chipsAfter: chips, multAfter: mult, triggerKind: 'mult' });
          jokers.forEach((jk) => {
            if (jk.defId === 'lucky_cat') jk.stateValue = Number((jk.stateValue + 0.25).toFixed(2));
          });
        }
        if (rng.chance(1 * probMult, 15)) {
          moneyDelta += 20;
          steps.push({ sourceType: 'card', sourceUid: card.id, label: '+$20', deltaMoney: 20, chipsAfter: chips, multAfter: mult, triggerKind: 'money' });
          jokers.forEach((jk) => {
            if (jk.defId === 'lucky_cat') jk.stateValue = Number((jk.stateValue + 0.25).toFixed(2));
          });
        }
      }

      if (card.edition === 'foil') {
        chips += 50;
        steps.push({ sourceType: 'card', sourceUid: card.id, label: '+50 Foil', deltaChips: 50, chipsAfter: chips, multAfter: mult, triggerKind: 'chips' });
      } else if (card.edition === 'holo') {
        mult += 10;
        steps.push({ sourceType: 'card', sourceUid: card.id, label: '+10 Holo', deltaMult: 10, chipsAfter: chips, multAfter: mult, triggerKind: 'mult' });
      } else if (card.edition === 'polychrome') {
        mult = Number((mult * 1.5).toFixed(2));
        steps.push({ sourceType: 'card', sourceUid: card.id, label: 'X1.5 Poly', multFactor: 1.5, chipsAfter: chips, multAfter: mult, triggerKind: 'xmult' });
      }

      if (card.seal === 'gold') {
        moneyDelta += 3;
        steps.push({ sourceType: 'card', sourceUid: card.id, label: '+$3', deltaMoney: 3, chipsAfter: chips, multAfter: mult, triggerKind: 'money' });
      }

      // On-card-scored Joker triggers
      for (let ji = 0; ji < jokers.length; ji++) {
        if (!isActive(jokers[ji])) continue;
        const effId = resolveEffectiveJokerDefId(jokers, ji);
        const triggerUid = jokers[ji].uid;
        if (!effId) continue;

        if (effId === 'greedy_joker' && cardMatchesSuit(card, 'diamonds', hasSmeared)) {
          mult += 3;
          steps.push({ sourceType: 'joker', sourceUid: triggerUid, label: '+3 Mult', deltaMult: 3, chipsAfter: chips, multAfter: mult, triggerKind: 'mult' });
        } else if (effId === 'lusty_joker' && cardMatchesSuit(card, 'hearts', hasSmeared)) {
          mult += 3;
          steps.push({ sourceType: 'joker', sourceUid: triggerUid, label: '+3 Mult', deltaMult: 3, chipsAfter: chips, multAfter: mult, triggerKind: 'mult' });
        } else if (effId === 'wrathful_joker' && cardMatchesSuit(card, 'spades', hasSmeared)) {
          mult += 3;
          steps.push({ sourceType: 'joker', sourceUid: triggerUid, label: '+3 Mult', deltaMult: 3, chipsAfter: chips, multAfter: mult, triggerKind: 'mult' });
        } else if (effId === 'gluttonous_joker' && cardMatchesSuit(card, 'clubs', hasSmeared)) {
          mult += 3;
          steps.push({ sourceType: 'joker', sourceUid: triggerUid, label: '+3 Mult', deltaMult: 3, chipsAfter: chips, multAfter: mult, triggerKind: 'mult' });
        } else if (effId === 'fibonacci' && card.enhancement !== 'stone' && [14, 2, 3, 5, 8].includes(card.rank)) {
          mult += 8;
          steps.push({ sourceType: 'joker', sourceUid: triggerUid, label: '+8 Mult', deltaMult: 8, chipsAfter: chips, multAfter: mult, triggerKind: 'mult' });
        } else if (effId === 'scary_face' && isFaceCard(card, hasPareidolia)) {
          chips += 30;
          steps.push({ sourceType: 'joker', sourceUid: triggerUid, label: '+30', deltaChips: 30, chipsAfter: chips, multAfter: mult, triggerKind: 'chips' });
        } else if (effId === 'smiley_face' && isFaceCard(card, hasPareidolia)) {
          mult += 5;
          steps.push({ sourceType: 'joker', sourceUid: triggerUid, label: '+5 Mult', deltaMult: 5, chipsAfter: chips, multAfter: mult, triggerKind: 'mult' });
        } else if (effId === 'even_steven' && card.enhancement !== 'stone' && [2, 4, 6, 8, 10].includes(card.rank)) {
          mult += 4;
          steps.push({ sourceType: 'joker', sourceUid: triggerUid, label: '+4 Mult', deltaMult: 4, chipsAfter: chips, multAfter: mult, triggerKind: 'mult' });
        } else if (effId === 'odd_todd' && card.enhancement !== 'stone' && [14, 9, 7, 5, 3].includes(card.rank)) {
          chips += 31;
          steps.push({ sourceType: 'joker', sourceUid: triggerUid, label: '+31', deltaChips: 31, chipsAfter: chips, multAfter: mult, triggerKind: 'chips' });
        } else if (effId === 'scholar' && card.enhancement !== 'stone' && card.rank === 14) {
          chips += 20;
          mult += 4;
          steps.push({ sourceType: 'joker', sourceUid: triggerUid, label: '+20 / +4', deltaChips: 20, deltaMult: 4, chipsAfter: chips, multAfter: mult, triggerKind: 'mult' });
        } else if (effId === 'walkie_talkie' && card.enhancement !== 'stone' && (card.rank === 10 || card.rank === 4)) {
          chips += 10;
          mult += 4;
          steps.push({ sourceType: 'joker', sourceUid: triggerUid, label: '+10 / +4', deltaChips: 10, deltaMult: 4, chipsAfter: chips, multAfter: mult, triggerKind: 'mult' });
        } else if (effId === 'arrowhead' && cardMatchesSuit(card, 'spades', hasSmeared)) {
          chips += 50;
          steps.push({ sourceType: 'joker', sourceUid: triggerUid, label: '+50', deltaChips: 50, chipsAfter: chips, multAfter: mult, triggerKind: 'chips' });
        } else if (effId === 'onyx_agate' && cardMatchesSuit(card, 'clubs', hasSmeared)) {
          mult += 7;
          steps.push({ sourceType: 'joker', sourceUid: triggerUid, label: '+7 Mult', deltaMult: 7, chipsAfter: chips, multAfter: mult, triggerKind: 'mult' });
        } else if (effId === 'bloodstone' && cardMatchesSuit(card, 'hearts', hasSmeared)) {
          if (rng.chance(1 * probMult, 2)) {
            mult = Number((mult * 1.5).toFixed(2));
            steps.push({ sourceType: 'joker', sourceUid: triggerUid, label: 'X1.5', multFactor: 1.5, chipsAfter: chips, multAfter: mult, triggerKind: 'xmult' });
          }
        } else if (effId === 'rough_gem' && cardMatchesSuit(card, 'diamonds', hasSmeared)) {
          moneyDelta += 1;
          steps.push({ sourceType: 'joker', sourceUid: triggerUid, label: '+$1', deltaMoney: 1, chipsAfter: chips, multAfter: mult, triggerKind: 'money' });
        } else if (effId === 'business_card' && isFaceCard(card, hasPareidolia)) {
          if (rng.chance(1 * probMult, 2)) {
            moneyDelta += 2;
            steps.push({ sourceType: 'joker', sourceUid: triggerUid, label: '+$2', deltaMoney: 2, chipsAfter: chips, multAfter: mult, triggerKind: 'money' });
          }
        } else if (effId === 'photograph' && isFaceCard(card, hasPareidolia) && !photographUsed) {
          mult = Number((mult * 2).toFixed(2));
          steps.push({ sourceType: 'joker', sourceUid: triggerUid, label: 'X2', multFactor: 2, chipsAfter: chips, multAfter: mult, triggerKind: 'xmult' });
        } else if (effId === 'triboulet' && card.enhancement !== 'stone' && (card.rank === 12 || card.rank === 13)) {
          mult = Number((mult * 2).toFixed(2));
          steps.push({ sourceType: 'joker', sourceUid: triggerUid, label: 'X2', multFactor: 2, chipsAfter: chips, multAfter: mult, triggerKind: 'xmult' });
        } else if (effId === '8_ball' && card.enhancement !== 'stone' && card.rank === 8) {
          if (rng.chance(1 * probMult, 4)) {
            createTarotsCount += 1;
          }
        } else if (effId === 'golden_ticket' && card.enhancement === 'gold') {
          moneyDelta += 4;
          steps.push({ sourceType: 'joker', sourceUid: triggerUid, label: '+$4', deltaMoney: 4, chipsAfter: chips, multAfter: mult, triggerKind: 'money' });
        } else if (effId === 'ancient_joker' && cardMatchesSuit(card, state.ancientSuit, hasSmeared)) {
          mult = Number((mult * 1.5).toFixed(2));
          steps.push({ sourceType: 'joker', sourceUid: triggerUid, label: 'X1.5', multFactor: 1.5, chipsAfter: chips, multAfter: mult, triggerKind: 'xmult' });
        } else if (
          effId === 'the_idol' &&
          card.enhancement !== 'stone' &&
          card.rank === state.idolRank &&
          cardMatchesSuit(card, state.idolSuit, hasSmeared)
        ) {
          mult = Number((mult * 2).toFixed(2));
          steps.push({ sourceType: 'joker', sourceUid: triggerUid, label: 'X2', multFactor: 2, chipsAfter: chips, multAfter: mult, triggerKind: 'xmult' });
        } else if (effId === 'wee_joker' && card.enhancement !== 'stone' && card.rank === 2) {
          const targetJ = resolveEffectiveJokerInstance(jokers, ji);
          if (targetJ) {
            targetJ.stateValue += 8;
            steps.push({ sourceType: 'joker', sourceUid: triggerUid, label: '+8 Chips', chipsAfter: chips, multAfter: mult, triggerKind: 'chips' });
          }
        }
      }
    }

    if (isFaceCard(card, hasPareidolia)) {
      photographUsed = true;
    }

    if (card.enhancement === 'glass' && rng.chance(1 * probMult, 4)) {
      shatteredCardIds.push(card.id);
      jokers.forEach((jk) => {
        if (jk.defId === 'glass_joker') jk.stateValue = Number((jk.stateValue + 0.75).toFixed(2));
      });
      steps.push({
        sourceType: 'glass_break',
        sourceUid: card.id,
        label: 'Shattered!',
        chipsAfter: chips,
        multAfter: mult,
        triggerKind: 'shatter',
      });
    }
  }

  // Held-in-hand card abilities
  const mimeCount = jokers.filter((_, idx) => isActive(jokers[idx]) && resolveEffectiveJokerDefId(jokers, idx) === 'mime').length;
  const nonStoneHeld = heldCards.filter((c) => c.enhancement !== 'stone' && !c.debuffed);
  let lowestHeldId: string | null = null;
  if (nonStoneHeld.length > 0) {
    let minRank = nonStoneHeld[0].rank;
    lowestHeldId = nonStoneHeld[0].id;
    for (let idx = 1; idx < nonStoneHeld.length; idx++) {
      if (nonStoneHeld[idx].rank <= minRank) {
        minRank = nonStoneHeld[idx].rank;
        lowestHeldId = nonStoneHeld[idx].id;
      }
    }
  }

  for (const hc of heldCards) {
    if (hc.debuffed) continue;
    let heldTriggers = 1 + mimeCount;
    if (hc.seal === 'red') heldTriggers += 1;

    for (let t = 0; t < heldTriggers; t++) {
      if (hc.enhancement === 'steel') {
        mult = Number((mult * 1.5).toFixed(2));
        steps.push({ sourceType: 'held_card', sourceUid: hc.id, label: 'X1.5 Steel', multFactor: 1.5, chipsAfter: chips, multAfter: mult, triggerKind: 'xmult' });
      }

      for (let ji = 0; ji < jokers.length; ji++) {
        if (!isActive(jokers[ji])) continue;
        const effId = resolveEffectiveJokerDefId(jokers, ji);
        const triggerUid = jokers[ji].uid;
        if (effId === 'baron' && hc.enhancement !== 'stone' && hc.rank === 13) {
          mult = Number((mult * 1.5).toFixed(2));
          steps.push({ sourceType: 'joker', sourceUid: triggerUid, secondaryUid: hc.id, label: 'X1.5', multFactor: 1.5, chipsAfter: chips, multAfter: mult, triggerKind: 'xmult' });
        } else if (effId === 'shoot_the_moon' && hc.enhancement !== 'stone' && hc.rank === 12) {
          mult += 13;
          steps.push({ sourceType: 'joker', sourceUid: triggerUid, secondaryUid: hc.id, label: '+13 Mult', deltaMult: 13, chipsAfter: chips, multAfter: mult, triggerKind: 'mult' });
        } else if (effId === 'raised_fist' && hc.id === lowestHeldId) {
          const rankVal = hc.rank === 14 ? 11 : hc.rank >= 10 ? 10 : hc.rank;
          const add = rankVal * 2;
          mult += add;
          steps.push({ sourceType: 'joker', sourceUid: triggerUid, secondaryUid: hc.id, label: `+${add} Mult`, deltaMult: add, chipsAfter: chips, multAfter: mult, triggerKind: 'mult' });
        } else if (effId === 'reserved_parking' && isFaceCard(hc, hasPareidolia)) {
          if (rng.chance(1 * probMult, 2)) {
            moneyDelta += 1;
            steps.push({ sourceType: 'joker', sourceUid: triggerUid, secondaryUid: hc.id, label: '+$1', deltaMoney: 1, chipsAfter: chips, multAfter: mult, triggerKind: 'money' });
          }
        }
      }
    }
  }

  // Helper checks for Flower Pot & Seeing Double
  const checkFlowerPot = (): boolean => {
    const active = scoringCardsList.filter((c) => !c.debuffed && c.enhancement !== 'stone');
    if (active.length < 4) return false;
    const suitsNeeded: Suit[] = ['spades', 'hearts', 'clubs', 'diamonds'];
    // Greedy/backtracking match so Wild cards can fill missing suits
    const assign = (idx: number, covered: Set<Suit>): boolean => {
      if (covered.size === 4) return true;
      if (idx >= active.length) return false;
      const c = active[idx];
      const options = suitsNeeded.filter((s) => cardMatchesSuit(c, s, hasSmeared) && !covered.has(s));
      for (const opt of options) {
        const next = new Set(covered);
        next.add(opt);
        if (assign(idx + 1, next)) return true;
      }
      return assign(idx + 1, covered);
    };
    return assign(0, new Set());
  };

  const checkSeeingDouble = (): boolean => {
    const active = scoringCardsList.filter((c) => !c.debuffed && c.enhancement !== 'stone');
    const clubCard = active.find((c) => cardMatchesSuit(c, 'clubs', hasSmeared));
    if (!clubCard) return false;
    return active.some(
      (c) =>
        c.id !== clubCard.id &&
        (cardMatchesSuit(c, 'hearts', hasSmeared) ||
          cardMatchesSuit(c, 'diamonds', hasSmeared) ||
          cardMatchesSuit(c, 'spades', hasSmeared))
    );
  };

  // Count Baseball Cards for Uncommon Joker triggers
  const baseballCount = jokers.filter((_, idx) => isActive(jokers[idx]) && resolveEffectiveJokerDefId(jokers, idx) === 'baseball_card').length;

  // Main Joker Phase (left-to-right)
  for (let ji = 0; ji < jokers.length; ji++) {
    const j = jokers[ji];
    if (!isActive(j)) continue;
    const effInst = resolveEffectiveJokerInstance(jokers, ji);
    if (!effInst || effInst.debuffed || effInst.uid === disabledJokerUid) continue;
    const effId = effInst.defId;
    const uid = j.uid;

    let dChips = 0;
    let dMult = 0;
    let xMult = 1;

    switch (effId) {
      case 'joker': dMult = 4; break;
      case 'jolly_joker': if (evalResult.containedHands.has('Pair')) dMult = 8; break;
      case 'zany_joker': if (evalResult.containedHands.has('Three of a Kind')) dMult = 12; break;
      case 'mad_joker': if (evalResult.containedHands.has('Two Pair')) dMult = 10; break;
      case 'crazy_joker': if (evalResult.containedHands.has('Straight')) dMult = 12; break;
      case 'droll_joker': if (evalResult.containedHands.has('Flush')) dMult = 10; break;
      case 'sly_joker': if (evalResult.containedHands.has('Pair')) dChips = 50; break;
      case 'wily_joker': if (evalResult.containedHands.has('Three of a Kind')) dChips = 100; break;
      case 'clever_joker': if (evalResult.containedHands.has('Two Pair')) dChips = 80; break;
      case 'devious_joker': if (evalResult.containedHands.has('Straight')) dChips = 100; break;
      case 'crafty_joker': if (evalResult.containedHands.has('Flush')) dChips = 80; break;
      case 'half_joker': if (playedCards.length <= 3) dMult = 20; break;
      case 'joker_stencil': {
        const negSlots = jokers.filter((jk) => jk.edition === 'negative').length;
        const totalSlots = state.maxJokers + negSlots;
        const stencilCount = jokers.filter((jk) => jk.defId === 'joker_stencil').length;
        xMult = Math.max(1, totalSlots - jokers.length + stencilCount);
        break;
      }
      case 'ceremonial_dagger': dMult = effInst.stateValue; break;
      case 'banner': dChips = state.discardsLeft * 30; break;
      case 'mystic_summit': if (state.discardsLeft === 0) dMult = 15; break;
      case 'loyalty_card': {
        if (effInst.stateValue <= 0) {
          xMult = 4;
          effInst.stateValue = 5;
        } else {
          effInst.stateValue -= 1;
        }
        break;
      }
      case 'misprint': dMult = rng.int(0, 23); break;
      case 'abstract_joker': dMult = jokers.length * 3; break;
      case 'gros_michel': dMult = 15; break;
      case 'cavendish': xMult = 3; break;
      case 'ice_cream': dChips = Math.max(0, effInst.stateValue); break;
      case 'popcorn': dMult = Math.max(0, effInst.stateValue); break;
      case 'ride_the_bus':
      case 'green_joker':
      case 'spare_trousers':
      case 'red_card':
      case 'flash_card':
        dMult = effInst.stateValue;
        break;
      case 'runner':
      case 'square_joker':
      case 'castle':
      case 'wee_joker':
        dChips = effInst.stateValue;
        break;
      case 'blue_joker':
        dChips = state.drawPile.length * 2;
        break;
      case 'stone_joker': {
        const stoneCount = state.fullDeck.filter((c) => c.enhancement === 'stone').length;
        dChips = stoneCount * 25;
        break;
      }
      case 'erosion': {
        const below = Math.max(0, state.startingDeckSize - state.fullDeck.length);
        dMult = below * 4;
        break;
      }
      case 'fortune_teller':
        dMult = state.tarotsUsedCount;
        break;
      case 'supernova':
        dMult = handInfo.timesPlayed + 1;
        break;
      case 'hologram':
      case 'constellation':
      case 'vampire':
      case 'lucky_cat':
      case 'madness':
      case 'obelisk':
      case 'ramen':
      case 'campfire':
      case 'glass_joker':
      case 'canio':
      case 'yorick':
        xMult = Math.max(1, effInst.stateValue);
        break;
      case 'steel_joker': {
        const steelCount = state.fullDeck.filter((c) => c.enhancement === 'steel').length;
        xMult = Number((1 + steelCount * 0.2).toFixed(2));
        break;
      }
      case 'blackboard': {
        const allDark = heldCards.every(
          (c) =>
            !c.debuffed &&
            c.enhancement !== 'stone' &&
            (c.enhancement === 'wild' || c.suit === 'spades' || c.suit === 'clubs')
        );
        if (allDark) xMult = 3;
        break;
      }
      case 'card_sharp': if (state.playedHandTypesThisRound.includes(handType)) xMult = 3; break;
      case 'acrobat': if (state.handsLeft === 1) xMult = 3; break;
      case 'swashbuckler': {
        dMult = jokers.reduce((sum, other) => (other.uid === effInst.uid ? sum : sum + getSellVal(other)), 0);
        break;
      }
      case 'throwback':
        xMult = Number((1 + state.stats.blindsSkipped * 0.25).toFixed(2));
        break;
      case 'flower_pot': if (checkFlowerPot()) xMult = 3; break;
      case 'seeing_double': if (checkSeeingDouble()) xMult = 2; break;
      case 'hit_the_road':
        xMult = Number((1 + state.hitTheRoadMult).toFixed(2));
        break;
      case 'the_duo': if (evalResult.containedHands.has('Pair')) xMult = 2; break;
      case 'the_trio': if (evalResult.containedHands.has('Three of a Kind')) xMult = 3; break;
      case 'the_family': if (evalResult.containedHands.has('Four of a Kind')) xMult = 4; break;
      case 'the_order': if (evalResult.containedHands.has('Straight')) xMult = 3; break;
      case 'the_tribe': if (evalResult.containedHands.has('Flush')) xMult = 2; break;
      case 'stuntman': dChips = 250; break;
      case 'drivers_license': {
        const enhCount = state.fullDeck.filter((c) => c.enhancement !== 'none').length;
        if (enhCount >= 16) xMult = 3;
        break;
      }
      case 'bull': dChips = Math.max(0, state.money * 2); break;
      case 'bootstraps': dMult = Math.max(0, Math.floor(Math.max(0, state.money) / 5) * 2); break;
    }

    if (dChips > 0) {
      chips += dChips;
      steps.push({ sourceType: 'joker', sourceUid: uid, label: `+${dChips}`, deltaChips: dChips, chipsAfter: chips, multAfter: mult, triggerKind: 'chips' });
    }
    if (dMult > 0) {
      mult += dMult;
      steps.push({ sourceType: 'joker', sourceUid: uid, label: `+${dMult} Mult`, deltaMult: dMult, chipsAfter: chips, multAfter: mult, triggerKind: 'mult' });
    }
    if (xMult > 1) {
      mult = Number((mult * xMult).toFixed(2));
      steps.push({ sourceType: 'joker', sourceUid: uid, label: `X${xMult}`, multFactor: xMult, chipsAfter: chips, multAfter: mult, triggerKind: 'xmult' });
    }

    // Baseball Card triggers X1.5 Mult on Uncommon Jokers
    if (baseballCount > 0 && JOKER_MAP[j.defId]?.rarity === 'Uncommon') {
      for (let b = 0; b < baseballCount; b++) {
        mult = Number((mult * 1.5).toFixed(2));
        steps.push({ sourceType: 'joker', sourceUid: uid, label: 'X1.5 Baseball', multFactor: 1.5, chipsAfter: chips, multAfter: mult, triggerKind: 'xmult' });
      }
    }

    if (j.edition === 'foil') {
      chips += 50;
      steps.push({ sourceType: 'edition', sourceUid: uid, label: '+50 Foil', deltaChips: 50, chipsAfter: chips, multAfter: mult, triggerKind: 'chips' });
    } else if (j.edition === 'holo') {
      mult += 10;
      steps.push({ sourceType: 'edition', sourceUid: uid, label: '+10 Holo', deltaMult: 10, chipsAfter: chips, multAfter: mult, triggerKind: 'mult' });
    } else if (j.edition === 'polychrome') {
      mult = Number((mult * 1.5).toFixed(2));
      steps.push({ sourceType: 'edition', sourceUid: uid, label: 'X1.5 Poly', multFactor: 1.5, chipsAfter: chips, multAfter: mult, triggerKind: 'xmult' });
    }
  }

  // Post-hand Joker decay (Ice Cream -5 Chips, Seltzer -1 hand)
  const finalJokers: JokerInstance[] = [];
  for (const j of jokers) {
    if (isActive(j)) {
      if (j.defId === 'ice_cream') {
        j.stateValue = Math.max(0, j.stateValue - 5);
      } else if (j.defId === 'seltzer') {
        j.stateValue -= 1;
        if (j.stateValue <= 0 && !j.eternal) {
          continue; // Seltzer empties!
        }
      }
    }
    finalJokers.push(j);
  }

  // Observatory Voucher: held Planet cards matching played hand give X1.5 Mult
  if (state.vouchers.includes('observatory')) {
    for (const c of state.consumables) {
      const cDef = CONSUMABLE_MAP[c.defId];
      if (cDef?.kind === 'planet' && cDef.planetHand === handType) {
        mult = Number((mult * 1.5).toFixed(2));
        steps.push({
          sourceType: 'joker',
          sourceUid: c.uid,
          label: 'X1.5 Observatory',
          multFactor: 1.5,
          chipsAfter: chips,
          multAfter: mult,
          triggerKind: 'xmult',
        });
      }
    }
  }

  if (state.deckId === 'plasma') {
    const avg = Math.floor((chips + mult) / 2);
    chips = avg;
    mult = avg;
    steps.push({
      sourceType: 'plasma_balance',
      label: 'Plasma Balance',
      chipsAfter: chips,
      multAfter: mult,
      triggerKind: 'balance',
    });
  }

  const totalScore = Math.round(chips * mult);

  return {
    handType,
    scoringCardIds: evalResult.scoringCardIds,
    steps,
    finalChips: chips,
    finalMult: mult,
    totalScore,
    moneyDelta,
    shatteredCardIds,
    destroyedPlayedCardIds,
    updatedJokers: finalJokers,
    updatedCards,
    triggeredDna,
    triggeredVagabond,
    createTarotsCount,
    createSpectralsCount,
    upgradePlayedHand,
    armLevelDown,
    oxResetMoney,
  };
}
