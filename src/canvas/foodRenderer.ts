import { HeatLevel, IngredientArt, RecipeId, SeasoningId } from '../types/game';

export const LOGICAL_W = 960;
export const LOGICAL_H = 540;

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

export function lerpColor(hexA: string, hexB: string, t: number): string {
  const c = Math.max(0, Math.min(1, t));
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * c);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * c);
  const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * c);
  return `rgb(${r}, ${g}, ${bl})`;
}

export function getCookedColor(rawHex: string, idealHex: string, burntHex: string, doneness: number): string {
  if (doneness <= 0.72) {
    return lerpColor(rawHex, idealHex, doneness / 0.72);
  }
  return lerpColor(idealHex, burntHex, (doneness - 0.72) / 0.36);
}

export function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function drawKitchenBackdrop(
  ctx: CanvasRenderingContext2D,
  time: number,
  variant: 'sink' | 'counter' | 'stove' | 'table'
): void {
  // Warm plaster upper wall
  const wallGrad = ctx.createLinearGradient(0, 0, 0, 178);
  wallGrad.addColorStop(0, '#FAF0D7');
  wallGrad.addColorStop(1, '#EAD7B2');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, LOGICAL_W, 178);

  // Soft sage-mint ceramic backsplash tiles matching dining.webp
  const tileGrad = ctx.createLinearGradient(0, 74, 0, 184);
  tileGrad.addColorStop(0, '#D4E6DC');
  tileGrad.addColorStop(1, '#BDD5C8');
  ctx.fillStyle = tileGrad;
  ctx.fillRect(0, 74, LOGICAL_W, 110);

  ctx.save();
  ctx.strokeStyle = 'rgba(72, 102, 86, 0.25)';
  ctx.lineWidth = 1.4;
  for (let x = 0; x <= LOGICAL_W; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x, 74);
    ctx.lineTo(x, 184);
    ctx.stroke();
  }
  for (let y = 74; y <= 184; y += 36) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(LOGICAL_W, y);
    ctx.stroke();
  }
  ctx.restore();

  // Sunlit Vietnamese garden window (top-right)
  const winX = 724;
  const winY = 12;
  const winW = 196;
  const winH = 116;
  ctx.save();
  const skyGrad = ctx.createLinearGradient(winX, winY, winX, winY + winH);
  skyGrad.addColorStop(0, '#BDE7F5');
  skyGrad.addColorStop(1, '#FFF8DA');
  drawRoundedRect(ctx, winX, winY, winW, winH, 8);
  ctx.fillStyle = skyGrad;
  ctx.fill();
  ctx.clip();

  // Banana leaves & pink bougainvillea outside
  ctx.fillStyle = '#6FB05F';
  ctx.beginPath();
  ctx.ellipse(winX + 46, winY + 86, 56, 26, -0.45, 0, Math.PI * 2);
  ctx.ellipse(winX + 102, winY + 104, 48, 22, 0.2, 0, Math.PI * 2);
  ctx.ellipse(winX + 166, winY + 90, 44, 24, 0.5, 0, Math.PI * 2);
  ctx.fill();
  // Bougainvillea blossoms
  ctx.fillStyle = '#E67A98';
  for (const [dx, dy] of [[150, 26], [166, 36], [138, 42], [174, 22], [156, 48]]) {
    ctx.beginPath();
    ctx.arc(winX + dx, winY + dy, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#7A4F2C';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(winX + winW / 2, winY);
  ctx.lineTo(winX + winW / 2, winY + winH);
  ctx.moveTo(winX, winY + winH / 2);
  ctx.lineTo(winX + winW, winY + winH / 2);
  ctx.stroke();
  ctx.restore();

  drawRoundedRect(ctx, winX, winY, winW, winH, 8);
  ctx.strokeStyle = '#6D4322';
  ctx.lineWidth = 6;
  ctx.stroke();

  // Cozy wooden shelf with terracotta jars & hanging woven baskets (top-left)
  ctx.save();
  drawRoundedRect(ctx, 26, 74, 232, 12, 5);
  ctx.fillStyle = '#9D663B';
  ctx.fill();
  ctx.strokeStyle = '#4A2B16';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Hanging rattan mini-strainer
  ctx.fillStyle = '#DFBC7E';
  ctx.strokeStyle = '#7D5128';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(72, 126, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(68, 86, 8, 22);

  // Hanging wooden ladle & spatula
  for (const [hx, isSpatula] of [[116, false], [148, true]] as Array<[number, boolean]>) {
    ctx.fillStyle = '#B87E49';
    ctx.strokeStyle = '#4A2B16';
    ctx.lineWidth = 1.8;
    drawRoundedRect(ctx, hx - 3, 86, 6, 44, 3);
    ctx.fill();
    ctx.stroke();
    if (isSpatula) {
      drawRoundedRect(ctx, hx - 9, 126, 18, 24, 5);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(hx, 134, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Jars on top shelf
  ctx.fillStyle = '#C96F45';
  drawRoundedRect(ctx, 48, 38, 28, 36, 8);
  ctx.fill();
  ctx.strokeStyle = '#4A2B16';
  ctx.stroke();
  ctx.fillStyle = '#EFE6D5';
  drawRoundedRect(ctx, 90, 32, 26, 42, 7);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#5F936D';
  drawRoundedRect(ctx, 130, 40, 28, 34, 8);
  ctx.fill();
  ctx.stroke();
  // Blue-and-white stacked bowls
  ctx.fillStyle = '#FAF5EA';
  ctx.strokeStyle = '#4A6FA5';
  ctx.beginPath();
  ctx.arc(198, 62, 18, 0, Math.PI, false);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Soft diagonal morning sunbeam
  const beamAlpha = 0.085 + Math.sin(time * 0.7) * 0.015;
  ctx.fillStyle = `rgba(255, 242, 188, ${beamAlpha})`;
  ctx.beginPath();
  ctx.moveTo(winX, winY + winH);
  ctx.lineTo(winX + winW, winY + winH);
  ctx.lineTo(winX + 120, LOGICAL_H);
  ctx.lineTo(winX - 320, LOGICAL_H);
  ctx.closePath();
  ctx.fill();

  // Countertop surface with rich honey-oak tones
  const woodGrad = ctx.createLinearGradient(0, 178, 0, LOGICAL_H);
  if (variant === 'table') {
    woodGrad.addColorStop(0, '#D49E66');
    woodGrad.addColorStop(1, '#A96F3B');
  } else if (variant === 'stove') {
    woodGrad.addColorStop(0, '#DFD2BC');
    woodGrad.addColorStop(1, '#C4AE8B');
  } else if (variant === 'sink') {
    woodGrad.addColorStop(0, '#DDE2DC');
    woodGrad.addColorStop(1, '#BFCAC3');
  } else {
    woodGrad.addColorStop(0, '#E3B880');
    woodGrad.addColorStop(1, '#B8824B');
  }
  ctx.fillStyle = woodGrad;
  ctx.fillRect(0, 178, LOGICAL_W, LOGICAL_H - 178);

  // Countertop molding lip
  ctx.fillStyle = '#8F5B30';
  ctx.fillRect(0, 174, LOGICAL_W, 8);
  ctx.fillStyle = '#F7E1BE';
  ctx.fillRect(0, 182, LOGICAL_W, 3);

  // Warm plank wood grain lines
  if (variant === 'counter' || variant === 'table') {
    ctx.strokeStyle = 'rgba(102, 58, 22, 0.14)';
    ctx.lineWidth = 2;
    for (let y = 216; y < LOGICAL_H; y += 44) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(280, y + 6, 650, y - 6, LOGICAL_W, y + 2);
      ctx.stroke();
    }
  }
}

export function drawGuideHand(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  label?: string
): void {
  const pulse = Math.sin(time * 4.5) * 4;
  ctx.save();
  ctx.translate(x, y + pulse);

  const ringR = 16 + ((time * 30) % 22);
  ctx.strokeStyle = 'rgba(255, 224, 102, 0.92)';
  ctx.lineWidth = 3.5;
  ctx.globalAlpha = Math.max(0.08, 0.78 - ((time * 30) % 22) / 28);
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = 0.94;
  ctx.fillStyle = '#FFE6C9';
  ctx.strokeStyle = '#3E2A1E';
  ctx.lineWidth = 2.4;
  // Index pointing finger
  ctx.beginPath();
  ctx.roundRect(-7, -6, 14, 28, 7);
  ctx.fill();
  ctx.stroke();
  // Palm
  ctx.beginPath();
  ctx.roundRect(-18, 12, 38, 26, 12);
  ctx.fill();
  ctx.stroke();

  if (label) {
    ctx.font = '800 14px "Nunito", sans-serif';
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(62, 42, 30, 0.9)';
    drawRoundedRect(ctx, -tw / 2 - 12, 44, tw + 24, 26, 13);
    ctx.fill();
    ctx.fillStyle = '#FFF6DF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 57);
  }
  ctx.restore();
}

export function drawWoodenBoard(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.save();
  // 3D wooden slab thickness
  ctx.fillStyle = 'rgba(62, 42, 30, 0.25)';
  drawRoundedRect(ctx, x + 8, y + 18, w, h, 26);
  ctx.fill();
  ctx.fillStyle = '#9D6735';
  drawRoundedRect(ctx, x, y + 10, w, h, 24);
  ctx.fill();
  ctx.strokeStyle = '#3E2A1E';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  const boardGrad = ctx.createLinearGradient(x, y, x, y + h);
  boardGrad.addColorStop(0, '#ECC992');
  boardGrad.addColorStop(0.55, '#DAAF71');
  boardGrad.addColorStop(1, '#C59050');
  drawRoundedRect(ctx, x, y, w, h, 24);
  ctx.fillStyle = boardGrad;
  ctx.fill();
  ctx.strokeStyle = '#3E2A1E';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Subtle grain stripes
  ctx.strokeStyle = 'rgba(130, 82, 38, 0.16)';
  ctx.lineWidth = 2;
  for (let gy = y + 32; gy < y + h - 24; gy += 28) {
    ctx.beginPath();
    ctx.moveTo(x + 26, gy);
    ctx.bezierCurveTo(x + w * 0.35, gy + 5, x + w * 0.65, gy - 5, x + w - 64, gy + 2);
    ctx.stroke();
  }

  // Juice groove
  ctx.strokeStyle = 'rgba(116, 70, 30, 0.35)';
  ctx.lineWidth = 2.4;
  drawRoundedRect(ctx, x + 16, y + 16, w - 66, h - 32, 16);
  ctx.stroke();

  // Hanging hole cutout
  ctx.fillStyle = '#996433';
  drawRoundedRect(ctx, x + w - 38, y + h / 2 - 34, 16, 68, 8);
  ctx.fill();
  ctx.strokeStyle = '#3E2A1E';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.restore();
}

export function drawChefKnife(ctx: CanvasRenderingContext2D, x: number, y: number, chopDip = 0): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.18 + chopDip * 0.32);

  // Drop shadow on board
  ctx.fillStyle = 'rgba(62,42,30,0.22)';
  ctx.beginPath();
  ctx.ellipse(6, 18, 10, 56, 0, 0, Math.PI * 2);
  ctx.fill();

  // Curved steel blade pointing down-left toward ingredient
  const bladeGrad = ctx.createLinearGradient(-16, -20, 12, -20);
  bladeGrad.addColorStop(0, '#FFFFFF');
  bladeGrad.addColorStop(0.35, '#DDE6EC');
  bladeGrad.addColorStop(1, '#9EACB8');
  ctx.fillStyle = bladeGrad;
  ctx.strokeStyle = '#3E2A1E';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-14, -40);
  ctx.lineTo(14, -40);
  ctx.lineTo(14, 58);
  ctx.quadraticCurveTo(6, 86, -12, 92);
  ctx.lineTo(-14, -40);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Shiny edge bevel
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-9, -30);
  ctx.lineTo(-9, 80);
  ctx.stroke();

  // Steel bolster
  ctx.fillStyle = '#B8C4CD';
  drawRoundedRect(ctx, -10, -52, 20, 14, 3);
  ctx.fill();
  ctx.strokeStyle = '#3E2A1E';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Warm wooden handle with 2 brass rivets
  ctx.fillStyle = '#8B4F28';
  drawRoundedRect(ctx, -11, -114, 22, 64, 9);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#F0C978';
  ctx.beginPath();
  ctx.arc(0, -96, 3.2, 0, Math.PI * 2);
  ctx.arc(0, -70, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawCatPawHold(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#FFE4C7';
  ctx.strokeStyle = '#3E2A1E';
  ctx.lineWidth = 2.6;
  // Palm holding ingredient safely
  drawRoundedRect(ctx, -40, -28, 56, 48, 20);
  ctx.fill();
  ctx.stroke();
  // Curled fingertips ("khum ngón tay mèo")
  for (let i = 0; i < 4; i++) {
    drawRoundedRect(ctx, -36 + i * 13, 8, 12, 24, 6);
    ctx.fill();
    ctx.stroke();
  }
  // Tiny safety checkmark pill
  ctx.fillStyle = '#4E9B5B';
  drawRoundedRect(ctx, -46, -54, 72, 22, 11);
  ctx.fill();
  ctx.font = '800 11px "Nunito", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Khum tay ✓', -10, -43);
  ctx.restore();
}

export function drawCeramicBowl(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fillColor?: string
): void {
  ctx.save();
  ctx.fillStyle = 'rgba(62,42,30,0.22)';
  ctx.beginPath();
  ctx.ellipse(cx + 5, cy + 12, r * 1.03, r * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();

  const rimGrad = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.2, cx, cy, r);
  rimGrad.addColorStop(0, '#FFFDF9');
  rimGrad.addColorStop(1, '#E6DAC4');
  ctx.fillStyle = rimGrad;
  ctx.strokeStyle = '#3E2A1E';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Blue Bát Tràng porcelain ring
  ctx.strokeStyle = '#4A72A8';
  ctx.lineWidth = 3.2;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.arc(cx, cy, r - 11, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = fillColor ?? '#EFE6D5';
  ctx.beginPath();
  ctx.arc(cx, cy, r - 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(74, 114, 168, 0.35)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}

export function drawRealVessel(
  ctx: CanvasRenderingContext2D,
  vessel: 'bowl' | 'pan' | 'soup_pot' | 'clay_pot',
  cx: number,
  cy: number,
  r: number,
  innerColor: string
): void {
  ctx.save();
  ctx.fillStyle = 'rgba(62,42,30,0.24)';
  ctx.beginPath();
  ctx.ellipse(cx + 4, cy + 12, r * 1.05, r * 0.94, 0, 0, Math.PI * 2);
  ctx.fill();

  if (vessel === 'pan') {
    // Long wooden handle for frying pan ONLY
    ctx.fillStyle = '#5D361C';
    ctx.strokeStyle = '#3E2A1E';
    ctx.lineWidth = 3.2;
    drawRoundedRect(ctx, cx + r - 8, cy - 16, 152, 32, 13);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3E2A1E';
    ctx.beginPath();
    ctx.arc(cx + r + 124, cy, 6, 0, Math.PI * 2);
    ctx.fill();

    // Non-stick dark skillet body
    ctx.fillStyle = '#3A3533';
    ctx.strokeStyle = '#1E1A18';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = innerColor;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 13, 0, Math.PI * 2);
    ctx.fill();
  } else if (vessel === 'soup_pot') {
    // Two stainless side loop handles (NO frying pan handle!)
    for (const side of [-1, 1]) {
      ctx.strokeStyle = '#3E2A1E';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx + side * (r + 4), cy, 28, side === -1 ? Math.PI * 0.55 : -Math.PI * 0.45, side === -1 ? Math.PI * 1.45 : Math.PI * 0.45);
      ctx.stroke();
      ctx.strokeStyle = '#9BA8B2';
      ctx.lineWidth = 8;
      ctx.stroke();
    }
    const potGrad = ctx.createRadialGradient(cx - 32, cy - 32, 20, cx, cy, r);
    potGrad.addColorStop(0, '#CFD9DF');
    potGrad.addColorStop(1, '#7D8A94');
    ctx.fillStyle = potGrad;
    ctx.strokeStyle = '#3E2A1E';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = innerColor;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 14, 0, Math.PI * 2);
    ctx.fill();
  } else if (vessel === 'clay_pot') {
    // Traditional Vietnamese terracotta/dark glazed kho tộ pot with two side ears
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#4B3227';
      ctx.strokeStyle = '#241610';
      ctx.lineWidth = 3.5;
      drawRoundedRect(ctx, cx + side * (r - 8) - (side === -1 ? 26 : 0), cy - 22, 28, 44, 12);
      ctx.fill();
      ctx.stroke();
    }
    const clayGrad = ctx.createRadialGradient(cx - 28, cy - 28, 16, cx, cy, r);
    clayGrad.addColorStop(0, '#724D3C');
    clayGrad.addColorStop(1, '#362219');
    ctx.fillStyle = clayGrad;
    ctx.strokeStyle = '#241610';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = innerColor;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 14, 0, Math.PI * 2);
    ctx.fill();
  } else {
    drawCeramicBowl(ctx, cx, cy, r, innerColor);
  }
  ctx.restore();
}

