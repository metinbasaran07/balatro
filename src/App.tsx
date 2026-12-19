import type { User } from 'firebase/auth';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BoosterPackView,
  ConsumableCardView,
  ConsumableSpriteImage,
  JokerCardView,
  VoucherCardView,
} from './components/JokerCard';
import { LeftSidebar, PokerChipGlyph } from './components/LeftSidebar';
import {
  CollectionModal,
  DeckInspectorModal,
  EndScreenModal,
  NewRunModal,
  OptionsModal,
  RunInfoModal,
} from './components/Modals';
import { PlayingCardView } from './components/PlayingCard';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { SwirlBackground } from './components/SwirlBackground';
import { BlindChipSprite, DeckSprite, SkipTagSprite } from './components/WikiSprite';
import { CONSUMABLE_MAP, PLANET_DEFS, SPECTRAL_DEFS, TAROT_DEFS } from './data/consumables';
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
  getEffectiveMaxConsumables,
  getEffectiveMaxJokers,
  getJokerSellValue,
  getMinMoney,
  getShopDiscountFactor,
  isBossEffectActive,
  pickBossForAnte,
  pickRandomJokerDef,
  pickUniqueConsumableDef,
  sortCards,
  startBlind,
} from './engine/gameLogic';
import { POKER_HAND_NAMES_TR, UI_TEXT } from './engine/i18n';
import { POKER_HAND_ORDER, evaluatePokerHand, getHandStats, isFaceCard } from './engine/poker';
import {
  PlayerProgress,
  ProgressEventPayload,
  applyProgressEvent,
  createDefaultProgress,
  loadProgress,
  saveProgress,
} from './engine/progression';
import { calculateHandScore, resolveEffectiveJokerDefId } from './engine/scoring';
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
import {
  formatGoogleSignInError,
  loadCloudProgress,
  mergePlayerProgress,
  saveCloudProgress,
  signInWithGoogle,
  signOutUser,
  subscribeAuth,
} from './firebase';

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
  const [progress, setProgress] = useState<PlayerProgress>(loadProgress);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [triggerStepNonce, setTriggerStepNonce] = useState(0);
  const [packBurst, setPackBurst] = useState<{ uid: string; pack: BoosterPack } | null>(null);
  const [consumableFx, setConsumableFx] = useState<{
    uid: string;
    defId: string;
    statusText?: string;
    isNope?: boolean;
  } | null>(null);
  const [handLevelUpNotice, setHandLevelUpNotice] = useState<{ handName: string; level: number } | null>(null);
  const [modifiedCardIds, setModifiedCardIds] = useState<Set<string>>(new Set());
  const [isPackClosing, setIsPackClosing] = useState(false);
  const [isLossSettling, setIsLossSettling] = useState(false);

  const toastTimerRef = useRef<number | null>(null);
  const scoringAbortRef = useRef(false);
  const dragJokerIdxRef = useRef<number | null>(null);
  const dragHandIdxRef = useRef<number | null>(null);
  const progressRef = useRef<PlayerProgress>(progress);
  const cloudUserRef = useRef<User | null>(cloudUser);
  const cloudSaveTimerRef = useRef<number | null>(null);
  const packBurstTimerRef = useRef<number | null>(null);
  const packCloseTimerRef = useRef<number | null>(null);
  const gameOverTimerRef = useRef<number | null>(null);
  const consumableFxTimerRef = useRef<number | null>(null);
  const handLevelTimerRef = useRef<number | null>(null);
  const modifiedCardsTimerRef = useRef<number | null>(null);

  const lang = settings.language;
  const langRef = useRef(lang);
  langRef.current = lang;
  cloudUserRef.current = cloudUser;
  const t = UI_TEXT[lang];

  const triggerShake = useCallback(() => {
    setScreenShake(true);
    window.setTimeout(() => setScreenShake(false), 240);
  }, []);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const scheduleCloudSave = useCallback((nextProgress: PlayerProgress) => {
    if (cloudSaveTimerRef.current) window.clearTimeout(cloudSaveTimerRef.current);
    cloudSaveTimerRef.current = window.setTimeout(() => {
      const user = cloudUserRef.current;
      if (user && user.emailVerified) {
        void saveCloudProgress(user.uid, nextProgress).catch(() => {
          // Error logged by handleFirestoreError inside firebase.ts
        });
      }
    }, 1200);
  }, []);

  useEffect(() => {
    const unsub = subscribeAuth((user) => {
      setCloudUser(user);
      cloudUserRef.current = user;
      if (!user || !user.emailVerified) return;
      setCloudBusy(true);
      void loadCloudProgress(user.uid)
        .then((cloudProg) => {
          const merged = cloudProg
            ? mergePlayerProgress(progressRef.current, cloudProg)
            : progressRef.current;
          saveProgress(merged);
          progressRef.current = merged;
          setProgress(merged);
          return saveCloudProgress(user.uid, merged);
        })
        .catch(() => {
          notify(langRef.current === 'tr' ? 'Bulut senkronizasyonu başarısız' : 'Cloud sync failed');
        })
        .finally(() => {
          setCloudBusy(false);
        });
    });
    return () => unsub();
  }, [notify]);

  const handleSignInGoogle = useCallback(async () => {
    audio.buttonClick();
    setCloudBusy(true);
    try {
      const user = await signInWithGoogle();
      notify(
        langRef.current === 'tr'
          ? `Bulut kaydı bağlandı: ${user.displayName || user.email || 'Google'}`
          : `Cloud save linked: ${user.displayName || user.email || 'Google'}`
      );
    } catch (err) {
      notify(formatGoogleSignInError(err, langRef.current));
    } finally {
      setCloudBusy(false);
    }
  }, [notify]);

  const handleSignOut = useCallback(async () => {
    audio.buttonClick();
    setCloudBusy(true);
    try {
      await signOutUser();
      notify(langRef.current === 'tr' ? 'Bulut hesabından çıkış yapıldı' : 'Signed out of cloud save');
    } finally {
      setCloudBusy(false);
    }
  }, [notify]);

  const triggerPackBurst = useCallback((pack: BoosterPack) => {
    audio.packTear();
    setPackBurst({ uid: nextUid('pburst'), pack });
    if (packBurstTimerRef.current) window.clearTimeout(packBurstTimerRef.current);
    packBurstTimerRef.current = window.setTimeout(() => setPackBurst(null), 650);
  }, []);

  const triggerConsumableFx = useCallback(
    (defId: string, prevState: RunState, nextState: RunState, message?: string) => {
      const isNope = message === 'Nope!';
      const leveled = POKER_HAND_ORDER.filter(
        (ht) => nextState.handLevels[ht].level > prevState.handLevels[ht].level
      );

      let statusText = message;
      if (isNope) {
        audio.nope();
        triggerShake();
        statusText = 'Nope!';
      } else if (leveled.length > 0) {
        audio.planetLevelUp();
        const l = langRef.current;
        const firstHand = leveled[0];
        const handName =
          leveled.length > 1
            ? l === 'tr'
              ? 'Tüm Eller'
              : 'All Hands'
            : l === 'tr'
              ? POKER_HAND_NAMES_TR[firstHand]
              : firstHand;
        const lvl = nextState.handLevels[firstHand].level;
        setHandLevelUpNotice({ handName, level: lvl });
        if (handLevelTimerRef.current) window.clearTimeout(handLevelTimerRef.current);
        handLevelTimerRef.current = window.setTimeout(() => setHandLevelUpNotice(null), 2200);
        statusText =
          leveled.length > 1
            ? l === 'tr'
              ? 'TÜM ELLER +1 LV!'
              : 'ALL HANDS +1 LV!'
            : `${handName} Lv.${lvl}`;
      } else {
        audio.tarotUse();
      }

      // Highlight cards in hand that were created or modified by this Tarot/Spectral
      const prevMap = new Map(prevState.hand.map((c) => [c.id, c]));
      const changedIds = new Set<string>();
      for (const c of nextState.hand) {
        const prev = prevMap.get(c.id);
        if (
          !prev ||
          prev.rank !== c.rank ||
          prev.suit !== c.suit ||
          prev.enhancement !== c.enhancement ||
          prev.edition !== c.edition ||
          prev.seal !== c.seal ||
          prev.bonusChips !== c.bonusChips
        ) {
          changedIds.add(c.id);
        }
      }
      if (changedIds.size > 0) {
        setModifiedCardIds(changedIds);
        if (modifiedCardsTimerRef.current) window.clearTimeout(modifiedCardsTimerRef.current);
        modifiedCardsTimerRef.current = window.setTimeout(() => setModifiedCardIds(new Set()), 1250);
      }

      setConsumableFx({ uid: nextUid('cfx'), defId, statusText, isNope });
      if (consumableFxTimerRef.current) window.clearTimeout(consumableFxTimerRef.current);
      consumableFxTimerRef.current = window.setTimeout(() => setConsumableFx(null), 920);
    },
    [triggerShake]
  );

  const recordProgress = useCallback(
    (ev: ProgressEventPayload) => {
      const { next, newlyUnlocked } = applyProgressEvent(progressRef.current, ev);
      progressRef.current = next;
      setProgress(next);
      scheduleCloudSave(next);
      if (newlyUnlocked.length > 0) {
        const first = newlyUnlocked[0];
        const name = lang === 'tr' ? first.nameTr : first.name;
        const extra = newlyUnlocked.length > 1 ? ` (+${newlyUnlocked.length - 1})` : '';
        notify(`${t.unlockedNew}: ${name}${extra}`);
      }
    },
    [lang, notify, scheduleCloudSave, t.unlockedNew]
  );

  const handleResetProgress = useCallback(() => {
    const fresh = createDefaultProgress();
    saveProgress(fresh);
    progressRef.current = fresh;
    setProgress(fresh);
    scheduleCloudSave(fresh);
    notify(lang === 'tr' ? 'İlerleme sıfırlandı' : 'Progress reset');
  }, [lang, notify, scheduleCloudSave]);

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
    if (run.screen === 'GAME_OVER' || isLossSettling) {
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
  }, [run, isLossSettling]);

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
    if (!isScoring && !isLossSettling && !selectedCardIds.includes(nextLocked)) {
      setSelectedCardIds((prev) =>
        prev.length >= 5 ? [nextLocked, ...prev.slice(0, 4)] : [nextLocked, ...prev]
      );
    }
  }, [run, ceruleanLockedId, isScoring, isLossSettling, selectedCardIds]);

  useEffect(() => {
    return () => {
      scoringAbortRef.current = true;
      if (packCloseTimerRef.current) window.clearTimeout(packCloseTimerRef.current);
      if (gameOverTimerRef.current) window.clearTimeout(gameOverTimerRef.current);
      audio.stopMusic();
    };
  }, []);

  const handleStartNewRun = (deckId: string, stakeId: string, seed: string) => {
    audio.buttonClick();
    scoringAbortRef.current = true;
    if (packCloseTimerRef.current) {
      window.clearTimeout(packCloseTimerRef.current);
      packCloseTimerRef.current = null;
    }
    if (gameOverTimerRef.current) {
      window.clearTimeout(gameOverTimerRef.current);
      gameOverTimerRef.current = null;
    }
    setIsPackClosing(false);
    setIsLossSettling(false);
    setIsScoring(false);
    setScoringPlayedCards([]);
    setScoringCardIdSet(new Set());
    setSelectedCardIds([]);
    setSelectedJokerUid(null);
    setSelectedConsumableUid(null);
    setCrimsonDisabledUid(null);
    const created = createNewRun(deckId, stakeId, seed);
    setRun(created);
    recordProgress({ state: created, effectiveHandSize: getEffectiveHandSize(created) });
    setShowNewRun(false);
  };

  const handleContinueSaved = () => {
    if (!savedRunPreview) return;
    audio.buttonClick();
    setRun(savedRunPreview);
    recordProgress({ state: savedRunPreview, continuedSavedRun: true });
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
    const activeJokers = run.jokers.filter((j) => !j.debuffed && j.uid !== crimsonDisabledUid);
    const ev = evaluatePokerHand(selectedHandCards, activeJokers);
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
      faceDown: selectedHandCards.some((c) => c.faceDown),
    };
  }, [run, selectedHandCards, crimsonDisabledUid]);

  const toggleCardSelection = (cardId: string) => {
    if (!run || isScoring || isPackClosing || isLossSettling || (run.screen !== 'PLAYING' && !run.openPack)) return;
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
    if (!run || isScoring || isLossSettling || run.screen !== 'PLAYING') return;
    const minKeep = ceruleanLockedId ? 1 : 0;
    if (selectedCardIds.length <= minKeep) return;
    audio.cardDeselect();
    setSelectedCardIds(ceruleanLockedId ? [ceruleanLockedId] : []);
  };

  const getDisallowedHandReason = (): string | null => {
    if (!run || selectedHandCards.length === 0) return null;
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
    setCrimsonDisabledUid(null);
    setCeruleanLockedId(null);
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
      maxJokersHeld: Math.max(stateAfterHand.maxJokersHeld ?? 0, updatedJokers.length),
      stats: {
        ...stateAfterHand.stats,
        unusedDiscards: (stateAfterHand.stats.unusedDiscards ?? 0) + stateAfterHand.discardsLeft,
        blindsDefeated: stateAfterHand.stats.blindsDefeated + 1,
      },
    };
    setRun(nextRun);

    const isBoss = stateAfterHand.blindIndex === 2;
    const interestCap = stateAfterHand.vouchers.includes('money_tree')
      ? 20
      : stateAfterHand.vouchers.includes('seed_money')
        ? 10
        : 5;
    recordProgress({
      state: nextRun,
      roundWonInOneHand: stateAfterHand.handsPlayedThisRound === 1,
      bossDefeatedInOneHandNoDiscards:
        isBoss && stateAfterHand.handsPlayedThisRound === 1 && stateAfterHand.discardsUsedThisRound === 0,
      bossDefeatedWithHighCard: isBoss && stateAfterHand.lastHandTypeThisRound === 'High Card',
      maxInterestReachedThisRound: breakdown.interestReward >= interestCap,
      effectiveHandSize: getEffectiveHandSize(nextRun),
    });
  };

  const handlePlayHand = async () => {
    if (!run || isScoring || isLossSettling || run.screen !== 'PLAYING' || run.handsLeft <= 0 || selectedHandCards.length === 0) return;
    const disallowedReason = getDisallowedHandReason();
    const isDisallowedHand = disallowedReason !== null;
    if (isDisallowedHand) {
      audio.nope();
      notify(`${lang === 'tr' ? 'Geçersiz El!' : 'Not Allowed!'} (${disallowedReason})`);
    }

    scoringAbortRef.current = false;
    setIsScoring(true);
    setSelectedJokerUid(null);
    setSelectedConsumableUid(null);

    const played = selectedHandCards.map((c) => ({ ...c, faceDown: false }));
    const playedSet = new Set(played.map((c) => c.id));
    const heldBeforeHook = run.hand.filter((c) => !playedSet.has(c.id));

    let disabledUid = crimsonDisabledUid;
    if (isBossEffectActive(run) && run.bossBlindId === 'crimson_heart' && run.jokers.length > 0) {
      const r = new SeededRNG(run.rngState + run.handsPlayedThisRound * 37);
      const candidates =
        run.jokers.length > 1 && crimsonDisabledUid
          ? run.jokers.filter((j) => j.uid !== crimsonDisabledUid)
          : run.jokers;
      disabledUid = r.pick(candidates.length > 0 ? candidates : run.jokers).uid;
      setCrimsonDisabledUid(disabledUid);
    }

    const preRng = new SeededRNG(run.rngState + 991);
    const bossActive = isBossEffectActive(run);

    // The Hook: discards 2 random held cards before scoring
    let heldAfterHook = heldBeforeHook;
    let hookDiscarded: PlayingCard[] = [];
    if (bossActive && run.bossBlindId === 'the_hook' && heldBeforeHook.length > 0) {
      const shuffledHeld = preRng.shuffle(heldBeforeHook);
      hookDiscarded = shuffledHeld.slice(0, 2);
      const hookDrop = new Set(hookDiscarded.map((c) => c.id));
      heldAfterHook = heldBeforeHook.filter((c) => !hookDrop.has(c.id));
    }

    const hasShowman = run.jokers.some((j) => !j.debuffed && j.uid !== disabledUid && j.defId === 'showman');
    const hasSmeared = run.jokers.some((j) => !j.debuffed && j.uid !== disabledUid && j.defId === 'smeared_joker');
    let hookMoneyDelta = 0;
    let hookHitRoadAdd = 0;
    const hookConsumables = [...run.consumables];
    let stateForScoring: RunState = run;

    if (hookDiscarded.length > 0) {
      const rebateCount = run.jokers.filter(
        (j, ji) => !j.debuffed && j.uid !== disabledUid && resolveEffectiveJokerDefId(run.jokers, ji, disabledUid) === 'mail_in_rebate'
      ).length;
      if (rebateCount > 0) {
        const matches = hookDiscarded.filter((c) => c.enhancement !== 'stone' && c.rank === run.mailInRank).length;
        hookMoneyDelta += matches * 5 * rebateCount;
      }

      if (run.jokers.some((j) => !j.debuffed && j.uid !== disabledUid && j.defId === 'hit_the_road')) {
        const jacks = hookDiscarded.filter((c) => c.enhancement !== 'stone' && c.rank === 11).length;
        hookHitRoadAdd = jacks * 0.5;
      }

      for (const hc of hookDiscarded) {
        if (
          hc.seal === 'purple' &&
          !hc.debuffed &&
          hookConsumables.length < getEffectiveMaxConsumables({ ...run, consumables: hookConsumables })
        ) {
          const tDef = pickUniqueConsumableDef(preRng, TAROT_DEFS, hookConsumables, hasShowman);
          hookConsumables.push({ uid: nextUid('tar'), defId: tDef.id, edition: 'base' });
        }
      }

      const hookUpdatedJokers: typeof run.jokers = [];
      for (const j of run.jokers) {
        if (j.debuffed || j.uid === disabledUid) {
          hookUpdatedJokers.push(j);
          continue;
        }
        if (j.defId === 'yorick') {
          let left = (j.stateValue2 ?? 23) - hookDiscarded.length;
          let xmult = j.stateValue;
          while (left <= 0) {
            xmult += 1;
            left += 23;
          }
          hookUpdatedJokers.push({ ...j, stateValue: xmult, stateValue2: left });
        } else if (j.defId === 'ramen') {
          const nextVal = Number((j.stateValue - hookDiscarded.length * 0.01).toFixed(2));
          if (nextVal <= 1 && !j.eternal) {
            notify('Ramen finished!');
            continue;
          }
          hookUpdatedJokers.push({ ...j, stateValue: Math.max(1, nextVal) });
        } else if (j.defId === 'castle') {
          const castleMatches = hookDiscarded.filter(
            (c) =>
              c.enhancement !== 'stone' &&
              ((!c.debuffed && c.enhancement === 'wild') ||
                c.suit === run.castleSuit ||
                (hasSmeared &&
                  (((c.suit === 'hearts' || c.suit === 'diamonds') &&
                    (run.castleSuit === 'hearts' || run.castleSuit === 'diamonds')) ||
                    ((c.suit === 'spades' || c.suit === 'clubs') &&
                      (run.castleSuit === 'spades' || run.castleSuit === 'clubs')))))
          ).length;
          hookUpdatedJokers.push({ ...j, stateValue: j.stateValue + castleMatches * 3 });
        } else {
          hookUpdatedJokers.push(j);
        }
      }

      stateForScoring = {
        ...run,
        money: run.money + hookMoneyDelta,
        hitTheRoadMult: Number((run.hitTheRoadMult + hookHitRoadAdd).toFixed(2)),
        jokers: hookUpdatedJokers,
        consumables: hookConsumables,
      };
    }

    const result = calculateHandScore(stateForScoring, played, heldAfterHook, disabledUid, {
      isDisallowedHand,
      hookTriggered: hookDiscarded.length > 0,
    });

    setScoringPlayedCards(played);
    setScoringCardIdSet(result.scoringCardIds);
    setSelectedCardIds([]);

    if (isDisallowedHand) {
      setAnimChips(0);
      setAnimMult(0);
    } else {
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
    }

    const stepDelay = Math.max(72, Math.floor(270 / settings.gameSpeed));

    for (let i = 0; i < result.steps.length; i++) {
      if (scoringAbortRef.current) return;
      const step = result.steps[i];
      setTriggerStepNonce((n) => n + 1);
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
    setActiveTriggerUid(null);
    setSecondaryTriggerUid(null);
    setActiveTriggerBadge(null);

    if (result.totalScore > 0) {
      await new Promise((res) => window.setTimeout(res, Math.max(45, Math.floor(stepDelay * 0.35))));
      if (scoringAbortRef.current) return;
      setScoreSlam(result.totalScore);
      audio.scoreSlam();
      triggerShake();
      await new Promise((res) => window.setTimeout(res, Math.max(120, Math.floor(stepDelay * 1.15))));
    } else {
      await new Promise((res) => window.setTimeout(res, Math.floor(stepDelay * 0.75)));
    }

    if (scoringAbortRef.current) return;
    setScoringPlayedCards([]);
    setScoringCardIdSet(new Set());
    setAnimChips(null);
    setAnimMult(null);
    setScoreSlam(null);
    setIsScoring(false);

    const rng = preRng;
    const removedSet = new Set([...result.shatteredCardIds, ...result.destroyedPlayedCardIds]);
    const shatteredSet = new Set(result.shatteredCardIds);
    const nonShatterDestroyedSet = new Set(result.destroyedPlayedCardIds.filter((id) => !shatteredSet.has(id)));
    const hasPareidolia = result.updatedJokers.some((j) => !j.debuffed && j.defId === 'pareidolia');
    const destroyedFacesCount = played.filter(
      (c) => removedSet.has(c.id) && isFaceCard(c, hasPareidolia)
    ).length;
    const nonShatterDestroyedGlassCount = played.filter(
      (c) => nonShatterDestroyedSet.has(c.id) && c.enhancement === 'glass'
    ).length;

    let nextJokers = result.updatedJokers.map((j) => {
      if (j.debuffed) return j;
      if (j.defId === 'canio' && destroyedFacesCount > 0) {
        return { ...j, stateValue: j.stateValue + destroyedFacesCount };
      }
      if (j.defId === 'glass_joker' && nonShatterDestroyedGlassCount > 0) {
        return { ...j, stateValue: Math.round((j.stateValue + nonShatterDestroyedGlassCount * 0.75) * 10000) / 10000 };
      }
      return j;
    });

    let nextFullDeck = run.fullDeck
      .filter((c) => !removedSet.has(c.id))
      .map((c) => {
        const updated = result.updatedCards.get(c.id) ?? c;
        if (playedSet.has(c.id)) {
          return { ...updated, playedThisAnte: true };
        }
        return updated;
      });

    const bonusDrawnCards: PlayingCard[] = [];
    if (result.dnaCopies > 0 && played.length === 1) {
      for (let d = 0; d < result.dnaCopies; d++) {
        const copy: PlayingCard = { ...played[0], id: nextUid('dna') };
        nextFullDeck = [...nextFullDeck, copy];
        bonusDrawnCards.push(copy);
        nextJokers = nextJokers.map((j) =>
          !j.debuffed && j.defId === 'hologram'
            ? { ...j, stateValue: Number((j.stateValue + 0.25).toFixed(2)) }
            : j
        );
      }
    }

    const nextConsumables = [...hookConsumables];
    const hasShowmanAfter = nextJokers.some((j) => !j.debuffed && j.defId === 'showman');
    const totalTarots = result.vagabondTarots + result.createTarotsCount;
    for (let i = 0; i < totalTarots; i++) {
      if (nextConsumables.length < getEffectiveMaxConsumables({ ...run, consumables: nextConsumables })) {
        const tDef = pickUniqueConsumableDef(rng, TAROT_DEFS, nextConsumables, hasShowmanAfter);
        nextConsumables.push({
          uid: nextUid('tar'),
          defId: tDef.id,
          edition: 'base',
        });
      }
    }
    const normalSpectrals = SPECTRAL_DEFS.filter((s) => s.id !== 'the_soul' && s.id !== 'black_hole');
    for (let i = 0; i < result.createSpectralsCount; i++) {
      if (nextConsumables.length < getEffectiveMaxConsumables({ ...run, consumables: nextConsumables })) {
        const sDef = pickUniqueConsumableDef(rng, normalSpectrals, nextConsumables, hasShowmanAfter);
        nextConsumables.push({
          uid: nextUid('spec'),
          defId: sDef.id,
          edition: 'base',
        });
      }
    }

    const nextHandLevels = { ...run.handLevels };
    if (!isDisallowedHand) {
      const curLevelInfo = nextHandLevels[result.handType];
      let updatedLvl = curLevelInfo.level;
      if (result.upgradePlayedHand) updatedLvl += 1;
      if (result.armLevelDown) updatedLvl = Math.max(1, updatedLvl - 1);
      nextHandLevels[result.handType] = {
        ...curLevelInfo,
        level: updatedLvl,
        timesPlayed: curLevelInfo.timesPlayed + 1,
      };
    }

    let mostPlayed: PokerHandType = run.mostPlayedHand;
    let bestCount = -1;
    (Object.keys(nextHandLevels) as PokerHandType[]).forEach((ht) => {
      if (nextHandLevels[ht].timesPlayed > bestCount) {
        bestCount = nextHandLevels[ht].timesPlayed;
        mostPlayed = ht;
      }
    });

    const nextRoundScore = run.roundScore + result.totalScore;
    const nextMoney = (result.oxResetMoney ? 0 : stateForScoring.money) + result.moneyDelta;
    const nextHandsLeft = run.handsLeft - 1;

    const keptPlayed = played
      .filter((c) => !removedSet.has(c.id))
      .map((c) => result.updatedCards.get(c.id) ?? c);

    const nextHand = bonusDrawnCards.length > 0 ? [...heldAfterHook, ...bonusDrawnCards] : [...heldAfterHook];
    const nextDiscard = [...run.discardPile, ...keptPlayed, ...hookDiscarded];

    const nextHeartsPlayedSet = new Set(run.heartsPlayedIdsThisRound ?? []);
    if (!isDisallowedHand) {
      for (const c of played) {
        if (c.enhancement !== 'stone' && (c.suit === 'hearts' || c.enhancement === 'wild')) {
          nextHeartsPlayedSet.add(c.id);
        }
      }
    }
    const heartsInDeck = nextFullDeck.filter((c) => c.enhancement !== 'stone' && c.suit === 'hearts');
    const playedAllHeartsInDeckThisRound =
      heartsInDeck.length > 0 && heartsInDeck.every((c) => nextHeartsPlayedSet.has(c.id));
    const playedFaceCardsCount = played.filter((c) => isFaceCard(c, hasPareidolia)).length;
    const playedAllGold5 = !isDisallowedHand && played.length === 5 && played.every((c) => c.enhancement === 'gold');
    const playedFourSevenClubs =
      !isDisallowedHand && played.filter((c) => c.enhancement !== 'stone' && c.rank === 7 && c.suit === 'clubs').length >= 4;

    const baseStateForDraw: RunState = {
      ...run,
      rngState: rng.state,
      money: nextMoney,
      roundScore: nextRoundScore,
      handsLeft: nextHandsLeft,
      handsPlayedThisRound: run.handsPlayedThisRound + 1,
      hitTheRoadMult: stateForScoring.hitTheRoadMult,
      lastHandTypeThisRound: isDisallowedHand ? run.lastHandTypeThisRound : result.handType,
      playedHandTypesThisRound: isDisallowedHand
        ? run.playedHandTypesThisRound
        : [...run.playedHandTypesThisRound, result.handType],
      mostPlayedHand: mostPlayed,
      fullDeck: nextFullDeck,
      jokers: nextJokers,
      consumables: nextConsumables,
      handLevels: nextHandLevels,
      maxJokersHeld: Math.max(run.maxJokersHeld ?? 0, nextJokers.length),
      heartsPlayedIdsThisRound: Array.from(nextHeartsPlayedSet),
      stats: {
        ...run.stats,
        handsPlayed: run.stats.handsPlayed + 1,
        cardsPlayed: (run.stats.cardsPlayed ?? 0) + played.length,
        cardsDiscarded: run.stats.cardsDiscarded + hookDiscarded.length,
        bestHandScore: Math.max(run.stats.bestHandScore, result.totalScore),
        bestHandName:
          result.totalScore >= run.stats.bestHandScore && !isDisallowedHand
            ? lang === 'tr'
              ? POKER_HAND_NAMES_TR[result.handType]
              : result.handType
            : run.stats.bestHandName,
      },
    };

    const handProgressPayload: ProgressEventPayload = {
      handScore: result.totalScore,
      playedHandType: isDisallowedHand ? undefined : result.handType,
      playedCardsCount: played.length,
      playedFaceCardsCount,
      playedAllGold5,
      playedFourSevenClubs,
      playedAllHeartsInDeckThisRound,
    };

    if (nextRoundScore >= run.targetScore) {
      const victoryBase: RunState = {
        ...baseStateForDraw,
        hand: nextHand,
        discardPile: nextDiscard,
      };
      recordProgress({ ...handProgressPayload, state: victoryBase });
      finishRoundVictory(victoryBase);
      return;
    }

    if (nextHandsLeft <= 0) {
      // Mr. Bones check: prevents death if scored at least 25% of required chips!
      const bonesIdx = nextJokers.findIndex((j) => !j.debuffed && j.defId === 'mr_bones');
      if (bonesIdx >= 0 && nextRoundScore >= run.targetScore * 0.25) {
        notify('Mr. Bones saved you!');
        const afterBones = nextJokers.filter((_, idx) => idx !== bonesIdx);
        const bonesBase: RunState = {
          ...baseStateForDraw,
          jokers: afterBones,
          hand: nextHand,
          discardPile: nextDiscard,
        };
        recordProgress({ ...handProgressPayload, state: bonesBase });
        finishRoundVictory(bonesBase);
        return;
      }

      const settledState: RunState = {
        ...baseStateForDraw,
        hand: nextHand,
        discardPile: nextDiscard,
      };
      const lostState: RunState = {
        ...settledState,
        screen: 'GAME_OVER',
      };
      setIsLossSettling(true);
      setRun(settledState);
      recordProgress({ ...handProgressPayload, state: lostState, runLost: true });

      const settleMs = Math.max(480, Math.round(850 / settings.gameSpeed));
      if (gameOverTimerRef.current) window.clearTimeout(gameOverTimerRef.current);
      gameOverTimerRef.current = window.setTimeout(() => {
        gameOverTimerRef.current = null;
        audio.gameOver();
        setIsLossSettling(false);
        setRun((prev) =>
          prev && prev.screen === 'PLAYING' && prev.handsLeft <= 0
            ? { ...prev, screen: 'GAME_OVER' }
            : prev
        );
      }, settleMs);
      return;
    }

    const effectiveHandSize = getEffectiveHandSize(baseStateForDraw);
    const drawCount =
      bossActive && run.bossBlindId === 'the_serpent'
        ? 3
        : Math.max(0, effectiveHandSize - nextHand.length);

    const drawn = drawCardsToHand(run.drawPile, nextHand, drawCount, baseStateForDraw, rng, false);
    audio.cardDeal();

    const finalPlayState: RunState = {
      ...baseStateForDraw,
      rngState: rng.state,
      drawPile: drawn.drawPile,
      hand: drawn.hand,
      discardPile: nextDiscard,
    };
    setRun(finalPlayState);
    recordProgress({ ...handProgressPayload, state: finalPlayState });
  };

  const handleDiscard = () => {
    if (!run || isScoring || isLossSettling || run.screen !== 'PLAYING' || run.discardsLeft <= 0 || selectedCardIds.length === 0) return;
    audio.cardDeal();

    const rng = new SeededRNG(run.rngState);
    const dropSet = new Set(selectedCardIds);
    const discarded = run.hand.filter((c) => dropSet.has(c.id));
    const remaining = run.hand.filter((c) => !dropSet.has(c.id));

    const hasPareidolia = run.jokers.some((j) => !j.debuffed && j.defId === 'pareidolia');
    const hasSmeared = run.jokers.some((j) => !j.debuffed && j.defId === 'smeared_joker');

    // Burnt Joker: upgrade level of first discarded poker hand each round (Blueprint/Brainstorm compatible)
    let nextHandLevels = { ...run.handLevels };
    const burntCount = run.jokers.filter(
      (j, ji) => !j.debuffed && resolveEffectiveJokerDefId(run.jokers, ji) === 'burnt_joker'
    ).length;
    if (run.discardsUsedThisRound === 0 && burntCount > 0) {
      const ev = evaluatePokerHand(discarded, run.jokers.filter((j) => !j.debuffed));
      const cur = nextHandLevels[ev.handType];
      nextHandLevels[ev.handType] = { ...cur, level: cur.level + burntCount };
      notify(`Burnt Joker: ${ev.handType} +${burntCount} Lv!`);
    }

    // Trading Card: if first discard of round has only 1 card, destroy it and earn $3
    let tradingDestroyId: string | null = null;
    let moneyAdd = 0;
    const tradingCount = run.jokers.filter((j) => !j.debuffed && j.defId === 'trading_card').length;
    if (run.discardsUsedThisRound === 0 && discarded.length === 1 && tradingCount > 0) {
      tradingDestroyId = discarded[0].id;
      moneyAdd += 3 * tradingCount;
      audio.coin();
    }

    // Faceless Joker: +$5 if 3 or more face cards discarded at once (Blueprint/Brainstorm compatible)
    const faceDiscardedCount = discarded.filter((c) => isFaceCard(c, hasPareidolia)).length;
    if (faceDiscardedCount >= 3) {
      const flCount = run.jokers.filter(
        (j, ji) => !j.debuffed && resolveEffectiveJokerDefId(run.jokers, ji) === 'faceless_joker'
      ).length;
      if (flCount > 0) {
        moneyAdd += 5 * flCount;
        audio.coin();
      }
    }

    // Mail-In Rebate: +$5 for each discarded card of mailInRank (Blueprint/Brainstorm compatible)
    const rebateCount = run.jokers.filter(
      (j, ji) => !j.debuffed && resolveEffectiveJokerDefId(run.jokers, ji) === 'mail_in_rebate'
    ).length;
    if (rebateCount > 0) {
      const matches = discarded.filter((c) => c.enhancement !== 'stone' && c.rank === run.mailInRank).length;
      if (matches > 0) {
        moneyAdd += matches * 5 * rebateCount;
        audio.coin();
      }
    }

    // Hit the Road: +X0.5 Mult per Jack discarded this round
    const hasHitRoad = run.jokers.some((j) => !j.debuffed && j.defId === 'hit_the_road');
    const jacksDiscarded = hasHitRoad
      ? discarded.filter((c) => c.enhancement !== 'stone' && c.rank === 11).length
      : 0;
    const hitRoadAdd = jacksDiscarded * 0.5;

    // Purple Seal creates Tarot
    const hasShowman = run.jokers.some((j) => !j.debuffed && j.defId === 'showman');
    const nextConsumables = [...run.consumables];
    for (const dc of discarded) {
      if (
        dc.seal === 'purple' &&
        !dc.debuffed &&
        nextConsumables.length < getEffectiveMaxConsumables({ ...run, consumables: nextConsumables })
      ) {
        const tDef = pickUniqueConsumableDef(rng, TAROT_DEFS, nextConsumables, hasShowman);
        nextConsumables.push({
          uid: nextUid('tar'),
          defId: tDef.id,
          edition: 'base',
        });
      }
    }

    const destroyedFaceByTrading =
      tradingDestroyId && isFaceCard(discarded[0], hasPareidolia) ? 1 : 0;
    const destroyedGlassByTrading =
      tradingDestroyId && discarded[0].enhancement === 'glass' ? 1 : 0;

    // Update Jokers on discard (Green Joker, Yorick, Ramen, Castle, Canio, Glass Joker)
    const nextJokers: typeof run.jokers = [];
    for (const j of run.jokers) {
      if (j.debuffed) {
        nextJokers.push(j);
        continue;
      }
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
            ((!c.debuffed && c.enhancement === 'wild') ||
              c.suit === run.castleSuit ||
              (hasSmeared &&
                (((c.suit === 'hearts' || c.suit === 'diamonds') &&
                  (run.castleSuit === 'hearts' || run.castleSuit === 'diamonds')) ||
                  ((c.suit === 'spades' || c.suit === 'clubs') &&
                    (run.castleSuit === 'spades' || run.castleSuit === 'clubs')))))
        ).length;
        nextJokers.push({ ...j, stateValue: j.stateValue + castleMatches * 3 });
      } else if (j.defId === 'canio' && destroyedFaceByTrading > 0) {
        nextJokers.push({ ...j, stateValue: j.stateValue + destroyedFaceByTrading });
      } else if (j.defId === 'glass_joker' && destroyedGlassByTrading > 0) {
        nextJokers.push({
          ...j,
          stateValue: Math.round((j.stateValue + destroyedGlassByTrading * 0.75) * 10000) / 10000,
        });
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
    const finalDiscardState: RunState = {
      ...nextStateBase,
      rngState: rng.state,
      drawPile: drawn.drawPile,
      hand: drawn.hand,
    };
    setSelectedCardIds([]);
    setRun(finalDiscardState);

    const discardedJacksCount = discarded.filter((c) => c.enhancement !== 'stone' && c.rank === 11).length;
    const discardedEv = evaluatePokerHand(discarded, []);
    const discardedRoyalFlush =
      discarded.length === 5 &&
      discardedEv.handType === 'Straight Flush' &&
      discarded.every((c) => c.enhancement !== 'stone') &&
      discarded.some((c) => c.rank === 14) &&
      discarded.some((c) => c.rank === 13);

    recordProgress({
      state: finalDiscardState,
      discardedCardsCount: discarded.length,
      discardedJacksCount,
      discardedRoyalFlush,
    });
  };

  const handleSort = (mode: 'rank' | 'suit') => {
    if (!run || isScoring || isLossSettling || (run.screen !== 'PLAYING' && !run.openPack)) return;
    audio.buttonClick();
    setRun({
      ...run,
      sortMode: mode,
      hand: sortCards(run.hand, mode),
    });
  };

  const triggerHallucinationForPack = (state: RunState, rng: SeededRNG): RunState => {
    const nextConsumables = [...state.consumables];
    const hasShowman = state.jokers.some((j) => !j.debuffed && j.defId === 'showman');
    const oopsCount = state.jokers.filter((j) => !j.debuffed && j.defId === 'oops_all_6s').length;
    const probMult = Math.pow(2, oopsCount);
    const hallCount = state.jokers.filter(
      (j, ji) => !j.debuffed && resolveEffectiveJokerDefId(state.jokers, ji) === 'hallucination'
    ).length;
    for (let i = 0; i < hallCount; i++) {
      if (
        rng.chance(1 * probMult, 2) &&
        nextConsumables.length < getEffectiveMaxConsumables({ ...state, consumables: nextConsumables })
      ) {
        const tDef = pickUniqueConsumableDef(rng, TAROT_DEFS, nextConsumables, hasShowman);
        nextConsumables.push({
          uid: nextUid('hal'),
          defId: tDef.id,
          edition: 'base',
        });
      }
    }
    return { ...state, consumables: nextConsumables };
  };

  const openOrQueuePack = (state: RunState, pack: BoosterPack, rng: SeededRNG): RunState => {
    const withHal = triggerHallucinationForPack(state, rng);
    if (!withHal.openPack) {
      const generated = generatePackOptions(pack, withHal, rng);
      return { ...withHal, openPack: generated.openPack, hand: generated.hand };
    }
    return { ...withHal, pendingPacks: [...(withHal.pendingPacks ?? []), pack] };
  };

  const advancePackQueue = (state: RunState): RunState => {
    const queue = state.pendingPacks ?? [];
    if (queue.length > 0) {
      const [nextPack, ...restPacks] = queue;
      const rng = new SeededRNG(state.rngState);
      const withHal = triggerHallucinationForPack(state, rng);
      const generated = generatePackOptions(nextPack, withHal, rng);
      return {
        ...withHal,
        rngState: rng.state,
        openPack: generated.openPack,
        hand: generated.hand,
        pendingPacks: restPacks,
      };
    }
    return {
      ...state,
      openPack: null,
      hand: state.screen === 'SHOP' ? [] : state.hand,
    };
  };

  const handleSelectBlind = () => {
    if (!run) return;
    if (run.blindIndex === 2) audio.bossGong();
    else audio.buttonClick();
    setCeruleanLockedId(null);
    setSelectedCardIds([]);
    const started = startBlind(run);
    if (isBossEffectActive(started) && started.bossBlindId === 'crimson_heart' && started.jokers.length > 0) {
      const r = new SeededRNG(started.rngState + 7);
      setCrimsonDisabledUid(r.pick(started.jokers).uid);
    } else {
      setCrimsonDisabledUid(null);
    }
    setRun(started);
    recordProgress({ state: started, effectiveHandSize: getEffectiveHandSize(started) });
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
        const hasShowman = next.jokers.some((j) => !j.debuffed && j.defId === 'showman');
        let added = 0;
        for (let k = 0; k < 2; k++) {
          if (next.jokers.length >= getEffectiveMaxJokers(next)) break;
          const def = pickRandomJokerDef(rng, 'Common', ownedIds, next.grosMichelExtinct, hasShowman);
          if (!hasShowman) ownedIds.add(def.id);
          next.jokers = [
            ...next.jokers,
            createJokerInstance(def.id, 'base', false),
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
        next = openOrQueuePack(next, pack, rng);
      } else {
        next.activeTags = [...next.activeTags, tagId];
      }
    }

    next.rngState = rng.state;
    next.targetScore = getBlindTargetScore(next, next.blindIndex);
    if (next.openPack && next.openPack.pack.uid !== run.openPack?.pack.uid) {
      triggerPackBurst(next.openPack.pack);
    }
    setRun(next);
    recordProgress({ state: next, effectiveHandSize: getEffectiveHandSize(next) });
  };

  const handleRerollBoss = () => {
    if (!run || run.money - 10 < getMinMoney(run)) return;
    if (run.bossRerolledThisAnte && !run.vouchers.includes('retcon')) return;
    audio.coin();
    const rng = new SeededRNG(run.rngState);
    const newBoss = pickBossForAnte(run.ante, rng, run.bossBlindId);
    const nextState: RunState = {
      ...run,
      rngState: rng.state,
      money: run.money - 10,
      bossBlindId: newBoss,
      bossRerolledThisAnte: true,
      targetScore: getBlindTargetScore({ ...run, bossBlindId: newBoss }, run.blindIndex),
    };
    setRun(nextState);
    recordProgress({ state: nextState });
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
      const victoryState: RunState = { ...run, money: run.money + gained, screen: 'VICTORY' };
      setRun(victoryState);
      recordProgress({
        state: victoryState,
        runWon: true,
        neverMoreThan4Jokers: (victoryState.maxJokersHeld ?? victoryState.jokers.length) <= 4,
      });
      return;
    }

    const shopState = enterShop(afterMoney);
    setRun(shopState);
    recordProgress({ state: shopState });
  };

  const handleNextRoundFromShop = () => {
    if (!run) return;
    audio.buttonClick();
    const rng = new SeededRNG(run.rngState);

    // Perkeo: creates Negative copy of 1 random consumable at the end of the shop (Blueprint/Brainstorm compatible)
    let nextConsumables = [...run.consumables];
    const perkeoCount = run.jokers.filter(
      (j, ji) => !j.debuffed && resolveEffectiveJokerDefId(run.jokers, ji) === 'perkeo'
    ).length;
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

      const nextState: RunState = {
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
        shopExtraVoucherIds: [],
        consumables: nextConsumables,
        fullDeck: cleanedDeck,
        hand: [],
        drawPile: [],
        discardPile: [],
        targetScore: getAnteBaseChips(nextAnte, run.stakeId, run.deckId),
      };
      setRun(nextState);
      recordProgress({ state: nextState });
    } else {
      const nextIdx = (run.blindIndex + 1) as 0 | 1 | 2;
      const nextState: RunState = {
        ...run,
        rngState: rng.state,
        screen: 'BLIND_SELECT',
        blindIndex: nextIdx,
        bossDisabledThisRound: false,
        shopExtraVoucherIds: [],
        consumables: nextConsumables,
        hand: [],
        drawPile: [],
        discardPile: [],
        targetScore: getBlindTargetScore(run, nextIdx),
      };
      setRun(nextState);
      recordProgress({ state: nextState });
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
      !j.debuffed && j.defId === 'flash_card' ? { ...j, stateValue: j.stateValue + 2 } : j
    );

    const nextState: RunState = {
      ...run,
      rngState: rng.state,
      money: isFree ? run.money : run.money - run.rerollCost,
      freeRerollsLeft: isFree ? run.freeRerollsLeft - 1 : 0,
      rerollCost: isFree ? run.rerollCost : run.rerollCost + 1,
      jokers: nextJokers,
      shopItems: items,
      stats: { ...run.stats, rerollsUsed: run.stats.rerollsUsed + 1 },
    };
    setRun(nextState);
    recordProgress({
      state: nextState,
      rerollUsed: true,
      shopSpentDelta: isFree ? 0 : run.rerollCost,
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
      const nextJokers = [...run.jokers, item.joker];
      const nextState: RunState = {
        ...run,
        money: run.money - item.cost,
        jokers: nextJokers,
        maxJokersHeld: Math.max(run.maxJokersHeld ?? 0, nextJokers.length),
        shopItems: run.shopItems.map((s) => (s.uid === item.uid ? { ...s, sold: true } : s)),
        stats: {
          ...run.stats,
          jokersBought: run.stats.jokersBought + 1,
          cardsPurchased: (run.stats.cardsPurchased ?? 0) + 1,
        },
      };
      setRun(nextState);
      recordProgress({
        state: nextState,
        shopSpentDelta: item.cost,
        effectiveHandSize: getEffectiveHandSize(nextState),
      });
      return;
    }

    if (item.type === 'consumable' && item.consumable) {
      const isTarot = TAROT_DEFS.some((td) => td.id === item.consumable!.defId);
      const isPlanet = PLANET_DEFS.some((pd) => pd.id === item.consumable!.defId);

      if (buyAndUse) {
        const stateAfterPay: RunState = { ...run, money: run.money - item.cost };
        const res = applyConsumableEffect(stateAfterPay, item.consumable.defId, []);
        if (!res.success) {
          audio.nope();
          notify(res.message ?? (lang === 'tr' ? 'Şimdi kullanılamaz' : 'Cannot use right now'));
          return;
        }
        const nextState: RunState = {
          ...res.nextState,
          shopItems: res.nextState.shopItems.map((s) => (s.uid === item.uid ? { ...s, sold: true } : s)),
          stats: {
            ...res.nextState.stats,
            cardsPurchased: (res.nextState.stats.cardsPurchased ?? 0) + 1,
          },
        };
        setRun(nextState);
        triggerConsumableFx(item.consumable.defId, run, nextState, res.message);
        if (res.message) notify(res.message);
        recordProgress({
          state: nextState,
          shopSpentDelta: item.cost,
          tarotBought: isTarot,
          planetBought: isPlanet,
          tarotUsed: isTarot,
          planetUsed: isPlanet,
          effectiveHandSize: getEffectiveHandSize(nextState),
        });
        return;
      }

      const slotNeeded = item.consumable.edition === 'negative' ? 0 : 1;
      if (run.consumables.length + slotNeeded > getEffectiveMaxConsumables(run)) {
        notify(lang === 'tr' ? 'Tüketilebilir yuvası dolu!' : 'Consumable slots full!');
        return;
      }
      audio.coin();
      const nextState: RunState = {
        ...run,
        money: run.money - item.cost,
        consumables: [...run.consumables, item.consumable],
        shopItems: run.shopItems.map((s) => (s.uid === item.uid ? { ...s, sold: true } : s)),
        stats: {
          ...run.stats,
          cardsPurchased: (run.stats.cardsPurchased ?? 0) + 1,
        },
      };
      setRun(nextState);
      recordProgress({
        state: nextState,
        shopSpentDelta: item.cost,
        tarotBought: isTarot,
        planetBought: isPlanet,
      });
      return;
    }

    if (item.type === 'playing_card' && item.playingCard) {
      audio.cardSelect(1);
      const nextState: RunState = {
        ...run,
        money: run.money - item.cost,
        fullDeck: [...run.fullDeck, item.playingCard],
        jokers: run.jokers.map((j) =>
          !j.debuffed && j.defId === 'hologram' ? { ...j, stateValue: Number((j.stateValue + 0.25).toFixed(2)) } : j
        ),
        shopItems: run.shopItems.map((s) => (s.uid === item.uid ? { ...s, sold: true } : s)),
        stats: {
          ...run.stats,
          cardsPurchased: (run.stats.cardsPurchased ?? 0) + 1,
        },
      };
      setRun(nextState);
      recordProgress({
        state: nextState,
        shopSpentDelta: item.cost,
        playingCardBought: true,
      });
    }
  };

  const handleBuyVoucher = (targetVoucherId?: string) => {
    if (!run) return;
    const voucherIdToBuy = targetVoucherId ?? run.shopVoucherId;
    if (!voucherIdToBuy) return;
    const v = VOUCHER_MAP[voucherIdToBuy];
    if (!v) return;
    const discount = getShopDiscountFactor(run.vouchers);
    const vCost = discount < 1 ? Math.max(1, Math.floor(v.cost * discount)) : v.cost;
    if (run.money - vCost < getMinMoney(run)) return;
    audio.coin();
    const isMainVoucher = run.shopVoucherId === voucherIdToBuy;
    const nextExtraVouchers = (run.shopExtraVoucherIds ?? []).filter((id) => id !== voucherIdToBuy);
    const afterVoucher = applyVoucherEffect(
      {
        ...run,
        money: run.money - vCost,
        shopVoucherId: isMainVoucher ? null : run.shopVoucherId,
        shopExtraVoucherIds: nextExtraVouchers,
        stats: {
          ...run.stats,
          cardsPurchased: (run.stats.cardsPurchased ?? 0) + 1,
        },
      },
      v.id
    );
    setRun(afterVoucher);
    recordProgress({
      state: afterVoucher,
      shopSpentDelta: vCost,
      voucherRedeemedId: v.id,
      effectiveHandSize: getEffectiveHandSize(afterVoucher),
    });
  };

  const handleBuyPack = (pack: BoosterPack) => {
    if (!run || run.money - pack.cost < getMinMoney(run)) return;
    const rng = new SeededRNG(run.rngState);
    const { openPack, hand } = generatePackOptions(pack, run, rng);
    const withHal = triggerHallucinationForPack(run, rng);

    const nextState: RunState = {
      ...withHal,
      rngState: rng.state,
      money: run.money - pack.cost,
      shopPacks: run.shopPacks.filter((p) => p.uid !== pack.uid),
      openPack,
      hand,
      stats: {
        ...withHal.stats,
        cardsPurchased: (withHal.stats.cardsPurchased ?? 0) + 1,
      },
    };
    setSelectedCardIds([]);
    setRun(nextState);
    triggerPackBurst(pack);
    recordProgress({ state: nextState, shopSpentDelta: pack.cost });
  };

  const handlePickPackOption = (optionUid: string) => {
    if (!run || !run.openPack || isPackClosing) return;
    const opt = run.openPack.options.find((o) => o.uid === optionUid);
    if (!opt || opt.taken) return;

    let nextState = { ...run };
    let usedTarot = false;
    let usedPlanet = false;

    if (opt.type === 'joker' && opt.joker) {
      const slotNeeded = opt.joker.edition === 'negative' ? 0 : 1;
      if (nextState.jokers.length + slotNeeded > getEffectiveMaxJokers(nextState)) {
        notify(lang === 'tr' ? 'Joker yuvası dolu!' : 'Joker slots full!');
        return;
      }
      audio.coin();
      nextState.jokers = [...nextState.jokers, opt.joker];
      nextState.maxJokersHeld = Math.max(nextState.maxJokersHeld ?? 0, nextState.jokers.length);
    } else if (opt.type === 'playing_card' && opt.playingCard) {
      audio.cardSelect(1);
      nextState.fullDeck = [...nextState.fullDeck, opt.playingCard];
      nextState.jokers = nextState.jokers.map((j) =>
        !j.debuffed && j.defId === 'hologram' ? { ...j, stateValue: Number((j.stateValue + 0.25).toFixed(2)) } : j
      );
    } else if (opt.type === 'consumable' && opt.consumable) {
      usedTarot = TAROT_DEFS.some((td) => td.id === opt.consumable!.defId);
      usedPlanet = PLANET_DEFS.some((pd) => pd.id === opt.consumable!.defId);
      const res = applyConsumableEffect(nextState, opt.consumable.defId, selectedCardIds);
      if (!res.success) {
        audio.nope();
        notify(res.message ?? t.selectTargetCards);
        return;
      }
      triggerConsumableFx(opt.consumable.defId, nextState, res.nextState, res.message);
      nextState = res.nextState;
      setSelectedCardIds([]);
      if (res.message) notify(res.message);
    }

    const remainingPicks = nextState.openPack!.picksRemaining - 1;
    const shouldDelayClose = remainingPicks <= 0 && opt.type === 'consumable';

    if (remainingPicks <= 0 && !shouldDelayClose) {
      const prevPackUid = run.openPack.pack.uid;
      nextState = advancePackQueue(nextState);
      if (nextState.openPack && nextState.openPack.pack.uid !== prevPackUid) {
        triggerPackBurst(nextState.openPack.pack);
      }
    } else {
      nextState.openPack = {
        ...nextState.openPack!,
        picksRemaining: Math.max(0, remainingPicks),
        options: nextState.openPack!.options.map((o) =>
          o.uid === optionUid ? { ...o, taken: true } : o
        ),
      };
    }

    setRun(nextState);
    recordProgress({
      state: nextState,
      tarotUsed: usedTarot,
      planetUsed: usedPlanet,
      effectiveHandSize: getEffectiveHandSize(nextState),
    });

    if (shouldDelayClose) {
      setIsPackClosing(true);
      if (packCloseTimerRef.current) window.clearTimeout(packCloseTimerRef.current);
      const revealMs = Math.max(600, Math.round(1250 / settings.gameSpeed));
      packCloseTimerRef.current = window.setTimeout(() => {
        packCloseTimerRef.current = null;
        setIsPackClosing(false);
        setRun((current) => {
          if (!current || !current.openPack) return current;
          const prevPackUid = current.openPack.pack.uid;
          const advanced = advancePackQueue(current);
          if (advanced.openPack && advanced.openPack.pack.uid !== prevPackUid) {
            triggerPackBurst(advanced.openPack.pack);
          }
          return advanced;
        });
      }, revealMs);
    }
  };

  const handleSkipPack = () => {
    if (!run || !run.openPack || isPackClosing) return;
    audio.buttonClick();
    const prevPackUid = run.openPack.pack.uid;
    const nextJokers = run.jokers.map((j) =>
      !j.debuffed && j.defId === 'red_card' ? { ...j, stateValue: j.stateValue + 3 } : j
    );
    setSelectedCardIds([]);
    const nextState = advancePackQueue({ ...run, jokers: nextJokers });
    if (nextState.openPack && nextState.openPack.pack.uid !== prevPackUid) {
      triggerPackBurst(nextState.openPack.pack);
    }
    setRun(nextState);
  };

  const handleSellJoker = (uid: string) => {
    if (!run || isScoring || isLossSettling || run.screen === 'GAME_OVER' || run.screen === 'VICTORY') return;
    const j = run.jokers.find((jk) => jk.uid === uid);
    if (!j || j.eternal) return;
    audio.coin();
    const val = getJokerSellValue(j);
    const rng = new SeededRNG(run.rngState);

    // Campfire gains X0.25 Mult for each card sold
    let remaining = run.jokers
      .filter((jk) => jk.uid !== uid)
      .map((jk) =>
        !jk.debuffed && jk.defId === 'campfire'
          ? { ...jk, stateValue: Number((jk.stateValue + 0.25).toFixed(2)) }
          : jk
      );

    // Invisible Joker: after 2 rounds, sell to duplicate a random Joker (removing Negative)
    if (!j.debuffed && j.defId === 'invisible_joker' && j.stateValue >= 2 && remaining.length > 0) {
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
    if (!j.debuffed && j.defId === 'diet_cola') {
      nextTags = [...nextTags, 'double_tag'];
      notify('Created Double Tag!');
    }

    // Luchador: sell to disable current Boss Blind
    let nextBossDisabled = run.bossDisabledThisRound;
    let nextBossId = run.bossBlindId;
    let nextHand = run.hand;
    let nextTargetScore = run.targetScore;
    if (!j.debuffed && j.defId === 'luchador' && run.blindIndex === 2) {
      nextBossDisabled = true;
      setCrimsonDisabledUid(null);
      remaining = remaining.map((jk) => ({ ...jk, faceDown: false }));
      notify('Boss Blind Disabled!');
    } else if (uid === crimsonDisabledUid) {
      setCrimsonDisabledUid(null);
    }

    // Verdant Leaf Boss: selling 1 Joker removes debuff from all cards
    if (run.blindIndex === 2 && run.bossBlindId === 'verdant_leaf') {
      nextBossId = 'verdant_leaf_cleared';
    }

    if ((!j.debuffed && j.defId === 'luchador') || (run.blindIndex === 2 && run.bossBlindId === 'verdant_leaf')) {
      const hasPareidolia = remaining.some((jk) => !jk.debuffed && jk.defId === 'pareidolia');
      const tempState = { ...run, jokers: remaining, bossDisabledThisRound: nextBossDisabled, bossBlindId: nextBossId };
      nextHand = nextHand.map((c) =>
        applyBossDebuffsToCard(
          !j.debuffed && j.defId === 'luchador' ? { ...c, faceDown: false } : c,
          tempState,
          hasPareidolia
        )
      );
      if (run.blindIndex === 2) {
        nextTargetScore = getBlindTargetScore(tempState, 2);
      }
    }

    setSelectedJokerUid(null);
    const nextState: RunState = {
      ...run,
      rngState: rng.state,
      money: run.money + val,
      jokers: remaining,
      hand: nextHand,
      activeTags: nextTags,
      bossDisabledThisRound: nextBossDisabled,
      bossBlindId: nextBossId,
      targetScore: nextTargetScore,
    };
    setRun(nextState);
    recordProgress({
      state: nextState,
      jokerSold: true,
      effectiveHandSize: getEffectiveHandSize(nextState),
    });
  };

  const handleMoveJoker = (uid: string, dir: -1 | 1) => {
    if (!run || isScoring || isLossSettling || run.screen === 'GAME_OVER' || run.screen === 'VICTORY') return;
    const idx = run.jokers.findIndex((j) => j.uid === uid);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= run.jokers.length) return;
    audio.cardSelect(1);
    const copy = [...run.jokers];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setRun({ ...run, jokers: copy });
  };

  const handleReorderJoker = (fromIdx: number, toIdx: number) => {
    if (!run || isScoring || isLossSettling || run.screen === 'GAME_OVER' || run.screen === 'VICTORY' || fromIdx === toIdx) return;
    if (fromIdx < 0 || toIdx < 0 || fromIdx >= run.jokers.length || toIdx >= run.jokers.length) return;
    audio.cardSelect(1);
    const copy = [...run.jokers];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    setRun({ ...run, jokers: copy });
  };

  const handleReorderHandCard = (fromIdx: number, toIdx: number) => {
    if (!run || isScoring || isLossSettling || (run.screen !== 'PLAYING' && !run.openPack) || fromIdx === toIdx) return;
    if (fromIdx < 0 || toIdx < 0 || fromIdx >= run.hand.length || toIdx >= run.hand.length) return;
    audio.cardSelect(1);
    const copy = [...run.hand];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    setRun({ ...run, hand: copy });
  };

  const handleUseConsumable = (uid: string) => {
    if (!run || isScoring || isLossSettling || run.screen === 'GAME_OVER' || run.screen === 'VICTORY') return;
    const item = run.consumables.find((c) => c.uid === uid);
    if (!item) return;
    const def = CONSUMABLE_MAP[item.defId];
    const hasActiveHand = run.screen === 'PLAYING' || (run.openPack !== null && run.hand.length > 0);
    if (def && (def.targetMin ?? 0) > 0 && !hasActiveHand) {
      notify(lang === 'tr' ? 'Tur sırasında elde kart seçerek kullanın' : 'Use during a round with cards in hand');
      return;
    }

    const stateWithoutUsed: RunState = {
      ...run,
      consumables: run.consumables.filter((c) => c.uid !== uid),
    };
    const res = applyConsumableEffect(stateWithoutUsed, item.defId, selectedCardIds);
    if (!res.success) {
      audio.nope();
      notify(res.message ?? t.selectTargetCards);
      return;
    }
    const isTarot = TAROT_DEFS.some((td) => td.id === item.defId);
    const isPlanet = PLANET_DEFS.some((pd) => pd.id === item.defId);

    setSelectedConsumableUid(null);
    setSelectedCardIds([]);
    setRun(res.nextState);
    triggerConsumableFx(item.defId, run, res.nextState, res.message);
    if (res.message) notify(res.message);
    recordProgress({
      state: res.nextState,
      tarotUsed: isTarot,
      planetUsed: isPlanet,
      effectiveHandSize: getEffectiveHandSize(res.nextState),
    });
  };

  const handleSellConsumable = (uid: string) => {
    if (!run || isScoring || isLossSettling || run.screen === 'GAME_OVER' || run.screen === 'VICTORY') return;
    const item = run.consumables.find((c) => c.uid === uid);
    if (!item) return;
    const sellVal = getConsumableSellValue(item);
    audio.coin();
    setSelectedConsumableUid(null);
    const nextState: RunState = {
      ...run,
      money: run.money + sellVal,
      jokers: run.jokers.map((jk) =>
        !jk.debuffed && jk.defId === 'campfire' ? { ...jk, stateValue: Number((jk.stateValue + 0.25).toFixed(2)) } : jk
      ),
      consumables: run.consumables.filter((c) => c.uid !== uid),
    };
    setRun(nextState);
    recordProgress({ state: nextState, cardSold: true });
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
      <div className="safe-title relative w-full min-h-[100dvh] h-[100dvh] flex flex-col justify-between p-3 sm:p-6 overflow-y-auto overflow-x-hidden">
        <SwirlBackground mode="title" crtEnabled={settings.crtEnabled} />

        <div className="relative z-20 w-full flex items-center justify-between gap-2 flex-wrap shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            {cloudUser ? (
              <div className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#1a222b]/90 border-2 border-[#22c55e]/60 balatro-shadow">
                <span className="w-2 h-2 rounded-full bg-[#22c55e] shrink-0" />
                <span className="text-xs font-display font-bold text-slate-100 max-w-[120px] sm:max-w-[160px] truncate">
                  {cloudUser.displayName || cloudUser.email || t.cloudSynced}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={cloudBusy}
                  className="px-2 py-0.5 rounded bg-slate-700 hover:bg-slate-600 text-[11px] font-display font-bold text-slate-200 cursor-pointer"
                >
                  {t.signOut}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleSignInGoogle}
                disabled={cloudBusy}
                className="px-3 sm:px-3.5 py-2 rounded-xl bg-[#1a222b]/95 border-2 border-[#009dff]/70 text-white font-display font-bold text-xs uppercase tracking-wide balatro-btn balatro-shadow cursor-pointer"
              >
                {t.signInGoogle}
              </button>
            )}
            <PWAInstallButton lang={lang} />
          </div>

          <div className="flex items-center gap-1.5 shrink-0 ml-auto">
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
        </div>
        <OfflineIndicator lang={lang} />

        <div className="title-layout flex-1 flex flex-col items-center justify-center gap-5 sm:gap-8 z-10 my-3">
          <div className="relative flex items-center justify-center max-w-full">
            <img
              src="/atlas/balatro.png"
              alt="Balatro"
              className="title-logo relative z-10 w-[min(86vw,380px)] sm:w-[600px] xl:w-[680px] h-auto pixelated drop-shadow-[0_12px_0_rgba(0,0,0,0.72)] pointer-events-none"
              draggable={false}
            />

            {/* Clickable Ace of Spades centered over the Jester pole just like Balatro's Title Screen */}
            <div
              className={`title-ace absolute left-1/2 top-[51%] -translate-x-1/2 -translate-y-1/2 z-20 scale-[0.72] sm:scale-[1.05] transition-transform duration-300 ${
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
                size="lg"
                highContrast={settings.highContrastSuits}
                lang={lang}
              />
            </div>
          </div>

          <div className="title-menu w-full max-w-[360px] sm:max-w-none sm:w-auto balatro-panel rounded-2xl p-3 sm:p-5 grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-center gap-2.5 sm:gap-3.5">
            <button
              type="button"
              onClick={() => {
                audio.buttonClick();
                setShowNewRun(true);
              }}
              className="col-span-2 sm:col-auto px-6 sm:px-12 py-3 sm:py-3.5 rounded-xl bg-[#009dff] text-white font-display font-bold text-xl sm:text-2xl uppercase tracking-wider balatro-btn shadow-[0_6px_0_#005b99] cursor-pointer min-h-[46px]"
            >
              {t.play}
            </button>

            {savedRunPreview && (
              <button
                type="button"
                onClick={handleContinueSaved}
                className="col-span-2 sm:col-auto px-6 sm:px-8 py-3 sm:py-3.5 rounded-xl bg-[#22c55e] text-[#052e16] font-display font-bold text-xl sm:text-2xl uppercase tracking-wider balatro-btn shadow-[0_6px_0_#15803d] cursor-pointer min-h-[46px]"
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
              className="px-4 sm:px-7 py-3 sm:py-3.5 rounded-xl bg-[#f59e0b] text-white balatro-text-shadow font-display font-bold text-lg sm:text-xl uppercase tracking-wide balatro-btn shadow-[0_6px_0_#995c00] cursor-pointer min-h-[46px]"
            >
              {t.options}
            </button>

            <button
              type="button"
              onClick={() => {
                audio.buttonClick();
                setShowCollection(true);
              }}
              className="px-4 sm:px-7 py-3 sm:py-3.5 rounded-xl bg-[#fe5f55] text-white font-display font-bold text-lg sm:text-xl uppercase tracking-wide balatro-btn shadow-[0_6px_0_#a32821] cursor-pointer min-h-[46px]"
            >
              {t.collection}
            </button>
          </div>
        </div>

        <div className="h-1 shrink-0" />

        {showNewRun && (
          <NewRunModal
            lang={lang}
            progress={progress}
            onStart={handleStartNewRun}
            onClose={() => setShowNewRun(false)}
          />
        )}
        {showCollection && (
          <CollectionModal
            lang={lang}
            progress={progress}
            onClose={() => setShowCollection(false)}
          />
        )}
        {showOptions && (
          <OptionsModal
            settings={settings}
            onUpdate={setSettings}
            onResetProgress={handleResetProgress}
            cloudUser={cloudUser}
            onSignInGoogle={handleSignInGoogle}
            onSignOut={handleSignOut}
            cloudBusy={cloudBusy}
            onClose={() => setShowOptions(false)}
          />
        )}
      </div>
    );
  }

  // ---------------- ACTIVE GAME VIEW ----------------
  const maxJokers = getEffectiveMaxJokers(run);
  const disallowedPreviewReason = run.screen === 'PLAYING' ? getDisallowedHandReason() : null;
  const displayChips = isScoring && animChips !== null ? animChips : disallowedPreviewReason ? 0 : handPreview?.chips ?? 0;
  const displayMult = isScoring && animMult !== null ? animMult : disallowedPreviewReason ? 0 : handPreview?.mult ?? 0;
  const minMoney = getMinMoney(run);
  const maxConsumables = getEffectiveMaxConsumables(run);

  return (
    <div className="game-shell relative w-full h-[100dvh] flex flex-col lg:flex-row overflow-hidden">
      <SwirlBackground mode={bgMode} crtEnabled={settings.crtEnabled} />

      <LeftSidebar
        state={run}
        lang={lang}
        previewHand={handPreview?.handType ?? null}
        previewLevel={handPreview?.level ?? 1}
        previewHidden={!isScoring && Boolean(handPreview?.faceDown)}
        disallowedReason={disallowedPreviewReason}
        displayChips={displayChips}
        displayMult={displayMult}
        isScoring={isScoring}
        scoreSlam={scoreSlam}
        handLevelUpNotice={handLevelUpNotice}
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
        onClick={(e) => {
          if (e.target === e.currentTarget && (selectedJokerUid || selectedConsumableUid)) {
            setSelectedJokerUid(null);
            setSelectedConsumableUid(null);
          }
        }}
        onContextMenu={(e) => {
          if (run.screen === 'PLAYING' && selectedCardIds.length > 0 && !isScoring && !run.openPack) {
            e.preventDefault();
            deselectHandCards();
          }
        }}
        className={`safe-main flex-1 min-h-0 flex flex-col justify-between p-2 sm:p-3 xl:p-4 min-w-0 relative overflow-hidden ${screenShake ? 'animate-screen-shake' : ''}`}
      >
        {toast && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[90] max-w-[calc(100vw-24px)] px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-[#11161c] border-2 border-[#f5c542] text-white font-display font-bold text-sm sm:text-base text-center balatro-shadow">
            {toast}
          </div>
        )}

        {/* TOP BAR: Authentic Balatro Translucent Joker & Consumable Trays */}
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget && (selectedJokerUid || selectedConsumableUid)) {
              setSelectedJokerUid(null);
              setSelectedConsumableUid(null);
            }
          }}
          className="flex items-start justify-between gap-1.5 sm:gap-4 relative z-40 shrink-0"
        >
          <div className="flex-1 flex flex-col items-stretch min-w-0">
            <div className="tray-jokers bg-black/28 rounded-xl sm:rounded-2xl px-1.5 sm:px-3.5 py-1.5 sm:py-2 min-h-[82px] sm:min-h-[112px] lg:min-h-[128px] xl:min-h-[158px] flex items-center">
              <div
                className={`flex items-center w-full ${
                  run.jokers.length > 8
                    ? '-space-x-10 sm:-space-x-12'
                    : run.jokers.length > 6
                      ? '-space-x-8 sm:-space-x-8'
                      : run.jokers.length > 4
                        ? '-space-x-5 sm:-space-x-3 lg:-space-x-4'
                        : run.jokers.length > 3
                          ? '-space-x-3 sm:gap-3'
                          : 'gap-1 sm:gap-3'
                }`}
              >
                {run.jokers.map((j, jIdx) => (
                  <JokerCardView
                    key={j.uid}
                    joker={j}
                    lang={lang}
                    runState={run}
                    tooltipAlign={
                      jIdx === 0
                        ? 'left'
                        : jIdx === run.jokers.length - 1 && run.consumables.length === 0
                          ? 'right'
                          : 'center'
                    }
                    sellValue={getJokerSellValue(j)}
                    selected={selectedJokerUid === j.uid}
                    onSelect={() => {
                      if (
                        isScoring ||
                        isLossSettling ||
                        run.screen === 'GAME_OVER' ||
                        run.screen === 'VICTORY'
                      ) {
                        return;
                      }
                      setSelectedConsumableUid(null);
                      setSelectedJokerUid((prev) => (prev === j.uid ? null : j.uid));
                    }}
                    onSell={() => handleSellJoker(j.uid)}
                    onMoveLeft={() => handleMoveJoker(j.uid, -1)}
                    onMoveRight={() => handleMoveJoker(j.uid, 1)}
                    isScoringTrigger={activeTriggerUid === j.uid || secondaryTriggerUid === j.uid}
                    triggerKey={triggerStepNonce}
                    triggerBadge={
                      activeTriggerBadge?.uid === j.uid
                        ? { label: activeTriggerBadge.label, kind: activeTriggerBadge.kind }
                        : null
                    }
                    disabled={crimsonDisabledUid === j.uid}
                    draggable={!isScoring && !isLossSettling && run.screen !== 'GAME_OVER' && run.screen !== 'VICTORY' && run.jokers.length > 1}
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
            <div className="flex items-center justify-start px-2 mt-0.5 sm:mt-1">
              <span className="tray-count text-xs sm:text-sm font-mono-num font-bold text-white/85 balatro-text-shadow">
                {run.jokers.length}/{maxJokers}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-end shrink-0">
            <div className="tray-consumables bg-black/28 rounded-xl sm:rounded-2xl px-1.5 sm:px-3.5 py-1.5 sm:py-2 min-h-[82px] sm:min-h-[112px] lg:min-h-[128px] xl:min-h-[158px] min-w-[68px] sm:min-w-[152px] lg:min-w-[206px] xl:min-w-[240px] flex items-center justify-center">
              <div
                className={`flex items-center ${
                  run.consumables.length > 2
                    ? '-space-x-6 sm:-space-x-6'
                    : run.consumables.length === 2
                      ? '-space-x-4 sm:gap-2.5'
                      : 'gap-1 sm:gap-2.5'
                }`}
              >
                {run.consumables.map((c) => (
                  <ConsumableCardView
                    key={c.uid}
                    item={c}
                    lang={lang}
                    tooltipAlign="right"
                    selected={selectedConsumableUid === c.uid}
                    onSelect={() => {
                      if (
                        isScoring ||
                        isLossSettling ||
                        run.screen === 'GAME_OVER' ||
                        run.screen === 'VICTORY'
                      ) {
                        return;
                      }
                      setSelectedJokerUid(null);
                      setSelectedConsumableUid((prev) => (prev === c.uid ? null : c.uid));
                    }}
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
            <div className="w-full flex items-center justify-end px-2 mt-0.5 sm:mt-1">
              <span className="tray-count text-xs sm:text-sm font-mono-num font-bold text-white/85 balatro-text-shadow">
                {run.consumables.length}/{maxConsumables}
              </span>
            </div>
          </div>
        </div>

        {/* CENTER WORKSPACE */}
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget && (selectedJokerUid || selectedConsumableUid)) {
              setSelectedJokerUid(null);
              setSelectedConsumableUid(null);
            }
          }}
          className="flex-1 flex flex-col justify-between min-h-0 relative"
        >
          {!run.openPack && run.screen === 'BLIND_SELECT' && (
          <div className="flex-1 min-h-0 overflow-y-auto flex items-start justify-center py-1 sm:py-2 px-0.5">
            <div className="blind-select-grid my-auto w-full max-w-5xl bg-[#222a33]/85 border-[3px] sm:border-4 border-[#3a4754] rounded-2xl p-2.5 sm:p-4 balatro-shadow grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4 items-stretch">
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
                    className={`blind-select-card rounded-2xl border-4 p-3.5 xl:p-4 flex flex-col justify-between gap-3 transition-all ${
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
                          className="w-full mb-3 py-2.5 xl:py-3 rounded-xl bg-[#f59e0b] text-white balatro-text-shadow font-display font-bold text-lg xl:text-xl uppercase tracking-wide balatro-btn shadow-[0_5px_0_#995c00] cursor-pointer"
                        >
                          {t.select}
                        </button>
                      ) : (
                        <div className="w-full mb-3 py-2 rounded-xl bg-[#11161c] text-center font-display font-bold text-sm uppercase text-slate-400">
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
                        className="rounded-xl py-2 px-3 flex items-center justify-center font-display font-bold text-lg xl:text-xl text-white balatro-shadow balatro-text-shadow"
                        style={{ backgroundColor: headerColor }}
                      >
                        <span className="truncate">{title}</span>
                      </div>

                      <div className="mt-3 flex justify-center">
                        <BlindChipSprite
                          blindIndex={idx}
                          bossBlindId={run.bossBlindId}
                          className={`w-16 h-16 xl:w-20 xl:h-20 object-contain shrink-0 drop-shadow-[0_4px_6px_rgba(0,0,0,0.7)] ${
                            isCurrent ? 'animate-card-idle' : ''
                          }`}
                        />
                      </div>

                      <div className="mt-3 bg-[#11161c] rounded-xl p-3 text-center shadow-inner">
                        <div className="text-xs text-slate-300 font-display font-bold">
                          {t.scoreAtLeast}
                        </div>
                        <div className="font-mono-num font-extrabold text-2xl xl:text-3xl text-[#fe5f55] mt-1 balatro-text-shadow">
                          {formatBalatroNumber(target)}
                        </div>
                        <div className="text-xs xl:text-sm font-mono-num text-[#f5c542] mt-1">
                          {t.reward}:{' '}
                          {idx === 0 && run.stakeId !== 'white'
                            ? '$0'
                            : idx === 0
                              ? '$$$'
                              : idx === 1
                                ? '$$$$'
                                : '$$$$$'}
                        </div>
                      </div>

                      {boss && (
                        <p className="mt-2.5 text-xs xl:text-sm text-center text-amber-100 font-medium bg-black/30 rounded-lg p-2.5">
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
                              className="px-4 py-2.5 rounded-xl bg-[#fe5f55] text-white font-display font-bold text-sm uppercase balatro-btn shadow-[0_4px_0_#a32821] cursor-pointer shrink-0 leading-tight"
                            >
                              {lang === 'tr' ? 'Körü\nAtla' : 'Skip Blind'}
                            </button>
                          ) : null}
                          <div className="flex-1 bg-[#11161c] rounded-xl p-2.5 flex items-center gap-2.5 min-w-0 group/tag relative">
                            <SkipTagSprite tagId={tag.id} className="w-10 h-10 object-contain shrink-0" />
                            <div className="min-w-0 flex-1">
                              <div className="font-display font-bold text-sm text-amber-300 truncate">
                                {lang === 'tr' ? tag.nameTr : tag.name}
                              </div>
                              <p className="text-xs text-slate-300 leading-tight line-clamp-2">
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
                            className="w-full py-2.5 rounded-xl bg-[#fe5f55] disabled:bg-slate-700 text-white font-display font-bold text-sm uppercase balatro-btn shadow-[0_4px_0_#a32821] cursor-pointer"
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

        {!run.openPack && (run.screen === 'PLAYING' || run.screen === 'GAME_OVER') && (
          <>
            <div
              onClick={(e) => {
                if (e.target === e.currentTarget && (selectedJokerUid || selectedConsumableUid)) {
                  setSelectedJokerUid(null);
                  setSelectedConsumableUid(null);
                }
              }}
              className="flex-1 min-h-0 flex items-center justify-center relative"
            >
              {scoreSlam !== null && (
                <div className="absolute z-40 pointer-events-none font-display font-extrabold text-3xl sm:text-5xl text-[#f5c542] drop-shadow-[0_6px_0_rgba(0,0,0,0.75)] animate-score-slam">
                  +{formatBalatroNumber(scoreSlam)}
                </div>
              )}

              {scoringPlayedCards.length > 0 ? (
                <div className="flex items-center justify-center gap-1.5 sm:gap-3 py-2 sm:py-4 flex-wrap">
                  {scoringPlayedCards.map((c) => (
                    <PlayingCardView
                      key={c.id}
                      card={c}
                      highContrast={settings.highContrastSuits}
                      deckBackImage={DECK_MAP[run.deckId]?.image}
                      dimmed={scoringCardIdSet.size > 0 && !scoringCardIdSet.has(c.id)}
                      isScoringTrigger={activeTriggerUid === c.id}
                      triggerKey={triggerStepNonce}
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
                  <div className="px-3.5 py-1.5 rounded-xl bg-[#14532d]/90 border-2 border-[#4ade80] text-xs font-display font-bold text-[#bbf7d0] balatro-shadow pointer-events-none text-center">
                    {t.verdantHint}
                  </div>
                )
              )}

              {/* Active queued Skip Tags cleanly aligned on right edge */}
              {run.activeTags.length > 0 && (
                <div className="absolute right-0.5 sm:right-1 top-1 sm:top-auto sm:bottom-2 flex flex-col items-end gap-1 pointer-events-none z-20">
                  {run.activeTags.map((id, tidx) => {
                    const tagDef = SKIP_TAG_MAP[id];
                    if (!tagDef) return null;
                    return (
                      <div
                        key={`${id}_${tidx}`}
                        className="flex items-center gap-1 sm:gap-1.5 bg-[#1b2229]/90 border border-[#3f4d5b] rounded-lg px-2 py-0.5 sm:px-2.5 sm:py-1 balatro-shadow"
                      >
                        <SkipTagSprite tagId={id} className="w-4 h-4 sm:w-5 sm:h-5 object-contain" />
                        <span className="font-display font-bold text-[11px] sm:text-xs xl:text-sm text-amber-200">
                          {lang === 'tr' ? tagDef.nameTr : tagDef.name}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="playing-bottom-bar flex flex-col md:flex-row items-center md:items-end justify-between gap-2 md:gap-4 shrink-0">
              <div className="w-full md:flex-1 flex flex-col items-center gap-1.5 sm:gap-2.5 min-w-0">
                {(() => {
                  const visibleHand = isScoring
                    ? run.hand.filter((c) => !playedIdSet.has(c.id))
                    : run.hand;
                  const n = visibleHand.length;
                  const mid = (n - 1) / 2;
                  const spacingClass =
                    n >= 15
                      ? '-space-x-10 sm:-space-x-12'
                      : n >= 12
                        ? '-space-x-8 sm:-space-x-9'
                        : n >= 9
                          ? '-space-x-6 sm:-space-x-5'
                          : n >= 7
                            ? '-space-x-4 sm:-space-x-1.5'
                            : n >= 5
                              ? '-space-x-1.5 sm:gap-2'
                              : 'gap-1.5 sm:gap-2';
                  const handLocked = isScoring || isLossSettling || run.screen !== 'PLAYING';
                  return (
                    <>
                      <div className={`hand-fan flex items-center justify-center ${spacingClass} px-2 sm:px-3 pt-5 sm:pt-6 pb-1 min-h-[104px] sm:min-h-[136px] lg:min-h-[146px] xl:min-h-[172px] w-full`}>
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
                              triggerKey={triggerStepNonce}
                              justModified={modifiedCardIds.has(card.id)}
                              triggerBadge={
                                activeTriggerBadge?.uid === card.id
                                  ? { label: activeTriggerBadge.label, kind: activeTriggerBadge.kind }
                                  : null
                              }
                              fanAngle={fanAngle}
                              fanOffsetY={fanOffsetY}
                              lang={lang}
                              draggable={!handLocked && visibleHand.length > 1}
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
                      <div className="text-xs sm:text-sm font-mono-num font-bold text-white/85 balatro-text-shadow -mt-1">
                        {run.hand.length}/{getEffectiveHandSize(run)}
                      </div>
                    </>
                  );
                })()}

                <div className="playing-actions w-full flex items-center justify-center gap-1.5 sm:gap-3.5 flex-wrap">
                  <button
                    type="button"
                    onClick={handlePlayHand}
                    disabled={isScoring || isLossSettling || run.screen !== 'PLAYING' || selectedHandCards.length === 0 || run.handsLeft <= 0}
                    className="min-w-[96px] sm:min-w-[144px] xl:min-w-[174px] px-3.5 sm:px-7 py-2.5 sm:py-3.5 xl:py-4 rounded-xl bg-[#009dff] disabled:bg-[#333f4b] disabled:text-slate-400 text-white font-display font-bold text-sm sm:text-lg xl:text-xl uppercase tracking-wide balatro-btn shadow-[0_5px_0_#005b99] cursor-pointer min-h-[44px]"
                  >
                    {t.playHand}
                  </button>

                  <div className="playing-sort-box balatro-panel rounded-xl px-2 sm:px-2.5 py-1 sm:py-1.5 flex flex-col items-center gap-0.5 sm:gap-1">
                    <span className="text-[10px] sm:text-xs xl:text-sm font-display font-bold text-slate-200 leading-none">
                      {t.sortHand}
                    </span>
                    <div className="flex items-center gap-1 sm:gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleSort('rank')}
                        disabled={isScoring || isLossSettling || run.screen !== 'PLAYING'}
                        className={`px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-lg font-display font-bold text-xs sm:text-sm cursor-pointer disabled:opacity-50 ${
                          run.sortMode === 'rank' ? 'bg-[#f59e0b] text-white balatro-text-shadow' : 'bg-[#1b2229] text-slate-300'
                        }`}
                      >
                        {t.rank}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSort('suit')}
                        disabled={isScoring || isLossSettling || run.screen !== 'PLAYING'}
                        className={`px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-lg font-display font-bold text-xs sm:text-sm cursor-pointer disabled:opacity-50 ${
                          run.sortMode === 'suit' ? 'bg-[#f59e0b] text-white balatro-text-shadow' : 'bg-[#1b2229] text-slate-300'
                        }`}
                      >
                        {t.suit}
                      </button>
                    </div>
                  </div>

                  {selectedCardIds.length > (ceruleanLockedId ? 1 : 0) && (
                    <button
                      type="button"
                      onClick={deselectHandCards}
                      disabled={isScoring || isLossSettling || run.screen !== 'PLAYING'}
                      className="px-3 sm:px-4 py-2.5 sm:py-3 xl:py-3.5 rounded-xl bg-[#34404d] hover:bg-[#435262] disabled:opacity-50 text-slate-100 font-display font-bold text-xs sm:text-sm uppercase balatro-btn cursor-pointer min-h-[44px]"
                    >
                      {t.deselect}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleDiscard}
                    disabled={isScoring || isLossSettling || run.screen !== 'PLAYING' || selectedHandCards.length === 0 || run.discardsLeft <= 0}
                    className="min-w-[96px] sm:min-w-[144px] xl:min-w-[174px] px-3.5 sm:px-7 py-2.5 sm:py-3.5 xl:py-4 rounded-xl bg-[#fe5f55] disabled:bg-[#333f4b] disabled:text-slate-400 text-white font-display font-bold text-sm sm:text-lg xl:text-xl uppercase tracking-wide balatro-btn shadow-[0_5px_0_#a32821] cursor-pointer min-h-[44px]"
                  >
                    {t.discard}
                  </button>

                  {/* Mobile Deck Inspector Button */}
                  <button
                    type="button"
                    onClick={() => {
                      audio.buttonClick();
                      setShowDeckModal(true);
                    }}
                    className="portrait-deck-btn md:hidden px-2.5 py-2 rounded-xl bg-[#222a32] border-2 border-[#4e5e6e] text-white font-mono-num font-bold text-xs balatro-btn cursor-pointer min-h-[44px] flex items-center gap-1.5"
                    title={t.deckPreview}
                  >
                    <div className="w-4 h-5 rounded-sm overflow-hidden shrink-0">
                      <DeckSprite deckId={run.deckId} className="w-full h-full object-contain pixelated" />
                    </div>
                    <span>
                      {run.drawPile.length}/{run.fullDeck.length}
                    </span>
                  </button>
                </div>
              </div>

              {/* 3D Layered Deck Pile with Card Counter Below (Tablet/Desktop/iPhone Landscape) */}
              <div className="landscape-deck-pile hidden md:flex flex-col items-center gap-1.5 shrink-0 pr-2 pb-1">
                <button
                  type="button"
                  onClick={() => {
                    audio.buttonClick();
                    setShowDeckModal(true);
                  }}
                  className="relative balatro-card-md cursor-pointer group"
                  title={t.deckPreview}
                >
                  <div className="absolute inset-0 translate-x-2 translate-y-2 rounded-[inherit] bg-[#e2e8f0] border border-slate-500/70 opacity-75" />
                  <div className="absolute inset-0 translate-x-1 translate-y-1 rounded-[inherit] bg-[#f1f5f9] border border-slate-400/80 opacity-90" />
                  <div className="relative w-full h-full rounded-[inherit] overflow-hidden drop-shadow-[0_6px_0_rgba(0,0,0,0.45)] group-hover:-translate-y-1 transition-transform">
                    <DeckSprite deckId={run.deckId} className="w-full h-full object-contain pixelated" />
                  </div>
                </button>
                <span className="font-mono-num font-bold text-sm text-white/90 balatro-text-shadow">
                  {run.drawPile.length}/{run.fullDeck.length}
                </span>
              </div>
            </div>
          </>
        )}

        {!run.openPack && (run.screen === 'CASH_OUT' || run.screen === 'VICTORY') && run.cashOut && (() => {
          const interestCap = run.vouchers.includes('money_tree')
            ? 20
            : run.vouchers.includes('seed_money')
              ? 10
              : 5;
          const toTheMoonCount = run.jokers.filter((j) => !j.debuffed && j.defId === 'to_the_moon').length;
          const perFive = 1 + toTheMoonCount;
          const renderDollars = (amt: number) => {
            if (amt <= 0) return '$0';
            if (amt <= 10) return '$'.repeat(amt);
            return `$${amt}`;
          };
          return (
            <div className="cashout-wrap flex-1 min-h-0 overflow-y-auto flex flex-col sm:flex-row items-center sm:items-end justify-start sm:justify-center gap-3 sm:gap-4 pt-1 sm:pt-2 pb-2 px-1">
              <div className="my-auto w-full sm:flex-1 flex items-center justify-center">
                <div className="cashout-panel w-full max-w-[540px] bg-[#222a32] border-2 border-[#4e5e6e] rounded-2xl px-3.5 py-3.5 sm:px-6 sm:py-5 shadow-[0_8px_0_rgba(0,0,0,0.5)] flex flex-col gap-2.5 sm:gap-3 animate-panel-slide-up">
                  <div className="flex justify-center">
                    <button
                      type="button"
                      onClick={handleCashOut}
                      disabled={run.screen === 'VICTORY'}
                      className="w-full sm:w-[82%] py-3 sm:py-3.5 rounded-xl bg-[#f59e0b] disabled:opacity-60 text-white balatro-text-shadow font-display font-bold text-xl sm:text-2xl xl:text-[32px] tracking-wide balatro-btn shadow-[0_6px_0_#995c00] cursor-pointer leading-none"
                    >
                      {t.cashOut}: {run.cashOut.total < 0 ? `-$${Math.abs(run.cashOut.total)}` : `$${run.cashOut.total}`}
                    </button>
                  </div>

                  {/* Defeated Blind + Score at least + Blind Reward */}
                  <div className="flex items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <BlindChipSprite
                        blindIndex={run.blindIndex}
                        bossBlindId={run.bossBlindId}
                        className="w-12 h-12 xl:w-14 xl:h-14 object-contain shrink-0 drop-shadow-[0_4px_4px_rgba(0,0,0,0.75)]"
                      />
                      <div className="flex flex-col">
                        <span className="text-xs xl:text-sm font-display font-bold text-slate-200 leading-none">
                          {t.scoreAtLeast}
                        </span>
                        <div className="flex items-center gap-1.5 mt-1">
                          <PokerChipGlyph className="w-6 h-6" variant="red" />
                          <span className="font-mono-num font-extrabold text-2xl xl:text-[28px] text-[#fe5f55] balatro-text-shadow leading-none">
                            {formatBalatroNumber(run.targetScore)}
                          </span>
                        </div>
                      </div>
                    </div>
                    <span className="font-mono-num font-extrabold text-xl xl:text-2xl text-[#f5c542] tracking-tighter balatro-text-shadow shrink-0">
                      {renderDollars(run.cashOut.blindReward)}
                    </span>
                  </div>

                  {/* Dotted Balatro Separator */}
                  <div className="border-b-[3px] border-dotted border-slate-500/65 my-0.5" />

                  {/* Breakdown Rows */}
                  <div className="flex flex-col gap-2">
                    {run.cashOut.handsReward > 0 && (
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="min-w-[26px] font-mono-num font-extrabold text-xl xl:text-2xl text-[#009dff] balatro-text-shadow leading-none">
                            {run.handsLeft}
                          </span>
                          <span className="font-display font-bold text-sm xl:text-base text-slate-100 leading-tight">
                            {t.remainingHands} (${run.deckId === 'green' ? 2 : 1} {lang === 'tr' ? 'adet' : 'each'})
                          </span>
                        </div>
                        <span className="font-mono-num font-extrabold text-lg xl:text-xl text-[#f5c542] tracking-tighter balatro-text-shadow shrink-0">
                          {renderDollars(run.cashOut.handsReward)}
                        </span>
                      </div>
                    )}

                    {run.cashOut.discardsReward > 0 && (
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="min-w-[26px] font-mono-num font-extrabold text-xl xl:text-2xl text-[#fe5f55] balatro-text-shadow leading-none">
                            {run.discardsLeft}
                          </span>
                          <span className="font-display font-bold text-sm xl:text-base text-slate-100 leading-tight">
                            {t.remainingDiscards} ($1 {lang === 'tr' ? 'adet' : 'each'})
                          </span>
                        </div>
                        <span className="font-mono-num font-extrabold text-lg xl:text-xl text-[#f5c542] tracking-tighter balatro-text-shadow shrink-0">
                          {renderDollars(run.cashOut.discardsReward)}
                        </span>
                      </div>
                    )}

                    {run.cashOut.interestReward > 0 && (
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="min-w-[26px] font-mono-num font-extrabold text-xl xl:text-2xl text-[#f5c542] balatro-text-shadow leading-none">
                            {run.cashOut.interestReward}
                          </span>
                          <span className="font-display font-bold text-sm xl:text-base text-slate-100 leading-tight">
                            {lang === 'tr'
                              ? `Her $5 için ${perFive} faiz (en fazla ${interestCap})`
                              : `${perFive} interest per $5 (${interestCap} max)`}
                          </span>
                        </div>
                        <span className="font-mono-num font-extrabold text-lg xl:text-xl text-[#f5c542] tracking-tighter balatro-text-shadow shrink-0">
                          {renderDollars(run.cashOut.interestReward)}
                        </span>
                      </div>
                    )}

                    {run.cashOut.jokerRewards.map((jr, i) => (
                      <div key={i} className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="min-w-[26px] font-mono-num font-extrabold text-xl xl:text-2xl text-[#f5c542] balatro-text-shadow leading-none">
                            ${jr.amount}
                          </span>
                          <span className="font-display font-bold text-sm xl:text-base text-slate-100 leading-tight truncate">
                            {jr.name}
                          </span>
                        </div>
                        <span className="font-mono-num font-extrabold text-lg xl:text-xl text-[#f5c542] tracking-tighter balatro-text-shadow shrink-0">
                          {renderDollars(jr.amount)}
                        </span>
                      </div>
                    ))}

                    {run.cashOut.tagRewards.map((tr, i) => (
                      <div key={i} className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="min-w-[26px] font-mono-num font-extrabold text-xl xl:text-2xl text-[#f5c542] balatro-text-shadow leading-none">
                            ${tr.amount}
                          </span>
                          <span className="font-display font-bold text-sm xl:text-base text-slate-100 leading-tight truncate">
                            {tr.name}
                          </span>
                        </div>
                        <span className="font-mono-num font-extrabold text-lg xl:text-xl text-[#f5c542] tracking-tighter balatro-text-shadow shrink-0">
                          {renderDollars(tr.amount)}
                        </span>
                      </div>
                    ))}

                    {(run.cashOut.rentalFees ?? 0) > 0 && (
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="min-w-[26px] font-mono-num font-extrabold text-xl xl:text-2xl text-[#fe5f55] balatro-text-shadow leading-none">
                            -${run.cashOut.rentalFees}
                          </span>
                          <span className="font-display font-bold text-sm xl:text-base text-rose-300 leading-tight">
                            {t.rentalFees}
                          </span>
                        </div>
                        <span className="font-mono-num font-extrabold text-lg xl:text-xl text-[#fe5f55] balatro-text-shadow shrink-0">
                          -${run.cashOut.rentalFees}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Bottom-right Deck Pile + Active Skip Tags */}
              <div className="flex items-center sm:items-end gap-2.5 shrink-0 pb-1 sm:pb-0">
                <button
                  type="button"
                  onClick={() => {
                    audio.buttonClick();
                    setShowDeckModal(true);
                  }}
                  className="sm:hidden px-3 py-2 rounded-xl bg-[#222a32] border-2 border-[#4e5e6e] text-white font-mono-num font-bold text-xs balatro-btn cursor-pointer flex items-center gap-1.5"
                  title={t.deckPreview}
                >
                  <div className="w-4 h-5 rounded-sm overflow-hidden shrink-0">
                    <DeckSprite deckId={run.deckId} className="w-full h-full object-contain pixelated" />
                  </div>
                  <span>
                    {run.drawPile.length}/{run.fullDeck.length}
                  </span>
                </button>
                <div className="hidden sm:flex flex-col items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      audio.buttonClick();
                      setShowDeckModal(true);
                    }}
                    className="relative balatro-card-md cursor-pointer group"
                    title={t.deckPreview}
                  >
                    <div className="absolute inset-0 translate-x-2 translate-y-2 rounded-[inherit] bg-[#e2e8f0] border border-slate-500/70 opacity-75" />
                    <div className="absolute inset-0 translate-x-1 translate-y-1 rounded-[inherit] bg-[#f1f5f9] border border-slate-400/80 opacity-90" />
                    <div className="relative w-full h-full rounded-[inherit] overflow-hidden drop-shadow-[0_6px_0_rgba(0,0,0,0.45)] group-hover:-translate-y-1 transition-transform">
                      <DeckSprite deckId={run.deckId} className="w-full h-full object-contain pixelated" />
                    </div>
                  </button>
                  <span className="font-mono-num font-bold text-sm text-white/90 balatro-text-shadow">
                    {run.drawPile.length}/{run.fullDeck.length}
                  </span>
                </div>
                {run.activeTags.length > 0 && (
                  <div className="flex sm:flex-col gap-1.5 sm:pb-6">
                    {run.activeTags.slice(-4).map((id, tidx) => (
                      <div
                        key={`${id}_${tidx}`}
                        className="w-8 h-8 rounded-lg bg-[#1b2229]/90 border border-[#3f4d5b] p-1 flex items-center justify-center balatro-shadow"
                        title={SKIP_TAG_MAP[id]?.[lang === 'tr' ? 'nameTr' : 'name'] ?? id}
                      >
                        <SkipTagSprite tagId={id} className="w-full h-full object-contain" />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {!run.openPack && run.screen === 'SHOP' && (
          <div className="flex-1 min-h-0 overflow-y-auto flex items-start justify-center py-1 px-0.5">
            <div className="my-auto w-full max-w-5xl balatro-panel !border-[#fe5f55]/80 rounded-2xl p-2.5 sm:p-3 xl:p-4 flex flex-col gap-2.5 xl:gap-3.5">
              <div className="shop-top-row flex flex-col md:flex-row items-stretch gap-2.5 sm:gap-3 xl:gap-4">
                <div className="shop-actions w-full md:w-44 xl:w-52 grid grid-cols-2 md:flex md:flex-col gap-2 md:gap-2.5 justify-center">
                  <button
                    type="button"
                    onClick={handleNextRoundFromShop}
                    className="py-2.5 md:py-4 xl:py-5 rounded-xl bg-[#fe5f55] text-white font-display font-bold text-base sm:text-lg md:text-xl xl:text-2xl uppercase tracking-wide balatro-btn shadow-[0_5px_0_#a32821] cursor-pointer leading-tight min-h-[44px]"
                  >
                    {t.nextRound}
                  </button>
                  <button
                    type="button"
                    onClick={handleRerollShop}
                    disabled={run.freeRerollsLeft === 0 && run.money - run.rerollCost < minMoney}
                    className="py-2.5 md:py-3 xl:py-3.5 rounded-xl bg-[#22c55e] disabled:bg-[#333f4b] disabled:text-slate-400 text-[#052e16] font-display font-bold text-base sm:text-lg xl:text-xl uppercase balatro-btn shadow-[0_5px_0_#15803d] cursor-pointer min-h-[44px]"
                  >
                    {t.reroll}{' '}
                    {run.freeRerollsLeft > 0 ? t.free : `$${run.rerollCost}`}
                  </button>
                </div>

                <div className="shop-tray flex-1 balatro-well rounded-2xl p-2 sm:p-2.5 xl:p-3.5 flex items-center justify-around gap-2 sm:gap-3 flex-wrap min-h-[134px] sm:min-h-[172px] xl:min-h-[208px]">
                  {run.shopItems.map((item) => {
                    if (item.sold) {
                      return <div key={item.uid} className="hidden sm:block balatro-card-md opacity-0" />;
                    }
                    const canAfford = run.money - item.cost >= minMoney;
                    return (
                      <div key={item.uid} className="flex flex-col items-center gap-1">
                        <div className="px-3 py-0.5 rounded-md bg-[#11161c] border-2 border-[#f5c542] font-mono-num font-bold text-sm xl:text-base text-[#f5c542] balatro-shadow">
                          {item.cost === 0 ? t.free : `$${item.cost}`}
                        </div>

                        {item.type === 'joker' && item.joker && (
                          <JokerCardView
                            joker={item.joker}
                            lang={lang}
                            runState={run}
                            tooltipSide="bottom"
                          />
                        )}
                        {item.type === 'consumable' && item.consumable && (
                          <ConsumableCardView
                            item={item.consumable}
                            lang={lang}
                            tooltipSide="bottom"
                          />
                        )}
                        {item.type === 'playing_card' && item.playingCard && (
                          <PlayingCardView
                            card={item.playingCard}
                            highContrast={settings.highContrastSuits}
                            lang={lang}
                            tooltipSide="bottom"
                          />
                        )}

                        <div className="flex items-center gap-1.5 mt-0.5">
                          <button
                            type="button"
                            onClick={() => handleBuyShopItem(item, false)}
                            disabled={!canAfford}
                            className={`px-4 py-1.5 rounded-lg font-display font-bold text-sm xl:text-base uppercase balatro-btn cursor-pointer leading-none ${
                              canAfford
                                ? 'bg-[#f59e0b] text-black shadow-[0_4px_0_#995c00]'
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
                                className={`px-3 py-1.5 rounded-lg font-display font-bold text-sm xl:text-base uppercase balatro-btn cursor-pointer leading-none ${
                                  canAfford
                                    ? 'bg-[#fe5f55] text-white shadow-[0_4px_0_#a32821]'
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

              <div className="shop-bottom-grid grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3 xl:gap-4">
                <div className="shop-tray balatro-well rounded-2xl p-2 sm:p-2.5 xl:p-3.5 flex items-center justify-center gap-3 sm:gap-4 min-h-[126px] sm:min-h-[158px] xl:min-h-[190px] relative">
                  <div className="hidden sm:flex items-center justify-center px-2 py-5 rounded-xl bg-[#222b35] border border-amber-400/35 text-xs xl:text-sm font-display font-bold uppercase tracking-widest text-amber-300 [writing-mode:vertical-rl] rotate-180 select-none">
                    {t.vouchers}
                  </div>
                  <div className="flex items-center justify-center gap-3 flex-wrap flex-1">
                    {(() => {
                      const shopVoucherList = [
                        ...(run.shopVoucherId ? [run.shopVoucherId] : []),
                        ...(run.shopExtraVoucherIds ?? []),
                      ];
                      if (shopVoucherList.length === 0) {
                        return (
                          <span className="text-base text-slate-400 font-display font-bold">
                            {lang === 'tr' ? 'TÜKENDİ' : 'REDEEMED'}
                          </span>
                        );
                      }
                      const discount = getShopDiscountFactor(run.vouchers);
                      return shopVoucherList.map((vid) => {
                        const vBase = VOUCHER_MAP[vid]?.cost ?? 10;
                        const vCost = discount < 1 ? Math.max(1, Math.floor(vBase * discount)) : vBase;
                        return (
                          <VoucherCardView
                            key={vid}
                            voucherId={vid}
                            lang={lang}
                            cost={vCost}
                            onBuy={() => handleBuyVoucher(vid)}
                            canAfford={run.money - vCost >= minMoney}
                          />
                        );
                      });
                    })()}
                  </div>
                </div>

                <div className="shop-tray balatro-well rounded-2xl p-2 sm:p-2.5 xl:p-3.5 flex items-center justify-center gap-4 sm:gap-5 xl:gap-7 min-h-[126px] sm:min-h-[158px] xl:min-h-[190px]">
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
                    <span className="text-base text-slate-400 font-display font-bold">
                      {lang === 'tr' ? 'PAKET YOK' : 'EMPTY'}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {run.openPack && (
          <div className="pack-wrap flex-1 min-h-0 overflow-y-auto flex flex-col items-center justify-start px-2 sm:px-4 py-2 gap-2.5 sm:gap-3.5 xl:gap-5 relative z-20">
            <div className="text-center mt-auto">
              <h2 className="font-display font-bold text-2xl sm:text-3xl xl:text-4xl text-white drop-shadow">
                {run.openPack.pack.size === 'Normal' ? '' : run.openPack.pack.size + ' '}
                {run.openPack.pack.kind} Pack
              </h2>
              <p className="text-xs sm:text-sm xl:text-base text-amber-300 font-display font-bold mt-0.5 sm:mt-1">
                {t.chooseUpTo}: {run.openPack.picksRemaining}
              </p>
            </div>

            <div className="pack-grid w-full max-w-4xl bg-[#1a222b]/95 border-[3px] sm:border-4 border-[#3a4654] rounded-2xl p-3 sm:p-4 xl:p-6 flex items-center justify-center gap-3 sm:gap-4 xl:gap-6 flex-wrap balatro-shadow">
              {run.openPack.options.map((opt, optIdx) => {
                if (opt.taken) {
                  return (
                    <div
                      key={opt.uid}
                      className="balatro-card-md border-2 border-dashed border-slate-600 opacity-30"
                    />
                  );
                }
                return (
                  <div
                    key={opt.uid}
                    style={{ animationDelay: `${optIdx * 85}ms` }}
                    className="flex flex-col items-center gap-2 sm:gap-2.5 animate-pack-reveal"
                  >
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
                      disabled={isPackClosing}
                      onClick={() => handlePickPackOption(opt.uid)}
                      className="px-4 sm:px-5 py-2 rounded-lg bg-[#009dff] disabled:bg-slate-600 text-white font-display font-bold text-xs xl:text-sm uppercase balatro-btn shadow-[0_4px_0_#005b99] cursor-pointer min-h-[38px]"
                    >
                      {opt.type === 'consumable' ? t.use : t.select}
                    </button>
                  </div>
                );
              })}
            </div>

            {(run.openPack.pack.kind === 'Arcana' || run.openPack.pack.kind === 'Spectral') &&
              run.hand.length > 0 && (
                <div className="flex flex-col items-center gap-2 w-full">
                  <span className="text-xs font-display font-bold text-slate-300 uppercase">
                    {t.selectTargetCards}
                  </span>
                  <div className="flex items-center justify-center -space-x-4 sm:-space-x-2 flex-wrap gap-y-2 px-1">
                    {run.hand.map((c) => (
                      <PlayingCardView
                        key={c.id}
                        card={c}
                        selected={selectedCardIds.includes(c.id)}
                        justModified={modifiedCardIds.has(c.id)}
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
              disabled={isPackClosing}
              onClick={handleSkipPack}
              className="mb-auto px-8 sm:px-10 py-2.5 sm:py-3 rounded-xl bg-[#fe5f55] disabled:bg-slate-600 text-white font-display font-bold text-base sm:text-lg xl:text-xl uppercase balatro-btn shadow-[0_5px_0_#a32821] cursor-pointer min-h-[44px]"
            >
              {t.skipPack}
            </button>
          </div>
        )}

        {/* Pack Tear / Burst VFX Overlay */}
        {packBurst && (
          <div
            key={packBurst.uid}
            className="fixed inset-0 z-[85] pointer-events-none flex items-center justify-center"
          >
            <div className="w-40 h-40 rounded-full border-4 border-[#f5c542] animate-ring-shockwave" />
            <div className="absolute animate-pack-burst flex flex-col items-center">
              <div className="balatro-card-lg rounded-2xl overflow-hidden border-4 border-[#f5c542] bg-[#1a222b] p-2 drop-shadow-[0_12px_28px_rgba(245,197,66,0.55)]">
                <BoosterPackView
                  pack={packBurst.pack}
                  lang={lang}
                  onBuy={() => {}}
                  canAfford={true}
                  hidePrice
                />
              </div>
            </div>
          </div>
        )}

        {/* Consumable Use / Planet Level-Up / Nope VFX Overlay */}
        {consumableFx && CONSUMABLE_MAP[consumableFx.defId] && (
          <div
            key={consumableFx.uid}
            className="fixed inset-0 z-[86] pointer-events-none flex items-center justify-center"
          >
            <div
              className={`w-36 h-36 rounded-full border-4 animate-ring-shockwave ${
                consumableFx.isNope
                  ? 'border-[#fe5f55]'
                  : CONSUMABLE_MAP[consumableFx.defId].kind === 'planet'
                    ? 'border-[#38bdf8]'
                    : CONSUMABLE_MAP[consumableFx.defId].kind === 'spectral'
                      ? 'border-[#a855f7]'
                      : 'border-[#f5c542]'
              }`}
            />
            <div className="absolute flex flex-col items-center gap-3 animate-consumable-use">
              <div
                className={`balatro-card-md rounded-xl overflow-hidden border-2 bg-[#161c24] ${
                  consumableFx.isNope
                    ? 'border-[#fe5f55]'
                    : CONSUMABLE_MAP[consumableFx.defId].kind === 'planet'
                      ? 'border-[#38bdf8]'
                      : 'border-[#f5c542]'
                } drop-shadow-[0_10px_24px_rgba(0,0,0,0.75)]`}
              >
                <ConsumableSpriteImage
                  def={CONSUMABLE_MAP[consumableFx.defId]}
                  className="w-full h-full object-contain"
                />
              </div>
              {consumableFx.statusText && (
                <div
                  className={`px-4 py-1.5 rounded-xl font-display font-extrabold text-xl uppercase tracking-wide balatro-shadow balatro-text-shadow ${
                    consumableFx.isNope
                      ? 'bg-[#fe5f55] text-white'
                      : CONSUMABLE_MAP[consumableFx.defId].kind === 'planet'
                        ? 'bg-[#009dff] text-white'
                        : 'bg-[#a855f7] text-white'
                  }`}
                >
                  {consumableFx.statusText}
                </div>
              )}
            </div>
          </div>
        )}
          {(run.screen === 'GAME_OVER' || run.screen === 'VICTORY') && (
            <EndScreenModal
              state={run}
              lang={lang}
              isVictory={run.screen === 'VICTORY'}
              onContinueEndless={
                run.screen === 'VICTORY'
                  ? () => setRun(enterShop({ ...run, cashOut: null, endlessMode: true }))
                  : undefined
              }
              onNewRun={() => setShowNewRun(true)}
              onMainMenu={() => {
                if (gameOverTimerRef.current) {
                  window.clearTimeout(gameOverTimerRef.current);
                  gameOverTimerRef.current = null;
                }
                setIsLossSettling(false);
                setRun(null);
              }}
            />
          )}
        </div>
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
          onResetProgress={handleResetProgress}
          cloudUser={cloudUser}
          onSignInGoogle={handleSignInGoogle}
          onSignOut={handleSignOut}
          cloudBusy={cloudBusy}
          onMainMenu={() => {
            if (gameOverTimerRef.current) {
              window.clearTimeout(gameOverTimerRef.current);
              gameOverTimerRef.current = null;
            }
            setIsLossSettling(false);
            setShowOptions(false);
            setRun(null);
          }}
          onClose={() => setShowOptions(false)}
        />
      )}

      {showNewRun && (
        <NewRunModal
          lang={lang}
          progress={progress}
          onStart={handleStartNewRun}
          onClose={() => setShowNewRun(false)}
        />
      )}
      <OfflineIndicator lang={lang} />
    </div>
  );
}
