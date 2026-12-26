import { CookSubType, HeatLevel, IngredientArt, RecipeId } from '../types/game';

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

export function drawKitchenBackdrop(ctx: CanvasRenderingContext2D, time: number, variant: 'sink' | 'counter' | 'stove' | 'table'): void {
  // Soft cream wall with cozy tiles
  const wallGrad = ctx.createLinearGradient(0, 0, 0, 230);
  wallGrad.addColorStop(0, '#FFF5DF');
  wallGrad.addColorStop(1, '#F1DFC0');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, LOGICAL_W, 230);

  // Subtle tile grid on backsplash
  ctx.save();
  ctx.strokeStyle = 'rgba(181, 144, 96, 0.22)';
  ctx.lineWidth = 1.2;
  for (let x = 0; x < LOGICAL_W; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 86);
    ctx.lineTo(x, 224);
    ctx.stroke();
  }
  for (let y = 86; y <= 224; y += 34) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(LOGICAL_W, y);
    ctx.stroke();
  }

  // Morning window on right-top emitting warm Ghibli sunlight rays
  const winX = 720;
  const winY = 20;
  const winW = 190;
  const winH = 112;
  const skyGrad = ctx.createLinearGradient(winX, winY, winX, winY + winH);
  skyGrad.addColorStop(0, '#C4E7F5');
  skyGrad.addColorStop(1, '#FFF6D6');
  drawRoundedRect(ctx, winX, winY, winW, winH, 10);
  ctx.fillStyle = skyGrad;
  ctx.fill();
  ctx.strokeStyle = '#9C6B43';
  ctx.lineWidth = 7;
  ctx.stroke();

  // Garden leaves silhouette outside window
  ctx.save();
  drawRoundedRect(ctx, winX + 4, winY + 4, winW - 8, winH - 8, 6);
  ctx.clip();
  ctx.fillStyle = '#89BF76';
  ctx.beginPath();
  ctx.arc(winX + 25, winY + winH - 8, 36, 0, Math.PI * 2);
  ctx.arc(winX + 80, winY + winH - 4, 28, 0, Math.PI * 2);
  ctx.arc(winX + 165, winY + winH - 12, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#9C6B43';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(winX + winW / 2, winY);
  ctx.lineTo(winX + winW / 2, winY + winH);
  ctx.stroke();
  ctx.restore();

  // Warm sunbeam sweeping diagonally
  const beamAlpha = 0.08 + Math.sin(time * 0.7) * 0.015;
  ctx.fillStyle = `rgba(255, 240, 184, ${beamAlpha})`;
  ctx.beginPath();
  ctx.moveTo(winX, winY + winH);
  ctx.lineTo(winX + winW, winY + winH);
  ctx.lineTo(winX + 100, LOGICAL_H);
  ctx.lineTo(winX - 310, LOGICAL_H);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Wooden shelf with cozy jars on left wall
  ctx.fillStyle = '#B77D4E';
  drawRoundedRect(ctx, 36, 98, 220, 14, 6);
  ctx.fill();
  ctx.fillStyle = '#E0C39A';
  drawRoundedRect(ctx, 56, 62, 32, 36, 7);
  ctx.fill();
  ctx.fillStyle = '#759B69';
  drawRoundedRect(ctx, 102, 54, 28, 44, 6);
  ctx.fill();
  ctx.fillStyle = '#D96D4D';
  drawRoundedRect(ctx, 146, 66, 36, 32, 9);
  ctx.fill();
  ctx.fillStyle = '#F7EFE0';
  ctx.beginPath();
  ctx.arc(216, 86, 14, 0, Math.PI, false);
  ctx.fill();

  // Countertop surface
  const woodGrad = ctx.createLinearGradient(0, 188, 0, LOGICAL_H);
  if (variant === 'table') {
    woodGrad.addColorStop(0, '#D9A773');
    woodGrad.addColorStop(1, '#B87F4B');
  } else if (variant === 'stove') {
    woodGrad.addColorStop(0, '#E3D3BA');
    woodGrad.addColorStop(1, '#CBB392');
  } else {
    woodGrad.addColorStop(0, '#E5BE8A');
    woodGrad.addColorStop(1, '#C5925D');
  }
  ctx.fillStyle = woodGrad;
  ctx.fillRect(0, 188, LOGICAL_W, LOGICAL_H - 188);

  // Counter bevel trim
  ctx.fillStyle = '#9D6D3E';
  ctx.fillRect(0, 184, LOGICAL_W, 9);

  // Soft wood grain lines
  ctx.strokeStyle = 'rgba(120, 74, 34, 0.12)';
  ctx.lineWidth = 2;
  for (let y = 228; y < LOGICAL_H; y += 38) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(260, y + 6, 640, y - 6, LOGICAL_W, y + 2);
    ctx.stroke();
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
  ctx.globalAlpha = 0.88;

  // Soft glowing ripple ring
  ctx.strokeStyle = 'rgba(255, 224, 102, 0.9)';
  ctx.lineWidth = 3;
  const ringR = 18 + ((time * 32) % 20);
  ctx.globalAlpha = Math.max(0.08, 0.72 - ((time * 32) % 20) / 28);
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = 0.92;
  // Cartoon cozy hand pointer
  ctx.fillStyle = '#FFE4C7';
  ctx.strokeStyle = '#734222';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-8, -4, 16, 30, 8);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-20, 14, 42, 30, 14);
  ctx.fill();
  ctx.stroke();

  if (label) {
    ctx.font = '700 16px "Nunito", sans-serif';
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(74, 46, 25, 0.88)';
    drawRoundedRect(ctx, -tw / 2 - 12, 50, tw + 24, 28, 14);
    ctx.fill();
    ctx.fillStyle = '#FFF6DF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 64);
  }
  ctx.restore();
}

