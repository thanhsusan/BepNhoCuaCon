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
  drawCeramicBowl,
  drawFinishedDishIcon,
  drawGuideHand,
  drawHeatFlame,
  drawIngredientOnBoard,
  drawKitchenBackdrop,
  drawRoundedRect,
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
  { color: string; jarColor: string; shortLabel: string; icon: string }
> = {
  nuoc_mam: { color: '#C46C22', jarColor: '#D9822B', shortLabel: 'Nước mắm', icon: '🫗' },
  duong: { color: '#FFFDF5', jarColor: '#E8EFE5', shortLabel: 'Đường', icon: '🍚' },
  muoi: { color: '#F3EFEA', jarColor: '#D5E5EE', shortLabel: 'Muối/Hạt nêm', icon: '🧂' },
  nuoc_mau: { color: '#6E2D12', jarColor: '#8B3E1C', shortLabel: 'Nước màu', icon: '🍯' },
  tieu: { color: '#4A433D', jarColor: '#786F66', shortLabel: 'Tiêu xay', icon: '🌶️' },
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

  // Interactive HUD state synced cleanly from simulation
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
  const [cookReadyNotice, setCookReadyNotice] = useState(false);
  const [garnishCount, setGarnishCount] = useState(0);
  const [addedPepperPlate, setAddedPepperPlate] = useState(false);
  const [platedDone, setPlatedDone] = useState(false);
  const [hintText, setHintText] = useState('');

  // Mutable simulation state inside ref for 60fps Canvas loop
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
    ingY: 365,
    dust: [] as DustSpot[],
    cleanPct: 0,

    // Chop
    chopCount: 0,
    totalChops: 5,
    chopScores: [] as number[],
    knifeFlash: 0,
    knifeX: 480,

    // Egg crack
    meterPos: 0,
    meterDir: 1,
    crackCount: 0,
    shellDroplet: false,
    crackScores: [] as number[],

    // Whisk / Roll meat
    whiskProgress: 0,
    lastAngle: null as number | null,
    meatballs: 0,
    currentBallProgress: 0,

    // Peel quail eggs
    shells: [] as QuailShellPiece[],

    // Cook
    heat: 0 as HeatLevel,
    doneness: 0,
    flipped: false,
    crispness: 100,
    stirCooldown: 0,
    foam: [] as FoamBlob[],
    foamCleared: 0,
    simmerTimer: 0,
    overcooked: false,
    turnOffPrompted: false,
    lowerHeatPrompted: false,
    flipPrompted: false,
    skimPrompted: false,
    cookFinished: false,

    // Plate
    garnishes: [] as Array<{ x: number; y: number; isPepper?: boolean }>,
    dishX: 290,
    dishY: 325,
    draggingDish: false,
    plated: false,
  });

  const resetStepState = useCallback(() => {
    completedRef.current = false;
    particlesRef.current.clear();
    audioManager.stopAllCookingLoops();

    const dustSpots: DustSpot[] = [];
    for (let i = 0; i < 12; i++) {
      dustSpots.push({
        x: (Math.random() - 0.5) * 190,
        y: (Math.random() - 0.5) * 86,
        r: 7 + Math.random() * 8,
        alpha: 0.92,
      });
    }

    const foamBlobs: FoamBlob[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * 2 * i) / 8 + Math.random() * 0.35;
      const rr = 35 + Math.random() * 68;
      foamBlobs.push({
        x: 480 + Math.cos(a) * rr,
        y: 332 + Math.sin(a) * rr * 0.75,
        r: 16 + Math.random() * 10,
        alive: true,
      });
    }

    const shells: QuailShellPiece[] = [];
    for (let e = 0; e < 3; e++) {
      for (let s = 0; s < 4; s++) {
        shells.push({
          eggIdx: e,
          ox: (s % 2 === 0 ? -14 : 14) + (Math.random() - 0.5) * 8,
          oy: (s < 2 ? -18 : 16) + (Math.random() - 0.5) * 8,
          r: 16,
          removed: false,
        });
      }
    }

    simRef.current = {
      time: 0,
      lastInteractTime: 0,
      pointerDown: false,
      px: LOGICAL_W / 2,
      py: LOGICAL_H / 2,
      prevPx: LOGICAL_W / 2,
      prevPy: LOGICAL_H / 2,
      faucetOn: false,
      ingX: 480,
      ingY: 375,
      dust: dustSpots,
      cleanPct: 0,
      chopCount: 0,
      totalChops: step.chopCount ?? 5,
      chopScores: [],
      knifeFlash: 0,
      knifeX: 350,
      meterPos: 0.15,
      meterDir: 1,
      crackCount: 0,
      shellDroplet: false,
      crackScores: [],
      whiskProgress: 0,
      lastAngle: null,
      meatballs: 0,
      currentBallProgress: 0,
      shells,
      heat: 0,
      doneness: 0,
      flipped: false,
      crispness: step.cookSubType === 'sweet_soup' ? 20 : 100,
      stirCooldown: 0,
      foam: foamBlobs,
      foamCleared: 0,
      simmerTimer: 0,
      overcooked: false,
      turnOffPrompted: false,
      lowerHeatPrompted: false,
      flipPrompted: false,
      skimPrompted: false,
      cookFinished: false,
      garnishes: [],
      dishX: 290,
      dishY: 325,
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
    setCookReadyNotice(false);
    setGarnishCount(0);
    setAddedPepperPlate(false);
    setPlatedDone(false);

    if (step.mechanic === 'wash') setHintText('Bấm mở vòi nước rồi kéo/chà nguyên liệu qua dòng nước chảy.');
    else if (step.mechanic === 'chop') setHintText('Vuốt dao ngang/dọc theo từng vạch nét đứt trên thớt gỗ.');
    else if (step.mechanic === 'crack_egg') setHintText('Chạm vào tô đúng lúc vạch chạy vào vùng xanh lá để đập trứng.');
    else if (step.mechanic === 'whisk_egg') setHintText('Xoay tròn ngón tay hoặc chuột trong lòng tô sứ để đánh bông trứng.');
    else if (step.mechanic === 'roll_meat') setHintText('Xoay tròn nhẹ nhàng để vo 5 viên thịt bằm tròn xinh.');
    else if (step.mechanic === 'peel_quail') setHintText('Chạm hoặc xoa lên các mảnh vỏ đốm nâu để bóc sạch 3 trứng cút.');
    else if (step.mechanic === 'season') setHintText('Chọn cỡ muỗng rồi bấm các hũ gia vị để nêm đúng định lượng.');
    else if (step.mechanic === 'cook') {
      if (step.cookSubType === 'sweet_soup') setHintText('Bật lửa vừa nấu sôi rồi dùng vá quét sạch bọt nổi trên mặt nồi.');
      else if (step.cookSubType === 'morning_glory') setHintText('Bật lửa lớn rồi kéo/xoay đảo chảo liên tục để rau xanh giòn.');
      else if (step.cookSubType === 'braised_pork') setHintText('Đảo săn trên lửa vừa, sau đó hạ Lửa Nhỏ liu riu đến vùng xanh!');
      else setHintText('Chọn mức lửa phù hợp, canh vùng xanh lá rồi bấm Tắt Bếp!');
    } else if (step.mechanic === 'plate') {
      setHintText('Rắc hành lá trang trí, rồi kéo món ăn đặt vào ô sáng trên mâm cơm.');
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
      particlesRef.current.burstSparkles(480, 300, 14, '#FFD95A');
      window.setTimeout(() => {
        onCompleteStep(payload);
      }, delayMs);
    },
    [onCompleteStep]
  );

  // Convert client coordinates accurately regardless of CSS scaling or DPR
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
      audioManager.playStoveClick(level > 0);

      if (step.cookSubType === 'sweet_soup' || step.cookSubType === 'braised_pork') {
        audioManager.setBoilLevel(level);
        audioManager.setSizzleLevel(0);
      } else {
        audioManager.setSizzleLevel(level);
        audioManager.setBoilLevel(0);
      }

      // If food is already in ideal green zone and user turns off stove -> finish safely!
      if (level === 0 && s.doneness >= 0.56 && s.doneness < 0.96 && !s.cookFinished) {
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
      }
    },
    [finishWithTelemetry, step]
  );

  const handleFlipOmelette = useCallback(() => {
    const s = simRef.current;
    if (s.flipped || s.doneness < 0.25) return;
    s.flipped = true;
    s.lastInteractTime = s.time;
    setFlipped(true);
    audioManager.playCeramicClink();
    particlesRef.current.burstSparkles(480, 325, 10, '#FFE27A');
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
    (id: SeasoningId) => {
      audioManager.playSpoonPour();
      particlesRef.current.burstSparkles(480, 315, 7, SEASONING_META[id].color);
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
    if (isPepper) {
      setAddedPepperPlate(true);
    }
    setGarnishCount(s.garnishes.length);
    audioManager.playCeramicClink();
    particlesRef.current.burstSparkles(s.dishX, s.dishY, 6, isPepper ? '#75665A' : '#58B659');
  }, []);

  const handleSnapPlateToTable = useCallback(() => {
    const s = simRef.current;
    if (s.plated) return;
    s.plated = true;
    s.dishX = 675;
    s.dishY = 325;
    setPlatedDone(true);
    audioManager.playDishClatter();
    finishWithTelemetry({
      stepId: step.id,
      garnished: s.garnishes.length > 0,
      addedPepper: addedPepperPlate,
      plated: true,
    });
  }, [addedPepperPlate, finishWithTelemetry, step.id]);

  // Unified pointer interaction logic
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
      // Tap faucet spout or handle to turn on/off directly
      if (x >= 410 && x <= 575 && y >= 155 && y <= 245) {
        toggleFaucet();
      }
    } else if (step.mechanic === 'crack_egg') {
      if (s.shellDroplet) {
        // Click tiny shell fragment to fish it out!
        s.shellDroplet = false;
        audioManager.playCeramicClink();
        particlesRef.current.burstSparkles(480, 325, 8, '#FFF5C2');
        return;
      }
      if (s.crackCount < 2) {
        const hitIdeal = s.meterPos >= 0.36 && s.meterPos <= 0.64;
        const score = hitIdeal ? 100 : s.meterPos >= 0.22 && s.meterPos <= 0.78 ? 80 : 62;
        s.crackScores.push(score);
        if (s.meterPos > 0.76) {
          s.shellDroplet = true;
          audioManager.playSoftOops();
        } else {
          audioManager.playEggCrack();
        }
        s.crackCount += 1;
        setCrackCount(s.crackCount);
        particlesRef.current.burstSparkles(480, 330, 9, '#FFD166');
        if (s.crackCount >= 2 && !s.shellDroplet) {
          const avg = Math.round(
            s.crackScores.reduce((a, b) => a + b, 0) / s.crackScores.length
          );
          finishWithTelemetry({ stepId: step.id, prepScore: avg });
        }
      }
    } else if (step.mechanic === 'peel_quail') {
      peelAtPoint(x, y);
    } else if (step.mechanic === 'plate') {
      const dist = Math.hypot(x - s.dishX, y - s.dishY);
      if (dist <= 115 && !s.plated) {
        s.draggingDish = true;
      }
    }
  };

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
      if (Math.hypot(x - (ec.cx + sh.ox), y - (ec.cy + sh.oy)) <= 36) {
        sh.removed = true;
        changed = true;
        audioManager.playEggCrack();
        particlesRef.current.burstChopCrumbs(ec.cx + sh.ox, ec.cy + sh.oy, '#D2B591', 5);
      }
    }
    if (changed) {
      const removedCount = s.shells.filter((sh) => sh.removed).length;
      const pct = Math.round((removedCount / s.shells.length) * 100);
      setPeeledPct(pct);
      if (removedCount >= s.shells.length) {
        finishWithTelemetry({ stepId: step.id, prepScore: 98 });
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
      if (s.faucetOn && dist > 2) {
        const underWater = Math.abs(s.ingX - 480) < 110;
        if (underWater) {
          particlesRef.current.burstWater(s.ingX, 345, 2);
          let remaining = 0;
          for (const d of s.dust) {
            if (d.alpha > 0.04) {
              d.alpha = Math.max(0, d.alpha - dist * 0.0042);
            }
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
      }
    } else if (step.mechanic === 'chop') {
      const len = 340;
      const startX = 480 - len / 2;
      const sliceW = len / s.totalChops;
      if (s.chopCount < s.totalChops) {
        const targetX = startX + sliceW * (s.chopCount + 1);
        const crossed =
          (s.prevPy < 345 && y >= 345) ||
          (s.prevPy > 345 && y <= 345) ||
          (Math.abs(y - 345) < 62 && Math.abs(dy) > 10);
        if (crossed && Math.abs(x - targetX) <= Math.max(46, sliceW * 0.72)) {
          const acc = Math.max(60, Math.round(100 - Math.abs(x - targetX) * 0.7));
          s.chopScores.push(acc);
          s.chopCount += 1;
          s.knifeFlash = 0.25;
          s.knifeX = targetX;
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
          particlesRef.current.burstChopCrumbs(targetX, 345, crumbColor, 8);
          if (s.chopCount >= s.totalChops) {
            const avg = Math.round(
              s.chopScores.reduce((a, b) => a + b, 0) / s.chopScores.length
            );
            audioManager.playVoice('chop_done');
            finishWithTelemetry({ stepId: step.id, chopAccuracy: avg });
          }
        }
      }
    } else if (step.mechanic === 'whisk_egg' || step.mechanic === 'roll_meat') {
      const angle = Math.atan2(y - 335, x - 480);
      const r = Math.hypot(x - 480, y - 335);
      if (r > 22 && r < 165 && s.lastAngle !== null) {
        let delta = angle - s.lastAngle;
        if (delta > Math.PI) delta -= Math.PI * 2;
        if (delta < -Math.PI) delta += Math.PI * 2;
        const mag = Math.abs(delta);
        if (mag > 0.04 && mag < 1.2) {
          if (step.mechanic === 'whisk_egg') {
            s.whiskProgress = Math.min(100, s.whiskProgress + mag * 8.5);
            if (Math.random() < 0.16) audioManager.playCeramicClink();
            setWhiskPct(Math.round(s.whiskProgress));
            if (s.whiskProgress >= 100) {
              finishWithTelemetry({ stepId: step.id, prepScore: 98 });
            }
          } else {
            s.currentBallProgress += mag * 18;
            if (s.currentBallProgress >= 100) {
              s.currentBallProgress = 0;
              s.meatballs += 1;
              setMeatballsDone(s.meatballs);
              audioManager.playCeramicClink();
              particlesRef.current.burstSparkles(480, 335, 8, '#FFE38C');
              if (s.meatballs >= 5) {
                finishWithTelemetry({ stepId: step.id, prepScore: 96 });
              }
            }
          }
        }
      }
      s.lastAngle = angle;
    } else if (step.mechanic === 'peel_quail') {
      peelAtPoint(x, y);
    } else if (step.mechanic === 'cook') {
      if (step.cookSubType === 'sweet_soup') {
        // Ladle sweeps foam blobs on the soup surface
        for (const f of s.foam) {
          if (f.alive && Math.hypot(x - f.x, y - f.y) <= f.r + 30) {
            f.alive = false;
            s.foamCleared += 1;
            const clarity = Math.round((s.foamCleared / s.foam.length) * 100);
            setCookBonusPct(Math.max(20, clarity));
            audioManager.playCeramicClink();
            particlesRef.current.burstSparkles(f.x, f.y, 6, '#C8F4FF');
            if (s.foamCleared >= s.foam.length && !s.skimPrompted) {
              s.skimPrompted = true;
              audioManager.playVoice('skim_foam_done');
            }
          }
        }
      } else if (dist > 6 && Math.hypot(x - 480, y - 332) < 175) {
        // Stirring pan keeps crispness high & evens cooking
        s.stirCooldown = 0.8;
        s.crispness = Math.min(100, s.crispness + 0.65);
        setCookBonusPct(Math.round(s.crispness));
        if (s.heat > 0 && Math.random() < 0.14) {
          audioManager.playCeramicClink();
          particlesRef.current.emitOilPop(480, 325, 80);
        }
      }
    } else if (step.mechanic === 'plate' && s.draggingDish && !s.plated) {
      s.dishX = Math.max(150, Math.min(820, x));
      s.dishY = Math.max(210, Math.min(440, y));
      if (Math.hypot(s.dishX - 675, s.dishY - 325) <= 85) {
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

  // Main 60fps requestAnimationFrame loop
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

      // Simulation update
      if (step.mechanic === 'crack_egg') {
        s.meterPos += s.meterDir * dt * 0.85;
        if (s.meterPos >= 1) {
          s.meterPos = 1;
          s.meterDir = -1;
        } else if (s.meterPos <= 0) {
          s.meterPos = 0;
          s.meterDir = 1;
        }
      } else if (step.mechanic === 'wash' && s.faucetOn) {
        if (Math.random() < 0.25) {
          particlesRef.current.burstWater(480, 385, 1);
        }
      } else if (step.mechanic === 'chop' && s.knifeFlash > 0) {
        s.knifeFlash = Math.max(0, s.knifeFlash - dt);
      } else if (step.mechanic === 'cook' && !s.cookFinished && !s.overcooked) {
        if (s.heat > 0) {
          const heatRateMap: Record<HeatLevel, number> = { 0: 0, 1: 0.048, 2: 0.088, 3: 0.14 };
          let rate = heatRateMap[s.heat];
          if (step.cookSubType === 'morning_glory') {
            rate = s.heat === 3 ? 0.11 : heatRateMap[s.heat] * 0.8;
          } else if (step.cookSubType === 'braised_pork') {
            rate = s.heat === 1 ? 0.068 : heatRateMap[s.heat] * 1.15;
          }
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

          // Helpful audio nudges
          if (step.cookSubType === 'omelette' && s.doneness > 0.36 && !s.flipped && !s.flipPrompted) {
            s.flipPrompted = true;
            audioManager.playVoice('flip_now');
          }
          if (step.cookSubType === 'braised_pork' && s.doneness > 0.28 && s.heat > 1 && !s.lowerHeatPrompted) {
            s.lowerHeatPrompted = true;
            audioManager.playVoice('lower_heat_tip');
          }
          if (s.doneness >= 0.58 && !s.turnOffPrompted) {
            s.turnOffPrompted = true;
            setCookReadyNotice(true);
            audioManager.playVoice('safety_turn_off_stove');
          }

          // Particles synced to heat level
          if (Math.random() < s.heat * 0.14) {
            particlesRef.current.emitSteam(480, 315, 130);
          }
          if (
            (step.cookSubType === 'sweet_soup' || step.cookSubType === 'braised_pork') &&
            Math.random() < s.heat * 0.18
          ) {
            particlesRef.current.emitBubble(480, 330, 140);
          } else if (Math.random() < s.heat * 0.16) {
            particlesRef.current.emitOilPop(480, 328, 130);
          }
          if (s.doneness > 0.84 && Math.random() < 0.32) {
            particlesRef.current.emitSmoke(480, 305, 140);
          }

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

      if (step.mechanic === 'wash') {
        renderWashScene(ctx, s, step, showGuide);
      } else if (step.mechanic === 'chop') {
        renderChopScene(ctx, s, step, showGuide);
      } else if (step.mechanic === 'crack_egg') {
        renderCrackEggScene(ctx, s, showGuide);
      } else if (step.mechanic === 'whisk_egg') {
        renderWhiskScene(ctx, s, showGuide);
      } else if (step.mechanic === 'roll_meat') {
        renderRollMeatScene(ctx, s, showGuide);
      } else if (step.mechanic === 'peel_quail') {
        renderPeelQuailScene(ctx, s, showGuide);
      } else if (step.mechanic === 'season') {
        renderSeasonScene(ctx, recipe, s, seasonAdded);
      } else if (step.mechanic === 'cook') {
        renderCookScene(ctx, recipe, step.cookSubType ?? 'omelette', s, showGuide);
      } else if (step.mechanic === 'plate') {
        renderPlateScene(ctx, recipe, s, showGuide);
      }

      particlesRef.current.draw(ctx);
      rafRef.current = requestAnimationFrame(frame);
    };

    rafRef.current = requestAnimationFrame(frame);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [recipe, step, seasonAdded]);

  const seasoningEval =
    step.mechanic === 'season'
      ? evaluateSeasoning(step.seasoningSpecs ?? [], seasonAdded)
      : null;

  return (
    <div className="relative flex flex-col gap-2 w-full h-full">
      {/* Main Interactive High-DPI Canvas */}
      <div className="relative w-full aspect-[16/9] max-h-[62vh] mx-auto rounded-3xl overflow-hidden border-4 border-[#9E6B40] shadow-[0_10px_28px_rgba(88,48,20,0.22)] bg-[#F7E5C4]">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-full block touch-none cursor-pointer"
        />

        {/* Subtle instruction chip at top-left */}
        <div className="pointer-events-none absolute top-2.5 left-3 right-3 flex items-center justify-between gap-2">
          <div className="bg-[#FFF8EB]/92 backdrop-blur-xs border-2 border-[#C89A67] rounded-2xl px-3 py-1 text-xs md:text-sm font-bold text-[#5A361B] shadow-sm">
            {hintText}
          </div>

          {step.mechanic === 'wash' && (
            <div className="bg-[#FFF8EB]/95 border-2 border-[#5DA9D6] rounded-2xl px-3 py-1 text-xs md:text-sm font-extrabold text-[#236B94]">
              Sạch: {washPct}%
            </div>
          )}
          {step.mechanic === 'chop' && (
            <div className="bg-[#FFF8EB]/95 border-2 border-[#D9822B] rounded-2xl px-3 py-1 text-xs md:text-sm font-extrabold text-[#8B4B13]">
              Đã cắt: {chopDone}/{step.chopCount ?? 5}
            </div>
          )}
          {step.mechanic === 'crack_egg' && (
            <div className="bg-[#FFF8EB]/95 border-2 border-[#E59F3C] rounded-2xl px-3 py-1 text-xs md:text-sm font-extrabold text-[#8B5212]">
              Trứng: {crackCount}/2
            </div>
          )}
          {step.mechanic === 'whisk_egg' && (
            <div className="bg-[#FFF8EB]/95 border-2 border-[#E59F3C] rounded-2xl px-3 py-1 text-xs md:text-sm font-extrabold text-[#8B5212]">
              Đánh đều: {whiskPct}%
            </div>
          )}
          {step.mechanic === 'roll_meat' && (
            <div className="bg-[#FFF8EB]/95 border-2 border-[#C96B5E] rounded-2xl px-3 py-1 text-xs md:text-sm font-extrabold text-[#803329]">
              Viên thịt: {meatballsDone}/5
            </div>
          )}
          {step.mechanic === 'peel_quail' && (
            <div className="bg-[#FFF8EB]/95 border-2 border-[#B37A4C] rounded-2xl px-3 py-1 text-xs md:text-sm font-extrabold text-[#6E4423]">
              Đã bóc: {peeledPct}%
            </div>
          )}
        </div>

        {/* Gentle Retry Overlay if Overcooked */}
        {overcookedModal && (
          <div className="absolute inset-0 bg-[#3B2314]/55 backdrop-blur-[2px] flex items-center justify-center p-4 z-20">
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

      {/* Tactile Bottom Control Dock tailored to each mini-mechanic */}
      <div className="bg-[#FFF7E8]/95 border-2 border-[#C89A67] rounded-2xl px-3 py-2 shadow-sm min-h-[68px] flex flex-wrap items-center justify-center gap-2.5">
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
            <span>🐱 Mẹo an toàn: Khum các ngón tay lại khi giữ nguyên liệu nha!</span>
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
                ? 'Chạm thẳng vào tô khi kim chỉ vào vùng màu xanh lá!'
                : step.mechanic === 'whisk_egg'
                ? 'Xoay vòng tròn liên tục trong lòng tô sứ hoa lam.'
                : step.mechanic === 'roll_meat'
                ? `Đã vo được ${meatballsDone}/5 viên thịt tròn đều.`
                : 'Chạm hoặc xoa lên các mảnh vỏ trứng cút đốm nâu.'}
            </span>
          </div>
        )}

        {step.mechanic === 'season' && (
          <div className="w-full flex flex-wrap items-center justify-between gap-2">
            {/* Spoon size selector */}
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

            {/* Ingredient jar buttons */}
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

            {/* Taste gauge + reset/confirm */}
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
                Xong bước này
              </button>
            </div>
          </div>
        )}

        {step.mechanic === 'cook' && (
          <div className="w-full flex flex-wrap items-center justify-between gap-2">
            {/* Stove heat buttons */}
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

            {/* Doneness Meter */}
            <div className="flex items-center gap-2 flex-1 min-w-[180px] max-w-[300px]">
              <span className="text-[11px] font-extrabold text-[#5A361B] whitespace-nowrap">
                Độ chín
              </span>
              <div className="relative flex-1 h-4 bg-[#E6D7BE] rounded-full overflow-hidden border border-[#9E764E]">
                {/* Ideal green target zone */}
                <div
                  className="absolute top-0 bottom-0 bg-[#52B788]/45 border-x border-[#2D6A4F]"
                  style={{ left: '56%', width: '28%' }}
                />
                <div
                  className="absolute top-0 bottom-0 right-0 bg-[#E63946]/35"
                  style={{ width: '10%' }}
                />
                <div
                  className={`relative h-full transition-all duration-100 ${
                    donenessPct >= 90
                      ? 'bg-[#D93D2B]'
                      : donenessPct >= 56
                      ? 'bg-[#3EA65B]'
                      : 'bg-[#F09D38]'
                  }`}
                  style={{ width: `${Math.min(100, donenessPct)}%` }}
                />
              </div>
              <span className="text-xs font-extrabold text-[#5A361B] w-9 text-right">
                {donenessPct}%
              </span>
            </div>

            {/* Context action buttons */}
            <div className="flex items-center gap-1.5">
              {step.cookSubType === 'omelette' && (
                <button
                  type="button"
                  disabled={flipped || donenessPct < 25}
                  onClick={handleFlipOmelette}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition active:scale-95 ${
                    flipped
                      ? 'bg-[#D8F3DC] text-[#2D6A4F]'
                      : donenessPct >= 25
                      ? 'bg-[#F29F33] hover:bg-[#DD8A22] text-white shadow animate-pulse'
                      : 'bg-[#E5DAC8] text-[#9A8A76]'
                  }`}
                >
                  {flipped ? 'Đã lật mặt ✓' : 'Lật mặt trứng'}
                </button>
              )}
              {step.cookSubType === 'sweet_soup' && (
                <span className="px-2.5 py-1 rounded-xl bg-[#E3F4F8] text-[#22677E] text-xs font-extrabold">
                  Trong canh: {cookBonusPct}%
                </span>
              )}
              {step.cookSubType === 'morning_glory' && (
                <span className="px-2.5 py-1 rounded-xl bg-[#E1F4E2] text-[#2D6E37] text-xs font-extrabold">
                  Xanh giòn: {cookBonusPct}%
                </span>
              )}
              {cookReadyNotice && heatLevel > 0 && (
                <span className="text-[11px] font-extrabold text-[#C93B2B] animate-pulse">
                  Bấm Tắt Bếp!
                </span>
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

// ===== Sub-renderers keeping KitchenCanvas crisp & vivid =====

function renderWashScene(
  ctx: CanvasRenderingContext2D,
  s: Record<string, any>,
  step: StepDefinition,
  showGuide: boolean
) {
  // Stainless sink basin
  drawRoundedRect(ctx, 210, 225, 540, 265, 36);
  ctx.fillStyle = '#D7E0E6';
  ctx.fill();
  ctx.strokeStyle = '#7E8F9C';
  ctx.lineWidth = 6;
  ctx.stroke();

  drawRoundedRect(ctx, 232, 245, 496, 225, 28);
  ctx.fillStyle = '#BCCBD4';
  ctx.fill();

  // Sink drain
  ctx.fillStyle = '#53626C';
  ctx.beginPath();
  ctx.arc(480, 405, 18, 0, Math.PI * 2);
  ctx.fill();

  // Woven bamboo colander basket moving with pointer
  const bx = s.ingX;
  const by = s.ingY;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath();
  ctx.ellipse(bx, by + 16, 138, 62, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#DFC086';
  ctx.strokeStyle = '#8F6432';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(bx, by, 132, 58, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Draw ingredient bundle inside basket
  const art = step.ingredientArt ?? 'scallion';
  if (art === 'tomato') {
    for (const [dx, dy] of [[-45, -8], [18, -14], [48, 12], [-8, 16]]) {
      ctx.fillStyle = '#DC4634';
      ctx.beginPath();
      ctx.arc(bx + dx, by + dy, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.arc(bx + dx - 9, by + dy - 9, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3F8E3B';
      ctx.fillRect(bx + dx - 4, by + dy - 34, 8, 12);
    }
  } else if (art === 'pork_belly') {
    drawRoundedRect(ctx, bx - 90, by - 30, 180, 60, 18);
    ctx.fillStyle = '#DE867E';
    ctx.fill();
    ctx.fillStyle = '#FFF0E4';
    ctx.fillRect(bx - 88, by - 6, 176, 16);
    ctx.strokeStyle = '#8A3F3A';
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, bx - 90, by - 30, 180, 60, 18);
    ctx.stroke();
  } else {
    for (let i = 0; i < 4; i++) {
      const oy = by - 22 + i * 14;
      ctx.fillStyle = i % 2 === 0 ? '#49A24B' : '#35843A';
      drawRoundedRect(ctx, bx - 102, oy - 8, 204, 15, 7);
      ctx.fill();
      ctx.fillStyle = '#2F7D34';
      ctx.beginPath();
      ctx.ellipse(bx + 86, oy, 28, 12, (i - 1.5) * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Dirt/sand spots that fade as washed
  for (const d of s.dust) {
    if (d.alpha <= 0.03) continue;
    ctx.globalAlpha = d.alpha;
    ctx.fillStyle = '#7C5A3B';
    ctx.beginPath();
    ctx.arc(bx + d.x * 0.85, by + d.y * 0.52, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // Faucet pipe & running stream
  ctx.save();
  ctx.fillStyle = '#CFD8DC';
  ctx.strokeStyle = '#60727E';
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, 456, 145, 48, 72, 18);
  ctx.fill();
  ctx.stroke();
  // Spout nozzle
  drawRoundedRect(ctx, 464, 210, 32, 18, 6);
  ctx.fill();
  ctx.stroke();

  if (s.faucetOn) {
    const streamGrad = ctx.createLinearGradient(468, 228, 492, 415);
    streamGrad.addColorStop(0, 'rgba(130, 215, 255, 0.88)');
    streamGrad.addColorStop(1, 'rgba(180, 235, 255, 0.45)');
    ctx.fillStyle = streamGrad;
    const wave = Math.sin(s.time * 18) * 3;
    ctx.beginPath();
    ctx.moveTo(468, 228);
    ctx.lineTo(492, 228);
    ctx.quadraticCurveTo(496 + wave, 320, 502, 415);
    ctx.lineTo(458, 415);
    ctx.quadraticCurveTo(464 + wave, 320, 468, 228);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  if (showGuide) {
    if (!s.faucetOn) drawGuideHand(ctx, 480, 200, s.time, 'Mở vòi nước');
    else drawGuideHand(ctx, 480, 345, s.time, 'Chà qua lại dưới vòi');
  }
}

function renderChopScene(
  ctx: CanvasRenderingContext2D,
  s: Record<string, any>,
  step: StepDefinition,
  showGuide: boolean
) {
  drawWoodenBoard(ctx, 210, 235, 540, 240);
  const art = step.ingredientArt ?? 'scallion';
  drawIngredientOnBoard(ctx, art, 480, 355, s.chopCount, s.totalChops);

  // Dashed cut guidelines
  const len = 340;
  const startX = 480 - len / 2;
  const sliceW = len / s.totalChops;
  for (let i = 1; i <= s.totalChops; i++) {
    const cutX = startX + sliceW * i;
    if (i <= s.chopCount) continue;
    const isNext = i === s.chopCount + 1;
    ctx.save();
    ctx.strokeStyle = isNext ? '#FFF6B8' : 'rgba(255,248,220,0.6)';
    ctx.lineWidth = isNext ? 5 : 3;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(cutX, 272);
    ctx.lineTo(cutX, 438);
    ctx.stroke();
    ctx.restore();

    if (isNext && showGuide) {
      drawGuideHand(ctx, cutX, 290 + Math.sin(s.time * 4) * 38, s.time, 'Vuốt cắt ↓');
    }
  }

  // Secondary ingredient preview badge (for tomato + tofu dish)
  if (step.secondaryChopArt === 'tofu') {
    ctx.save();
    drawRoundedRect(ctx, 780, 295, 130, 120, 16);
    ctx.fillStyle = '#FFFDF4';
    ctx.fill();
    ctx.strokeStyle = '#C9B48C';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.font = '700 13px "Nunito", sans-serif';
    ctx.fillStyle = '#6E4A2C';
    ctx.textAlign = 'center';
    ctx.fillText('Đậu hũ kèm theo', 845, 432);
    ctx.restore();
  }

  // Animated chef knife flash after each cut
  if (s.knifeFlash > 0) {
    ctx.save();
    ctx.translate(s.knifeX, 345);
    ctx.fillStyle = '#E8EEF2';
    ctx.strokeStyle = '#606D78';
    ctx.lineWidth = 2.5;
    drawRoundedRect(ctx, -6, -85, 14, 110, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#734525';
    drawRoundedRect(ctx, -8, -125, 18, 44, 6);
    ctx.fill();
    ctx.restore();
  }
}

function renderCrackEggScene(ctx: CanvasRenderingContext2D, s: Record<string, any>, showGuide: boolean) {
  drawCeramicBowl(ctx, 480, 340, 128, '#F6EFE0');

  // Already cracked eggs inside bowl
  for (let i = 0; i < s.crackCount; i++) {
    const ox = i === 0 ? -36 : 38;
    const oy = i === 0 ? -12 : 16;
    ctx.fillStyle = 'rgba(255, 250, 232, 0.9)';
    ctx.beginPath();
    ctx.ellipse(480 + ox, 340 + oy, 44, 34, i * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F7A823';
    ctx.beginPath();
    ctx.arc(480 + ox, 340 + oy, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.arc(480 + ox - 5, 340 + oy - 6, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tiny eggshell fragment to pick out if hit too hard
  if (s.shellDroplet) {
    ctx.fillStyle = '#FAF2DE';
    ctx.strokeStyle = '#B8966C';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(492, 326);
    ctx.lineTo(510, 336);
    ctx.lineTo(498, 348);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    drawGuideHand(ctx, 502, 340, s.time, 'Chạm gắp mảnh vỏ!');
    return;
  }

  // Timing bar at top of bowl
  const bx = 280;
  const by = 148;
  const bw = 400;
  const bh = 32;
  drawRoundedRect(ctx, bx, by, bw, bh, 16);
  ctx.fillStyle = '#EFE2CB';
  ctx.fill();
  ctx.strokeStyle = '#8F5E30';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Sweet spot green zone
  drawRoundedRect(ctx, bx + bw * 0.36, by + 3, bw * 0.28, bh - 6, 12);
  ctx.fillStyle = '#58B66F';
  ctx.fill();

  // Moving marker
  const mx = bx + bw * s.meterPos;
  drawRoundedRect(ctx, mx - 8, by - 7, 16, bh + 14, 8);
  ctx.fillStyle = '#E0533C';
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Hovering egg waiting to crack
  if (s.crackCount < 2) {
    ctx.fillStyle = '#F7DEC1';
    ctx.strokeStyle = '#A6784E';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(480, 228 + Math.sin(s.time * 4) * 5, 32, 40, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  if (showGuide && s.crackCount < 2) {
    drawGuideHand(ctx, 480, 345, s.time, 'Chạm đập trứng!');
  }
}

function renderWhiskScene(ctx: CanvasRenderingContext2D, s: Record<string, any>, showGuide: boolean) {
  const mixT = s.whiskProgress / 100;
  const bowlLiquid = lerpColor('#F4C34E', '#F9DE7E', mixT);
  drawCeramicBowl(ctx, 480, 338, 148, bowlLiquid);

  // Swirl rings
  ctx.save();
  ctx.translate(480, 338);
  ctx.rotate(s.time * (1.2 + mixT * 2.5));
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 88, 0.2, 2.2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 56, 3.2, 5.1);
  ctx.stroke();

  // Minced pork & green onion flecks swirling in
  for (let i = 0; i < 14; i++) {
    const a = (Math.PI * 2 * i) / 14;
    const rr = 32 + (i % 3) * 28;
    ctx.fillStyle = i % 2 === 0 ? '#489F45' : '#BC7B63';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Pair of wooden chopsticks following pointer
  const tipX = s.pointerDown ? s.px : 480 + Math.cos(s.time * 3) * 45;
  const tipY = s.pointerDown ? s.py : 338 + Math.sin(s.time * 3) * 35;
  ctx.strokeStyle = '#7E4924';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(tipX + 120, tipY - 115);
  ctx.stroke();

  if (showGuide && s.whiskProgress < 90) {
    drawGuideHand(ctx, 480 + Math.cos(s.time * 3.5) * 65, 338 + Math.sin(s.time * 3.5) * 55, s.time, 'Xoay tròn đánh trứng');
  }
}

function renderRollMeatScene(ctx: CanvasRenderingContext2D, s: Record<string, any>, showGuide: boolean) {
  drawCeramicBowl(ctx, 480, 335, 145, '#EFE5D5');
  // Central raw minced meat mound
  ctx.fillStyle = '#D58075';
  ctx.strokeStyle = '#9D4D45';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(480, 335, Math.max(22, 58 - s.meatballs * 6), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Completed neat meatballs lined on a tray on the right
  drawRoundedRect(ctx, 680, 250, 220, 175, 22);
  ctx.fillStyle = '#FFF9EE';
  ctx.fill();
  ctx.strokeStyle = '#4A6FA5';
  ctx.lineWidth = 4;
  ctx.stroke();
  for (let i = 0; i < s.meatballs; i++) {
    const mx = 735 + (i % 3) * 58;
    const my = 310 + Math.floor(i / 3) * 64;
    ctx.fillStyle = '#CC766B';
    ctx.strokeStyle = '#914840';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(mx, my, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  if (showGuide && s.meatballs < 5) {
    drawGuideHand(ctx, 480 + Math.cos(s.time * 4) * 48, 335 + Math.sin(s.time * 4) * 40, s.time, 'Xoay vo viên thịt');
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
    ctx.strokeStyle = '#D9C8AA';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(c.cx, c.cy, 44, 54, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  for (const sh of s.shells) {
    if (sh.removed) continue;
    const c = centers[sh.eggIdx];
    ctx.fillStyle = '#C9B193';
    ctx.strokeStyle = '#755739';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(c.cx + sh.ox, c.cy + sh.oy, sh.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Classic quail speckles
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
  s: Record<string, any>,
  added: Partial<Record<SeasoningId, number>>
) {
  drawCeramicBowl(
    ctx,
    480,
    330,
    136,
    recipe.id === 'thit_kho'
      ? '#B46E42'
      : recipe.id === 'canh_cai_ngot'
      ? '#DCE9BA'
      : '#F5CB6B'
  );
  // Show colorful spice drops added
  const entries = Object.entries(added) as Array<[SeasoningId, number]>;
  entries.forEach(([id, qty], idx) => {
    if (!qty || qty <= 0) return;
    const meta = SEASONING_META[id];
    const count = Math.ceil(qty * 2);
    for (let i = 0; i < count; i++) {
      const a = idx * 1.4 + i * 0.7;
      ctx.fillStyle = meta.color;
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(480 + Math.cos(a) * (24 + i * 10), 330 + Math.sin(a) * (20 + i * 8), 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  });

  ctx.font = '700 18px "Baloo 2", sans-serif';
  ctx.fillStyle = '#5A361B';
  ctx.textAlign = 'center';
  ctx.fillText('Bấm hũ gia vị ở thanh bên dưới để đong vào tô nhé!', 480, 148);
}

function renderCookScene(
  ctx: CanvasRenderingContext2D,
  recipe: RecipeDefinition,
  subType: string,
  s: Record<string, any>,
  showGuide: boolean
) {
  // Stove ring
  ctx.fillStyle = '#3C3734';
  drawRoundedRect(ctx, 240, 185, 480, 310, 34);
  ctx.fill();
  ctx.strokeStyle = '#6A615B';
  ctx.lineWidth = 5;
  ctx.stroke();

  // Dynamic flame ring underneath pan/pot
  drawHeatFlame(ctx, 480, 336, 152, s.heat, s.time);

  // Pan handle
  ctx.fillStyle = '#4E311E';
  ctx.strokeStyle = '#2B180C';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 645, 318, 170, 34, 14);
  ctx.fill();
  ctx.stroke();

  // Pan / Pot body
  const isPot = subType === 'sweet_soup' || subType === 'braised_pork';
  ctx.fillStyle = isPot ? '#909BA4' : '#35312F';
  ctx.strokeStyle = isPot ? '#5A6670' : '#1E1B1A';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(480, 336, 150, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner cooking surface color shifts from raw -> golden/vibrant -> burnt
  if (subType === 'omelette') {
    const col = s.flipped
      ? getCookedColor('#F5CE61', '#E7A32A', '#4A2B13', s.doneness)
      : getCookedColor('#FBE793', '#F0B63A', '#563115', s.doneness);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(480, 336, 126, 0, Math.PI * 2);
    ctx.fill();
    // Crispy golden edge ring
    ctx.strokeStyle = lerpColor('#F4DC82', '#7E4315', s.doneness);
    ctx.lineWidth = 10;
    ctx.stroke();
    for (let i = 0; i < 16; i++) {
      const a = i * 1.9;
      const rr = ((i % 4) + 1) * 24;
      ctx.fillStyle = i % 2 === 0 ? '#4B9D46' : '#A96B49';
      ctx.beginPath();
      ctx.arc(480 + Math.cos(a) * rr, 336 + Math.sin(a) * rr, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (subType === 'morning_glory') {
    ctx.fillStyle = '#4B3E2B';
    ctx.beginPath();
    ctx.arc(480, 336, 134, 0, Math.PI * 2);
    ctx.fill();
    const vegCol = getCookedColor('#5CC760', '#2E8E43', '#4E5327', s.doneness);
    ctx.save();
    ctx.translate(480, 336);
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
    // Golden garlic pieces
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = s.doneness > 0.9 ? '#3D2717' : '#F4C968';
      ctx.beginPath();
      ctx.arc(Math.cos(i * 1.7) * 58, Math.sin(i * 1.7) * 52, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (subType === 'sweet_soup') {
    const broth = lerpColor('#DCE3BE', '#D7E7A9', s.foamCleared / s.foam.length);
    ctx.fillStyle = broth;
    ctx.beginPath();
    ctx.arc(480, 336, 134, 0, Math.PI * 2);
    ctx.fill();
    // Leafy greens & meatballs
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6 + s.time * 0.15;
      ctx.fillStyle = '#4B9C4C';
      ctx.beginPath();
      ctx.ellipse(480 + Math.cos(a) * 66, 336 + Math.sin(a) * 58, 28, 13, a, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 5; i++) {
      const a = (Math.PI * 2 * i) / 5 + 0.3;
      ctx.fillStyle = '#C98A75';
      ctx.beginPath();
      ctx.arc(480 + Math.cos(a) * (i === 0 ? 0 : 40), 336 + Math.sin(a) * (i === 0 ? 0 : 38), 16, 0, Math.PI * 2);
      ctx.fill();
    }
    // Foam bubbles waiting to be skimmed
    for (const f of s.foam) {
      if (!f.alive) continue;
      ctx.fillStyle = 'rgba(255, 252, 240, 0.88)';
      ctx.strokeStyle = 'rgba(200, 190, 165, 0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Skimmer ladle follows pointer
    if (s.pointerDown) {
      ctx.strokeStyle = '#758591';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(s.px, s.py, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(s.px + 20, s.py - 18);
      ctx.lineTo(s.px + 95, s.py - 88);
      ctx.stroke();
    }
  } else if (subType === 'tofu_tomato') {
    const sauce = getCookedColor('#F08C6A', '#D9492C', '#562116', s.doneness);
    ctx.fillStyle = sauce;
    ctx.beginPath();
    ctx.arc(480, 336, 134, 0, Math.PI * 2);
    ctx.fill();
    const pts = [[-52, -32], [18, -44], [-18, 12], [50, 16], [-48, 48], [26, 56]];
    for (const [dx, dy] of pts) {
      drawRoundedRect(ctx, 480 + dx - 22, 336 + dy - 18, 44, 36, 8);
      ctx.fillStyle = lerpColor('#FFFDF5', '#F8DF9D', Math.min(1, s.doneness));
      ctx.fill();
      ctx.strokeStyle = '#DA9C49';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  } else if (subType === 'braised_pork') {
    const sauce = getCookedColor('#C9894C', '#8F3E18', '#2E1309', s.doneness);
    ctx.fillStyle = sauce;
    ctx.beginPath();
    ctx.arc(480, 336, 134, 0, Math.PI * 2);
    ctx.fill();
    for (const [dx, dy] of [[-52, -26], [38, -32], [-4, 36], [-46, 50]]) {
      drawRoundedRect(ctx, 480 + dx - 24, 336 + dy - 20, 48, 40, 10);
      ctx.fillStyle = getCookedColor('#D89B75', '#9C481C', '#381A0E', s.doneness);
      ctx.fill();
      ctx.strokeStyle = '#5D260C';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    for (const [dx, dy] of [[4, -46], [52, 22], [-18, -2]]) {
      ctx.fillStyle = lerpColor('#FFF8E7', '#ECCAA0', Math.min(1, s.doneness));
      ctx.beginPath();
      ctx.ellipse(480 + dx, 336 + dy, 20, 24, 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (showGuide && s.heat === 0 && !s.cookFinished) {
    drawGuideHand(ctx, 480, 448, s.time, 'Chọn mức lửa ở bên dưới!');
  } else if (showGuide && s.heat > 0 && subType === 'sweet_soup' && s.foamCleared < s.foam.length) {
    drawGuideHand(ctx, 480, 325, s.time, 'Quét vá vớt bọt trắng');
  } else if (showGuide && s.heat > 0 && subType === 'morning_glory') {
    drawGuideHand(ctx, 480 + Math.cos(s.time * 4) * 55, 335, s.time, 'Đảo chảo liên tục!');
  }
}

function renderPlateScene(
  ctx: CanvasRenderingContext2D,
  recipe: RecipeDefinition,
  s: Record<string, any>,
  showGuide: boolean
) {
  // Woven bamboo dining tray target zone on right
  drawRoundedRect(ctx, 510, 198, 355, 265, 36);
  ctx.fillStyle = '#E6C690';
  ctx.fill();
  ctx.strokeStyle = '#9F6D36';
  ctx.lineWidth = 6;
  ctx.stroke();

  // White steamed rice bowl on tray corner
  drawCeramicBowl(ctx, 795, 260, 48, '#FFFFFF');
  ctx.fillStyle = '#FFFDF8';
  ctx.beginPath();
  ctx.arc(795, 256, 36, 0, Math.PI * 2);
  ctx.fill();

  // Drop target dashed circle on tray
  ctx.save();
  ctx.strokeStyle = s.plated ? 'rgba(78,155,91,0.5)' : '#FFFFFF';
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.arc(675, 325, 104, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  if (!s.plated) {
    ctx.font = '700 16px "Nunito", sans-serif';
    ctx.fillStyle = '#6E411E';
    ctx.textAlign = 'center';
    ctx.fillText('Đặt món vào đây', 675, 325);
  }

  // Draggable dish
  drawFinishedDishIcon(ctx, recipe.id, s.dishX, s.dishY, 100, 0.72, false);
  for (const g of s.garnishes) {
    ctx.fillStyle = g.isPepper ? '#3F3731' : '#3DA53E';
    ctx.beginPath();
    ctx.arc(s.dishX + g.x, s.dishY + g.y, g.isPepper ? 3.5 : 5.5, 0, Math.PI * 2);
    ctx.fill();
  }

  if (showGuide && !s.plated) {
    drawGuideHand(ctx, s.dishX + 55, s.dishY + 20, s.time, 'Kéo qua mâm cơm →');
  }
}