export function drawSeasoningContainer(
  ctx: CanvasRenderingContext2D,
  id: SeasoningId,
  x: number,
  y: number,
  label: string,
  qty: number,
  target: number,
  highlight: boolean,
  isSpicy?: boolean
): void {
  ctx.save();
  ctx.translate(x, y);
  if (highlight) {
    ctx.fillStyle = 'rgba(255, 226, 112, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 6, 48, 52, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft shadow
  ctx.fillStyle = 'rgba(62,42,30,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 42, 34, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#3E2A1E';
  ctx.lineWidth = 2.6;

  if (id === 'nuoc_mam') {
    // Classic glass fish sauce bottle with red cap
    drawRoundedRect(ctx, -20, -14, 40, 56, 10);
    ctx.fillStyle = '#D9852E';
    ctx.fill();
    ctx.stroke();
    // Bottle neck
    drawRoundedRect(ctx, -9, -34, 18, 22, 4);
    ctx.fillStyle = '#EFE6D2';
    ctx.fill();
    ctx.stroke();
    // Red cap
    drawRoundedRect(ctx, -11, -44, 22, 12, 4);
    ctx.fillStyle = '#D13B2E';
    ctx.fill();
    ctx.stroke();
    // Red-gold label
    drawRoundedRect(ctx, -16, 4, 32, 24, 4);
    ctx.fillStyle = '#FFF3D1';
    ctx.fill();
    ctx.fillStyle = '#C93A2B';
    ctx.fillRect(-14, 8, 28, 7);
  } else if (id === 'duong') {
    // White ceramic sugar jar + tiny wooden spoon
    drawRoundedRect(ctx, -26, -8, 52, 50, 14);
    ctx.fillStyle = '#FFFDF8';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E5D9C4';
    ctx.beginPath();
    ctx.ellipse(0, -8, 26, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#C78A4F';
    drawRoundedRect(ctx, 8, -32, 7, 26, 3);
    ctx.fill();
    ctx.stroke();
  } else if (id === 'muoi') {
    // Sage-blue ceramic seasoning jar
    drawRoundedRect(ctx, -26, -8, 52, 50, 14);
    ctx.fillStyle = '#C4DFEC';
    ctx.fill();
    ctx.stroke();
    drawRoundedRect(ctx, -22, -18, 44, 13, 6);
    ctx.fillStyle = '#5389A3';
    ctx.fill();
    ctx.stroke();
  } else if (id === 'nuoc_mau') {
    // Glossy brown caramelized coconut sauce jar
    drawRoundedRect(ctx, -24, -6, 48, 48, 16);
    ctx.fillStyle = '#7C3515';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F7D08A';
    ctx.beginPath();
    ctx.ellipse(-8, 10, 5, 11, -0.2, 0, Math.PI * 2);
    ctx.fill();
    drawRoundedRect(ctx, -18, -16, 36, 12, 5);
    ctx.fillStyle = '#D9B182';
    ctx.fill();
    ctx.stroke();
  } else {
    // Glass pepper shaker with perforated silver cap
    drawRoundedRect(ctx, -18, -10, 36, 52, 12);
    ctx.fillStyle = '#6E6359';
    ctx.fill();
    ctx.stroke();
    drawRoundedRect(ctx, -14, -24, 28, 16, 6);
    ctx.fillStyle = '#CFD8DC';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3E2A1E';
    for (const dx of [-6, 0, 6]) {
      ctx.beginPath();
      ctx.arc(dx, -17, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Name & counter pill under container
  ctx.font = '800 12px "Nunito", sans-serif';
  ctx.fillStyle = isSpicy ? '#9E3320' : '#3E2A1E';
  ctx.textAlign = 'center';
  ctx.fillText(label, 0, 58);

  const ok = isSpicy ? qty === 0 : Math.abs(qty - target) < 0.05;
  drawRoundedRect(ctx, -32, 64, 64, 20, 10);
  ctx.fillStyle = isSpicy ? (qty > 0 ? '#FFE0D6' : '#FFF3D1') : ok ? '#4E9B5B' : '#FFF6E5';
  ctx.fill();
  ctx.strokeStyle = ok && !isSpicy ? '#2C6136' : '#9E7348';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.font = '800 11px "Nunito", sans-serif';
  ctx.fillStyle = ok && !isSpicy ? '#FFFFFF' : '#4A2E19';
  ctx.fillText(isSpicy ? (qty > 0 ? 'Cay!' : '0 (ko cay)') : `${qty}/${target}`, 0, 75);
  ctx.restore();
}

export function drawStoveKnob(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  level: HeatLevel
): void {
  ctx.save();
  ctx.translate(x, y);
  // Dial plate
  ctx.fillStyle = '#2B2725';
  ctx.strokeStyle = '#6E665F';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Heat tick dots around knob
  const ticks: Array<{ lvl: HeatLevel; ang: number; col: string; txt: string }> = [
    { lvl: 0, ang: -Math.PI * 0.78, col: '#9A928C', txt: 'TẮT' },
    { lvl: 1, ang: -Math.PI * 0.35, col: '#3C9EE7', txt: 'NHỎ' },
    { lvl: 2, ang: Math.PI * 0.08, col: '#F4A236', txt: 'VỪA' },
    { lvl: 3, ang: Math.PI * 0.5, col: '#E1523D', txt: 'LỚN' },
  ];
  for (const t of ticks) {
    const tx = Math.cos(t.ang) * 55;
    const ty = Math.sin(t.ang) * 55;
    ctx.font = '800 11px "Nunito", sans-serif';
    ctx.fillStyle = level === t.lvl ? t.col : '#E5DDD0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(t.txt, tx, ty);
  }

  // Rotating physical knob
  const activeTick = ticks.find((t) => t.lvl === level) ?? ticks[0];
  ctx.rotate(activeTick.ang);
  ctx.fillStyle = '#EFE9DD';
  ctx.strokeStyle = '#3E2A1E';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  drawRoundedRect(ctx, -6, -8, 34, 16, 7);
  ctx.fillStyle = level === 0 ? '#6E665F' : activeTick.col;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawIngredientOnBoard(
  ctx: CanvasRenderingContext2D,
  art: IngredientArt,
  cx: number,
  cy: number,
  choppedSlices: number,
  totalSlices: number
): void {
  ctx.save();
  const len = 340;
  const startX = cx - len / 2;
  const sliceW = len / totalSlices;

  // Draw remaining whole portion on left, cleanly separated slices on right
  for (let i = 0; i < totalSlices; i++) {
    const isCut = i < totalSlices - choppedSlices; // wait - left-to-right cut order
    const segIndex = i;
    const cutDone = segIndex < choppedSlices;
    const shiftX = cutDone ? -18 - (choppedSlices - segIndex) * 10 : 0;
    const sx = startX + sliceW * i + shiftX;
    const sw = sliceW - (cutDone ? 6 : 0);

    if (art === 'scallion') {
      for (let r = 0; r < 3; r++) {
        const oy = cy - 28 + r * 28;
        ctx.fillStyle = i === 0 ? '#F3F0D9' : r === 1 ? '#52A846' : '#3C8C35';
        drawRoundedRect(ctx, sx, oy - 8, sw, 16, 6);
        ctx.fill();
        ctx.strokeStyle = '#255B21';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        if (cutDone) {
          // Hollow cross-section ring
          ctx.fillStyle = '#D5F0BE';
          ctx.beginPath();
          ctx.ellipse(sx + sw, oy, 4, 7, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (art === 'morning_glory' || art === 'gai_choy') {
      const stemCol = art === 'morning_glory' ? '#4DA84F' : '#85C46F';
      const leafCol = art === 'morning_glory' ? '#2F8238' : '#3D8E3E';
      for (let r = 0; r < 3; r++) {
        const oy = cy - 28 + r * 28;
        ctx.fillStyle = i >= totalSlices - 2 ? leafCol : stemCol;
        drawRoundedRect(ctx, sx, oy - 10, sw, 20, 8);
        ctx.fill();
        ctx.strokeStyle = '#1E5225';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
    } else if (art === 'garlic') {
      const gx = sx + sw / 2;
      if (cutDone) {
        for (let k = 0; k < 4; k++) {
          ctx.fillStyle = '#F7EAD0';
          ctx.strokeStyle = '#B89B6E';
          ctx.lineWidth = 1.5;
          drawRoundedRect(ctx, gx - 12 + (k % 2) * 14, cy - 18 + Math.floor(k / 2) * 20, 12, 12, 4);
          ctx.fill();
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = '#F5E9CE';
        ctx.strokeStyle = '#9D8256';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(gx, cy, 24, 34, 0.14 * (i % 2 === 0 ? 1 : -1), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (art === 'tomato') {
      ctx.fillStyle = '#DE4430';
      ctx.strokeStyle = '#7E2015';
      ctx.lineWidth = 2.4;
      drawRoundedRect(ctx, sx, cy - 52, sw, 104, cutDone ? 12 : 24);
      ctx.fill();
      ctx.stroke();
      if (cutDone) {
        ctx.fillStyle = '#F58A63';
        ctx.beginPath();
        ctx.ellipse(sx + sw / 2, cy, Math.max(8, sw * 0.28), 34, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFE07A';
        for (const dy of [-16, 0, 16]) {
          ctx.beginPath();
          ctx.arc(sx + sw / 2, cy + dy, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (art === 'pork_belly') {
      drawRoundedRect(ctx, sx, cy - 48, sw, 96, 10);
      ctx.fillStyle = '#DF867D';
      ctx.fill();
      ctx.fillStyle = '#FFF3E8';
      ctx.fillRect(sx + 2, cy - 14, Math.max(2, sw - 4), 24);
      ctx.fillStyle = '#CF675F';
      ctx.fillRect(sx + 2, cy + 10, Math.max(2, sw - 4), 22);
      ctx.fillStyle = '#C99C72';
      ctx.fillRect(sx + 2, cy + 32, Math.max(2, sw - 4), 14);
      ctx.strokeStyle = '#70312C';
      ctx.lineWidth = 2.4;
      drawRoundedRect(ctx, sx, cy - 48, sw, 96, 10);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#FFFDF5';
      ctx.strokeStyle = '#B8A684';
      ctx.lineWidth = 2.2;
      drawRoundedRect(ctx, sx, cy - 46, sw, 92, 10);
      ctx.fill();
      ctx.stroke();
    }
    void isCut;
  }
  ctx.restore();
}

export function drawFinishedDishIcon(
  ctx: CanvasRenderingContext2D,
  recipeId: RecipeId,
  cx: number,
  cy: number,
  radius: number,
  doneness = 0.72,
  garnished = true
): void {
  ctx.save();
  const vessel =
    recipeId === 'thit_kho'
      ? 'clay_pot'
      : recipeId === 'canh_cai_ngot'
      ? 'soup_pot'
      : 'bowl';
  drawCeramicBowl(ctx, cx, cy, radius, vessel === 'soup_pot' ? '#DCE8AA' : vessel === 'clay_pot' ? '#704936' : '#FFFBF1');
  const inner = radius - 22;

  if (recipeId === 'trung_chien') {
    const eggCol = getCookedColor('#FBE38A', '#F1B844', '#6E411C', doneness);
    ctx.fillStyle = eggCol;
    ctx.strokeStyle = lerpColor('#C99535', '#4D280E', Math.max(0, doneness - 0.3));
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cy, inner * 0.92, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    for (let i = 0; i < 16; i++) {
      const a = i * 2.1;
      const rr = ((i % 4) + 1) * inner * 0.18;
      ctx.fillStyle = i % 2 === 0 ? '#A56A43' : '#D98F34';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (recipeId === 'rau_muong_xao') {
    const vegCol = getCookedColor('#57B85A', '#2E8B42', '#4F5A2B', doneness);
    for (let i = 0; i < 18; i++) {
      const a = i * 0.9;
      ctx.strokeStyle = i % 3 === 0 ? '#55AC54' : vegCol;
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * inner * 0.72, cy + Math.sin(a) * inner * 0.55);
      ctx.quadraticCurveTo(cx + Math.sin(a) * 18, cy + Math.cos(a) * 14, cx - Math.cos(a + 0.5) * inner * 0.65, cy - Math.sin(a + 0.5) * inner * 0.52);
      ctx.stroke();
    }
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = doneness > 0.95 ? '#4A311D' : '#F3C767';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(i * 1.9) * inner * 0.48, cy + Math.sin(i * 1.9) * inner * 0.4, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (recipeId === 'canh_cai_ngot') {
    ctx.fillStyle = lerpColor('#E9F2C9', '#D6E8AD', Math.min(1, doneness));
    ctx.beginPath();
    ctx.arc(cx, cy, inner * 0.94, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 7; i++) {
      const a = (Math.PI * 2 * i) / 7;
      ctx.fillStyle = '#4B9C4C';
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * inner * 0.5, cy + Math.sin(a) * inner * 0.48, 22, 11, a + 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 5; i++) {
      const a = (Math.PI * 2 * i) / 5 + 0.3;
      const rr = i === 0 ? 0 : inner * 0.34;
      ctx.fillStyle = '#C9907A';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 14, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (recipeId === 'dau_hu_sot_ca') {
    ctx.fillStyle = getCookedColor('#F27858', '#D94B30', '#5A251B', doneness);
    ctx.beginPath();
    ctx.arc(cx, cy, inner * 0.92, 0, Math.PI * 2);
    ctx.fill();
    const pts = [[-36, -24], [8, -32], [-12, 8], [32, 6], [-34, 28], [16, 34]];
    for (const [dx, dy] of pts) {
      const s = inner / 95;
      drawRoundedRect(ctx, cx + dx * s - 16 * s, cy + dy * s - 13 * s, 32 * s, 26 * s, 6 * s);
      ctx.fillStyle = '#FFF6DC';
      ctx.fill();
      ctx.strokeStyle = '#E0AF5B';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  } else if (recipeId === 'thit_kho') {
    ctx.fillStyle = getCookedColor('#C9894C', '#8F3E18', '#33150A', doneness);
    ctx.beginPath();
    ctx.arc(cx, cy, inner * 0.94, 0, Math.PI * 2);
    ctx.fill();
    for (const [dx, dy] of [[-34, -18], [26, -24], [0, 22], [-30, 32]]) {
      const s = inner / 95;
      drawRoundedRect(ctx, cx + dx * s - 18 * s, cy + dy * s - 15 * s, 36 * s, 30 * s, 8 * s);
      ctx.fillStyle = '#A85224';
      ctx.fill();
      ctx.strokeStyle = '#6E2F10';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    for (const [dx, dy] of [[2, -32], [32, 16], [-12, -2]]) {
      const s = inner / 95;
      ctx.fillStyle = '#F3DFBE';
      ctx.strokeStyle = '#9D6234';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx + dx * s, cy + dy * s, 14 * s, 17 * s, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  if (garnished) {
    for (let i = 0; i < 12; i++) {
      const a = i * 1.47;
      const rr = ((i % 3) + 1) * inner * 0.22;
      ctx.fillStyle = '#3DA33E';
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 6, 3.2, a, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawHeatFlame(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, level: HeatLevel, time: number): void {
  if (level === 0) return;
  ctx.save();
  const count = level === 1 ? 10 : level === 2 ? 14 : 18;
  const len = level === 1 ? 12 : level === 2 ? 20 : 28;
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count;
    const flick = Math.sin(time * 16 + i * 1.7) * 4;
    const bx = cx + Math.cos(a) * r;
    const by = cy + Math.sin(a) * r;
    const ox = cx + Math.cos(a) * (r + len + flick);
    const oy = cy + Math.sin(a) * (r + len + flick);
    ctx.strokeStyle = level === 3 ? '#FF6A2B' : '#3C9EE7';
    ctx.lineWidth = level === 3 ? 7 : 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(ox, oy);
    ctx.stroke();
    ctx.strokeStyle = level === 3 ? '#FFD166' : '#A9ECFF';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo((bx + ox) / 2, (by + oy) / 2);
    ctx.stroke();
  }
  ctx.restore();
}
