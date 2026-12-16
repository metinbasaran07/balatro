import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BoosterPackView,
  ConsumableCardView,
  JokerCardView,
  VoucherCardView,
} from './components/JokerCard';
import { LeftSidebar } from './components/LeftSidebar';
import {
  CollectionModal,
  DeckInspectorModal,
  EndScreenModal,
  NewRunModal,
  OptionsModal,
  RunInfoModal,
} from './components/Modals';
import { PlayingCardView } from './components/PlayingCard';
import { SwirlBackground } from './components/SwirlBackground';
import { BlindChipSprite, DeckSprite, SkipTagSprite } from './components/WikiSprite';
import { CONSUMABLE_MAP, SPECTRAL_DEFS, TAROT_DEFS } from './data/consumables';
import {
  BOSS_BLIND_MAP,
  DECK_MAP,
  SKIP_TAG_DEFS,
  SKIP_TAG_MAP,
  VOUCHER_MAP,
  getAnteBaseChips,
} from './data/vouchers_blinds_decks';
import {
  applyBossDebuffsToCard,
  applyConsumableEffect,
  applyVoucherEffect,
  buildShopItems,
  computeCashOut,
  createJokerInstance,
  createNewRun,
  drawCardsToHand,
  enterShop,
  generatePackOptions,
  getBlindTargetScore,
  getConsumableSellValue,
  getEffectiveHandSize,
  getEffectiveMaxJokers,
  getJokerSellValue,
  getMinMoney,
  getShopDiscountFactor,
  isBossEffectActive,
  pickBossForAnte,
  pickRandomJokerDef,
  rollStakeStickers,
  sortCards,
  startBlind,
} from './engine/gameLogic';
import { POKER_HAND_NAMES_TR, UI_TEXT } from './engine/i18n';
import { POKER_HAND_ORDER, evaluatePokerHand, getHandStats, isFaceCard } from './engine/poker';
import { calculateHandScore } from './engine/scoring';
import {
  BoosterPack,
  GameSettings,
  PlayingCard,
  PokerHandType,
  RunState,
  ScoringStep,
  ShopItem,
} from './types/game';
import { audio } from './utils/audio';
import { formatBalatroNumber } from './utils/format';
import { SeededRNG, nextUid } from './utils/rng';

const SAVE_KEY = 'balatro_clone_run_v1';
const SETTINGS_KEY = 'balatro_clone_settings_v1';

const DEFAULT_SETTINGS: GameSettings = {
  language: 'en',
  crtEnabled: true,
  highContrastSuits: false,
  soundEnabled: true,
  musicEnabled: true,
  volume: 0.45,
  gameSpeed: 1,
};

function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadSavedRun(): RunState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RunState;
    if (!parsed || !parsed.seed || !parsed.fullDeck || parsed.tarotsUsedCount === undefined) return null;
    return parsed;
  } catch {
    return null;
  }
}

