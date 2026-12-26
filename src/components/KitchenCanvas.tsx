import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Droplets,
  Flame,
  Power,
  RotateCcw,
  Sparkles,
  Utensils,
} from 'lucide-react';
import {
  drawCatPawHold,
  drawCeramicBowl,
  drawChefKnife,
  drawFinishedDishIcon,
  drawGuideHand,
  drawHeatFlame,
  drawIngredientOnBoard,
  drawKitchenBackdrop,
  drawRealVessel,
  drawRoundedRect,
  drawSeasoningContainer,
  drawStoveKnob,
  drawWoodenBoard,
  getCookedColor,
  lerpColor,
  LOGICAL_H,
  LOGICAL_W,
} from '../canvas/foodRenderer';
import { ParticleSystem } from '../canvas/particles';
import { evaluateSeasoning } from '../engine/recipeEngine';
import {
  HeatLevel,
  RecipeDefinition,
  SeasoningId,
  SeasoningSpec,
  StepDefinition,
  StepTelemetry,
} from '../types/game';
import { audioManager } from '../utils/audioManager';

interface KitchenCanvasProps {
  recipe: RecipeDefinition;
  step: StepDefinition;
  stepKey: string;
  onCompleteStep: (telemetry: StepTelemetry) => void;
}

interface DustSpot {
  x: number;
  y: number;
  r: number;
  alpha: number;
}

interface FoamBlob {
  x: number;
  y: number;
  r: number;
  alive: boolean;
}

interface QuailShellPiece {
  eggIdx: number;
  ox: number;
  oy: number;
  r: number;
  removed: boolean;
}

const SEASONING_META: Record<
  SeasoningId,
  { color: string; shortLabel: string; icon: string }
> = {
  nuoc_mam: { color: '#C46C22', shortLabel: 'Nước mắm', icon: '🫗' },
  duong: { color: '#FFFDF5', shortLabel: 'Đường', icon: '🍚' },
  muoi: { color: '#E1EEF5', shortLabel: 'Hạt nêm', icon: '🧂' },
  nuoc_mau: { color: '#6E2D12', shortLabel: 'Nước màu', icon: '🍯' },
  tieu: { color: '#4A433D', shortLabel: 'Tiêu xay', icon: '🌶️' },
};

const HEAT_LABELS: Array<{ level: HeatLevel; label: string; color: string }> = [
  { level: 0, label: 'Tắt Bếp', color: 'bg-[#5A524C] text-white' },
  { level: 1, label: 'Lửa Nhỏ', color: 'bg-[#3C9EE7] text-white' },
  { level: 2, label: 'Lửa Vừa', color: 'bg-[#F4A236] text-white' },
  { level: 3, label: 'Lửa Lớn', color: 'bg-[#E1523D] text-white' },
];