export function drawWoodenBoard(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.save();
  // Soft shadow
  ctx.fillStyle = 'rgba(74, 46, 25, 0.22)';
  drawRoundedRect(ctx, x + 6, y + 10, w, h, 26);
  ctx.fill();

  const boardGrad = ctx.createLinearGradient(x, y, x, y + h);
  boardGrad.addColorStop(0, '#E8C089');
  boardGrad.addColorStop(0.5, '#D7A86E');
  boardGrad.addColorStop(1, '#BC884C');
  drawRoundedRect(ctx, x, y, w, h, 24);
  ctx.fillStyle = boardGrad;
  ctx.fill();
  ctx.strokeStyle = '#8F5E30';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Inner groove
  ctx.strokeStyle = 'rgba(130, 82, 38, 0.35)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, x + 16, y + 16, w - 32, h - 32, 16);
  ctx.stroke();

  // Handle cutout
  ctx.fillStyle = '#B7814B';
  drawRoundedRect(ctx, x + w - 42, y + h / 2 - 36, 18, 72, 9);
  ctx.fill();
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
  // Shadow
  ctx.fillStyle = 'rgba(74,46,25,0.2)';
  ctx.beginPath();
  ctx.ellipse(cx + 5, cy + 12, r * 1.04, r * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();

  // Outer blue-and-white Vietnamese porcelain rim
  ctx.fillStyle = '#FBF7EE';
  ctx.strokeStyle = '#4A6FA5';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Decorative blue floral ring
  ctx.strokeStyle = 'rgba(74, 111, 165, 0.38)';
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.arc(cx, cy, r - 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Inner cavity
  ctx.fillStyle = fillColor ?? '#EFE6D5';
  ctx.beginPath();
  ctx.arc(cx, cy, r - 20, 0, Math.PI * 2);
  ctx.fill();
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

  if (art === 'scallion') {
    for (let i = 0; i < 3; i++) {
      const oy = cy - 28 + i * 28;
      // White root end
      ctx.fillStyle = '#F3F0D9';
      drawRoundedRect(ctx, startX, oy - 9, 60, 18, 8);
      ctx.fill();
      // Fresh green stalks
      ctx.fillStyle = i === 1 ? '#57A548' : '#3F8E37';
      drawRoundedRect(ctx, startX + 42, oy - 8, len - 42, 16, 7);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      drawRoundedRect(ctx, startX + 48, oy - 5, len - 60, 4, 2);
      ctx.fill();
    }
  } else if (art === 'morning_glory' || art === 'gai_choy') {
    const stemColor = art === 'morning_glory' ? '#499E4C' : '#6FBE67';
    const leafColor = art === 'morning_glory' ? '#2F7F38' : '#3E8E3E';
    for (let i = 0; i < 3; i++) {
      const oy = cy - 30 + i * 30;
      ctx.fillStyle = stemColor;
      drawRoundedRect(ctx, startX, oy - 9, len - 80, 18, 8);
      ctx.fill();
      ctx.fillStyle = leafColor;
      ctx.beginPath();
      ctx.ellipse(startX + len - 65, oy, 62, 22, (i - 1) * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (art === 'garlic') {
    for (let i = 0; i < totalSlices; i++) {
      const sx = startX + sliceW * i + sliceW / 2;
      ctx.fillStyle = '#F5E9CE';
      ctx.strokeStyle = '#C9AE7E';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(sx, cy, 26, 36, 0.2 * (i % 2 === 0 ? 1 : -1), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFF9E8';
      ctx.beginPath();
      ctx.ellipse(sx - 6, cy - 9, 8, 13, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (art === 'tomato') {
    // Rich ripe tomato with sliced seed detail
    ctx.fillStyle = '#D94330';
    ctx.strokeStyle = '#8F261A';
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, startX + 8, cy - 58, len - 16, 116, 56);
    ctx.fill();
    ctx.stroke();
    // Glossy highlight
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.ellipse(cx - 50, cy - 30, 68, 14, -0.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (art === 'tofu') {
    ctx.fillStyle = '#FFFDF5';
    ctx.strokeStyle = '#D8C9AA';
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, startX + 18, cy - 52, len - 36, 104, 16);
    ctx.fill();
    ctx.stroke();
  } else if (art === 'pork_belly') {
    // Layered pork belly (fat, lean meat, skin)
    drawRoundedRect(ctx, startX + 6, cy - 52, len - 12, 104, 18);
    ctx.fillStyle = '#E08880';
    ctx.fill();
    ctx.fillStyle = '#FFF2E6';
    ctx.fillRect(startX + 10, cy - 16, len - 20, 26);
    ctx.fillStyle = '#D26B64';
    ctx.fillRect(startX + 10, cy + 10, len - 20, 26);
    ctx.fillStyle = '#C99C72';
    ctx.fillRect(startX + 10, cy + 36, len - 20, 14);
    ctx.strokeStyle = '#8A3F3A';
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, startX + 6, cy - 52, len - 12, 104, 18);
    ctx.stroke();
  }

  // Draw crisp cut separation gaps & tomato seed detail where already chopped
  for (let i = 1; i <= choppedSlices; i++) {
    const cutX = startX + sliceW * i;
    ctx.fillStyle = '#D7A86E';
    ctx.fillRect(cutX - 4, cy - 68, 8, 136);
    if (art === 'tomato') {
      ctx.fillStyle = '#F58F6A';
      ctx.beginPath();
      ctx.ellipse(cutX - 18, cy, 10, 32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F7DA77';
      ctx.beginPath();
      ctx.arc(cutX - 18, cy - 12, 2.5, 0, Math.PI * 2);
      ctx.arc(cutX - 16, cy + 4, 2.5, 0, Math.PI * 2);
      ctx.arc(cutX - 19, cy + 16, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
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
  // Ceramic plate / soup bowl
  drawCeramicBowl(ctx, cx, cy, radius, recipeId === 'canh_cai_ngot' ? '#C9DFBF' : '#FFFBF1');
  const inner = radius - 22;

  if (recipeId === 'trung_chien') {
    const eggCol = getCookedColor('#FBE38A', '#F1B844', '#6E411C', doneness);
    ctx.fillStyle = eggCol;
    ctx.strokeStyle = lerpColor('#E0B85A', '#5E3213', Math.max(0, doneness - 0.35));
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, inner * 0.92, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Browned flecks & minced pork bits
    for (let i = 0; i < 16; i++) {
      const a = i * 2.1;
      const rr = (i % 4 + 1) * inner * 0.18;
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
    // Golden garlic bits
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
    // Green leafy pieces
    for (let i = 0; i < 7; i++) {
      const a = (Math.PI * 2 * i) / 7;
      ctx.fillStyle = '#4B9C4C';
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * inner * 0.5, cy + Math.sin(a) * inner * 0.48, 22, 11, a + 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Meatballs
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
    // Tofu cubes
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
    // Tomato wedges
    for (let i = 0; i < 5; i++) {
      const a = i * 1.25;
      ctx.fillStyle = '#B82E1E';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * inner * 0.56, cy + Math.sin(a) * inner * 0.56, 12, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (recipeId === 'thit_kho') {
    // Glossy amber caramel sauce
    ctx.fillStyle = getCookedColor('#C9894C', '#8F3E18', '#33150A', doneness);
    ctx.beginPath();
    ctx.arc(cx, cy, inner * 0.94, 0, Math.PI * 2);
    ctx.fill();
    // Braised pork cubes
    const porkPts = [[-34, -18], [26, -24], [0, 22], [-30, 32]];
    for (const [dx, dy] of porkPts) {
      const s = inner / 95;
      drawRoundedRect(ctx, cx + dx * s - 18 * s, cy + dy * s - 15 * s, 36 * s, 30 * s, 8 * s);
      ctx.fillStyle = '#A85224';
      ctx.fill();
      ctx.strokeStyle = '#6E2F10';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#E6B389';
      ctx.fillRect(cx + dx * s - 14 * s, cy + dy * s - 10 * s, 28 * s, 6 * s);
    }
    // Quail eggs soaked in amber
    const eggPts = [[2, -32], [32, 16], [-12, -2]];
    for (const [dx, dy] of eggPts) {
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