export default function App() {
  const [settings, setSettings] = useState<GameSettings>(loadSettings);
  const [run, setRun] = useState<RunState | null>(null);
  const [savedRunPreview, setSavedRunPreview] = useState<RunState | null>(loadSavedRun);

  const [selectedCardIds, setSelectedCardIds] = useState<string[]>([]);
  const [selectedJokerUid, setSelectedJokerUid] = useState<string | null>(null);
  const [selectedConsumableUid, setSelectedConsumableUid] = useState<string | null>(null);

  const [isScoring, setIsScoring] = useState(false);
  const [scoringPlayedCards, setScoringPlayedCards] = useState<PlayingCard[]>([]);
  const [scoringCardIdSet, setScoringCardIdSet] = useState<Set<string>>(new Set());
  const [activeTriggerUid, setActiveTriggerUid] = useState<string | null>(null);
  const [secondaryTriggerUid, setSecondaryTriggerUid] = useState<string | null>(null);
  const [activeTriggerBadge, setActiveTriggerBadge] = useState<{
    uid: string;
    label: string;
    kind: ScoringStep['triggerKind'];
  } | null>(null);
  const [animChips, setAnimChips] = useState<number | null>(null);
  const [animMult, setAnimMult] = useState<number | null>(null);
  const [crimsonDisabledUid, setCrimsonDisabledUid] = useState<string | null>(null);
  const [ceruleanLockedId, setCeruleanLockedId] = useState<string | null>(null);
  const [screenShake, setScreenShake] = useState(false);
  const [scoreSlam, setScoreSlam] = useState<number | null>(null);

  const [showNewRun, setShowNewRun] = useState(false);
  const [showRunInfo, setShowRunInfo] = useState(false);
  const [showDeckModal, setShowDeckModal] = useState(false);
  const [showCollection, setShowCollection] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [titleAceFlipped, setTitleAceFlipped] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const scoringAbortRef = useRef(false);
  const dragJokerIdxRef = useRef<number | null>(null);
  const dragHandIdxRef = useRef<number | null>(null);

  const lang = settings.language;
  const t = UI_TEXT[lang];

  const triggerShake = useCallback(() => {
    setScreenShake(true);
    window.setTimeout(() => setScreenShake(false), 240);
  }, []);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  useEffect(() => {
    audio.enabled = settings.soundEnabled;
    audio.musicEnabled = settings.musicEnabled ?? true;
    audio.volume = settings.volume;
    audio.syncMusic();
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  useEffect(() => {
    if (!run) return;
    if (run.screen === 'GAME_OVER') {
      try {
        localStorage.removeItem(SAVE_KEY);
      } catch {
        // ignore
      }
      setSavedRunPreview(null);
      return;
    }
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(run));
      setSavedRunPreview(run);
    } catch {
      // ignore
    }
  }, [run]);

  useEffect(() => {
    if (!run || run.screen !== 'PLAYING' || !isBossEffectActive(run) || run.bossBlindId !== 'cerulean_bell' || run.hand.length === 0) {
      if (ceruleanLockedId !== null) setCeruleanLockedId(null);
      return;
    }
    const stillInHand = ceruleanLockedId && run.hand.some((c) => c.id === ceruleanLockedId);
    const nextLocked = stillInHand
      ? ceruleanLockedId
      : run.hand[Math.abs(run.rngState) % run.hand.length].id;

    if (nextLocked !== ceruleanLockedId) {
      setCeruleanLockedId(nextLocked);
    }
    if (!isScoring && !selectedCardIds.includes(nextLocked)) {
      setSelectedCardIds((prev) =>
        prev.length >= 5 ? [nextLocked, ...prev.slice(0, 4)] : [nextLocked, ...prev]
      );
    }
  }, [run, ceruleanLockedId, isScoring, selectedCardIds]);

  useEffect(() => {
    return () => {
      scoringAbortRef.current = true;
      audio.stopMusic();
    };
  }, []);

  const handleStartNewRun = (deckId: string, stakeId: string, seed: string) => {
    audio.buttonClick();
    scoringAbortRef.current = true;
    setIsScoring(false);
    setScoringPlayedCards([]);
    setScoringCardIdSet(new Set());
    setSelectedCardIds([]);
    setSelectedJokerUid(null);
    setSelectedConsumableUid(null);
    setCrimsonDisabledUid(null);
    setRun(createNewRun(deckId, stakeId, seed));
    setShowNewRun(false);
  };

  const handleContinueSaved = () => {
    if (!savedRunPreview) return;
    audio.buttonClick();
    setRun(savedRunPreview);
  };

  const playedIdSet = useMemo(
    () => new Set(scoringPlayedCards.map((c) => c.id)),
    [scoringPlayedCards]
  );

  const selectedHandCards = useMemo(() => {
    if (!run) return [];
    const map = new Map(run.hand.map((c) => [c.id, c]));
    return selectedCardIds.map((id) => map.get(id)).filter((c): c is PlayingCard => Boolean(c));
  }, [run, selectedCardIds]);

  const handPreview = useMemo(() => {
    if (!run || selectedHandCards.length === 0) return null;
    const ev = evaluatePokerHand(selectedHandCards, run.jokers);
    const info = run.handLevels[ev.handType];
    const stats = getHandStats(info);
    let chips = stats.chips;
    let mult = stats.mult;
    if (isBossEffectActive(run) && run.bossBlindId === 'the_flint') {
      chips = Math.max(1, Math.floor(chips / 2));
      mult = Math.max(1, Math.floor(mult / 2));
    }
    return {
      handType: ev.handType,
      level: info.level,
      chips,
      mult,
      scoringIds: ev.scoringCardIds,
    };
  }, [run, selectedHandCards]);

  const toggleCardSelection = (cardId: string) => {
    if (isScoring) return;
    if (cardId === ceruleanLockedId) {
      audio.nope();
      notify(t.ceruleanLocked);
      return;
    }
    setSelectedCardIds((prev) => {
      if (prev.includes(cardId)) {
        audio.cardDeselect();
        return prev.filter((id) => id !== cardId);
      }
      if (prev.length >= 5) return prev;
      audio.cardSelect(prev.length + 1);
      return [...prev, cardId];
    });
  };

  const deselectHandCards = () => {
    if (isScoring) return;
    const minKeep = ceruleanLockedId ? 1 : 0;
    if (selectedCardIds.length <= minKeep) return;
    audio.cardDeselect();
    setSelectedCardIds(ceruleanLockedId ? [ceruleanLockedId] : []);
  };

  const getPlayBlockReason = (): string | null => {
    if (!run || selectedHandCards.length === 0) return 'no_cards';
    if (isBossEffectActive(run)) {
      if (run.bossBlindId === 'the_psychic' && selectedHandCards.length !== 5) {
        return t.mustPlay5;
      }
      if (handPreview) {
        if (run.bossBlindId === 'the_eye' && run.playedHandTypesThisRound.includes(handPreview.handType)) {
          return t.noRepeatHand;
        }
        if (
          run.bossBlindId === 'the_mouth' &&
          run.playedHandTypesThisRound.length > 0 &&
          run.playedHandTypesThisRound[0] !== handPreview.handType
        ) {
          return t.onlyOneHandType;
        }
      }
    }
    return null;
  };

  const finishRoundVictory = (stateAfterHand: RunState) => {
    audio.roundWin();
    const {
      breakdown,
      updatedJokers,
      updatedConsumables,
      generatedPlanets,
      remainingTags,
      destroyedJokerNames,
      grosMichelWentExtinct,
      nextTargets,
    } = computeCashOut(stateAfterHand);

    if (destroyedJokerNames.length > 0) {
      notify(`${destroyedJokerNames.join(', ')} destroyed!`);
    }

    const nextRun: RunState = {
      ...stateAfterHand,
      jokers: updatedJokers,
      consumables: [...updatedConsumables, ...generatedPlanets],
      activeTags: remainingTags,
      grosMichelExtinct: stateAfterHand.grosMichelExtinct || grosMichelWentExtinct,
      toDoHand: nextTargets.toDoHand,
      mailInRank: nextTargets.mailInRank,
      ancientSuit: nextTargets.ancientSuit,
      castleSuit: nextTargets.castleSuit,
      idolRank: nextTargets.idolRank,
      idolSuit: nextTargets.idolSuit,
      hitTheRoadMult: 0,
      cashOut: breakdown,
      screen: 'CASH_OUT',
      stats: {
        ...stateAfterHand.stats,
        unusedDiscards: (stateAfterHand.stats.unusedDiscards ?? 0) + stateAfterHand.discardsLeft,
        blindsDefeated: stateAfterHand.stats.blindsDefeated + 1,
      },
    };
    setRun(nextRun);
  };

  const handlePlayHand = async () => {
    if (!run || isScoring || run.handsLeft <= 0 || selectedHandCards.length === 0) return;
    const blockReason = getPlayBlockReason();
    if (blockReason) {
      notify(blockReason);
      return;
    }

    scoringAbortRef.current = false;
    setIsScoring(true);
    setSelectedJokerUid(null);
    setSelectedConsumableUid(null);

    const played = selectedHandCards.map((c) => ({ ...c, faceDown: false }));
    const playedSet = new Set(played.map((c) => c.id));
    const held = run.hand.filter((c) => !playedSet.has(c.id));

    let disabledUid = crimsonDisabledUid;
    if (isBossEffectActive(run) && run.bossBlindId === 'crimson_heart' && run.jokers.length > 0) {
      const r = new SeededRNG(run.rngState);
      disabledUid = r.pick(run.jokers).uid;
      setCrimsonDisabledUid(disabledUid);
    }

    const result = calculateHandScore(run, played, held, disabledUid);

    setScoringPlayedCards(played);
    setScoringCardIdSet(result.scoringCardIds);
    setSelectedCardIds([]);

    const baseInfo = run.handLevels[result.handType];
    const baseStats = getHandStats(
      result.upgradePlayedHand ? { ...baseInfo, level: baseInfo.level + 1 } : baseInfo
    );
    let initChips = baseStats.chips;
    let initMult = baseStats.mult;
    if (isBossEffectActive(run) && run.bossBlindId === 'the_flint') {
      initChips = Math.max(1, Math.floor(initChips / 2));
      initMult = Math.max(1, Math.floor(initMult / 2));
    }
    setAnimChips(initChips);
    setAnimMult(initMult);

    const stepDelay = Math.max(68, Math.floor(265 / settings.gameSpeed));

    for (let i = 0; i < result.steps.length; i++) {
      if (scoringAbortRef.current) return;
      const step = result.steps[i];
      setAnimChips(step.chipsAfter);
      setAnimMult(step.multAfter);
      if (step.sourceUid) {
        setActiveTriggerUid(step.sourceUid);
        setSecondaryTriggerUid(step.secondaryUid ?? null);
        setActiveTriggerBadge({ uid: step.sourceUid, label: step.label, kind: step.triggerKind });
      }

      if (step.triggerKind === 'chips') audio.chipScore(i);
      else if (step.triggerKind === 'mult') audio.multScore(i);
      else if (step.triggerKind === 'xmult') {
        audio.xMultScore(i);
        triggerShake();
      } else if (step.triggerKind === 'money') audio.coin();
      else if (step.triggerKind === 'shatter') {
        audio.shatter();
        triggerShake();
      }

      await new Promise((res) => window.setTimeout(res, stepDelay));
    }

    if (scoringAbortRef.current) return;
    if (result.totalScore > 0) {
      setScoreSlam(result.totalScore);
      audio.scoreSlam();
      triggerShake();
    }
    await new Promise((res) => window.setTimeout(res, Math.floor(stepDelay * 0.95)));

    setActiveTriggerUid(null);
    setSecondaryTriggerUid(null);
    setActiveTriggerBadge(null);
    setScoringPlayedCards([]);
    setScoringCardIdSet(new Set());
    setAnimChips(null);
    setAnimMult(null);
    setScoreSlam(null);
    setIsScoring(false);

    const rng = new SeededRNG(run.rngState + 991);
    const removedSet = new Set([...result.shatteredCardIds, ...result.destroyedPlayedCardIds]);
    const destroyedFacesCount = played.filter(
      (c) => removedSet.has(c.id) && c.rank >= 11 && c.rank <= 13
    ).length;

    let nextJokers = result.updatedJokers.map((j) =>
      j.defId === 'canio' && destroyedFacesCount > 0
        ? { ...j, stateValue: j.stateValue + destroyedFacesCount }
        : j
    );

    let nextFullDeck = run.fullDeck
      .filter((c) => !removedSet.has(c.id))
      .map((c) => {
        const updated = result.updatedCards.get(c.id) ?? c;
        if (playedSet.has(c.id)) {
          return { ...updated, playedThisAnte: true };
        }
        return updated;
      });

    let bonusDrawnCard: PlayingCard | null = null;
    if (result.triggeredDna && played.length === 1) {
      const copy: PlayingCard = { ...played[0], id: nextUid('dna') };
      nextFullDeck = [...nextFullDeck, copy];
      bonusDrawnCard = copy;
      nextJokers = nextJokers.map((j) =>
        j.defId === 'hologram' ? { ...j, stateValue: Number((j.stateValue + 0.25).toFixed(2)) } : j
      );
    }

    const nextConsumables = [...run.consumables];
    const totalTarots = (result.triggeredVagabond ? 1 : 0) + result.createTarotsCount;
    for (let i = 0; i < totalTarots; i++) {
      if (nextConsumables.length < run.maxConsumables) {
        nextConsumables.push({
          uid: nextUid('tar'),
          defId: rng.pick(TAROT_DEFS).id,
          edition: 'base',
        });
      }
    }
    for (let i = 0; i < result.createSpectralsCount; i++) {
      if (nextConsumables.length < run.maxConsumables) {
        nextConsumables.push({
          uid: nextUid('spec'),
          defId: rng.pick(SPECTRAL_DEFS).id,
          edition: 'base',
        });
      }
    }

    const nextHandLevels = { ...run.handLevels };
    const curLevelInfo = nextHandLevels[result.handType];
    let updatedLvl = curLevelInfo.level;
    if (result.upgradePlayedHand) updatedLvl += 1;
    if (result.armLevelDown) updatedLvl = Math.max(1, updatedLvl - 1);
    nextHandLevels[result.handType] = {
      ...curLevelInfo,
      level: updatedLvl,
      timesPlayed: curLevelInfo.timesPlayed + 1,
    };

    let mostPlayed: PokerHandType = run.mostPlayedHand;
    let bestCount = -1;
    (Object.keys(nextHandLevels) as PokerHandType[]).forEach((ht) => {
      if (nextHandLevels[ht].timesPlayed > bestCount) {
        bestCount = nextHandLevels[ht].timesPlayed;
        mostPlayed = ht;
      }
    });

    const nextRoundScore = run.roundScore + result.totalScore;
    const nextMoney = result.oxResetMoney ? 0 : run.money + result.moneyDelta;
    const nextHandsLeft = run.handsLeft - 1;

    const keptPlayed = played
      .filter((c) => !removedSet.has(c.id))
      .map((c) => result.updatedCards.get(c.id) ?? c);

    let nextHand = bonusDrawnCard ? [...held, bonusDrawnCard] : [...held];
    let nextDiscard = [...run.discardPile, ...keptPlayed];

    const bossActive = isBossEffectActive(run);
    if (nextRoundScore < run.targetScore && nextHandsLeft > 0 && bossActive && run.bossBlindId === 'the_hook') {
      const shuffledHeld = rng.shuffle(nextHand);
      const hookDrop = new Set(shuffledHeld.slice(0, 2).map((c) => c.id));
      nextDiscard = [...nextDiscard, ...nextHand.filter((c) => hookDrop.has(c.id))];
      nextHand = nextHand.filter((c) => !hookDrop.has(c.id));
    }

    const baseStateForDraw: RunState = {
      ...run,
      rngState: rng.state,
      money: nextMoney,
      roundScore: nextRoundScore,
      handsLeft: nextHandsLeft,
      handsPlayedThisRound: run.handsPlayedThisRound + 1,
      lastHandTypeThisRound: result.handType,
      playedHandTypesThisRound: [...run.playedHandTypesThisRound, result.handType],
      mostPlayedHand: mostPlayed,
      fullDeck: nextFullDeck,
      jokers: nextJokers,
      consumables: nextConsumables,
      handLevels: nextHandLevels,
      stats: {
        ...run.stats,
        handsPlayed: run.stats.handsPlayed + 1,
        bestHandScore: Math.max(run.stats.bestHandScore, result.totalScore),
        bestHandName:
          result.totalScore >= run.stats.bestHandScore
            ? lang === 'tr'
              ? POKER_HAND_NAMES_TR[result.handType]
              : result.handType
            : run.stats.bestHandName,
      },
    };

    if (nextRoundScore >= run.targetScore) {
      finishRoundVictory({
        ...baseStateForDraw,
        hand: nextHand,
        discardPile: nextDiscard,
      });
      return;
    }

    if (nextHandsLeft <= 0) {
      // Mr. Bones check: prevents death if scored at least 25% of required chips!
      const bonesIdx = nextJokers.findIndex((j) => j.defId === 'mr_bones');
      if (bonesIdx >= 0 && nextRoundScore >= run.targetScore * 0.25) {
        notify('Mr. Bones saved you!');
        const afterBones = nextJokers.filter((_, idx) => idx !== bonesIdx);
        finishRoundVictory({
          ...baseStateForDraw,
          jokers: afterBones,
          hand: nextHand,
          discardPile: nextDiscard,
        });
        return;
      }

      audio.gameOver();
      setRun({
        ...baseStateForDraw,
        hand: nextHand,
        discardPile: nextDiscard,
        screen: 'GAME_OVER',
      });
      return;
    }

    const effectiveHandSize = getEffectiveHandSize(baseStateForDraw);
    const drawCount =
      bossActive && run.bossBlindId === 'the_serpent'
        ? 3
        : Math.max(0, effectiveHandSize - nextHand.length);

    const drawn = drawCardsToHand(run.drawPile, nextHand, drawCount, baseStateForDraw, rng, false);
    audio.cardDeal();

    setRun({
      ...baseStateForDraw,
      rngState: rng.state,
      drawPile: drawn.drawPile,
      hand: drawn.hand,
      discardPile: nextDiscard,
    });
  };

  const handleDiscard = () => {
    if (!run || isScoring || run.discardsLeft <= 0 || selectedCardIds.length === 0) return;
    audio.cardDeal();

    const rng = new SeededRNG(run.rngState);
    const dropSet = new Set(selectedCardIds);
    const discarded = run.hand.filter((c) => dropSet.has(c.id));
    const remaining = run.hand.filter((c) => !dropSet.has(c.id));

    const hasPareidolia = run.jokers.some((j) => j.defId === 'pareidolia');
    const hasSmeared = run.jokers.some((j) => j.defId === 'smeared_joker');

    // Burnt Joker: upgrade level of first discarded poker hand each round
    let nextHandLevels = { ...run.handLevels };
    if (run.discardsUsedThisRound === 0 && run.jokers.some((j) => j.defId === 'burnt_joker')) {
      const ev = evaluatePokerHand(discarded, run.jokers);
      const burntCount = run.jokers.filter((j) => j.defId === 'burnt_joker').length;
      const cur = nextHandLevels[ev.handType];
      nextHandLevels[ev.handType] = { ...cur, level: cur.level + burntCount };
      notify(`Burnt Joker: ${ev.handType} +${burntCount} Lv!`);
    }

    // Trading Card: if first discard of round has only 1 card, destroy it and earn $3
    let tradingDestroyId: string | null = null;
    let moneyAdd = 0;
    if (run.discardsUsedThisRound === 0 && discarded.length === 1 && run.jokers.some((j) => j.defId === 'trading_card')) {
      tradingDestroyId = discarded[0].id;
      moneyAdd += 3 * run.jokers.filter((j) => j.defId === 'trading_card').length;
      audio.coin();
    }

    // Faceless Joker: +$5 if 3 or more face cards discarded at once
    const faceDiscardedCount = discarded.filter((c) => isFaceCard(c, hasPareidolia)).length;
    if (faceDiscardedCount >= 3) {
      const flCount = run.jokers.filter((j) => j.defId === 'faceless_joker').length;
      if (flCount > 0) {
        moneyAdd += 5 * flCount;
        audio.coin();
      }
    }

    // Mail-In Rebate: +$5 for each discarded card of mailInRank
    const rebateCount = run.jokers.filter((j) => j.defId === 'mail_in_rebate').length;
    if (rebateCount > 0) {
      const matches = discarded.filter((c) => c.enhancement !== 'stone' && c.rank === run.mailInRank).length;
      if (matches > 0) {
        moneyAdd += matches * 5 * rebateCount;
        audio.coin();
      }
    }

    // Hit the Road: +X0.5 Mult per Jack discarded this round
    const jacksDiscarded = discarded.filter((c) => c.enhancement !== 'stone' && c.rank === 11).length;
    const hitRoadAdd = jacksDiscarded * 0.5;

    // Purple Seal creates Tarot
    const nextConsumables = [...run.consumables];
    for (const dc of discarded) {
      if (dc.seal === 'purple' && !dc.debuffed && nextConsumables.length < run.maxConsumables) {
        nextConsumables.push({
          uid: nextUid('tar'),
          defId: rng.pick(TAROT_DEFS).id,
          edition: 'base',
        });
      }
    }

    const destroyedFaceByTrading =
      tradingDestroyId && discarded[0].rank >= 11 && discarded[0].rank <= 13 ? 1 : 0;

    // Update Jokers on discard (Green Joker, Yorick, Ramen, Castle, Canio)
    const nextJokers: typeof run.jokers = [];
    for (const j of run.jokers) {
      if (j.defId === 'green_joker') {
        nextJokers.push({ ...j, stateValue: Math.max(0, j.stateValue - 1) });
      } else if (j.defId === 'yorick') {
        let left = (j.stateValue2 ?? 23) - discarded.length;
        let xmult = j.stateValue;
        while (left <= 0) {
          xmult += 1;
          left += 23;
        }
        nextJokers.push({ ...j, stateValue: xmult, stateValue2: left });
      } else if (j.defId === 'ramen') {
        const nextVal = Number((j.stateValue - discarded.length * 0.01).toFixed(2));
        if (nextVal <= 1 && !j.eternal) {
          notify('Ramen finished!');
          continue;
        }
        nextJokers.push({ ...j, stateValue: Math.max(1, nextVal) });
      } else if (j.defId === 'castle') {
        const castleMatches = discarded.filter(
          (c) =>
            c.enhancement !== 'stone' &&
            (c.enhancement === 'wild' ||
              c.suit === run.castleSuit ||
              (hasSmeared &&
                ((c.suit === 'hearts' || c.suit === 'diamonds') &&
                (run.castleSuit === 'hearts' || run.castleSuit === 'diamonds') ||
                (c.suit === 'spades' || c.suit === 'clubs') &&
                (run.castleSuit === 'spades' || run.castleSuit === 'clubs'))))
        ).length;
        nextJokers.push({ ...j, stateValue: j.stateValue + castleMatches * 3 });
      } else if (j.defId === 'canio' && destroyedFaceByTrading > 0) {
        nextJokers.push({ ...j, stateValue: j.stateValue + destroyedFaceByTrading });
      } else {
        nextJokers.push(j);
      }
    }

    const nextFullDeck = tradingDestroyId
      ? run.fullDeck.filter((c) => c.id !== tradingDestroyId)
      : run.fullDeck;

    const keptDiscards = tradingDestroyId
      ? discarded.filter((c) => c.id !== tradingDestroyId)
      : discarded;

    const nextStateBase: RunState = {
      ...run,
      money: run.money + moneyAdd,
      discardsLeft: run.discardsLeft - 1,
      discardsUsedThisRound: run.discardsUsedThisRound + 1,
      hitTheRoadMult: Number((run.hitTheRoadMult + hitRoadAdd).toFixed(2)),
      handLevels: nextHandLevels,
      consumables: nextConsumables,
      jokers: nextJokers,
      fullDeck: nextFullDeck,
      discardPile: [...run.discardPile, ...keptDiscards],
      stats: {
        ...run.stats,
        cardsDiscarded: run.stats.cardsDiscarded + discarded.length,
      },
    };

    const effectiveHandSize = getEffectiveHandSize(nextStateBase);
    const drawCount =
      isBossEffectActive(nextStateBase) && nextStateBase.bossBlindId === 'the_serpent'
        ? 3
        : Math.max(0, effectiveHandSize - remaining.length);

    const drawn = drawCardsToHand(run.drawPile, remaining, drawCount, nextStateBase, rng, false);
    setSelectedCardIds([]);
    setRun({
      ...nextStateBase,
      rngState: rng.state,
      drawPile: drawn.drawPile,
      hand: drawn.hand,
    });
  };

  const handleSort = (mode: 'rank' | 'suit') => {
    if (!run) return;
    audio.buttonClick();
    setRun({
      ...run,
      sortMode: mode,
      hand: sortCards(run.hand, mode),
    });
  };

  const handleSelectBlind = () => {
    if (!run) return;
    if (run.blindIndex === 2) audio.bossGong();
    else audio.buttonClick();
    setCrimsonDisabledUid(null);
    setCeruleanLockedId(null);
    setSelectedCardIds([]);
    setRun(startBlind(run));
  };

  const handleSkipBlind = () => {
    if (!run || run.blindIndex === 2) return;
    audio.buttonClick();
    const tagId = run.blindIndex === 0 ? run.smallBlindTagId : run.bigBlindTagId;
    const rng = new SeededRNG(run.rngState);

    const doubleCount = run.activeTags.filter((tg) => tg === 'double_tag').length;
    const triggers = 1 + doubleCount;
    const baseTags = run.activeTags.filter((tg) => tg !== 'double_tag');

    let next: RunState = {
      ...run,
      blindIndex: (run.blindIndex + 1) as 0 | 1 | 2,
      activeTags: baseTags,
      skippedBlindsThisAnte: [...(run.skippedBlindsThisAnte ?? []), run.blindIndex],
      stats: { ...run.stats, blindsSkipped: run.stats.blindsSkipped + 1 },
    };

    for (let tIdx = 0; tIdx < triggers; tIdx++) {
      if (tagId === 'economy_tag') {
        next.money += Math.min(40, Math.max(0, next.money));
        audio.coin();
      } else if (tagId === 'boss_tag') {
        next.bossBlindId = pickBossForAnte(next.ante, rng, next.bossBlindId);
      } else if (tagId === 'handy_tag') {
        next.money += next.stats.handsPlayed;
        audio.coin();
      } else if (tagId === 'garbage_tag') {
        next.money += next.stats.unusedDiscards ?? 0;
        audio.coin();
      } else if (tagId === 'speed_tag') {
        next.money += 5 * next.stats.blindsSkipped;
        audio.coin();
      } else if (tagId === 'juggle_tag') {
        next.tempHandSizeBonus = (next.tempHandSizeBonus ?? 0) + 3;
      } else if (tagId === 'orbital_tag') {
        const pickedHand = rng.pick(POKER_HAND_ORDER);
        const cur = next.handLevels[pickedHand];
        next.handLevels = {
          ...next.handLevels,
          [pickedHand]: { ...cur, level: cur.level + 3 },
        };
        const label = lang === 'tr' ? POKER_HAND_NAMES_TR[pickedHand] : pickedHand;
        notify(`${label} +3 Lv!`);
      } else if (tagId === 'top_up_tag') {
        const ownedIds = new Set(next.jokers.map((j) => j.defId));
        const hasShowman = next.jokers.some((j) => j.defId === 'showman');
        let added = 0;
        for (let k = 0; k < 2; k++) {
          if (next.jokers.length >= getEffectiveMaxJokers(next)) break;
          const def = pickRandomJokerDef(rng, 'Common', ownedIds, next.grosMichelExtinct, hasShowman);
          if (!hasShowman) ownedIds.add(def.id);
          const stickers = rollStakeStickers(def.id, next.stakeId, rng);
          next.jokers = [
            ...next.jokers,
            createJokerInstance(
              def.id,
              'base',
              stickers.eternal,
              stickers.perishableRoundsLeft,
              stickers.rental
            ),
          ];
          added++;
        }
        if (added > 0) audio.coin();
      } else if (
        tagId === 'charm_tag' ||
        tagId === 'meteor_tag' ||
        tagId === 'ethereal_tag' ||
        tagId === 'standard_tag' ||
        tagId === 'buffoon_tag'
      ) {
        if (tIdx === 0) {
          const pack: BoosterPack =
            tagId === 'charm_tag'
              ? { uid: nextUid('pk'), kind: 'Arcana', size: 'Mega', cost: 0, choices: 5, picks: 2, variant: 1 }
              : tagId === 'meteor_tag'
                ? { uid: nextUid('pk'), kind: 'Celestial', size: 'Mega', cost: 0, choices: 5, picks: 2, variant: 1 }
                : tagId === 'ethereal_tag'
                  ? { uid: nextUid('pk'), kind: 'Spectral', size: 'Normal', cost: 0, choices: 2, picks: 1, variant: 1 }
                  : tagId === 'standard_tag'
                    ? { uid: nextUid('pk'), kind: 'Standard', size: 'Mega', cost: 0, choices: 5, picks: 2, variant: 1 }
                    : { uid: nextUid('pk'), kind: 'Buffoon', size: 'Mega', cost: 0, choices: 4, picks: 2, variant: 1 };
          const generated = generatePackOptions(pack, next, rng);
          next.openPack = generated.openPack;
          next.hand = generated.hand;
          audio.packOpen();
        }
      } else {
        next.activeTags = [...next.activeTags, tagId];
      }
    }

    next.rngState = rng.state;
    next.targetScore = getBlindTargetScore(next, next.blindIndex);
    setRun(next);
  };

  const handleRerollBoss = () => {
    if (!run || run.money - 10 < getMinMoney(run)) return;
    if (run.bossRerolledThisAnte && !run.vouchers.includes('retcon')) return;
    audio.coin();
    const rng = new SeededRNG(run.rngState);
    const newBoss = pickBossForAnte(run.ante, rng, run.bossBlindId);
    setRun({
      ...run,
      rngState: rng.state,
      money: run.money - 10,
      bossBlindId: newBoss,
      bossRerolledThisAnte: true,
      targetScore: getBlindTargetScore({ ...run, bossBlindId: newBoss }, run.blindIndex),
    });
  };

  const handleCashOut = () => {
    if (!run || !run.cashOut) return;
    audio.coin();
    const gained = run.cashOut.total;
    const afterMoney: RunState = {
      ...run,
      money: run.money + gained,
      cashOut: null,
    };

    if (run.blindIndex === 2 && run.ante === 8 && !run.endlessMode) {
      setRun({ ...afterMoney, screen: 'VICTORY' });
      return;
    }

    setRun(enterShop(afterMoney));
  };

  const handleNextRoundFromShop = () => {
    if (!run) return;
    audio.buttonClick();
    const rng = new SeededRNG(run.rngState);

    // Perkeo: creates Negative copy of 1 random consumable at the end of the shop
    let nextConsumables = [...run.consumables];
    const perkeoCount = run.jokers.filter((j) => j.defId === 'perkeo').length;
    if (perkeoCount > 0 && nextConsumables.length > 0) {
      for (let i = 0; i < perkeoCount; i++) {
        const picked = rng.pick(nextConsumables);
        nextConsumables.push({
          ...picked,
          uid: nextUid('perk'),
          edition: 'negative',
        });
      }
    }

    if (run.blindIndex === 2) {
      const nextAnte = run.ante + 1;
      const smallTag = rng.pick(SKIP_TAG_DEFS).id;
      const bigTag = rng.pick(SKIP_TAG_DEFS.filter((tg) => tg.id !== smallTag)).id;
      const nextBoss = pickBossForAnte(nextAnte, rng);
      const cleanedDeck = run.fullDeck.map((c) => ({ ...c, playedThisAnte: false, debuffed: false }));

      setRun({
        ...run,
        rngState: rng.state,
        screen: 'BLIND_SELECT',
        ante: nextAnte,
        blindIndex: 0,
        smallBlindTagId: smallTag,
        bigBlindTagId: bigTag,
        bossBlindId: nextBoss,
        bossRerolledThisAnte: false,
        bossDisabledThisRound: false,
        skippedBlindsThisAnte: [],
        shopVoucherId: null,
        consumables: nextConsumables,
        fullDeck: cleanedDeck,
        hand: [],
        drawPile: [],
        discardPile: [],
        targetScore: getAnteBaseChips(nextAnte, run.stakeId, run.deckId),
      });
    } else {
      const nextIdx = (run.blindIndex + 1) as 0 | 1 | 2;
      setRun({
        ...run,
        rngState: rng.state,
        screen: 'BLIND_SELECT',
        blindIndex: nextIdx,
        bossDisabledThisRound: false,
        consumables: nextConsumables,
        hand: [],
        drawPile: [],
        discardPile: [],
        targetScore: getBlindTargetScore(run, nextIdx),
      });
    }
  };

  const handleRerollShop = () => {
    if (!run) return;
    const isFree = run.freeRerollsLeft > 0;
    if (!isFree && run.money - run.rerollCost < getMinMoney(run)) return;
    audio.reroll();
    const rng = new SeededRNG(run.rngState);
    const { items } = buildShopItems(run, rng, false);

    // Flash Card gains +2 Mult per reroll in the shop
    const nextJokers = run.jokers.map((j) =>
      j.defId === 'flash_card' ? { ...j, stateValue: j.stateValue + 2 } : j
    );

    setRun({
      ...run,
      rngState: rng.state,
      money: isFree ? run.money : run.money - run.rerollCost,
      freeRerollsLeft: isFree ? run.freeRerollsLeft - 1 : 0,
      rerollCost: isFree ? run.rerollCost : run.rerollCost + 1,
      jokers: nextJokers,
      shopItems: items,
      stats: { ...run.stats, rerollsUsed: run.stats.rerollsUsed + 1 },
    });
  };

  const handleBuyShopItem = (item: ShopItem, buyAndUse = false) => {
    if (!run || item.sold || run.money - item.cost < getMinMoney(run)) return;

    if (item.type === 'joker' && item.joker) {
      const slotNeeded = item.joker.edition === 'negative' ? 0 : 1;
      if (run.jokers.length + slotNeeded > getEffectiveMaxJokers(run)) {
        notify(lang === 'tr' ? 'Joker yuvası dolu!' : 'Joker slots full!');
        return;
      }
      audio.coin();
      setRun({
        ...run,
        money: run.money - item.cost,
        jokers: [...run.jokers, item.joker],
        shopItems: run.shopItems.map((s) => (s.uid === item.uid ? { ...s, sold: true } : s)),
        stats: { ...run.stats, jokersBought: run.stats.jokersBought + 1 },
      });
      return;
    }

    if (item.type === 'consumable' && item.consumable) {
      if (buyAndUse) {
        const res = applyConsumableEffect(run, item.consumable.defId, []);
        if (!res.success) {
          audio.nope();
          notify(res.message ?? (lang === 'tr' ? 'Şimdi kullanılamaz' : 'Cannot use right now'));
          return;
        }
        if (res.message === 'Nope!') audio.nope();
        else audio.coin();
        setRun({
          ...res.nextState,
          money: res.nextState.money - item.cost,
          shopItems: res.nextState.shopItems.map((s) => (s.uid === item.uid ? { ...s, sold: true } : s)),
        });
        if (res.message) notify(res.message);
        return;
      }

      const negCount = run.consumables.filter((c) => c.edition === 'negative').length;
      if (run.consumables.length >= run.maxConsumables + negCount) {
        notify(lang === 'tr' ? 'Tüketilebilir yuvası dolu!' : 'Consumable slots full!');
        return;
      }
      audio.coin();
      setRun({
        ...run,
        money: run.money - item.cost,
        consumables: [...run.consumables, item.consumable],
        shopItems: run.shopItems.map((s) => (s.uid === item.uid ? { ...s, sold: true } : s)),
      });
      return;
    }

    if (item.type === 'playing_card' && item.playingCard) {
      audio.cardSelect(1);
      setRun({
        ...run,
        money: run.money - item.cost,
        fullDeck: [...run.fullDeck, item.playingCard],
        jokers: run.jokers.map((j) =>
          j.defId === 'hologram' ? { ...j, stateValue: Number((j.stateValue + 0.25).toFixed(2)) } : j
        ),
        shopItems: run.shopItems.map((s) => (s.uid === item.uid ? { ...s, sold: true } : s)),
      });
    }
  };

  const handleBuyVoucher = () => {
    if (!run || !run.shopVoucherId) return;
    const v = VOUCHER_MAP[run.shopVoucherId];
    if (!v) return;
    const discount = getShopDiscountFactor(run.vouchers);
    const vCost = discount < 1 ? Math.max(1, Math.floor(v.cost * discount)) : v.cost;
    if (run.money - vCost < getMinMoney(run)) return;
    audio.coin();
    const afterVoucher = applyVoucherEffect({ ...run, money: run.money - vCost, shopVoucherId: null }, v.id);
    setRun(afterVoucher);
  };

  const handleBuyPack = (pack: BoosterPack) => {
    if (!run || run.money - pack.cost < getMinMoney(run)) return;
    audio.packOpen();
    const rng = new SeededRNG(run.rngState);
    const { openPack, hand } = generatePackOptions(pack, run, rng);

    // Hallucination: 1 in 2 chance to create a Tarot card when any Booster Pack is opened
    const nextConsumables = [...run.consumables];
    const oopsCount = run.jokers.filter((j) => j.defId === 'oops_all_6s').length;
    const probMult = Math.pow(2, oopsCount);
    const hallCount = run.jokers.filter((j) => j.defId === 'hallucination').length;
    for (let i = 0; i < hallCount; i++) {
      if (rng.chance(1 * probMult, 2) && nextConsumables.length < run.maxConsumables) {
        nextConsumables.push({
          uid: nextUid('hal'),
          defId: rng.pick(TAROT_DEFS).id,
          edition: 'base',
        });
      }
    }

    setSelectedCardIds([]);
    setRun({
      ...run,
      rngState: rng.state,
      money: run.money - pack.cost,
      consumables: nextConsumables,
      shopPacks: run.shopPacks.filter((p) => p.uid !== pack.uid),
      openPack,
      hand,
    });
  };

  const handlePickPackOption = (optionUid: string) => {
    if (!run || !run.openPack) return;
    const opt = run.openPack.options.find((o) => o.uid === optionUid);
    if (!opt || opt.taken) return;

    let nextState = { ...run };
    if (opt.type === 'joker' && opt.joker) {
      const slotNeeded = opt.joker.edition === 'negative' ? 0 : 1;
      if (nextState.jokers.length + slotNeeded > getEffectiveMaxJokers(nextState)) {
        notify(lang === 'tr' ? 'Joker yuvası dolu!' : 'Joker slots full!');
        return;
      }
      audio.coin();
      nextState.jokers = [...nextState.jokers, opt.joker];
    } else if (opt.type === 'playing_card' && opt.playingCard) {
      audio.cardSelect(1);
      nextState.fullDeck = [...nextState.fullDeck, opt.playingCard];
      nextState.jokers = nextState.jokers.map((j) =>
        j.defId === 'hologram' ? { ...j, stateValue: Number((j.stateValue + 0.25).toFixed(2)) } : j
      );
    } else if (opt.type === 'consumable' && opt.consumable) {
      const res = applyConsumableEffect(nextState, opt.consumable.defId, selectedCardIds);
      if (!res.success) {
        audio.nope();
        notify(res.message ?? t.selectTargetCards);
        return;
      }
      if (res.message === 'Nope!') audio.nope();
      else audio.coin();
      nextState = res.nextState;
      setSelectedCardIds([]);
      if (res.message) notify(res.message);
    }

    const remainingPicks = nextState.openPack!.picksRemaining - 1;
    if (remainingPicks <= 0) {
      nextState.openPack = null;
      if (nextState.screen === 'SHOP') nextState.hand = [];
    } else {
      nextState.openPack = {
        ...nextState.openPack!,
        picksRemaining: remainingPicks,
        options: nextState.openPack!.options.map((o) =>
          o.uid === optionUid ? { ...o, taken: true } : o
        ),
      };
    }
    setRun(nextState);
  };

  const handleSkipPack = () => {
    if (!run || !run.openPack) return;
    audio.buttonClick();
    const nextJokers = run.jokers.map((j) =>
      j.defId === 'red_card' ? { ...j, stateValue: j.stateValue + 3 } : j
    );
    setSelectedCardIds([]);
    setRun({
      ...run,
      jokers: nextJokers,
      openPack: null,
      hand: run.screen === 'SHOP' ? [] : run.hand,
    });
  };

  const handleSellJoker = (uid: string) => {
    if (!run || isScoring) return;
    const j = run.jokers.find((jk) => jk.uid === uid);
    if (!j || j.eternal) return;
    audio.coin();
    const val = getJokerSellValue(j);
    const rng = new SeededRNG(run.rngState);

    // Campfire gains X0.25 Mult for each card sold
    let remaining = run.jokers
      .filter((jk) => jk.uid !== uid)
      .map((jk) =>
        jk.defId === 'campfire' ? { ...jk, stateValue: Number((jk.stateValue + 0.25).toFixed(2)) } : jk
      );

    // Invisible Joker: after 2 rounds, sell to duplicate a random Joker (removing Negative)
    if (j.defId === 'invisible_joker' && j.stateValue >= 2 && remaining.length > 0) {
      const target = rng.pick(remaining);
      remaining = [
        ...remaining,
        {
          ...target,
          uid: nextUid('inv'),
          edition: target.edition === 'negative' ? 'base' : target.edition,
        },
      ];
      notify('Invisible Joker duplicated a Joker!');
    }

    // Diet Cola: sell to create a free Double Tag
    let nextTags = run.activeTags;
    if (j.defId === 'diet_cola') {
      nextTags = [...nextTags, 'double_tag'];
      notify('Created Double Tag!');
    }

    // Luchador: sell to disable current Boss Blind
    let nextBossDisabled = run.bossDisabledThisRound;
    let nextBossId = run.bossBlindId;
    let nextHand = run.hand;
    if (j.defId === 'luchador' && run.blindIndex === 2) {
      nextBossDisabled = true;
      notify('Boss Blind Disabled!');
    }

    // Verdant Leaf Boss: selling 1 Joker removes debuff from all cards
    if (run.blindIndex === 2 && run.bossBlindId === 'verdant_leaf') {
      nextBossId = 'verdant_leaf_cleared';
    }

    if (j.defId === 'luchador' || (run.blindIndex === 2 && run.bossBlindId === 'verdant_leaf')) {
      const hasPareidolia = remaining.some((jk) => jk.defId === 'pareidolia');
      const tempState = { ...run, bossDisabledThisRound: nextBossDisabled, bossBlindId: nextBossId };
      nextHand = nextHand.map((c) => applyBossDebuffsToCard(c, tempState, hasPareidolia));
    }

    setSelectedJokerUid(null);
    setRun({
      ...run,
      rngState: rng.state,
      money: run.money + val,
      jokers: remaining,
      hand: nextHand,
      activeTags: nextTags,
      bossDisabledThisRound: nextBossDisabled,
      bossBlindId: nextBossId,
    });
  };

  const handleMoveJoker = (uid: string, dir: -1 | 1) => {
    if (!run || isScoring) return;
    const idx = run.jokers.findIndex((j) => j.uid === uid);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= run.jokers.length) return;
    audio.cardSelect(1);
    const copy = [...run.jokers];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setRun({ ...run, jokers: copy });
  };

  const handleReorderJoker = (fromIdx: number, toIdx: number) => {
    if (!run || isScoring || fromIdx === toIdx) return;
    if (fromIdx < 0 || toIdx < 0 || fromIdx >= run.jokers.length || toIdx >= run.jokers.length) return;
    audio.cardSelect(1);
    const copy = [...run.jokers];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    setRun({ ...run, jokers: copy });
  };

  const handleReorderHandCard = (fromIdx: number, toIdx: number) => {
    if (!run || isScoring || fromIdx === toIdx) return;
    if (fromIdx < 0 || toIdx < 0 || fromIdx >= run.hand.length || toIdx >= run.hand.length) return;
    audio.cardSelect(1);
    const copy = [...run.hand];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    setRun({ ...run, hand: copy });
  };

  const handleUseConsumable = (uid: string) => {
    if (!run || isScoring) return;
    const item = run.consumables.find((c) => c.uid === uid);
    if (!item) return;
    const def = CONSUMABLE_MAP[item.defId];
    if (def && (def.targetMin ?? 0) > 0 && run.screen !== 'PLAYING') {
      notify(lang === 'tr' ? 'Tur sırasında elde kart seçerek kullanın' : 'Use during a round with cards in hand');
      return;
    }

    const res = applyConsumableEffect(run, item.defId, selectedCardIds);
    if (!res.success) {
      audio.nope();
      notify(res.message ?? t.selectTargetCards);
      return;
    }
    if (res.message === 'Nope!') audio.nope();
    else audio.packOpen();
    setSelectedConsumableUid(null);
    setSelectedCardIds([]);
    setRun({
      ...res.nextState,
      consumables: res.nextState.consumables.filter((c) => c.uid !== uid),
    });
    if (res.message) notify(res.message);
  };

  const handleSellConsumable = (uid: string) => {
    if (!run || isScoring) return;
    const item = run.consumables.find((c) => c.uid === uid);
    if (!item) return;
    const sellVal = getConsumableSellValue(item);
    audio.coin();
    setSelectedConsumableUid(null);
    setRun({
      ...run,
      money: run.money + sellVal,
      jokers: run.jokers.map((jk) =>
        jk.defId === 'campfire' ? { ...jk, stateValue: Number((jk.stateValue + 0.25).toFixed(2)) } : jk
      ),
      consumables: run.consumables.filter((c) => c.uid !== uid),
    });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!run || run.screen !== 'PLAYING' || isScoring) return;
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === 'Escape') {
        setSelectedCardIds([]);
        setSelectedJokerUid(null);
        setSelectedConsumableUid(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [run, isScoring]);

  const bgMode = !run
    ? 'title'
    : run.screen === 'SHOP'
      ? 'shop'
      : run.blindIndex === 2
        ? 'boss'
        : 'play';

  // ---------------- TITLE SCREEN ----------------
  if (!run) {
    return (
      <div className="relative w-screen h-screen flex flex-col items-center justify-center p-6 overflow-hidden">
        <SwirlBackground mode="title" crtEnabled={settings.crtEnabled} />

        <div className="absolute top-4 right-4 flex items-center gap-1.5 z-20">
          {(['en', 'tr'] as const).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setSettings({ ...settings, language: l })}
              className={`px-3 py-1.5 rounded-lg font-display font-bold text-xs uppercase balatro-btn cursor-pointer ${
                settings.language === l ? 'bg-[#009dff] text-white' : 'bg-[#1a222b] text-slate-300'
              }`}
            >
              {l}
            </button>
          ))}
        </div>

        <div className="flex flex-col items-center gap-7 z-10">
          <div className="relative flex items-center justify-center">
            <img
              src="/atlas/balatro.png"
              alt="Balatro"
              className="relative z-10 w-[370px] sm:w-[560px] h-auto pixelated drop-shadow-[0_12px_0_rgba(0,0,0,0.72)] pointer-events-none"
              draggable={false}
            />

            {/* Clickable Ace of Spades centered over the Jester pole just like Balatro's Title Screen */}
            <div
              className={`absolute left-1/2 top-[51%] -translate-x-1/2 -translate-y-1/2 z-20 scale-[0.76] sm:scale-[1.06] transition-transform duration-300 ${
                titleAceFlipped ? 'rotate-6' : 'animate-card-idle'
              }`}
            >
              <PlayingCardView
                card={{
                  id: 'title_ace',
                  suit: 'spades',
                  rank: 14,
                  enhancement: 'none',
                  edition: 'polychrome',
                  seal: 'none',
                  bonusChips: 0,
                  faceDown: titleAceFlipped,
                }}
                onClick={() => {
                  audio.cardSelect(1);
                  setTitleAceFlipped((v) => !v);
                }}
                deckBackImage="/decks/red_deck.png"
                size="md"
                highContrast={settings.highContrastSuits}
                lang={lang}
              />
            </div>
          </div>

          <div className="balatro-panel rounded-2xl p-3.5 sm:p-4 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                audio.buttonClick();
                setShowNewRun(true);
              }}
              className="px-10 py-3 rounded-xl bg-[#009dff] text-white font-display font-bold text-xl uppercase tracking-wider balatro-btn shadow-[0_5px_0_#005b99] cursor-pointer"
            >
              {t.play}
            </button>

            {savedRunPreview && (
              <button
                type="button"
                onClick={handleContinueSaved}
                className="px-7 py-3 rounded-xl bg-[#22c55e] text-[#052e16] font-display font-bold text-xl uppercase tracking-wider balatro-btn shadow-[0_5px_0_#15803d] cursor-pointer"
              >
                {t.continueRun}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                audio.buttonClick();
                setShowOptions(true);
              }}
              className="px-6 py-3 rounded-xl bg-[#f59e0b] text-white balatro-text-shadow font-display font-bold text-lg uppercase tracking-wide balatro-btn shadow-[0_5px_0_#995c00] cursor-pointer"
            >
              {t.options}
            </button>

            <button
              type="button"
              onClick={() => {
                audio.buttonClick();
                setShowCollection(true);
              }}
              className="px-6 py-3 rounded-xl bg-[#fe5f55] text-white font-display font-bold text-lg uppercase tracking-wide balatro-btn shadow-[0_5px_0_#a32821] cursor-pointer"
            >
              {t.collection}
            </button>
          </div>
        </div>

        {showNewRun && (
          <NewRunModal
            lang={lang}
            onStart={handleStartNewRun}
            onClose={() => setShowNewRun(false)}
          />
        )}
        {showCollection && <CollectionModal lang={lang} onClose={() => setShowCollection(false)} />}
        {showOptions && (
          <OptionsModal
            settings={settings}
            onUpdate={setSettings}
            onClose={() => setShowOptions(false)}
          />
        )}
      </div>
    );
  }

  // ---------------- ACTIVE GAME VIEW ----------------
  const maxJokers = getEffectiveMaxJokers(run);
  const displayChips = isScoring && animChips !== null ? animChips : handPreview?.chips ?? 0;
  const displayMult = isScoring && animMult !== null ? animMult : handPreview?.mult ?? 0;
  const minMoney = getMinMoney(run);
  const negConsumables = run.consumables.filter((c) => c.edition === 'negative').length;

  return (
    <div className="relative w-screen h-screen flex overflow-hidden">
      <SwirlBackground mode={bgMode} crtEnabled={settings.crtEnabled} />

      <LeftSidebar
        state={run}
        lang={lang}
        previewHand={handPreview?.handType ?? null}
        previewLevel={handPreview?.level ?? 1}
        displayChips={displayChips}
        displayMult={displayMult}
        isScoring={isScoring}
        scoreSlam={scoreSlam}
        gameSpeed={settings.gameSpeed}
        onCycleSpeed={() => {
          audio.buttonClick();
          setSettings((s) => ({
            ...s,
            gameSpeed: s.gameSpeed === 1 ? 2 : s.gameSpeed === 2 ? 4 : 1,
          }));
        }}
        onOpenRunInfo={() => {
          audio.buttonClick();
          setShowRunInfo(true);
        }}
        onOpenOptions={() => {
          audio.buttonClick();
          setShowOptions(true);
        }}
      />

      <main
        onContextMenu={(e) => {
          if (run.screen === 'PLAYING' && selectedCardIds.length > 0 && !isScoring && !run.openPack) {
            e.preventDefault();
            deselectHandCards();
          }
        }}
        className={`flex-1 h-full flex flex-col justify-between p-4 min-w-0 relative ${screenShake ? 'animate-screen-shake' : ''}`}
      >
        {toast && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-[#11161c] border-2 border-[#f5c542] text-white font-display font-bold text-sm balatro-shadow">
            {toast}
          </div>
        )}

        {/* TOP BAR: Authentic Balatro Translucent Joker & Consumable Trays */}
        <div className="flex items-start justify-between gap-4 relative z-40">
          <div className="flex-1 flex flex-col items-stretch min-w-0">
            <div className="bg-black/28 rounded-2xl px-3 py-2 min-h-[136px] flex items-center">
              <div
                className={`flex items-center w-full ${
                  run.jokers.length > 9
                    ? '-space-x-10'
                    : run.jokers.length > 6
                      ? '-space-x-6'
                      : run.jokers.length > 5
                        ? '-space-x-3'
                        : 'gap-2.5'
                }`}
              >
                {run.jokers.map((j, jIdx) => (
                  <JokerCardView
                    key={j.uid}
                    joker={j}
                    lang={lang}
                    runState={run}
                    sellValue={getJokerSellValue(j)}
                    selected={selectedJokerUid === j.uid}
                    onSelect={() =>
                      !isScoring && setSelectedJokerUid((prev) => (prev === j.uid ? null : j.uid))
                    }
                    onSell={() => handleSellJoker(j.uid)}
                    onMoveLeft={() => handleMoveJoker(j.uid, -1)}
                    onMoveRight={() => handleMoveJoker(j.uid, 1)}
                    isScoringTrigger={activeTriggerUid === j.uid}
                    triggerBadge={
                      activeTriggerBadge?.uid === j.uid
                        ? { label: activeTriggerBadge.label, kind: activeTriggerBadge.kind }
                        : null
                    }
                    disabled={crimsonDisabledUid === j.uid}
                    draggable={!isScoring && run.jokers.length > 1}
                    onDragStart={() => {
                      dragJokerIdxRef.current = jIdx;
                    }}
                    onDragOver={(e) => {
                      if (dragJokerIdxRef.current !== null) e.preventDefault();
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragJokerIdxRef.current !== null) {
                        handleReorderJoker(dragJokerIdxRef.current, jIdx);
                        dragJokerIdxRef.current = null;
                      }
                    }}
                    onDragEnd={() => {
                      dragJokerIdxRef.current = null;
                    }}
                  />
                ))}
              </div>
            </div>
            <div className="flex items-center justify-start px-2 mt-1">
              <span className="text-xs font-mono-num font-bold text-white/85 balatro-text-shadow">
                {run.jokers.length}/{maxJokers}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-end shrink-0">
            <div className="bg-black/28 rounded-2xl px-3 py-2 min-h-[136px] min-w-[186px] flex items-center justify-center">
              <div className={`flex items-center ${run.consumables.length > 3 ? '-space-x-5' : 'gap-2'}`}>
                {run.consumables.map((c) => (
                  <ConsumableCardView
                    key={c.uid}
                    item={c}
                    lang={lang}
                    selected={selectedConsumableUid === c.uid}
                    onSelect={() =>
                      !isScoring &&
                      setSelectedConsumableUid((prev) => (prev === c.uid ? null : c.uid))
                    }
                    onUse={() => handleUseConsumable(c.uid)}
                    onSell={() => handleSellConsumable(c.uid)}
                    sellValue={getConsumableSellValue(c)}
                    isScoringTrigger={activeTriggerUid === c.uid}
                    triggerBadge={
                      activeTriggerBadge?.uid === c.uid
                        ? { label: activeTriggerBadge.label, kind: activeTriggerBadge.kind }
                        : null
                    }
                  />
                ))}
              </div>
            </div>
            <div className="w-full flex items-center justify-end px-2 mt-1">
              <span className="text-xs font-mono-num font-bold text-white/85 balatro-text-shadow">
                {run.consumables.length}/{run.maxConsumables + negConsumables}
              </span>
            </div>
          </div>
        </div>

        {/* CENTER WORKSPACE */}
        {!run.openPack && run.screen === 'BLIND_SELECT' && (
          <div className="flex-1 flex items-center justify-center py-2">
            <div className="w-full max-w-4xl bg-[#222a33]/85 border-4 border-[#3a4754] rounded-2xl p-3.5 balatro-shadow grid grid-cols-3 gap-3.5 items-stretch">
              {([0, 1, 2] as const).map((idx) => {
                const isCurrent = run.blindIndex === idx;
                const isSkipped = (run.skippedBlindsThisAnte ?? []).includes(idx);
                const isDefeated = run.blindIndex > idx && !isSkipped;
                const target = getBlindTargetScore(run, idx);
                const boss = idx === 2 ? BOSS_BLIND_MAP[run.bossBlindId] : null;
                const tag =
                  idx === 0
                    ? SKIP_TAG_MAP[run.smallBlindTagId]
                    : idx === 1
                      ? SKIP_TAG_MAP[run.bigBlindTagId]
                      : null;

                const headerColor =
                  idx === 0 ? '#3a55b4' : idx === 1 ? '#e08e16' : boss?.color ?? '#b91c1c';
                const title =
                  idx === 0
                    ? t.smallBlind
                    : idx === 1
                      ? t.bigBlind
                      : boss
                        ? lang === 'tr'
                          ? boss.nameTr
                          : boss.name
                        : t.bossBlind;

                return (
                  <div
                    key={idx}
                    className={`rounded-2xl border-4 p-3 flex flex-col justify-between gap-2.5 transition-all ${
                      isCurrent
                        ? 'bg-[#2c353d] border-[#f59e0b] balatro-shadow'
                        : 'bg-[#181f26]/90 border-[#2b3540] opacity-70'
                    }`}
                  >
                    <div>
                      {isCurrent ? (
                        <button
                          type="button"
                          onClick={handleSelectBlind}
                          className="w-full mb-2.5 py-2 rounded-xl bg-[#f59e0b] text-white balatro-text-shadow font-display font-bold text-base uppercase tracking-wide balatro-btn shadow-[0_4px_0_#995c00] cursor-pointer"
                        >
                          {t.select}
                        </button>
                      ) : (
                        <div className="w-full mb-2.5 py-1.5 rounded-xl bg-[#11161c] text-center font-display font-bold text-xs uppercase text-slate-400">
                          {isSkipped
                            ? lang === 'tr'
                              ? 'Atlandı'
                              : 'Skipped'
                            : isDefeated
                              ? lang === 'tr'
                                ? 'Yenildi'
                                : 'Defeated'
                              : lang === 'tr'
                                ? 'Sıradaki'
                                : 'Upcoming'}
                        </div>
                      )}

                      <div
                        className="rounded-xl py-1.5 px-3 flex items-center justify-center font-display font-bold text-lg text-white balatro-shadow balatro-text-shadow"
                        style={{ backgroundColor: headerColor }}
                      >
                        <span className="truncate">{title}</span>
                      </div>

                      <div className="mt-2.5 flex justify-center">
                        <BlindChipSprite
                          blindIndex={idx}
                          bossBlindId={run.bossBlindId}
                          className={`w-14 h-14 object-contain shrink-0 drop-shadow-[0_4px_6px_rgba(0,0,0,0.7)] ${
                            isCurrent ? 'animate-card-idle' : ''
                          }`}
                        />
                      </div>

                      <div className="mt-2.5 bg-[#11161c] rounded-xl p-2.5 text-center shadow-inner">
                        <div className="text-[11px] text-slate-300 font-display font-bold">
                          {t.scoreAtLeast}
                        </div>
                        <div className="font-mono-num font-extrabold text-2xl text-[#fe5f55] mt-0.5 balatro-text-shadow">
                          {formatBalatroNumber(target)}
                        </div>
                        <div className="text-xs font-mono-num text-[#f5c542] mt-1">
                          {t.reward}:{' '}
                          {idx === 0 && run.stakeId === 'red'
                            ? '$0'
                            : idx === 0
                              ? '$$$'
                              : idx === 1
                                ? '$$$$'
                                : '$$$$$'}
                        </div>
                      </div>

                      {boss && (
                        <p className="mt-2 text-xs text-center text-amber-100 font-medium bg-black/30 rounded-lg p-2">
                          {lang === 'tr' ? boss.descriptionTr : boss.description}
                        </p>
                      )}
                    </div>

                    {/* Bottom Skip Blind + Tag Strip */}
                    <div className="flex flex-col gap-2">
                      {tag && (
                        <div className="flex items-stretch gap-2">
                          {isCurrent ? (
                            <button
                              type="button"
                              onClick={handleSkipBlind}
                              className="px-3 py-2 rounded-xl bg-[#fe5f55] text-white font-display font-bold text-xs uppercase balatro-btn shadow-[0_4px_0_#a32821] cursor-pointer shrink-0 leading-tight"
                            >
                              {lang === 'tr' ? 'Körü\nAtla' : 'Skip Blind'}
                            </button>
                          ) : null}
                          <div className="flex-1 bg-[#11161c] rounded-xl p-2 flex items-center gap-2 min-w-0 group/tag relative">
                            <SkipTagSprite tagId={tag.id} className="w-8 h-8 object-contain shrink-0" />
                            <div className="min-w-0 flex-1">
                              <div className="font-display font-bold text-xs text-amber-300 truncate">
                                {lang === 'tr' ? tag.nameTr : tag.name}
                              </div>
                              <p className="text-[10px] text-slate-300 leading-tight line-clamp-2">
                                {lang === 'tr' ? tag.descriptionTr : tag.description}
                              </p>
                            </div>
                          </div>
                        </div>
                      )}

                      {idx === 2 &&
                        (run.vouchers.includes('directors_cut') || run.vouchers.includes('retcon')) &&
                        (!run.bossRerolledThisAnte || run.vouchers.includes('retcon')) && (
                          <button
                            type="button"
                            onClick={handleRerollBoss}
                            disabled={run.money - 10 < minMoney}
                            className="w-full py-2 rounded-xl bg-[#fe5f55] disabled:bg-slate-700 text-white font-display font-bold text-xs uppercase balatro-btn shadow-[0_4px_0_#a32821] cursor-pointer"
                          >
                            {t.rerollBoss}
                          </button>
                        )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {!run.openPack && run.screen === 'PLAYING' && (
          <>
            <div className="flex-1 flex items-center justify-center relative">
              {scoreSlam !== null && (
                <div className="absolute z-40 pointer-events-none font-display font-extrabold text-4xl sm:text-5xl text-[#f5c542] drop-shadow-[0_6px_0_rgba(0,0,0,0.75)] animate-score-slam">
                  +{formatBalatroNumber(scoreSlam)}
                </div>
              )}

              {scoringPlayedCards.length > 0 ? (
                <div className="flex items-center justify-center gap-3 py-4">
                  {scoringPlayedCards.map((c) => (
                    <PlayingCardView
                      key={c.id}
                      card={c}
                      highContrast={settings.highContrastSuits}
                      deckBackImage={DECK_MAP[run.deckId]?.image}
                      dimmed={scoringCardIdSet.size > 0 && !scoringCardIdSet.has(c.id)}
                      isScoringTrigger={activeTriggerUid === c.id}
                      triggerBadge={
                        activeTriggerBadge?.uid === c.id
                          ? { label: activeTriggerBadge.label, kind: activeTriggerBadge.kind }
                          : null
                      }
                      lang={lang}
                    />
                  ))}
                </div>
              ) : (
                isBossEffectActive(run) && run.bossBlindId === 'verdant_leaf' && (
                  <div className="px-3.5 py-1.5 rounded-xl bg-[#14532d]/90 border-2 border-[#4ade80] text-xs font-display font-bold text-[#bbf7d0] balatro-shadow pointer-events-none">
                    {t.verdantHint}
                  </div>
                )
              )}

              {/* Active queued Skip Tags cleanly aligned on right edge above Deck */}
              {run.activeTags.length > 0 && (
                <div className="absolute right-1 bottom-2 flex flex-col items-end gap-1.5 pointer-events-none z-20">
                  {run.activeTags.map((id, tidx) => {
                    const tagDef = SKIP_TAG_MAP[id];
                    if (!tagDef) return null;
                    return (
                      <div
                        key={`${id}_${tidx}`}
                        className="flex items-center gap-1.5 bg-[#1b2229]/90 border border-[#3f4d5b] rounded-lg px-2 py-1 balatro-shadow"
                      >
                        <SkipTagSprite tagId={id} className="w-5 h-5 object-contain" />
                        <span className="font-display font-bold text-[11px] text-amber-200">
                          {lang === 'tr' ? tagDef.nameTr : tagDef.name}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex items-end justify-between gap-4">
              <div className="flex-1 flex flex-col items-center gap-3">
                {(() => {
                  const visibleHand = isScoring
                    ? run.hand.filter((c) => !playedIdSet.has(c.id))
                    : run.hand;
                  const n = visibleHand.length;
                  const mid = (n - 1) / 2;
                  const spacingClass =
                    n >= 15
                      ? '-space-x-9'
                      : n >= 12
                        ? '-space-x-6'
                        : n >= 9
                          ? '-space-x-3'
                          : 'gap-1 sm:gap-1.5';
                  return (
                    <>
                      <div className={`flex items-center justify-center ${spacingClass} px-2 pt-4 pb-1 min-h-[136px]`}>
                        {visibleHand.map((card, i) => {
                          const norm = i - mid;
                          const fanAngle = n > 1 ? Number((norm * Math.min(2.0, 10 / n)).toFixed(2)) : 0;
                          const fanOffsetY = Math.round(norm * norm * (n > 9 ? 0.55 : n > 7 ? 0.95 : 1.4));
                          return (
                            <PlayingCardView
                              key={card.id}
                              card={card}
                              selected={selectedCardIds.includes(card.id)}
                              lockedSelected={ceruleanLockedId === card.id}
                              onClick={() => toggleCardSelection(card.id)}
                              highContrast={settings.highContrastSuits}
                              deckBackImage={DECK_MAP[run.deckId]?.image}
                              isScoringTrigger={activeTriggerUid === card.id || secondaryTriggerUid === card.id}
                              triggerBadge={
                                activeTriggerBadge?.uid === card.id
                                  ? { label: activeTriggerBadge.label, kind: activeTriggerBadge.kind }
                                  : null
                              }
                              fanAngle={fanAngle}
                              fanOffsetY={fanOffsetY}
                              lang={lang}
                              draggable={!isScoring && visibleHand.length > 1}
                              onDragStart={() => {
                                dragHandIdxRef.current = i;
                              }}
                              onDragOver={(e) => {
                                if (dragHandIdxRef.current !== null) e.preventDefault();
                              }}
                              onDrop={(e) => {
                                e.preventDefault();
                                if (dragHandIdxRef.current !== null) {
                                  handleReorderHandCard(dragHandIdxRef.current, i);
                                  dragHandIdxRef.current = null;
                                }
                              }}
                              onDragEnd={() => {
                                dragHandIdxRef.current = null;
                              }}
                            />
                          );
                        })}
                      </div>
                      <div className="text-xs font-mono-num font-bold text-white/85 balatro-text-shadow -mt-1">
                        {run.hand.length}/{getEffectiveHandSize(run)}
                      </div>
                    </>
                  );
                })()}

                <div className="flex items-center justify-center gap-3 flex-wrap">
                  <button
                    type="button"
                    onClick={handlePlayHand}
                    disabled={isScoring || selectedHandCards.length === 0 || run.handsLeft <= 0}
                    className="px-7 py-3 rounded-xl bg-[#009dff] disabled:bg-[#333f4b] disabled:text-slate-400 text-white font-display font-bold text-base uppercase tracking-wide balatro-btn shadow-[0_4px_0_#005b99] cursor-pointer"
                  >
                    {t.playHand}
                  </button>

                  <div className="balatro-panel rounded-xl p-1 flex items-center gap-1">
                    <span className="text-[11px] font-display font-bold text-slate-200 px-2">
                      {t.sortHand}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSort('rank')}
                      className={`px-3 py-1.5 rounded-lg font-display font-bold text-xs cursor-pointer ${
                        run.sortMode === 'rank' ? 'bg-[#f59e0b] text-white balatro-text-shadow' : 'bg-[#1b2229] text-slate-300'
                      }`}
                    >
                      {t.rank}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSort('suit')}
                      className={`px-3 py-1.5 rounded-lg font-display font-bold text-xs cursor-pointer ${
                        run.sortMode === 'suit' ? 'bg-[#f59e0b] text-white balatro-text-shadow' : 'bg-[#1b2229] text-slate-300'
                      }`}
                    >
                      {t.suit}
                    </button>
                  </div>

                  {selectedCardIds.length > (ceruleanLockedId ? 1 : 0) && (
                    <button
                      type="button"
                      onClick={deselectHandCards}
                      disabled={isScoring}
                      className="px-3.5 py-2.5 rounded-xl bg-[#34404d] hover:bg-[#435262] text-slate-100 font-display font-bold text-xs uppercase balatro-btn cursor-pointer"
                    >
                      {t.deselect}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleDiscard}
                    disabled={isScoring || selectedHandCards.length === 0 || run.discardsLeft <= 0}
                    className="px-7 py-3 rounded-xl bg-[#fe5f55] disabled:bg-[#333f4b] disabled:text-slate-400 text-white font-display font-bold text-base uppercase tracking-wide balatro-btn shadow-[0_4px_0_#a32821] cursor-pointer"
                  >
                    {t.discard}
                  </button>
                </div>
              </div>

              {/* 3D Layered Deck Pile with Card Counter Below */}
              <div className="flex flex-col items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    audio.buttonClick();
                    setShowDeckModal(true);
                  }}
                  className="relative w-[86px] h-[115px] cursor-pointer group"
                  title={t.deckPreview}
                >
                  <div className="absolute inset-0 translate-x-1.5 translate-y-1.5 rounded-lg bg-[#e2e8f0] border border-slate-500/70 opacity-75" />
                  <div className="absolute inset-0 translate-x-0.5 translate-y-0.5 rounded-lg bg-[#f1f5f9] border border-slate-400/80 opacity-90" />
                  <div className="relative w-full h-full rounded-lg overflow-hidden drop-shadow-[0_6px_0_rgba(0,0,0,0.45)] group-hover:-translate-y-1 transition-transform">
                    <DeckSprite deckId={run.deckId} className="w-full h-full object-contain pixelated" />
                  </div>
                </button>
                <span className="font-mono-num font-bold text-xs text-white/90 balatro-text-shadow">
                  {run.drawPile.length}/{run.fullDeck.length}
                </span>
              </div>
            </div>
          </>
        )}

        {!run.openPack && run.screen === 'CASH_OUT' && run.cashOut && (
          <div className="flex-1 flex items-center justify-center">
            <div className="w-full max-w-md balatro-panel !border-[#f59e0b] rounded-2xl p-5 flex flex-col gap-3.5">
              <button
                type="button"
                onClick={handleCashOut}
                className="w-full py-3.5 rounded-xl bg-[#f59e0b] text-white balatro-text-shadow font-display font-bold text-2xl uppercase tracking-wide balatro-btn shadow-[0_5px_0_#995c00] cursor-pointer"
              >
                {t.cashOut}: ${run.cashOut.total}
              </button>

              <div className="balatro-well rounded-xl p-4 flex flex-col gap-2.5 text-sm">
                <div className="flex justify-between items-center pb-2 border-b border-dashed border-slate-600/70">
                  <div className="flex items-center gap-2">
                    <BlindChipSprite
                      blindIndex={run.blindIndex}
                      bossBlindId={run.bossBlindId}
                      className="w-8 h-8 object-contain"
                    />
                    <span className="font-display font-bold text-base text-white">
                      {run.blindIndex === 0
                        ? t.smallBlind
                        : run.blindIndex === 1
                          ? t.bigBlind
                          : BOSS_BLIND_MAP[run.bossBlindId]?.[lang === 'tr' ? 'nameTr' : 'name'] ?? t.bossBlind}
                    </span>
                  </div>
                  <span className="font-mono-num font-bold text-[#f5c542] flex items-center gap-2">
                    <span className="text-xs tracking-tighter opacity-90">
                      {'$'.repeat(Math.min(8, Math.max(0, run.cashOut.blindReward)))}
                    </span>
                    <span>${run.cashOut.blindReward}</span>
                  </span>
                </div>

                {run.cashOut.handsReward > 0 && (
                  <div className="flex justify-between items-center border-b border-dashed border-slate-700/60 pb-1.5">
                    <span className="text-slate-200 flex items-center gap-2">
                      <span className="px-1.5 py-0.5 rounded bg-[#009dff] text-white font-mono-num font-bold text-xs">
                        {run.handsLeft}
                      </span>
                      {t.remainingHands}
                    </span>
                    <span className="font-mono-num font-bold text-[#f5c542]">
                      {'$'.repeat(Math.min(8, Math.max(0, run.cashOut.handsReward)))}
                    </span>
                  </div>
                )}

                {run.cashOut.discardsReward > 0 && (
                  <div className="flex justify-between items-center border-b border-dashed border-slate-700/60 pb-1.5">
                    <span className="text-slate-200 flex items-center gap-2">
                      <span className="px-1.5 py-0.5 rounded bg-[#fe5f55] text-white font-mono-num font-bold text-xs">
                        {run.discardsLeft}
                      </span>
                      {t.remainingDiscards}
                    </span>
                    <span className="font-mono-num font-bold text-[#f5c542]">
                      {'$'.repeat(Math.min(8, Math.max(0, run.cashOut.discardsReward)))}
                    </span>
                  </div>
                )}

                {run.cashOut.interestReward > 0 && (
                  <div className="flex justify-between items-center border-b border-dashed border-slate-700/60 pb-1.5">
                    <span className="text-slate-200">{t.interest}</span>
                    <span className="font-mono-num font-bold text-[#f5c542]">
                      {'$'.repeat(Math.min(8, Math.max(0, run.cashOut.interestReward)))}
                    </span>
                  </div>
                )}

                {run.cashOut.jokerRewards.map((jr, i) => (
                  <div key={i} className="flex justify-between items-center border-b border-dashed border-slate-700/60 pb-1.5">
                    <span className="text-slate-200">{jr.name}</span>
                    <span className="font-mono-num font-bold text-[#f5c542]">${jr.amount}</span>
                  </div>
                ))}

                {run.cashOut.tagRewards.map((tr, i) => (
                  <div key={i} className="flex justify-between items-center border-b border-dashed border-slate-700/60 pb-1.5">
                    <span className="text-slate-200">{tr.name}</span>
                    <span className="font-mono-num font-bold text-[#f5c542]">${tr.amount}</span>
                  </div>
                ))}

                {(run.cashOut.rentalFees ?? 0) > 0 && (
                  <div className="flex justify-between items-center">
                    <span className="text-rose-300 font-semibold">{t.rentalFees}</span>
                    <span className="font-mono-num font-bold text-[#fe5f55]">-${run.cashOut.rentalFees}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {!run.openPack && run.screen === 'SHOP' && (
          <div className="flex-1 flex items-center justify-center py-2">
            <div className="w-full max-w-4xl balatro-panel !border-[#fe5f55]/80 rounded-2xl p-4 flex flex-col gap-3.5">
              <div className="flex flex-col md:flex-row items-stretch gap-3.5">
                <div className="w-full md:w-44 flex flex-col gap-2.5 justify-center">
                  <button
                    type="button"
                    onClick={handleNextRoundFromShop}
                    className="py-4 rounded-xl bg-[#fe5f55] text-white font-display font-bold text-lg uppercase tracking-wide balatro-btn shadow-[0_5px_0_#a32821] cursor-pointer leading-tight"
                  >
                    {t.nextRound}
                  </button>
                  <button
                    type="button"
                    onClick={handleRerollShop}
                    disabled={run.freeRerollsLeft === 0 && run.money - run.rerollCost < minMoney}
                    className="py-3 rounded-xl bg-[#22c55e] disabled:bg-[#333f4b] disabled:text-slate-400 text-[#052e16] font-display font-bold text-base uppercase balatro-btn shadow-[0_5px_0_#15803d] cursor-pointer"
                  >
                    {t.reroll}{' '}
                    {run.freeRerollsLeft > 0 ? t.free : `$${run.rerollCost}`}
                  </button>
                </div>

                <div className="flex-1 balatro-well rounded-2xl p-3.5 flex items-center justify-around gap-3 flex-wrap min-h-[196px]">
                  {run.shopItems.map((item) => {
                    if (item.sold) {
                      return <div key={item.uid} className="w-[88px] h-[118px]" />;
                    }
                    const canAfford = run.money - item.cost >= minMoney;
                    return (
                      <div key={item.uid} className="flex flex-col items-center gap-1.5">
                        <div className="px-2.5 py-0.5 rounded-md bg-[#11161c] border-2 border-[#f5c542] font-mono-num font-bold text-xs text-[#f5c542] balatro-shadow">
                          {item.cost === 0 ? t.free : `$${item.cost}`}
                        </div>

                        {item.type === 'joker' && item.joker && (
                          <JokerCardView joker={item.joker} lang={lang} runState={run} />
                        )}
                        {item.type === 'consumable' && item.consumable && (
                          <ConsumableCardView item={item.consumable} lang={lang} />
                        )}
                        {item.type === 'playing_card' && item.playingCard && (
                          <PlayingCardView
                            card={item.playingCard}
                            highContrast={settings.highContrastSuits}
                            lang={lang}
                          />
                        )}

                        <div className="flex items-center gap-1 mt-0.5">
                          <button
                            type="button"
                            onClick={() => handleBuyShopItem(item, false)}
                            disabled={!canAfford}
                            className={`px-3.5 py-1 rounded-lg font-display font-bold text-xs uppercase balatro-btn cursor-pointer ${
                              canAfford
                                ? 'bg-[#f59e0b] text-black'
                                : 'bg-slate-700 text-slate-400 cursor-not-allowed'
                            }`}
                          >
                            {t.buy}
                          </button>

                          {item.type === 'consumable' &&
                            item.consumable &&
                            (CONSUMABLE_MAP[item.consumable.defId]?.targetMin ?? 0) === 0 && (
                              <button
                                type="button"
                                onClick={() => handleBuyShopItem(item, true)}
                                disabled={!canAfford}
                                className={`px-2 py-1 rounded-lg font-display font-bold text-[11px] uppercase balatro-btn cursor-pointer ${
                                  canAfford
                                    ? 'bg-[#fe5f55] text-white'
                                    : 'bg-slate-700 text-slate-400 cursor-not-allowed'
                                }`}
                              >
                                {t.use}
                              </button>
                            )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="balatro-well rounded-2xl p-3.5 flex items-center justify-center gap-4 min-h-[168px] relative overflow-hidden">
                  <div className="hidden sm:flex items-center justify-center px-2 py-6 rounded-xl bg-[#222b35] border border-amber-400/35 text-[11px] font-display font-bold uppercase tracking-widest text-amber-300 [writing-mode:vertical-rl] rotate-180 select-none">
                    {t.vouchers}
                  </div>
                  <div className="flex flex-col items-center justify-center flex-1">
                    {run.shopVoucherId ? (
                      (() => {
                        const vBase = VOUCHER_MAP[run.shopVoucherId]?.cost ?? 10;
                        const discount = getShopDiscountFactor(run.vouchers);
                        const vCost = discount < 1 ? Math.max(1, Math.floor(vBase * discount)) : vBase;
                        return (
                          <VoucherCardView
                            voucherId={run.shopVoucherId}
                            lang={lang}
                            cost={vCost}
                            onBuy={handleBuyVoucher}
                            canAfford={run.money - vCost >= minMoney}
                          />
                        );
                      })()
                    ) : (
                      <span className="text-xs text-slate-500 font-display font-bold">
                        {lang === 'tr' ? 'TÜKENDİ' : 'REDEEMED'}
                      </span>
                    )}
                  </div>
                </div>

                <div className="balatro-well rounded-2xl p-3.5 flex items-center justify-center gap-5 min-h-[168px]">
                  {run.shopPacks.map((pack) => (
                    <BoosterPackView
                      key={pack.uid}
                      pack={pack}
                      lang={lang}
                      onBuy={() => handleBuyPack(pack)}
                      canAfford={run.money - pack.cost >= minMoney}
                    />
                  ))}
                  {run.shopPacks.length === 0 && (
                    <span className="text-xs text-slate-500 font-display font-bold">
                      {lang === 'tr' ? 'PAKET YOK' : 'EMPTY'}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {run.openPack && (
          <div className="flex-1 flex flex-col items-center justify-center p-4 gap-4 relative z-20">
            <div className="text-center">
              <h2 className="font-display font-bold text-3xl text-white drop-shadow">
                {run.openPack.pack.size === 'Normal' ? '' : run.openPack.pack.size + ' '}
                {run.openPack.pack.kind} Pack
              </h2>
              <p className="text-sm text-amber-300 font-display font-bold mt-1">
                {t.chooseUpTo}: {run.openPack.picksRemaining}
              </p>
            </div>

            <div className="bg-[#1a222b]/95 border-4 border-[#3a4654] rounded-2xl p-5 flex items-center justify-center gap-4 flex-wrap balatro-shadow">
              {run.openPack.options.map((opt) => {
                if (opt.taken) {
                  return (
                    <div
                      key={opt.uid}
                      className="w-[88px] h-[118px] rounded-lg border-2 border-dashed border-slate-600 opacity-30"
                    />
                  );
                }
                return (
                  <div key={opt.uid} className="flex flex-col items-center gap-2">
                    {opt.type === 'joker' && opt.joker && (
                      <JokerCardView joker={opt.joker} lang={lang} runState={run} />
                    )}
                    {opt.type === 'consumable' && opt.consumable && (
                      <ConsumableCardView item={opt.consumable} lang={lang} />
                    )}
                    {opt.type === 'playing_card' && opt.playingCard && (
                      <PlayingCardView
                        card={opt.playingCard}
                        highContrast={settings.highContrastSuits}
                        lang={lang}
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => handlePickPackOption(opt.uid)}
                      className="px-4 py-1.5 rounded-lg bg-[#009dff] text-white font-display font-bold text-xs uppercase balatro-btn cursor-pointer"
                    >
                      {opt.type === 'consumable' ? t.use : t.select}
                    </button>
                  </div>
                );
              })}
            </div>

            {(run.openPack.pack.kind === 'Arcana' || run.openPack.pack.kind === 'Spectral') &&
              run.hand.length > 0 && (
                <div className="flex flex-col items-center gap-2">
                  <span className="text-xs font-display font-bold text-slate-300 uppercase">
                    {t.selectTargetCards}
                  </span>
                  <div className="flex items-center justify-center gap-1.5 flex-wrap">
                    {run.hand.map((c) => (
                      <PlayingCardView
                        key={c.id}
                        card={c}
                        selected={selectedCardIds.includes(c.id)}
                        onClick={() => toggleCardSelection(c.id)}
                        highContrast={settings.highContrastSuits}
                        lang={lang}
                      />
                    ))}
                  </div>
                </div>
              )}

            <button
              type="button"
              onClick={handleSkipPack}
              className="px-8 py-2.5 rounded-xl bg-[#fe5f55] text-white font-display font-bold text-base uppercase balatro-btn cursor-pointer"
            >
              {t.skipPack}
            </button>
          </div>
        )}
      </main>

      {showRunInfo && (
        <RunInfoModal state={run} lang={lang} onClose={() => setShowRunInfo(false)} />
      )}

      {showDeckModal && (
        <DeckInspectorModal
          state={run}
          lang={lang}
          highContrast={settings.highContrastSuits}
          onClose={() => setShowDeckModal(false)}
        />
      )}

      {showOptions && (
        <OptionsModal
          settings={settings}
          onUpdate={setSettings}
          onMainMenu={() => {
            setShowOptions(false);
            setRun(null);
          }}
          onClose={() => setShowOptions(false)}
        />
      )}

      {showNewRun && (
        <NewRunModal
          lang={lang}
          onStart={handleStartNewRun}
          onClose={() => setShowNewRun(false)}
        />
      )}

      {(run.screen === 'GAME_OVER' || run.screen === 'VICTORY') && (
        <EndScreenModal
          state={run}
          lang={lang}
          isVictory={run.screen === 'VICTORY'}
          onContinueEndless={
            run.screen === 'VICTORY'
              ? () => setRun(enterShop({ ...run, endlessMode: true }))
              : undefined
          }
          onNewRun={() => setShowNewRun(true)}
          onMainMenu={() => setRun(null)}
        />
      )}
    </div>
  );
}