export const KitchenCanvas: React.FC<KitchenCanvasProps> = ({
  recipe,
  step,
  stepKey,
  onCompleteStep,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef(new ParticleSystem());
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number>(0);
  const completedRef = useRef(false);

  const [faucetOn, setFaucetOn] = useState(false);
  const [washPct, setWashPct] = useState(0);
  const [chopDone, setChopDone] = useState(0);
  const [crackCount, setCrackCount] = useState(0);
  const [whiskPct, setWhiskPct] = useState(0);
  const [meatballsDone, setMeatballsDone] = useState(0);
  const [peeledPct, setPeeledPct] = useState(0);
  const [spoonSize, setSpoonSize] = useState<0.5 | 1>(1);
  const [seasonAdded, setSeasonAdded] = useState<Partial<Record<SeasoningId, number>>>({});
  const [heatLevel, setHeatLevel] = useState<HeatLevel>(0);
  const [donenessPct, setDonenessPct] = useState(0);
  const [cookBonusPct, setCookBonusPct] = useState(100);
  const [flipped, setFlipped] = useState(false);
  const [overcookedModal, setOvercookedModal] = useState(false);
  const [earlyOffWarning, setEarlyOffWarning] = useState(false);
  const [cookReadyNotice, setCookReadyNotice] = useState(false);
  const [garnishCount, setGarnishCount] = useState(0);
  const [addedPepperPlate, setAddedPepperPlate] = useState(false);
  const [platedDone, setPlatedDone] = useState(false);
  const [hintText, setHintText] = useState('');

  const simRef = useRef({
    time: 0,
    lastInteractTime: 0,
    pointerDown: false,
    px: LOGICAL_W / 2,
    py: LOGICAL_H / 2,
    prevPx: LOGICAL_W / 2,
    prevPy: LOGICAL_H / 2,

    // Wash
    faucetOn: false,
    ingX: 480,
    ingY: 375,
    dust: [] as DustSpot[],
    cleanPct: 0,

    // Chop
    chopCount: 0,
    totalChops: 5,
    chopScores: [] as number[],
    chopDip: 0,

    // Egg crack
    meterPos: 0.15,
    meterDir: 1,
    crackCount: 0,
    shellSplitTimer: 0,
    shellDroplet: false,
    crackScores: [] as number[],

    // Whisk / Roll meat
    whiskProgress: 0,
    lastAngle: null as number | null,
    meatballs: 0,
    currentBallProgress: 0,

    // Peel quail eggs
    shells: [] as QuailShellPiece[],

    // Seasoning pour animation
    pourTimer: 0,
    pourColor: '#D9822B',
    pourFromX: 480,

    // Cook
    heat: 0 as HeatLevel,
    doneness: 0,
    flipped: false,
    flipAnim: 0,
    crispness: 100,
    stirCooldown: 0,
    foam: [] as FoamBlob[],
    foamCleared: 0,
    overcooked: false,
    turnOffPrompted: false,
    lowerHeatPrompted: false,
    flipPrompted: false,
    skimPrompted: false,
    cookFinished: false,

    // Plate
    garnishes: [] as Array<{ x: number; y: number; isPepper?: boolean }>,
    dishX: 290,
    dishY: 332,
    draggingDish: false,
    plated: false,
  });

  const getSeasonContainerPositions = useCallback(() => {
    const specs = step.seasoningSpecs ?? [];
    const total = specs.length;
    const gap = total >= 4 ? 148 : total === 3 ? 176 : 210;
    const startX = 480 - ((total - 1) * gap) / 2;
    return specs.map((spec, idx) => ({ spec, x: startX + idx * gap, y: 122 }));
  }, [step.seasoningSpecs]);

  const resetStepState = useCallback(() => {
    completedRef.current = false;
    particlesRef.current.clear();
    audioManager.stopAllCookingLoops();

    const dustSpots: DustSpot[] = [];
    for (let i = 0; i < 12; i++) {
      dustSpots.push({
        x: (Math.random() - 0.5) * 185,
        y: (Math.random() - 0.5) * 76,
        r: 7 + Math.random() * 7,
        alpha: 0.92,
      });
    }

    const foamBlobs: FoamBlob[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * 2 * i) / 8 + Math.random() * 0.35;
      const rr = 34 + Math.random() * 68;
      foamBlobs.push({
        x: 480 + Math.cos(a) * rr,
        y: 334 + Math.sin(a) * rr * 0.75,
        r: 17 + Math.random() * 9,
        alive: true,
      });
    }

    const shells: QuailShellPiece[] = [];
    for (let e = 0; e < 3; e++) {
      for (let s = 0; s < 4; s++) {
        shells.push({
          eggIdx: e,
          ox: (s % 2 === 0 ? -15 : 15) + (Math.random() - 0.5) * 7,
          oy: (s < 2 ? -18 : 16) + (Math.random() - 0.5) * 7,
          r: 17,
          removed: false,
        });
      }
    }

    simRef.current = {
      time: 0,
      lastInteractTime: 0,
      pointerDown: false,
      px: 480,
      py: 260,
      prevPx: 480,
      prevPy: 260,
      faucetOn: false,
      ingX: 480,
      ingY: 372,
      dust: dustSpots,
      cleanPct: 0,
      chopCount: 0,
      totalChops: step.chopCount ?? 5,
      chopScores: [],
      chopDip: 0,
      meterPos: 0.15,
      meterDir: 1,
      crackCount: 0,
      shellSplitTimer: 0,
      shellDroplet: false,
      crackScores: [],
      whiskProgress: 0,
      lastAngle: null,
      meatballs: 0,
      currentBallProgress: 0,
      shells,
      pourTimer: 0,
      pourColor: '#D9822B',
      pourFromX: 480,
      heat: 0,
      doneness: 0,
      flipped: false,
      flipAnim: 0,
      crispness: step.cookSubType === 'sweet_soup' ? 20 : 100,
      stirCooldown: 0,
      foam: foamBlobs,
      foamCleared: 0,
      overcooked: false,
      turnOffPrompted: false,
      lowerHeatPrompted: false,
      flipPrompted: false,
      skimPrompted: false,
      cookFinished: false,
      garnishes: [],
      dishX: 280,
      dishY: 332,
      draggingDish: false,
      plated: false,
    };

    setFaucetOn(false);
    setWashPct(0);
    setChopDone(0);
    setCrackCount(0);
    setWhiskPct(0);
    setMeatballsDone(0);
    setPeeledPct(0);
    setSpoonSize(1);
    setSeasonAdded({});
    setHeatLevel(0);
    setDonenessPct(0);
    setCookBonusPct(step.cookSubType === 'sweet_soup' ? 20 : 100);
    setFlipped(false);
    setOvercookedModal(false);
    setEarlyOffWarning(false);
    setCookReadyNotice(false);
    setGarnishCount(0);
    setAddedPepperPlate(false);
    setPlatedDone(false);

    if (step.mechanic === 'wash') setHintText('Chạm cần gạt vòi nước cổ ngỗng rồi chà rổ nguyên liệu dưới dòng nước!');
    else if (step.mechanic === 'chop') setHintText('Cầm dao bếp vuốt cắt qua từng vạch nét đứt đang sáng!');
    else if (step.mechanic === 'crack_egg') setHintText('Chạm vào tô sứ lúc thanh chạy vào vùng màu xanh lá để tách vỏ trứng!');
    else if (step.mechanic === 'whisk_egg') setHintText('Xoay tròn đôi đũa tre trong lòng tô sứ để đánh bông trứng.');
    else if (step.mechanic === 'roll_meat') setHintText('Xoay tròn để vo 5 viên thịt bằm đặt sang đĩa sứ bên phải.');
    else if (step.mechanic === 'peel_quail') setHintText('Chạm/xoa lên các mảnh vỏ đốm nâu để bóc sạch 3 quả trứng cút.');
    else if (step.mechanic === 'season') setHintText('Chọn ½ hay 1 muỗng rồi chạm thẳng vào từng chai/hũ gia vị trên bàn!');
    else if (step.mechanic === 'cook') {
      if (step.cookSubType === 'sweet_soup') setHintText('Vặn lửa vừa nấu sôi rồi quét vá lưới hớt sạch bọt vào chén nhỏ!');
      else if (step.cookSubType === 'morning_glory') setHintText('Vặn lửa lớn rồi đảo rau liên tục bằng xẻng gỗ để giữ màu xanh giòn!');
      else if (step.cookSubType === 'braised_pork') setHintText('Đảo săn trên lửa vừa rồi hạ xuống LỬA NHỎ kho mềm cánh gián!');
      else setHintText('Vặn nút lửa trên mặt bếp, canh vùng xanh lá rồi vặn TẮT BẾP!');
    } else if (step.mechanic === 'plate') {
      setHintText('Rắc hành lá trang trí rồi kéo món ăn đặt vào mâm cơm gỗ tròn!');
    }
  }, [step]);

  useEffect(() => {
    resetStepState();
    return () => {
      audioManager.stopAllCookingLoops();
    };
  }, [stepKey, resetStepState]);

  const finishWithTelemetry = useCallback(
    (payload: StepTelemetry, delayMs = 650) => {
      if (completedRef.current) return;
      completedRef.current = true;
      audioManager.stopAllCookingLoops();
      audioManager.playSuccessChime();
      particlesRef.current.burstSparkles(480, 300, 16, '#FFD95A');
      window.setTimeout(() => {
        onCompleteStep(payload);
      }, delayMs);
    },
    [onCompleteStep]
  );

  const getLogicalCoords = (e: React.PointerEvent<HTMLCanvasElement>): { x: number; y: number } => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * LOGICAL_W,
      y: ((e.clientY - rect.top) / rect.height) * LOGICAL_H,
    };
  };

  const toggleFaucet = useCallback(() => {
    const s = simRef.current;
    s.faucetOn = !s.faucetOn;
    s.lastInteractTime = s.time;
    setFaucetOn(s.faucetOn);
    audioManager.setWaterFlow(s.faucetOn, 1);
  }, []);

  const handleSetHeat = useCallback(
    (level: HeatLevel) => {
      const s = simRef.current;
      if (s.overcooked) return;
      s.heat = level;
      s.lastInteractTime = s.time;
      setHeatLevel(level);
      setEarlyOffWarning(false);
      audioManager.playStoveClick(level > 0);

      if (step.cookSubType === 'sweet_soup' || step.cookSubType === 'braised_pork') {
        audioManager.setBoilLevel(level);
        audioManager.setSizzleLevel(0);
      } else {
        audioManager.setSizzleLevel(level);
        audioManager.setBoilLevel(0);
      }

      if (level === 0 && !s.cookFinished) {
        if (s.doneness >= 0.56 && s.doneness < 0.96) {
          s.cookFinished = true;
          const bonus =
            step.cookSubType === 'sweet_soup'
              ? Math.round((s.foamCleared / s.foam.length) * 100)
              : Math.round(s.crispness);
          finishWithTelemetry({
            stepId: step.id,
            doneness: s.doneness,
            cookBonus: Math.max(40, Math.min(100, bonus)),
            flipped: s.flipped,
            turnedOffStove: true,
            overcooked: false,
          });
        } else if (s.doneness > 0.02 && s.doneness < 0.56) {
          setEarlyOffWarning(true);
        }
      }
    },
    [finishWithTelemetry, step]
  );

  const handleFlipOmelette = useCallback(() => {
    const s = simRef.current;
    if (s.flipped || s.doneness < 0.22) return;
    s.flipped = true;
    s.flipAnim = 0.45;
    s.lastInteractTime = s.time;
    setFlipped(true);
    audioManager.playCeramicClink();
    particlesRef.current.burstSparkles(480, 325, 12, '#FFE27A');
  }, []);

  const handleFinishCookWithoutOff = useCallback(() => {
    const s = simRef.current;
    if (s.cookFinished) return;
    s.cookFinished = true;
    const turnedOff = s.heat === 0;
    const bonus =
      step.cookSubType === 'sweet_soup'
        ? Math.round((s.foamCleared / s.foam.length) * 100)
        : Math.round(s.crispness);
    finishWithTelemetry({
      stepId: step.id,
      doneness: s.doneness,
      cookBonus: Math.max(40, Math.min(100, bonus)),
      flipped: s.flipped,
      turnedOffStove: turnedOff,
      overcooked: s.overcooked,
    });
  }, [finishWithTelemetry, step]);

  const handleAddSeasoning = useCallback(
    (id: SeasoningId, fromX = 480) => {
      const s = simRef.current;
      s.lastInteractTime = s.time;
      s.pourTimer = 0.48;
      s.pourColor = SEASONING_META[id].color;
      s.pourFromX = fromX;
      audioManager.playSpoonPour();
      particlesRef.current.burstSparkles(480, 345, 7, SEASONING_META[id].color);
      setSeasonAdded((prev) => {
        const nextQty = Number(((prev[id] ?? 0) + spoonSize).toFixed(1));
        const updated = { ...prev, [id]: Math.min(3, nextQty) };
        const evalRes = evaluateSeasoning(step.seasoningSpecs ?? [], updated);
        if (evalRes.balance === 'salty' && (updated.nuoc_mam ?? 0) + (updated.muoi ?? 0) >= 2.0) {
          audioManager.playVoice('season_too_salty');
        }
        return updated;
      });
    },
    [spoonSize, step.seasoningSpecs]
  );

  const handleConfirmSeasoning = useCallback(() => {
    const specs = step.seasoningSpecs ?? [];
    const evalRes = evaluateSeasoning(specs, seasonAdded);
    if (evalRes.score >= 88 && !evalRes.addedPepper) {
      audioManager.playVoice('season_perfect');
    }
    finishWithTelemetry(
      {
        stepId: step.id,
        seasoningAdded: seasonAdded as Record<SeasoningId, number>,
        seasoningScore: evalRes.score,
        tasteBalance: evalRes.balance,
        addedPepper: evalRes.addedPepper,
      },
      750
    );
  }, [finishWithTelemetry, seasonAdded, step]);

  const handleGarnish = useCallback((isPepper: boolean) => {
    const s = simRef.current;
    s.lastInteractTime = s.time;
    const angle = Math.random() * Math.PI * 2;
    const rr = Math.random() * 58;
    s.garnishes.push({
      x: Math.cos(angle) * rr,
      y: Math.sin(angle) * rr * 0.72,
      isPepper,
    });
    if (isPepper) setAddedPepperPlate(true);
    setGarnishCount(s.garnishes.length);
    audioManager.playCeramicClink();
    particlesRef.current.burstSparkles(s.dishX, s.dishY, 6, isPepper ? '#75665A' : '#58B659');
  }, []);

  const handleSnapPlateToTable = useCallback(() => {
    const s = simRef.current;
    if (s.plated) return;
    s.plated = true;
    s.dishX = 682;
    s.dishY = 330;
    setPlatedDone(true);
    audioManager.playDishClatter();
    finishWithTelemetry({
      stepId: step.id,
      garnished: s.garnishes.length > 0,
      addedPepper: addedPepperPlate,
      plated: true,
    });
  }, [addedPepperPlate, finishWithTelemetry, step.id]);

  const peelAtPoint = (x: number, y: number) => {
    const s = simRef.current;
    const eggCenters = [
      { cx: 315, cy: 335 },
      { cx: 480, cy: 335 },
      { cx: 645, cy: 335 },
    ];
    let changed = false;
    for (const sh of s.shells) {
      if (sh.removed) continue;
      const ec = eggCenters[sh.eggIdx];
      if (Math.hypot(x - (ec.cx + sh.ox), y - (ec.cy + sh.oy)) <= 40) {
        sh.removed = true;
        changed = true;
        audioManager.playEggCrack();
        particlesRef.current.burstChopCrumbs(ec.cx + sh.ox, ec.cy + sh.oy, '#D2B591', 5);
      }
    }
    if (changed) {
      const removedCount = s.shells.filter((sh) => sh.removed).length;
      setPeeledPct(Math.round((removedCount / s.shells.length) * 100));
      if (removedCount >= s.shells.length) {
        finishWithTelemetry({ stepId: step.id, prepScore: 98 });
      }
    }
  };

  const tryChopAtPoint = (x: number, y: number, prevY: number, dy: number) => {
    const s = simRef.current;
    if (s.chopCount >= s.totalChops) return;
    const len = 340;
    const startX = 480 - len / 2;
    const sliceW = len / s.totalChops;
    const targetX = startX + sliceW * (s.chopCount + 1);
    const crossed =
      (prevY < 355 && y >= 355) ||
      (prevY > 355 && y <= 355) ||
      (Math.abs(y - 355) < 72 && Math.abs(dy) > 8);
    if (crossed && Math.abs(x - targetX) <= Math.max(54, sliceW * 0.8)) {
      const acc = Math.max(68, Math.round(100 - Math.abs(x - targetX) * 0.55));
      s.chopScores.push(acc);
      s.chopCount += 1;
      s.chopDip = 1;
      setChopDone(s.chopCount);
      audioManager.playChop(acc / 100);
      const crumbColor =
        step.ingredientArt === 'tomato'
          ? '#E04833'
          : step.ingredientArt === 'garlic'
          ? '#F3E5C2'
          : step.ingredientArt === 'pork_belly'
          ? '#DC857C'
          : '#4E9E47';
      particlesRef.current.burstChopCrumbs(targetX, 355, crumbColor, 9);
      if (s.chopCount >= s.totalChops) {
        const avg = Math.round(
          s.chopScores.reduce((a, b) => a + b, 0) / s.chopScores.length
        );
        audioManager.playVoice('chop_done');
        finishWithTelemetry({ stepId: step.id, chopAccuracy: avg });
      }
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = getLogicalCoords(e);
    const s = simRef.current;
    s.pointerDown = true;
    s.px = x;
    s.py = y;
    s.prevPx = x;
    s.prevPy = y;
    s.lastInteractTime = s.time;
    e.currentTarget.setPointerCapture(e.pointerId);

    if (step.mechanic === 'wash') {
      if (x >= 420 && x <= 605 && y >= 130 && y <= 245) toggleFaucet();
    } else if (step.mechanic === 'chop') {
      tryChopAtPoint(x, y, y - 20, 20);
    } else if (step.mechanic === 'crack_egg') {
      if (s.shellDroplet) {
        s.shellDroplet = false;
        audioManager.playCeramicClink();
        particlesRef.current.burstSparkles(480, 325, 8, '#FFF5C2');
        return;
      }
      if (s.crackCount < 2) {
        const hitIdeal = s.meterPos >= 0.34 && s.meterPos <= 0.66;
        const score = hitIdeal ? 100 : s.meterPos >= 0.22 && s.meterPos <= 0.78 ? 82 : 66;
        s.crackScores.push(score);
        s.shellSplitTimer = 0.55;
        if (s.meterPos > 0.78) {
          s.shellDroplet = true;
          audioManager.playSoftOops();
        } else {
          audioManager.playEggCrack();
        }
        s.crackCount += 1;
        setCrackCount(s.crackCount);
        particlesRef.current.burstSparkles(480, 332, 10, '#FFD166');
        if (s.crackCount >= 2 && !s.shellDroplet) {
          const avg = Math.round(
            s.crackScores.reduce((a, b) => a + b, 0) / s.crackScores.length
          );
          finishWithTelemetry({ stepId: step.id, prepScore: avg });
        }
      }
    } else if (step.mechanic === 'peel_quail') {
      peelAtPoint(x, y);
    } else if (step.mechanic === 'season') {
      const positions = getSeasonContainerPositions();
      for (const p of positions) {
        if (Math.hypot(x - p.x, y - (p.y + 12)) <= 56) {
          handleAddSeasoning(p.spec.id, p.x);
          break;
        }
      }
    } else if (step.mechanic === 'cook') {
      // Allow clicking directly on the physical stove knob on the right!
      if (Math.hypot(x - 815, y - 365) <= 64) {
        const nextLevel = ((s.heat + 1) % 4) as HeatLevel;
        handleSetHeat(nextLevel);
      }
    } else if (step.mechanic === 'plate') {
      if (Math.hypot(x - s.dishX, y - s.dishY) <= 115 && !s.plated) {
        s.draggingDish = true;
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = getLogicalCoords(e);
    const s = simRef.current;
    const dx = x - s.prevPx;
    const dy = y - s.prevPy;
    const dist = Math.hypot(dx, dy);
    s.px = x;
    s.py = y;

    if (!s.pointerDown) return;
    s.lastInteractTime = s.time;

    if (step.mechanic === 'wash') {
      s.ingX = Math.max(250, Math.min(710, x));
      s.ingY = Math.max(295, Math.min(430, y));
      if (s.faucetOn && dist > 2 && Math.abs(s.ingX - 480) < 118) {
        particlesRef.current.burstWater(s.ingX, 345, 2);
        let remaining = 0;
        for (const d of s.dust) {
          if (d.alpha > 0.04) d.alpha = Math.max(0, d.alpha - dist * 0.0046);
          remaining += d.alpha;
        }
        const pct = Math.round((1 - remaining / s.dust.length) * 100);
        s.cleanPct = Math.min(100, pct);
        setWashPct(s.cleanPct);
        if (s.cleanPct >= 97 && !completedRef.current) {
          s.dust.forEach((d) => (d.alpha = 0));
          setWashPct(100);
          audioManager.playVoice('wash_done');
          finishWithTelemetry({ stepId: step.id, washCleanliness: 100 });
        }
      }
    } else if (step.mechanic === 'chop') {
      tryChopAtPoint(x, y, s.prevPy, dy);
    } else if (step.mechanic === 'whisk_egg' || step.mechanic === 'roll_meat') {
      const angle = Math.atan2(y - 335, x - 480);
      const r = Math.hypot(x - 480, y - 335);
      if (r > 18 && r < 175 && s.lastAngle !== null) {
        let delta = angle - s.lastAngle;
        if (delta > Math.PI) delta -= Math.PI * 2;
        if (delta < -Math.PI) delta += Math.PI * 2;
        const mag = Math.abs(delta);
        if (mag > 0.03 && mag < 1.25) {
          if (step.mechanic === 'whisk_egg') {
            s.whiskProgress = Math.min(100, s.whiskProgress + mag * 9.5);
            if (Math.random() < 0.16) audioManager.playCeramicClink();
            setWhiskPct(Math.round(s.whiskProgress));
            if (s.whiskProgress >= 100) finishWithTelemetry({ stepId: step.id, prepScore: 98 });
          } else {
            s.currentBallProgress += mag * 20;
            if (s.currentBallProgress >= 100) {
              s.currentBallProgress = 0;
              s.meatballs += 1;
              setMeatballsDone(s.meatballs);
              audioManager.playCeramicClink();
              particlesRef.current.burstSparkles(480, 335, 8, '#FFE38C');
              if (s.meatballs >= 5) finishWithTelemetry({ stepId: step.id, prepScore: 96 });
            }
          }
        }
      }
      s.lastAngle = angle;
    } else if (step.mechanic === 'peel_quail') {
      peelAtPoint(x, y);
    } else if (step.mechanic === 'cook') {
      if (step.cookSubType === 'sweet_soup') {
        for (const f of s.foam) {
          if (f.alive && Math.hypot(x - f.x, y - f.y) <= f.r + 34) {
            f.alive = false;
            s.foamCleared += 1;
            setCookBonusPct(Math.max(20, Math.round((s.foamCleared / s.foam.length) * 100)));
            audioManager.playCeramicClink();
            particlesRef.current.burstSparkles(f.x, f.y, 6, '#C8F4FF');
            if (s.foamCleared >= s.foam.length && !s.skimPrompted) {
              s.skimPrompted = true;
              audioManager.playVoice('skim_foam_done');
            }
          }
        }
      } else if (dist > 6 && Math.hypot(x - 480, y - 336) < 175) {
        s.stirCooldown = 0.85;
        s.crispness = Math.min(100, s.crispness + 0.72);
        setCookBonusPct(Math.round(s.crispness));
        if (s.heat > 0 && Math.random() < 0.14) {
          audioManager.playCeramicClink();
          particlesRef.current.emitOilPop(480, 325, 80);
        }
      }
    } else if (step.mechanic === 'plate' && s.draggingDish && !s.plated) {
      s.dishX = Math.max(150, Math.min(820, x));
      s.dishY = Math.max(210, Math.min(440, y));
      if (Math.hypot(s.dishX - 682, s.dishY - 330) <= 92) {
        s.draggingDish = false;
        handleSnapPlateToTable();
      }
    }

    s.prevPx = x;
    s.prevPy = y;
  };

  const handlePointerUp = () => {
    const s = simRef.current;
    s.pointerDown = false;
    s.lastAngle = null;
    s.draggingDish = false;
    if (step.mechanic === 'crack_egg' && s.crackCount >= 2 && !s.shellDroplet && !completedRef.current) {
      const avg = Math.round(
        s.crackScores.reduce((a, b) => a + b, 0) / Math.max(1, s.crackScores.length)
      );
      finishWithTelemetry({ stepId: step.id, prepScore: avg });
    }
  };

  // Main 60fps Canvas loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = LOGICAL_W * dpr;
      canvas.height = LOGICAL_H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    lastTsRef.current = performance.now();

    const frame = (ts: number) => {
      const dt = Math.min(0.05, (ts - lastTsRef.current) / 1000);
      lastTsRef.current = ts;
      const s = simRef.current;
      s.time += dt;

      if (s.chopDip > 0) s.chopDip = Math.max(0, s.chopDip - dt * 5.2);
      if (s.shellSplitTimer > 0) s.shellSplitTimer = Math.max(0, s.shellSplitTimer - dt);
      if (s.pourTimer > 0) s.pourTimer = Math.max(0, s.pourTimer - dt);
      if (s.flipAnim > 0) s.flipAnim = Math.max(0, s.flipAnim - dt);

      if (step.mechanic === 'crack_egg') {
        s.meterPos += s.meterDir * dt * 0.82;
        if (s.meterPos >= 1) {
          s.meterPos = 1;
          s.meterDir = -1;
        } else if (s.meterPos <= 0) {
          s.meterPos = 0;
          s.meterDir = 1;
        }
      } else if (step.mechanic === 'wash' && s.faucetOn && Math.random() < 0.25) {
        particlesRef.current.burstWater(480, 385, 1);
      } else if (step.mechanic === 'cook' && !s.cookFinished && !s.overcooked) {
        if (s.heat > 0) {
          const heatRateMap: Record<HeatLevel, number> = { 0: 0, 1: 0.048, 2: 0.088, 3: 0.14 };
          let rate = heatRateMap[s.heat];
          if (step.cookSubType === 'morning_glory') rate = s.heat === 3 ? 0.11 : heatRateMap[s.heat] * 0.8;
          else if (step.cookSubType === 'braised_pork') rate = s.heat === 1 ? 0.068 : heatRateMap[s.heat] * 1.15;

          s.doneness = Math.min(1.06, s.doneness + rate * dt);
          setDonenessPct(Math.round(Math.min(100, s.doneness * 100)));

          if (s.stirCooldown > 0) {
            s.stirCooldown = Math.max(0, s.stirCooldown - dt);
          } else if (step.cookSubType === 'morning_glory' && s.heat >= 2) {
            s.crispness = Math.max(45, s.crispness - dt * 5.2);
            setCookBonusPct(Math.round(s.crispness));
          } else if (step.cookSubType === 'braised_pork' && s.doneness > 0.3 && s.heat >= 2) {
            s.crispness = Math.max(45, s.crispness - dt * 6.5);
            setCookBonusPct(Math.round(s.crispness));
          }

          if (step.cookSubType === 'omelette' && s.doneness > 0.34 && !s.flipped && !s.flipPrompted) {
            s.flipPrompted = true;
            audioManager.playVoice('flip_now');
          }
          if (step.cookSubType === 'braised_pork' && s.doneness > 0.28 && s.heat > 1 && !s.lowerHeatPrompted) {
            s.lowerHeatPrompted = true;
            audioManager.playVoice('lower_heat_tip');
          }
          if (s.doneness >= 0.56 && !s.turnOffPrompted) {
            s.turnOffPrompted = true;
            setCookReadyNotice(true);
            audioManager.playVoice('safety_turn_off_stove');
          }

          if (Math.random() < s.heat * 0.14) particlesRef.current.emitSteam(480, 315, 130);
          if ((step.cookSubType === 'sweet_soup' || step.cookSubType === 'braised_pork') && Math.random() < s.heat * 0.18) {
            particlesRef.current.emitBubble(480, 330, 140);
          } else if (Math.random() < s.heat * 0.16) {
            particlesRef.current.emitOilPop(480, 328, 130);
          }
          if (s.doneness > 0.84 && Math.random() < 0.32) particlesRef.current.emitSmoke(480, 305, 140);

          if (s.doneness >= 0.99) {
            s.overcooked = true;
            s.heat = 0;
            setHeatLevel(0);
            setOvercookedModal(true);
            audioManager.stopAllCookingLoops();
            audioManager.playSoftOops();
            audioManager.playVoice('safety_overheat_warn');
          }
        }
      }

      particlesRef.current.update(dt);

      // ===== RENDER SCENE =====
      ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);
      const variant =
        step.mechanic === 'wash'
          ? 'sink'
          : step.mechanic === 'cook'
          ? 'stove'
          : step.mechanic === 'plate'
          ? 'table'
          : 'counter';
      drawKitchenBackdrop(ctx, s.time, variant);
      const showGuide = s.time - s.lastInteractTime > 2.4 || s.time < 2.2;

      if (step.mechanic === 'wash') renderWashScene(ctx, s, step, showGuide);
      else if (step.mechanic === 'chop') renderChopScene(ctx, s, step, showGuide);
      else if (step.mechanic === 'crack_egg') renderCrackEggScene(ctx, s, showGuide);
      else if (step.mechanic === 'whisk_egg') renderWhiskScene(ctx, s, showGuide);
      else if (step.mechanic === 'roll_meat') renderRollMeatScene(ctx, s, showGuide);
      else if (step.mechanic === 'peel_quail') renderPeelQuailScene(ctx, s, showGuide);
      else if (step.mechanic === 'season') renderSeasonScene(ctx, recipe, step, s, seasonAdded, getSeasonContainerPositions());
      else if (step.mechanic === 'cook') renderCookScene(ctx, step.cookSubType ?? 'omelette', s, showGuide);
      else if (step.mechanic === 'plate') renderPlateScene(ctx, recipe, s, showGuide);

      particlesRef.current.draw(ctx);
      rafRef.current = requestAnimationFrame(frame);
    };

    rafRef.current = requestAnimationFrame(frame);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [recipe, step, seasonAdded, getSeasonContainerPositions]);

  const seasoningEval =
    step.mechanic === 'season'
      ? evaluateSeasoning(step.seasoningSpecs ?? [], seasonAdded)
      : null;

  return (
    <div className="relative flex flex-col gap-2 w-full h-full">
      <div className="relative w-full aspect-[16/9] max-h-[62vh] mx-auto rounded-3xl overflow-hidden border-4 border-[#7C4F2B] shadow-[0_10px_28px_rgba(62,42,30,0.28)] bg-[#F7E5C4]">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-full block touch-none cursor-pointer"
        />

        {/* Top HUD Strip */}
        <div className="pointer-events-none absolute top-2.5 left-3 right-3 flex items-start justify-between gap-2">
          <div className="bg-[#FFF8EB]/94 backdrop-blur-xs border-2 border-[#B98552] rounded-2xl px-3 py-1 text-xs md:text-sm font-extrabold text-[#4A2E19] shadow-sm">
            {hintText}
          </div>

          {step.mechanic === 'wash' && (
            <div className="bg-[#FFF8EB]/95 border-2 border-[#4B9FD0] rounded-2xl px-3 py-1 text-xs md:text-sm font-extrabold text-[#1E5D82] shrink-0">
              Sạch: {washPct}%
            </div>
          )}
          {step.mechanic === 'chop' && (
            <div className="bg-[#FFF8EB]/95 border-2 border-[#D9822B] rounded-2xl px-3 py-1 text-xs md:text-sm font-extrabold text-[#8B4B13] shrink-0">
              Đã cắt: {chopDone}/{step.chopCount ?? 5}
            </div>
          )}
          {step.mechanic === 'crack_egg' && (
            <div className="bg-[#FFF8EB]/95 border-2 border-[#E59F3C] rounded-2xl px-3 py-1 text-xs md:text-sm font-extrabold text-[#8B5212] shrink-0">
              Trứng: {crackCount}/2
            </div>
          )}
          {step.mechanic === 'whisk_egg' && (
            <div className="bg-[#FFF8EB]/95 border-2 border-[#E59F3C] rounded-2xl px-3 py-1 text-xs md:text-sm font-extrabold text-[#8B5212] shrink-0">
              Đánh bông: {whiskPct}%
            </div>
          )}
          {step.mechanic === 'roll_meat' && (
            <div className="bg-[#FFF8EB]/95 border-2 border-[#C96B5E] rounded-2xl px-3 py-1 text-xs md:text-sm font-extrabold text-[#803329] shrink-0">
              Viên thịt: {meatballsDone}/5
            </div>
          )}
          {step.mechanic === 'peel_quail' && (
            <div className="bg-[#FFF8EB]/95 border-2 border-[#B37A4C] rounded-2xl px-3 py-1 text-xs md:text-sm font-extrabold text-[#6E4423] shrink-0">
              Đã bóc: {peeledPct}%
            </div>
          )}
        </div>

        {/* Clear 3-Item Checklist Overlay during Cooking */}
        {step.mechanic === 'cook' && !overcookedModal && (
          <div className="pointer-events-none absolute left-3 top-12 bg-[#FFF8EB]/92 border-2 border-[#B98552] rounded-2xl px-3 py-2 text-[11px] font-extrabold text-[#4A2E19] shadow-md flex flex-col gap-1 max-w-[205px]">
            <div className={heatLevel > 0 || donenessPct > 0 ? 'text-[#2E7D32]' : ''}>
              {heatLevel > 0 || donenessPct > 0 ? '✅' : '①'} Bật nút lửa bếp
            </div>
            {step.cookSubType === 'omelette' && (
              <div className={flipped ? 'text-[#2E7D32]' : ''}>
                {flipped ? '✅' : '②'} Lật mặt trứng khi vàng
              </div>
            )}
            {step.cookSubType === 'sweet_soup' && (
              <div className={cookBonusPct >= 80 ? 'text-[#2E7D32]' : ''}>
                {cookBonusPct >= 80 ? '✅' : '②'} Quét vá vớt bọt ({cookBonusPct}%)
              </div>
            )}
            {step.cookSubType === 'morning_glory' && (
              <div className={cookBonusPct >= 80 ? 'text-[#2E7D32]' : ''}>
                {cookBonusPct >= 80 ? '✅' : '②'} Đảo nhanh tay ({cookBonusPct}%)
              </div>
            )}
            {step.cookSubType === 'braised_pork' && (
              <div className={donenessPct > 28 && heatLevel === 1 ? 'text-[#2E7D32]' : ''}>
                {donenessPct > 28 && heatLevel === 1 ? '✅' : '②'} Hạ Lửa Nhỏ liu riu
              </div>
            )}
            <div className={cookReadyNotice ? 'text-[#C93B2B] animate-pulse' : ''}>
              {cookReadyNotice ? '③ Vặn TẮT BẾP ngay!' : '③ Chờ vùng xanh rồi Tắt Bếp'}
            </div>
          </div>
        )}

        {/* Friendly early stove-off message */}
        {earlyOffWarning && !overcookedModal && (
          <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 bg-[#FFF3CD] border-2 border-[#D99B26] text-[#6E440C] rounded-2xl px-4 py-1.5 text-xs font-extrabold shadow-lg">
            Món ăn còn chưa tới vùng màu xanh lá nè con, mình bật lửa nấu thêm chút nha!
          </div>
        )}

        {/* Gentle Retry Overlay if Overcooked */}
        {overcookedModal && (
          <div className="absolute inset-0 bg-[#3B2314]/58 backdrop-blur-[2px] flex items-center justify-center p-4 z-20">
            <div className="bg-[#FFF7E8] border-4 border-[#D97843] rounded-3xl p-5 max-w-md text-center shadow-2xl">
              <div className="text-3xl mb-1">😅🔥</div>
              <h3 className="font-display text-xl font-bold text-[#6E3019]">
                Ôi chao, quá lửa mất rồi!
              </h3>
              <p className="text-sm text-[#5C3A21] mt-1 mb-4">
                Không sao đâu con, đầu bếp giỏi cũng tập nhiều lần mới khéo. Mình thử nấu lại bước này với lửa vừa hơn nha!
              </p>
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    audioManager.playVoice('safety_retry_step');
                    resetStepState();
                  }}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#4E9B5B] hover:bg-[#3F854B] text-white font-bold shadow-md active:scale-95 transition"
                >
                  <RotateCcw className="w-4 h-4" />
                  Nấu lại bước này
                </button>
                <button
                  type="button"
                  onClick={handleFinishCookWithoutOff}
                  className="px-4 py-2.5 rounded-2xl bg-[#E8D5B7] hover:bg-[#DBC39E] text-[#5C3A21] font-bold active:scale-95 transition"
                >
                  Vẫn dọn thử
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Tactile Bottom Control Dock */}
      <div className="bg-[#FFF7E8]/95 border-2 border-[#B98552] rounded-2xl px-3 py-2 shadow-sm min-h-[64px] flex flex-wrap items-center justify-center gap-2.5">
        {step.mechanic === 'wash' && (
          <>
            <button
              type="button"
              onClick={toggleFaucet}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm shadow transition active:scale-95 ${
                faucetOn
                  ? 'bg-[#3A94CC] text-white'
                  : 'bg-[#E5F2FA] text-[#24668E] border-2 border-[#7BBBE3]'
              }`}
            >
              <Droplets className="w-4 h-4" />
              {faucetOn ? 'Tắt vòi nước' : 'Mở vòi nước'}
            </button>
            <div className="flex-1 min-w-[160px] max-w-[280px] h-4 bg-[#E4DAC7] rounded-full overflow-hidden border border-[#C3B193]">
              <div
                className="h-full bg-gradient-to-r from-[#58B8E8] to-[#4EC97E] transition-all duration-150"
                style={{ width: `${washPct}%` }}
              />
            </div>
          </>
        )}

        {step.mechanic === 'chop' && (
          <div className="flex items-center gap-3 text-sm font-bold text-[#6E401F]">
            <span>🐱 Cầm dao vuốt cắt qua từng vạch sáng nhé! Tay trái luôn khum gọn an toàn.</span>
            <div className="w-32 h-3.5 bg-[#E6D6BC] rounded-full overflow-hidden border border-[#C2A072]">
              <div
                className="h-full bg-[#E59F3C] transition-all duration-150"
                style={{ width: `${(chopDone / (step.chopCount ?? 5)) * 100}%` }}
              />
            </div>
          </div>
        )}

        {(step.mechanic === 'crack_egg' ||
          step.mechanic === 'whisk_egg' ||
          step.mechanic === 'roll_meat' ||
          step.mechanic === 'peel_quail') && (
          <div className="flex items-center gap-3 text-sm font-bold text-[#6E401F]">
            <Sparkles className="w-4 h-4 text-[#E59F3C]" />
            <span>
              {step.mechanic === 'crack_egg'
                ? 'Chạm vào tô sứ đúng lúc kim chỉ vào vùng xanh lá để tách đôi vỏ trứng!'
                : step.mechanic === 'whisk_egg'
                ? 'Xoay vòng tròn đôi đũa tre liên tục trong lòng tô sứ hoa lam.'
                : step.mechanic === 'roll_meat'
                ? `Đã vo được ${meatballsDone}/5 viên thịt tròn đều.`
                : 'Chạm hoặc xoa lên các mảnh vỏ trứng cút đốm nâu.'}
            </span>
          </div>
        )}

        {step.mechanic === 'season' && (
          <div className="w-full flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 bg-[#F2E3C9] p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setSpoonSize(0.5)}
                className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
                  spoonSize === 0.5 ? 'bg-[#8F5328] text-white' : 'text-[#6E401F]'
                }`}
              >
                ½ muỗng
              </button>
              <button
                type="button"
                onClick={() => setSpoonSize(1)}
                className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
                  spoonSize === 1 ? 'bg-[#8F5328] text-white' : 'text-[#6E401F]'
                }`}
              >
                1 muỗng
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(step.seasoningSpecs ?? []).map((spec) => {
                const meta = SEASONING_META[spec.id];
                const qty = seasonAdded[spec.id] ?? 0;
                return (
                  <button
                    key={spec.id}
                    type="button"
                    onClick={() => handleAddSeasoning(spec.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border-2 border-[#C89A67] hover:bg-[#FFF0D2] text-xs font-extrabold text-[#4A2E19] shadow-sm active:scale-95 transition"
                  >
                    <span>{meta.icon}</span>
                    <span>{spec.label}</span>
                    <span className="px-1.5 py-0.5 rounded-md bg-[#F2E0C0] text-[#7D441B]">
                      {qty}/{spec.isSpicy ? '0*' : spec.target}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              {seasoningEval && (
                <span
                  className={`px-2.5 py-1 rounded-xl text-xs font-extrabold ${
                    seasoningEval.balance === 'perfect'
                      ? 'bg-[#D8F3DC] text-[#2D6A4F]'
                      : seasoningEval.balance === 'salty'
                      ? 'bg-[#FFE0D6] text-[#A43820]'
                      : 'bg-[#FFF3CD] text-[#8A6116]'
                  }`}
                >
                  {seasoningEval.balance === 'perfect'
                    ? '😋 Vừa ăn'
                    : seasoningEval.balance === 'salty'
                    ? '😖 Hơi mặn'
                    : '🙂 Hơi nhạt'}
                </span>
              )}
              <button
                type="button"
                onClick={() => setSeasonAdded({})}
                className="px-2.5 py-1.5 rounded-xl bg-[#EAD7B7] text-[#5C3A21] text-xs font-bold hover:bg-[#DFC59C]"
              >
                Đong lại
              </button>
              <button
                type="button"
                onClick={handleConfirmSeasoning}
                className="px-3.5 py-1.5 rounded-xl bg-[#4E9B5B] hover:bg-[#3F854B] text-white text-xs font-extrabold shadow active:scale-95 transition"
              >
                Xong bước này →
              </button>
            </div>
          </div>
        )}

        {step.mechanic === 'cook' && (
          <div className="w-full flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {HEAT_LABELS.map((h) => {
                const active = heatLevel === h.level;
                const Icon = h.level === 0 ? Power : Flame;
                return (
                  <button
                    key={h.level}
                    type="button"
                    onClick={() => handleSetHeat(h.level)}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-extrabold transition active:scale-95 ${
                      active
                        ? `${h.color} ring-2 ring-[#4A2E19] scale-105 shadow`
                        : 'bg-[#EFE2CB] text-[#5A361B] hover:bg-[#E4D1B0]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {h.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 flex-1 min-w-[180px] max-w-[300px]">
              <span className="text-[11px] font-extrabold text-[#5A361B] whitespace-nowrap">
                Độ chín
              </span>
              <div className="relative flex-1 h-4 bg-[#E6D7BE] rounded-full overflow-hidden border border-[#9E764E]">
                <div
                  className="absolute top-0 bottom-0 bg-[#52B788]/45 border-x border-[#2D6A4F]"
                  style={{ left: '56%', width: '28%' }}
                />
                <div className="absolute top-0 bottom-0 right-0 bg-[#E63946]/35" style={{ width: '10%' }} />
                <div
                  className={`relative h-full transition-all duration-100 ${
                    donenessPct >= 90 ? 'bg-[#D93D2B]' : donenessPct >= 56 ? 'bg-[#3EA65B]' : 'bg-[#F09D38]'
                  }`}
                  style={{ width: `${Math.min(100, donenessPct)}%` }}
                />
              </div>
              <span className="text-xs font-extrabold text-[#5A361B] w-9 text-right">{donenessPct}%</span>
            </div>

            <div className="flex items-center gap-1.5">
              {step.cookSubType === 'omelette' && (
                <button
                  type="button"
                  disabled={flipped || donenessPct < 22}
                  onClick={handleFlipOmelette}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition active:scale-95 ${
                    flipped
                      ? 'bg-[#D8F3DC] text-[#2D6A4F]'
                      : donenessPct >= 22
                      ? 'bg-[#F29F33] hover:bg-[#DD8A22] text-white shadow animate-pulse'
                      : 'bg-[#E5DAC8] text-[#9A8A76]'
                  }`}
                >
                  {flipped ? 'Đã lật mặt ✓' : 'Lật mặt trứng'}
                </button>
              )}
              {cookReadyNotice && (
                <button
                  type="button"
                  onClick={handleFinishCookWithoutOff}
                  className="px-2.5 py-1.5 rounded-xl bg-[#E6D1B1] hover:bg-[#D8BF98] text-[#5A361B] text-xs font-bold"
                >
                  Gắp ra luôn
                </button>
              )}
            </div>
          </div>
        )}

        {step.mechanic === 'plate' && (
          <div className="w-full flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => handleGarnish(false)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#E3F5DE] border-2 border-[#59A654] text-[#296328] text-xs font-extrabold hover:bg-[#D2EFC9] active:scale-95 transition"
            >
              🌿 Rắc hành lá ({garnishCount})
            </button>
            {step.supportsPepperGarnish && (
              <button
                type="button"
                onClick={() => handleGarnish(true)}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#F3EAE0] border-2 border-[#9B8572] text-[#5B4535] text-xs font-extrabold hover:bg-[#E7D8C9] active:scale-95 transition"
              >
                🌶️ Rắc tiêu (Em nhỏ không thích!)
              </button>
            )}
            <button
              type="button"
              disabled={platedDone}
              onClick={handleSnapPlateToTable}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#D96D43] hover:bg-[#C25A31] text-white text-xs font-extrabold shadow active:scale-95 transition disabled:opacity-60"
            >
              <Utensils className="w-3.5 h-3.5" />
              {platedDone ? 'Đã đặt lên mâm ✓' : 'Đặt lên mâm cơm'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

// ===== Realistic Cozy Ghibli Sub-renderers =====

function renderWashScene(
  ctx: CanvasRenderingContext2D,
  s: Record<string, any>,
  step: StepDefinition,
  showGuide: boolean
) {
  // 3D Recessed stainless sink basin
  drawRoundedRect(ctx, 195, 206, 570, 290, 36);
  ctx.fillStyle = '#B8C6CE';
  ctx.fill();
  ctx.strokeStyle = '#3E2A1E';
  ctx.lineWidth = 4;
  ctx.stroke();

  drawRoundedRect(ctx, 218, 228, 524, 248, 28);
  const sinkGrad = ctx.createLinearGradient(0, 228, 0, 476);
  sinkGrad.addColorStop(0, '#D7E3EA');
  sinkGrad.addColorStop(1, '#AABAC4');
  ctx.fillStyle = sinkGrad;
  ctx.fill();
  ctx.strokeStyle = '#6A7B87';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Stainless drain strainer with holes
  ctx.fillStyle = '#53626C';
  ctx.beginPath();
  ctx.arc(480, 412, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#343F47';
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI * 2 * i) / 6;
    ctx.beginPath();
    ctx.arc(480 + Math.cos(a) * 10, 412 + Math.sin(a) * 10, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Woven rattan colander basket with side handles
  const bx = s.ingX;
  const by = s.ingY;
  ctx.save();
  ctx.fillStyle = 'rgba(40,56,66,0.22)';
  ctx.beginPath();
  ctx.ellipse(bx, by + 16, 146, 66, 0, 0, Math.PI * 2);
  ctx.fill();

  for (const side of [-1, 1]) {
    ctx.fillStyle = '#C99853';
    ctx.strokeStyle = '#3E2A1E';
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, bx + side * 130 - 16, by - 16, 32, 32, 10);
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = '#E4C488';
  ctx.strokeStyle = '#3E2A1E';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(bx, by, 134, 60, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Mesh basket weave cross-lines
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(bx, by, 126, 53, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(130, 86, 34, 0.35)';
  ctx.lineWidth = 2;
  for (let lx = -130; lx <= 130; lx += 22) {
    ctx.beginPath();
    ctx.moveTo(bx + lx, by - 60);
    ctx.lineTo(bx + lx, by + 60);
    ctx.stroke();
  }
  for (let ly = -60; ly <= 60; ly += 18) {
    ctx.beginPath();
    ctx.moveTo(bx - 135, by + ly);
    ctx.lineTo(bx + 135, by + ly);
    ctx.stroke();
  }
  ctx.restore();

  // Fresh ingredients inside basket
  const art = step.ingredientArt ?? 'scallion';
  if (art === 'tomato') {
    for (const [dx, dy] of [[-46, -8], [18, -14], [48, 12], [-8, 16]]) {
      ctx.fillStyle = '#DC4634';
      ctx.strokeStyle = '#3E2A1E';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(bx + dx, by + dy, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.beginPath();
      ctx.arc(bx + dx - 9, by + dy - 9, 8, 0, Math.PI * 2);
      ctx.fill();
      // Star green calyx
      ctx.fillStyle = '#3E8F39';
      ctx.beginPath();
      ctx.ellipse(bx + dx, by + dy - 26, 12, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (art === 'pork_belly') {
    drawRoundedRect(ctx, bx - 90, by - 30, 180, 60, 18);
    ctx.fillStyle = '#DE867E';
    ctx.fill();
    ctx.fillStyle = '#FFF0E4';
    ctx.fillRect(bx - 88, by - 6, 176, 16);
    ctx.strokeStyle = '#3E2A1E';
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, bx - 90, by - 30, 180, 60, 18);
    ctx.stroke();
  } else {
    for (let i = 0; i < 4; i++) {
      const oy = by - 22 + i * 14;
      ctx.fillStyle = i % 2 === 0 ? '#49A24B' : '#35843A';
      ctx.strokeStyle = '#1E5225';
      ctx.lineWidth = 1.8;
      drawRoundedRect(ctx, bx - 102, oy - 8, 204, 15, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2F7D34';
      ctx.beginPath();
      ctx.ellipse(bx + 86, oy, 28, 12, (i - 1.5) * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  for (const d of s.dust) {
    if (d.alpha <= 0.03) continue;
    ctx.globalAlpha = d.alpha;
    ctx.fillStyle = '#755233';
    ctx.beginPath();
    ctx.arc(bx + d.x * 0.85, by + d.y * 0.52, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // Realistic Curved Gooseneck Faucet + Lever Handle
  ctx.save();
  // Mounting deck base
  ctx.fillStyle = '#CBD6DC';
  ctx.strokeStyle = '#3E2A1E';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(480, 208, 36, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Curved gooseneck spout
  ctx.strokeStyle = '#3E2A1E';
  ctx.lineWidth = 26;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(480, 202);
  ctx.lineTo(480, 148);
  ctx.quadraticCurveTo(480, 108, 520, 128);
  ctx.quadraticCurveTo(540, 142, 480, 208);
  ctx.stroke();
  ctx.strokeStyle = '#D9E4EA';
  ctx.lineWidth = 18;
  ctx.stroke();

  // Lever handle rotated by faucet state
  ctx.save();
  ctx.translate(544, 198);
  ctx.rotate(s.faucetOn ? -0.52 : 0.05);
  ctx.fillStyle = s.faucetOn ? '#4AA3D8' : '#E26A53';
  ctx.strokeStyle = '#3E2A1E';
  ctx.lineWidth = 2.8;
  drawRoundedRect(ctx, -6, -12, 54, 16, 8);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Faucet running water stream
  if (s.faucetOn) {
    const streamGrad = ctx.createLinearGradient(466, 214, 494, 412);
    streamGrad.addColorStop(0, 'rgba(120, 212, 255, 0.92)');
    streamGrad.addColorStop(1, 'rgba(190, 238, 255, 0.5)');
    ctx.fillStyle = streamGrad;
    const wave = Math.sin(s.time * 18) * 3;
    ctx.beginPath();
    ctx.moveTo(466, 214);
    ctx.lineTo(494, 214);
    ctx.quadraticCurveTo(498 + wave, 315, 508, 412);
    ctx.lineTo(452, 412);
    ctx.quadraticCurveTo(462 + wave, 315, 466, 214);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  if (showGuide) {
    if (!s.faucetOn) drawGuideHand(ctx, 565, 192, s.time, 'Gạt mở vòi');
    else drawGuideHand(ctx, 480, 345, s.time, 'Chà qua lại dưới nước');
  }
}

function renderChopScene(
  ctx: CanvasRenderingContext2D,
  s: Record<string, any>,
  step: StepDefinition,
  showGuide: boolean
) {
  drawWoodenBoard(ctx, 200, 224, 560, 260);
  const art = step.ingredientArt ?? 'scallion';
  drawIngredientOnBoard(ctx, art, 480, 355, s.chopCount, s.totalChops);

  // Curled safe cat-paw holding hand on left
  drawCatPawHold(ctx, 266, 336);

  // Dashed cut guides
  const len = 340;
  const startX = 480 - len / 2;
  const sliceW = len / s.totalChops;
  let nextCutX = startX + sliceW * Math.min(s.totalChops, s.chopCount + 1);
  for (let i = 1; i <= s.totalChops; i++) {
    const cutX = startX + sliceW * i;
    if (i <= s.chopCount) continue;
    const isNext = i === s.chopCount + 1;
    if (isNext) nextCutX = cutX;
    ctx.save();
    ctx.strokeStyle = isNext ? '#FFF394' : 'rgba(255,248,220,0.58)';
    ctx.lineWidth = isNext ? 5.5 : 3;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(cutX, 268);
    ctx.lineTo(cutX, 444);
    ctx.stroke();
    ctx.restore();
  }

  // Secondary ingredient preview badge (for tomato + tofu)
  if (step.secondaryChopArt === 'tofu') {
    ctx.save();
    drawRoundedRect(ctx, 782, 290, 140, 132, 18);
    ctx.fillStyle = '#FFFDF4';
    ctx.fill();
    ctx.strokeStyle = '#3E2A1E';
    ctx.lineWidth = 3;
    ctx.stroke();
    drawRoundedRect(ctx, 810, 316, 84, 62, 10);
    ctx.fillStyle = '#FFF4D8';
    ctx.fill();
    ctx.strokeStyle = '#C9B48C';
    ctx.stroke();
    ctx.font = '800 13px "Nunito", sans-serif';
    ctx.fillStyle = '#5C3A21';
    ctx.textAlign = 'center';
    ctx.fillText('Đậu hũ kèm theo', 852, 405);
    ctx.restore();
  }

  // Always-visible Chef Knife tracking pointer/next cut!
  const knifeX = s.pointerDown ? s.px : nextCutX;
  const knifeY = s.pointerDown ? Math.min(345, Math.max(210, s.py - 28)) : 272 + Math.sin(s.time * 4) * 14;
  drawChefKnife(ctx, knifeX, knifeY, s.chopDip);

  if (showGuide && s.chopCount < s.totalChops) {
    drawGuideHand(ctx, nextCutX, 315 + Math.sin(s.time * 4) * 32, s.time, 'Vuốt dao cắt ↓');
  }
}

function renderCrackEggScene(ctx: CanvasRenderingContext2D, s: Record<string, any>, showGuide: boolean) {
  // Carton tray with remaining eggs on left
  drawRoundedRect(ctx, 72, 286, 170, 128, 22);
  ctx.fillStyle = '#D9B98C';
  ctx.strokeStyle = '#3E2A1E';
  ctx.lineWidth = 3;
  ctx.fill();
  ctx.stroke();
  for (let i = 0; i < Math.max(0, 2 - s.crackCount); i++) {
    ctx.fillStyle = '#F7DFC3';
    ctx.beginPath();
    ctx.ellipse(122 + i * 68, 350, 26, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  drawCeramicBowl(ctx, 480, 340, 134, '#F6EFE0');

  for (let i = 0; i < s.crackCount; i++) {
    const ox = i === 0 ? -38 : 38;
    const oy = i === 0 ? -12 : 16;
    ctx.fillStyle = 'rgba(255, 250, 232, 0.92)';
    ctx.beginPath();
    ctx.ellipse(480 + ox, 340 + oy, 46, 36, i * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F59F1A';
    ctx.beginPath();
    ctx.arc(480 + ox, 340 + oy, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFBE42';
    ctx.beginPath();
    ctx.arc(480 + ox - 4, 340 + oy - 4, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.beginPath();
    ctx.arc(480 + ox - 7, 340 + oy - 8, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Animated split eggshell halves!
  if (s.shellSplitTimer > 0) {
    const spread = (0.55 - s.shellSplitTimer) * 140;
    ctx.save();
    ctx.fillStyle = '#F7E0C4';
    ctx.strokeStyle = '#3E2A1E';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(480 - spread - 12, 224, 28, Math.PI * 0.5, Math.PI * 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(480 + spread + 12, 224, 28, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  if (s.shellDroplet) {
    ctx.fillStyle = '#FAF2DE';
    ctx.strokeStyle = '#3E2A1E';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(492, 326);
    ctx.lineTo(514, 336);
    ctx.lineTo(498, 352);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    drawGuideHand(ctx, 504, 344, s.time, 'Chạm gắp vỏ trứng!');
    return;
  }

  // Timing bar
  const bx = 280;
  const by = 148;
  const bw = 400;
  const bh = 32;
  drawRoundedRect(ctx, bx, by, bw, bh, 16);
  ctx.fillStyle = '#EFE2CB';
  ctx.fill();
  ctx.strokeStyle = '#3E2A1E';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  drawRoundedRect(ctx, bx + bw * 0.34, by + 3, bw * 0.32, bh - 6, 12);
  ctx.fillStyle = '#52B76A';
  ctx.fill();

  const mx = bx + bw * s.meterPos;
  drawRoundedRect(ctx, mx - 8, by - 7, 16, bh + 14, 8);
  ctx.fillStyle = '#E0533C';
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.stroke();

  if (s.crackCount < 2 && s.shellSplitTimer <= 0) {
    ctx.fillStyle = '#F7DEC1';
    ctx.strokeStyle = '#3E2A1E';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(480, 224 + Math.sin(s.time * 4) * 5, 30, 38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  if (showGuide && s.crackCount < 2) {
    drawGuideHand(ctx, 480, 345, s.time, 'Chạm đúng vùng xanh!');
  }
}

function renderWhiskScene(ctx: CanvasRenderingContext2D, s: Record<string, any>, showGuide: boolean) {
  const mixT = s.whiskProgress / 100;
  drawCeramicBowl(ctx, 480, 338, 150, lerpColor('#F4C34E', '#F9DF80', mixT));

  ctx.save();
  ctx.translate(480, 338);
  ctx.rotate(s.time * (1.4 + mixT * 2.6));
  ctx.strokeStyle = 'rgba(255,255,255,0.48)';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(0, 0, 90, 0.2, 2.2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 56, 3.2, 5.1);
  ctx.stroke();
  for (let i = 0; i < 14; i++) {
    const a = (Math.PI * 2 * i) / 14;
    const rr = 32 + (i % 3) * 28;
    ctx.fillStyle = i % 2 === 0 ? '#489F45' : '#BC7B63';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Pair of bamboo chopsticks (2 distinct sticks!)
  const tipX = s.pointerDown ? s.px : 480 + Math.cos(s.time * 3) * 45;
  const tipY = s.pointerDown ? s.py : 338 + Math.sin(s.time * 3) * 35;
  for (const offset of [-10, 10]) {
    ctx.strokeStyle = '#3E2A1E';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tipX + offset * 0.4, tipY);
    ctx.lineTo(tipX + 128 + offset, tipY - 122);
    ctx.stroke();
    ctx.strokeStyle = '#C99553';
    ctx.lineWidth = 5.5;
    ctx.stroke();
  }

  if (showGuide && s.whiskProgress < 90) {
    drawGuideHand(ctx, 480 + Math.cos(s.time * 3.5) * 65, 338 + Math.sin(s.time * 3.5) * 55, s.time, 'Xoay tròn đánh trứng');
  }
}

function renderRollMeatScene(ctx: CanvasRenderingContext2D, s: Record<string, any>, showGuide: boolean) {
  drawCeramicBowl(ctx, 460, 335, 145, '#EFE5D5');
  ctx.fillStyle = '#D58075';
  ctx.strokeStyle = '#3E2A1E';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(460, 335, Math.max(24, 62 - s.meatballs * 6), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  drawRoundedRect(ctx, 680, 245, 224, 182, 24);
  ctx.fillStyle = '#FFFDF7';
  ctx.fill();
  ctx.strokeStyle = '#4A72A8';
  ctx.lineWidth = 4;
  ctx.stroke();
  for (let i = 0; i < s.meatballs; i++) {
    const mx = 735 + (i % 3) * 58;
    const my = 310 + Math.floor(i / 3) * 64;
    ctx.fillStyle = '#CC766B';
    ctx.strokeStyle = '#3E2A1E';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(mx, my, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F2C1B8';
    ctx.beginPath();
    ctx.arc(mx - 6, my - 7, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  if (showGuide && s.meatballs < 5) {
    drawGuideHand(ctx, 460 + Math.cos(s.time * 4) * 48, 335 + Math.sin(s.time * 4) * 40, s.time, 'Xoay vo viên thịt');
  }
}

function renderPeelQuailScene(ctx: CanvasRenderingContext2D, s: Record<string, any>, showGuide: boolean) {
  drawWoodenBoard(ctx, 195, 230, 570, 225);
  const centers = [
    { cx: 315, cy: 335 },
    { cx: 480, cy: 335 },
    { cx: 645, cy: 335 },
  ];
  for (const c of centers) {
    ctx.fillStyle = '#FFFDF5';
    ctx.strokeStyle = '#3E2A1E';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(c.cx, c.cy, 44, 54, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  for (const sh of s.shells) {
    if (sh.removed) continue;
    const c = centers[sh.eggIdx];
    ctx.fillStyle = '#C9B193';
    ctx.strokeStyle = '#3E2A1E';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(c.cx + sh.ox, c.cy + sh.oy, sh.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#5E4126';
    ctx.beginPath();
    ctx.arc(c.cx + sh.ox - 4, c.cy + sh.oy - 4, 3, 0, Math.PI * 2);
    ctx.arc(c.cx + sh.ox + 5, c.cy + sh.oy + 4, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (showGuide) {
    drawGuideHand(ctx, 480, 335, s.time, 'Chạm/xoa bóc vỏ');
  }
}

function renderSeasonScene(
  ctx: CanvasRenderingContext2D,
  recipe: RecipeDefinition,
  step: StepDefinition,
  s: Record<string, any>,
  added: Partial<Record<SeasoningId, number>>,
  positions: Array<{ spec: SeasoningSpec; x: number; y: number }>
) {
  // Real wooden spice rack shelf holding physical bottles & jars
  drawRoundedRect(ctx, 130, 148, 700, 18, 8);
  ctx.fillStyle = '#8F5B30';
  ctx.fill();
  ctx.strokeStyle = '#3E2A1E';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Draw the ACTUAL cooking vessel matching the dish (bowl / pan / soup_pot / clay_pot)
  const vessel = step.seasonVessel ?? 'bowl';
  const fill =
    recipe.id === 'thit_kho'
      ? '#A8643B'
      : recipe.id === 'canh_cai_ngot'
      ? '#DCE9A8'
      : recipe.id === 'rau_muong_xao'
      ? '#3E9B47'
      : recipe.id === 'dau_hu_sot_ca'
      ? '#DF5738'
      : '#F5CB6B';
  drawRealVessel(ctx, vessel, 480, 368, 126, fill);

  // Subtle food detail inside vessel so kids clearly see what they're seasoning
  if (recipe.id === 'trung_chien') {
    ctx.fillStyle = '#F79E1B';
    ctx.beginPath();
    ctx.arc(445, 360, 18, 0, Math.PI * 2);
    ctx.arc(512, 376, 18, 0, Math.PI * 2);
    ctx.fill();
  } else if (recipe.id === 'canh_cai_ngot') {
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = '#D48C78';
      ctx.beginPath();
      ctx.arc(446 + i * 24, 368 + (i % 2 === 0 ? -18 : 16), 13, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (recipe.id === 'dau_hu_sot_ca') {
    for (const [dx, dy] of [[-40, -18], [26, -12], [-8, 22], [36, 26]]) {
      drawRoundedRect(ctx, 480 + dx - 18, 368 + dy - 14, 36, 28, 6);
      ctx.fillStyle = '#FFF5D6';
      ctx.fill();
    }
  } else if (recipe.id === 'thit_kho') {
    for (const [dx, dy] of [[-38, -16], [28, -20], [4, 24]]) {
      drawRoundedRect(ctx, 480 + dx - 20, 368 + dy - 16, 40, 32, 8);
      ctx.fillStyle = '#D98672';
      ctx.fill();
    }
  }

  // Interactive clickable spice bottles/jars right on the shelf
  positions.forEach(({ spec, x, y }) => {
    const qty = added[spec.id] ?? 0;
    const needed = !spec.isSpicy && qty < spec.target;
    drawSeasoningContainer(ctx, spec.id, x, y, spec.label, qty, spec.target, needed, spec.isSpicy);
  });

  // Animated pouring spoon stream
  if (s.pourTimer > 0) {
    const t = 1 - s.pourTimer / 0.48;
    const curX = s.pourFromX + (480 - s.pourFromX) * t;
    const curY = 175 + 165 * t;
    ctx.fillStyle = s.pourColor;
    ctx.strokeStyle = '#3E2A1E';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(curX, curY, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Recipe Checklist card on bottom-left corner
  ctx.save();
  drawRoundedRect(ctx, 26, 286, 210, 148, 18);
  ctx.fillStyle = '#FFF9EE';
  ctx.fill();
  ctx.strokeStyle = '#B98552';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.font = '800 13px "Baloo 2", sans-serif';
  ctx.fillStyle = '#6E3F1C';
  ctx.textAlign = 'left';
  ctx.fillText('Công thức nêm chuẩn:', 42, 312);
  (step.seasoningSpecs ?? []).forEach((sp, i) => {
    const qty = added[sp.id] ?? 0;
    const done = sp.isSpicy ? qty === 0 : Math.abs(qty - sp.target) < 0.05;
    ctx.font = '700 12px "Nunito", sans-serif';
    ctx.fillStyle = sp.isSpicy ? (qty > 0 ? '#B83322' : '#8A6116') : done ? '#2E7D32' : '#4A2E19';
    ctx.fillText(
      sp.isSpicy
        ? `🚫 ${sp.label}: không rắc (${qty})`
        : `${done ? '✅' : '⬜'} ${sp.label}: ${qty}/${sp.target} muỗng`,
      42,
      338 + i * 24
    );
  });
  ctx.restore();
}

function renderCookScene(
  ctx: CanvasRenderingContext2D,
  subType: string,
  s: Record<string, any>,
  showGuide: boolean
) {
  // Modern glossy glass gas stove cooktop
  drawRoundedRect(ctx, 210, 188, 700, 312, 32);
  const glassGrad = ctx.createLinearGradient(0, 188, 0, 500);
  glassGrad.addColorStop(0, '#3D3936');
  glassGrad.addColorStop(1, '#252220');
  ctx.fillStyle = glassGrad;
  ctx.fill();
  ctx.strokeStyle = '#7C746E';
  ctx.lineWidth = 5;
  ctx.stroke();

  // Cast-iron 4-prong burner grate (kiềng bếp)
  ctx.save();
  ctx.strokeStyle = '#191716';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(480, 338, 162, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (Math.PI / 2) * i + Math.PI / 4;
    ctx.beginPath();
    ctx.moveTo(480 + Math.cos(a) * 100, 338 + Math.sin(a) * 100);
    ctx.lineTo(480 + Math.cos(a) * 176, 338 + Math.sin(a) * 176);
    ctx.stroke();
  }
  ctx.restore();

  // Dynamic flame ring underneath vessel
  drawHeatFlame(ctx, 480, 338, 150, s.heat, s.time);

  // Interactive rotating stove knob on right edge of cooktop
  drawStoveKnob(ctx, 815, 365, s.heat);

  // Match REAL vessel type per dish
  const vesselType: 'pan' | 'soup_pot' | 'clay_pot' =
    subType === 'sweet_soup'
      ? 'soup_pot'
      : subType === 'braised_pork'
      ? 'clay_pot'
      : 'pan';

  const baseInner =
    subType === 'omelette'
      ? getCookedColor('#FBE793', '#F0B63A', '#563115', s.doneness)
      : subType === 'morning_glory'
      ? '#4B3E2B'
      : subType === 'sweet_soup'
      ? lerpColor('#DCE3BE', '#D7E7A9', s.foamCleared / s.foam.length)
      : subType === 'tofu_tomato'
      ? getCookedColor('#F08C6A', '#D9492C', '#562116', s.doneness)
      : getCookedColor('#C9894C', '#8F3E18', '#2E1309', s.doneness);

  drawRealVessel(ctx, vesselType, 480, 338, 146, baseInner);

  if (subType === 'omelette') {
    const flipScale = s.flipAnim > 0 ? Math.abs(Math.cos((s.flipAnim / 0.45) * Math.PI)) : 1;
    ctx.save();
    ctx.translate(480, 338);
    ctx.scale(Math.max(0.18, flipScale), 1);
    const col = s.flipped
      ? getCookedColor('#F5CE61', '#E7A32A', '#4A2B13', s.doneness)
      : getCookedColor('#FBE793', '#F0B63A', '#563115', s.doneness);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(0, 0, 126, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = lerpColor('#F4DC82', '#7E4315', s.doneness);
    ctx.lineWidth = 9;
    ctx.stroke();
    for (let i = 0; i < 16; i++) {
      const a = i * 1.9;
      const rr = ((i % 4) + 1) * 24;
      ctx.fillStyle = i % 2 === 0 ? '#4B9D46' : '#A96B49';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (subType === 'morning_glory') {
    const vegCol = getCookedColor('#5CC760', '#2E8E43', '#4E5327', s.doneness);
    ctx.save();
    ctx.translate(480, 338);
    ctx.rotate(s.stirCooldown > 0 ? Math.sin(s.time * 18) * 0.14 : 0);
    for (let i = 0; i < 20; i++) {
      const a = i * 0.8;
      ctx.strokeStyle = vegCol;
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 86, Math.sin(a) * 70);
      ctx.quadraticCurveTo(Math.sin(a) * 20, Math.cos(a) * 18, -Math.cos(a + 0.6) * 80, -Math.sin(a + 0.6) * 65);
      ctx.stroke();
    }
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = s.doneness > 0.9 ? '#3D2717' : '#F4C968';
      ctx.beginPath();
      ctx.arc(Math.cos(i * 1.7) * 58, Math.sin(i * 1.7) * 52, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (subType === 'sweet_soup') {
    // Small porcelain bowl beside pot holding skimmed foam!
    drawCeramicBowl(ctx, 112, 360, 56, '#EFEAE0');
    for (let i = 0; i < s.foamCleared; i++) {
      ctx.fillStyle = '#FFFDF5';
      ctx.beginPath();
      ctx.arc(96 + (i % 3) * 16, 348 + Math.floor(i / 3) * 14, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.font = '800 11px "Nunito", sans-serif';
    ctx.fillStyle = '#4A2E19';
    ctx.textAlign = 'center';
    ctx.fillText('Chén hứng bọt', 112, 434);

    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6 + s.time * 0.15;
      ctx.fillStyle = '#4B9C4C';
      ctx.beginPath();
      ctx.ellipse(480 + Math.cos(a) * 66, 338 + Math.sin(a) * 58, 28, 13, a, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 5; i++) {
      const a = (Math.PI * 2 * i) / 5 + 0.3;
      ctx.fillStyle = '#C98A75';
      ctx.beginPath();
      ctx.arc(480 + Math.cos(a) * (i === 0 ? 0 : 40), 338 + Math.sin(a) * (i === 0 ? 0 : 38), 16, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const f of s.foam) {
      if (!f.alive) continue;
      ctx.fillStyle = 'rgba(255, 252, 240, 0.9)';
      ctx.strokeStyle = 'rgba(180, 170, 148, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Wire-mesh stainless skimmer ladle following pointer!
    if (s.pointerDown) {
      ctx.save();
      ctx.translate(s.px, s.py);
      ctx.fillStyle = 'rgba(216,226,232,0.72)';
      ctx.strokeStyle = '#3E2A1E';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Mesh cross grid
      ctx.strokeStyle = '#6E7D87';
      ctx.lineWidth = 1.4;
      for (let g = -16; g <= 16; g += 8) {
        ctx.beginPath();
        ctx.moveTo(g, -22);
        ctx.lineTo(g, 22);
        ctx.moveTo(-22, g);
        ctx.lineTo(22, g);
        ctx.stroke();
      }
      ctx.strokeStyle = '#3E2A1E';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(22, -18);
      ctx.lineTo(96, -88);
      ctx.stroke();
      ctx.restore();
    }
  } else if (subType === 'tofu_tomato') {
    for (const [dx, dy] of [[-52, -32], [18, -44], [-18, 12], [50, 16], [-48, 48], [26, 56]]) {
      drawRoundedRect(ctx, 480 + dx - 22, 338 + dy - 18, 44, 36, 8);
      ctx.fillStyle = lerpColor('#FFFDF5', '#F8DF9D', Math.min(1, s.doneness));
      ctx.fill();
      ctx.strokeStyle = '#DA9C49';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  } else if (subType === 'braised_pork') {
    for (const [dx, dy] of [[-52, -26], [38, -32], [-4, 36], [-46, 50]]) {
      drawRoundedRect(ctx, 480 + dx - 24, 338 + dy - 20, 48, 40, 10);
      ctx.fillStyle = getCookedColor('#D89B75', '#9C481C', '#381A0E', s.doneness);
      ctx.fill();
      ctx.strokeStyle = '#4A1E09';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    for (const [dx, dy] of [[4, -46], [52, 22], [-18, -2]]) {
      ctx.fillStyle = lerpColor('#FFF8E7', '#ECCAA0', Math.min(1, s.doneness));
      ctx.beginPath();
      ctx.ellipse(480 + dx, 338 + dy, 20, 24, 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (showGuide && s.heat === 0 && !s.cookFinished) {
    drawGuideHand(ctx, 815, 365, s.time, 'Vặn bật bếp!');
  } else if (showGuide && s.heat > 0 && subType === 'sweet_soup' && s.foamCleared < s.foam.length) {
    drawGuideHand(ctx, 480, 325, s.time, 'Quét vá vớt bọt');
  } else if (showGuide && s.heat > 0 && subType === 'morning_glory') {
    drawGuideHand(ctx, 480 + Math.cos(s.time * 4) * 55, 335, s.time, 'Đảo rau liên tục!');
  }
}

function renderPlateScene(
  ctx: CanvasRenderingContext2D,
  recipe: RecipeDefinition,
  s: Record<string, any>,
  showGuide: boolean
) {
  // Traditional round Vietnamese bamboo/wood mâm cơm tray!
  ctx.save();
  ctx.fillStyle = 'rgba(62,42,30,0.24)';
  ctx.beginPath();
  ctx.ellipse(684, 344, 198, 162, 0, 0, Math.PI * 2);
  ctx.fill();

  const trayGrad = ctx.createRadialGradient(640, 280, 40, 682, 330, 200);
  trayGrad.addColorStop(0, '#F0CF95');
  trayGrad.addColorStop(1, '#CE9B57');
  ctx.fillStyle = trayGrad;
  ctx.strokeStyle = '#3E2A1E';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.ellipse(682, 330, 192, 154, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Bowl of fluffy white rice
  drawCeramicBowl(ctx, 810, 250, 44, '#FFFFFF');
  ctx.fillStyle = '#FFFDF8';
  ctx.beginPath();
  ctx.arc(810, 247, 32, 0, Math.PI * 2);
  ctx.fill();

  // Tiny fish sauce chili dipping bowl (chén nước mắm)
  drawCeramicBowl(ctx, 795, 412, 26, '#D97C28');

  // Drop target dashed ring
  ctx.strokeStyle = s.plated ? 'rgba(78,155,91,0.5)' : '#FFFFFF';
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.arc(682, 330, 102, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  if (!s.plated) {
    ctx.font = '800 15px "Nunito", sans-serif';
    ctx.fillStyle = '#5C3418';
    ctx.textAlign = 'center';
    ctx.fillText('Đặt món vào đây', 682, 330);
  }

  // Draggable dish
  drawFinishedDishIcon(ctx, recipe.id, s.dishX, s.dishY, 98, 0.72, false);
  for (const g of s.garnishes) {
    ctx.fillStyle = g.isPepper ? '#3F3731' : '#3DA53E';
    ctx.beginPath();
    ctx.arc(s.dishX + g.x, s.dishY + g.y, g.isPepper ? 3.5 : 5.5, 0, Math.PI * 2);
    ctx.fill();
  }

  if (showGuide && !s.plated) {
    drawGuideHand(ctx, s.dishX + 55, s.dishY + 20, s.time, 'Kéo lên mâm cơm →');
  }
}
