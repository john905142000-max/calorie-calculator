import { TAG_META_MAP, type BehaviorRecord, type FoodSourceType, type FoodTagKey, type MealRecord } from '../types';
import { aggregateMealTotals, formatDateDisplay, formatPortion } from './calculations';

const CARD_W = 1080;
const PAD = 56;
const INNER_W = CARD_W - PAD * 2;

const SOURCE_LABELS: Record<FoodSourceType, string> = {
  vip: '代換表',
  dining: '外食圖鑑',
  nutrition: '營養推算',
  manual: '手動記錄',
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const para of text.split('\n')) {
    if (!para) {
      lines.push('');
      continue;
    }
    let current = '';
    for (const ch of para) {
      const test = current + ch;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = ch;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function drawCardFrame(ctx: CanvasRenderingContext2D, totalH: number) {
  ctx.fillStyle = '#F6FAF7';
  ctx.fillRect(0, 0, CARD_W, totalH);

  drawRoundedRect(ctx, 28, 28, CARD_W - 56, totalH - 56, 24);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#E2E8E4';
  ctx.stroke();
}

function drawFooter(ctx: CanvasRenderingContext2D, y: number, sourcesText: string) {
  ctx.strokeStyle = '#E2E8E4';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(PAD, y);
  ctx.lineTo(CARD_W - PAD, y);
  ctx.stroke();

  ctx.font = '500 22px "Noto Sans TC", sans-serif';
  ctx.fillStyle = '#64748B';
  ctx.fillText(sourcesText, PAD, y + 40);

  ctx.textAlign = 'right';
  ctx.font = '600 24px "Noto Serif TC", serif';
  ctx.fillStyle = '#059669';
  ctx.fillText('熱量計算系統', CARD_W - PAD, y + 40);
  ctx.textAlign = 'left';
}

export async function renderMealCard(meal: MealRecord): Promise<string> {
  await document.fonts.ready;

  const totals = aggregateMealTotals([meal]);
  const hasPhotos = meal.photos.length > 0;
  const photoAreaH = hasPhotos ? (meal.photos.length === 1 ? 440 : 280) : 0;

  // Pre-measure height
  const tempCanvas = document.createElement('canvas');
  const tctx = tempCanvas.getContext('2d')!;
  tctx.font = '400 26px "Noto Sans TC", sans-serif';
  const noteLines = meal.note ? wrapText(tctx, meal.note, INNER_W - 40) : [];

  const itemsH = Math.max(1, meal.items.length) * 86;
  const noteH = noteLines.length > 0 ? noteLines.length * 36 + 44 : 0;
  const totalH = 190 + photoAreaH + (hasPhotos ? 32 : 0) + itemsH + 220 + noteH + 100;

  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = totalH;
  const ctx = canvas.getContext('2d')!;

  drawCardFrame(ctx, totalH);

  let y = 88;
  // Header
  ctx.font = '700 44px "Noto Serif TC", serif';
  ctx.fillStyle = '#231F1B';
  ctx.fillText(meal.slot, PAD, y);

  ctx.textAlign = 'right';
  ctx.font = '500 26px "Noto Sans TC", sans-serif';
  ctx.fillStyle = '#5C554C';
  ctx.fillText(`${formatDateDisplay(meal.date)}  ${meal.time}`, CARD_W - PAD, y);
  ctx.textAlign = 'left';

  y += 28;
  ctx.strokeStyle = '#DFD8CA';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(PAD, y);
  ctx.lineTo(CARD_W - PAD, y);
  ctx.stroke();

  y += 32;

  // Photos
  if (hasPhotos) {
    const showPhotos = meal.photos.slice(0, 3);
    const gap = 16;
    const cols = showPhotos.length;
    const cellW = (INNER_W - gap * (cols - 1)) / cols;
    for (let i = 0; i < cols; i++) {
      const p = showPhotos[i];
      try {
        const img = await loadImage(p.dataUrl);
        const x = PAD + i * (cellW + gap);
        ctx.save();
        drawRoundedRect(ctx, x, y, cellW, photoAreaH, 16);
        ctx.clip();
        ctx.filter = `brightness(${p.brightness}%) contrast(${p.contrast}%)`;
        const scale = Math.max(cellW / img.width, photoAreaH / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, x + (cellW - dw) / 2, y + (photoAreaH - dh) / 2, dw, dh);
        ctx.restore();
      } catch {
        // skip broken image
      }
    }
    y += photoAreaH + 32;
  }

  // Food Items
  ctx.font = '600 26px "Noto Serif TC", serif';
  ctx.fillStyle = '#5C554C';
  ctx.fillText('餐點明細', PAD, y);
  y += 20;

  for (const item of meal.items) {
    drawRoundedRect(ctx, PAD, y, INNER_W, 74, 12);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#DFD8CA';
    ctx.stroke();

    ctx.font = '600 28px "Noto Sans TC", sans-serif';
    ctx.fillStyle = '#231F1B';
    ctx.fillText(item.name || '未命名食物', PAD + 20, y + 46);

    const tagSummary = item.unconverted
      ? `${item.amount}${item.unit}（未換算）`
      : item.tags
          .map((t) => {
            const meta = TAG_META_MAP[t];
            const val = item.tagPortions[t] ?? 0;
            return t === 'other' ? `${meta.shortLabel}(未計入)` : `${meta.shortLabel} ${formatPortion(val)}份`;
          })
          .join(' · ');

    ctx.textAlign = 'right';
    ctx.font = '500 24px "Noto Sans TC", sans-serif';
    ctx.fillStyle = '#5C554C';
    ctx.fillText(tagSummary || `${item.amount} ${item.unit}`, CARD_W - PAD - 20, y + 45);
    ctx.textAlign = 'left';

    y += 86;
  }

  y += 16;

  // Six-food-group summary grid
  ctx.font = '600 26px "Noto Serif TC", serif';
  ctx.fillStyle = '#5C554C';
  ctx.fillText('本餐六大類份數總覽', PAD, y);
  y += 20;

  const summaryCells: Array<{ label: string; val: number; tag: FoodTagKey }> = [
    { label: '全穀雜糧', val: totals.grains, tag: 'grains' },
    { label: '豆魚蛋肉', val: totals.proteinTotal, tag: 'protein_mid' },
    { label: '乳製品', val: totals.dairy, tag: 'dairy' },
    { label: '蔬菜', val: totals.vegetables, tag: 'vegetables' },
    { label: '水果', val: totals.fruits, tag: 'fruits' },
    { label: '油脂堅果', val: totals.fats, tag: 'fats' },
  ];

  const colW = (INNER_W - 24) / 3;
  summaryCells.forEach((cell, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const cx = PAD + col * (colW + 12);
    const cy = y + row * 74;
    const meta = TAG_META_MAP[cell.tag];

    drawRoundedRect(ctx, cx, cy, colW, 62, 10);
    ctx.fillStyle = cell.val > 0 ? meta.bg : '#EFECE5';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = cell.val > 0 ? meta.bd : '#DFD8CA';
    ctx.stroke();

    ctx.font = '500 22px "Noto Sans TC", sans-serif';
    ctx.fillStyle = cell.val > 0 ? meta.fg : '#8C8479';
    ctx.fillText(cell.label, cx + 16, cy + 39);

    ctx.textAlign = 'right';
    ctx.font = '700 26px "Noto Sans TC", sans-serif';
    ctx.fillText(`${formatPortion(cell.val)} 份`, cx + colW - 16, cy + 40);
    ctx.textAlign = 'left';
  });

  y += 166;

  if (noteLines.length > 0) {
    drawRoundedRect(ctx, PAD, y, INNER_W, noteLines.length * 36 + 32, 12);
    ctx.fillStyle = '#EFECE5';
    ctx.fill();
    ctx.font = '400 24px "Noto Sans TC", sans-serif';
    ctx.fillStyle = '#5C554C';
    noteLines.forEach((line, idx) => {
      ctx.fillText(line, PAD + 20, y + 38 + idx * 36);
    });
    y += noteLines.length * 36 + 48;
  }

  const usedSources = Array.from(new Set(meal.items.map((i) => SOURCE_LABELS[i.source])));
  drawFooter(ctx, totalH - 96, `資料來源：${usedSources.join('、') || '手動記錄'}`);

  return canvas.toDataURL('image/png');
}

export async function renderBehaviorCard(
  behavior: BehaviorRecord,
  mealsForDay: MealRecord[],
  cycleBadge: string | null
): Promise<string> {
  await document.fonts.ready;
  const totals = aggregateMealTotals(mealsForDay);

  const tempCanvas = document.createElement('canvas');
  const tctx = tempCanvas.getContext('2d')!;
  tctx.font = '400 26px "Noto Sans TC", sans-serif';
  const reflLines = behavior.reflection ? wrapText(tctx, behavior.reflection, INNER_W - 40) : [];

  const totalH = 980 + reflLines.length * 38 + (cycleBadge ? 48 : 0);
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = totalH;
  const ctx = canvas.getContext('2d')!;

  drawCardFrame(ctx, totalH);

  let y = 88;
  ctx.font = '700 42px "Noto Serif TC", serif';
  ctx.fillStyle = '#231F1B';
  ctx.fillText('每日行為指標紀錄卡', PAD, y);

  ctx.textAlign = 'right';
  ctx.font = '500 26px "Noto Sans TC", sans-serif';
  ctx.fillStyle = '#5C554C';
  ctx.fillText(formatDateDisplay(behavior.date), CARD_W - PAD, y);
  ctx.textAlign = 'left';

  if (cycleBadge) {
    y += 42;
    drawRoundedRect(ctx, PAD, y - 28, 320, 38, 19);
    ctx.fillStyle = '#F7E9EE';
    ctx.fill();
    ctx.font = '600 22px "Noto Sans TC", sans-serif';
    ctx.fillStyle = '#9E4B63';
    ctx.fillText(`週期狀態：${cycleBadge}`, PAD + 16, y - 2);
  }

  y += 28;
  ctx.strokeStyle = '#DFD8CA';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(PAD, y);
  ctx.lineTo(CARD_W - PAD, y);
  ctx.stroke();

  y += 38;
  ctx.font = '600 26px "Noto Serif TC", serif';
  ctx.fillStyle = '#5C554C';
  ctx.fillText(`今日飲食總覽（共 ${mealsForDay.length} 餐）`, PAD, y);
  y += 20;

  const dietRows = [
    `全穀雜糧 ${formatPortion(totals.grains)} 份`,
    `豆魚蛋肉 ${formatPortion(totals.proteinTotal)} 份 (低${formatPortion(totals.protein_low)}/中${formatPortion(totals.protein_mid)}/高${formatPortion(totals.protein_high)})`,
    `乳品 ${formatPortion(totals.dairy)} 份`,
    `蔬菜 ${formatPortion(totals.vegetables)} 份`,
    `水果 ${formatPortion(totals.fruits)} 份`,
    `油脂堅果 ${formatPortion(totals.fats)} 份`,
  ];

  drawRoundedRect(ctx, PAD, y, INNER_W, 130, 12);
  ctx.fillStyle = '#EFECE5';
  ctx.fill();
  ctx.font = '500 24px "Noto Sans TC", sans-serif';
  ctx.fillStyle = '#231F1B';
  dietRows.forEach((txt, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    ctx.fillText(txt, PAD + 22 + col * 480, y + 38 + row * 38);
  });

  y += 168;
  ctx.font = '600 26px "Noto Serif TC", serif';
  ctx.fillStyle = '#5C554C';
  ctx.fillText('生活行為指標', PAD, y);
  y += 20;

  const hpTotal = behavior.highProteinCups.reduce((s, c) => s + (c.grams || 0), 0);
  const metrics: Array<[string, string]> = [
    ['喝水量', `${behavior.waterMl} ml`],
    ['高蛋白', behavior.hasHighProtein ? `${behavior.highProteinCups.length} 杯（共 ${hpTotal}g）` : '沒喝'],
    [
      '運動',
      behavior.hasExercise
        ? behavior.exercises.map((e) => `${e.name} ${e.minutes}分`).join('、') || '有運動'
        : '沒有運動',
    ],
    ['走路步數', behavior.steps !== null ? `${behavior.steps.toLocaleString()} 步` : '未填'],
    ['睡眠', `${behavior.sleepDuration || '未填'} · ${behavior.sleepQuality || '未填'} (${behavior.bedtime || '--:--'})`],
    ['排便', `${behavior.bowelCount || '未填'}${behavior.bowelNote ? ` · ${behavior.bowelNote}` : ''}`],
    ['垃圾食物', behavior.hasJunkFood === null ? '未填' : behavior.hasJunkFood ? '有吃' : '沒有吃'],
    ['保健品／藥物', behavior.supplements.length ? behavior.supplements.join('、') : '無'],
    [
      '特殊狀況',
      behavior.specialStatuses.length
        ? `${behavior.specialStatuses.join('、')}${behavior.specialOtherText ? ` (${behavior.specialOtherText})` : ''}`
        : '無',
    ],
  ];

  metrics.forEach(([label, val]) => {
    drawRoundedRect(ctx, PAD, y, INNER_W, 50, 8);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#DFD8CA';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = '600 23px "Noto Sans TC", sans-serif';
    ctx.fillStyle = '#5C554C';
    ctx.fillText(label, PAD + 18, y + 33);

    ctx.textAlign = 'right';
    ctx.font = '500 23px "Noto Sans TC", sans-serif';
    ctx.fillStyle = '#231F1B';
    ctx.fillText(val.slice(0, 38), CARD_W - PAD - 18, y + 33);
    ctx.textAlign = 'left';
    y += 58;
  });

  if (reflLines.length > 0) {
    y += 14;
    ctx.font = '600 26px "Noto Serif TC", serif';
    ctx.fillStyle = '#5C554C';
    ctx.fillText('今天的心得', PAD, y);
    y += 16;

    drawRoundedRect(ctx, PAD, y, INNER_W, reflLines.length * 38 + 36, 12);
    ctx.fillStyle = '#F9F2E3';
    ctx.fill();
    ctx.font = '400 24px "Noto Sans TC", sans-serif';
    ctx.fillStyle = '#231F1B';
    reflLines.forEach((line, idx) => {
      ctx.fillText(line, PAD + 20, y + 40 + idx * 38);
    });
  }

  drawFooter(ctx, totalH - 96, '每日行為指標紀錄');
  return canvas.toDataURL('image/png');
}

export async function renderWeeklySummaryCard(
  weekStart: string,
  weekEnd: string,
  meals: MealRecord[],
  behaviors: BehaviorRecord[]
): Promise<string> {
  await document.fonts.ready;
  const totals = aggregateMealTotals(meals);
  const totalH = 820;

  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = totalH;
  const ctx = canvas.getContext('2d')!;

  drawCardFrame(ctx, totalH);

  let y = 92;
  ctx.font = '700 44px "Noto Serif TC", serif';
  ctx.fillStyle = '#231F1B';
  ctx.fillText('本週飲食與行為總結', PAD, y);

  y += 42;
  ctx.font = '500 26px "Noto Sans TC", sans-serif';
  ctx.fillStyle = '#5C554C';
  ctx.fillText(
    `${formatDateDisplay(weekStart)} — ${formatDateDisplay(weekEnd)}  |  飲食 ${meals.length} 餐 · 行為 ${behaviors.length} 天`,
    PAD,
    y
  );

  y += 30;
  ctx.strokeStyle = '#DFD8CA';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(PAD, y);
  ctx.lineTo(CARD_W - PAD, y);
  ctx.stroke();

  y += 42;
  ctx.font = '600 28px "Noto Serif TC", serif';
  ctx.fillStyle = '#5C554C';
  ctx.fillText('本週六大類食物累計份數', PAD, y);
  y += 24;

  const groups: Array<{ label: string; val: number; tag: FoodTagKey }> = [
    { label: '全穀雜糧', val: totals.grains, tag: 'grains' },
    { label: '豆魚蛋肉', val: totals.proteinTotal, tag: 'protein_mid' },
    { label: '乳製品', val: totals.dairy, tag: 'dairy' },
    { label: '蔬菜', val: totals.vegetables, tag: 'vegetables' },
    { label: '水果', val: totals.fruits, tag: 'fruits' },
    { label: '油脂堅果', val: totals.fats, tag: 'fats' },
  ];

  const colW = (INNER_W - 24) / 3;
  groups.forEach((g, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const cx = PAD + col * (colW + 12);
    const cy = y + row * 96;
    const meta = TAG_META_MAP[g.tag];

    drawRoundedRect(ctx, cx, cy, colW, 82, 12);
    ctx.fillStyle = meta.bg;
    ctx.fill();
    ctx.strokeStyle = meta.bd;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = '500 22px "Noto Sans TC", sans-serif';
    ctx.fillStyle = meta.fg;
    ctx.fillText(g.label, cx + 18, cy + 32);

    ctx.font = '700 30px "Noto Sans TC", sans-serif';
    ctx.fillText(`${formatPortion(g.val)} 份`, cx + 18, cy + 68);
  });

  y += 224;
  ctx.font = '600 28px "Noto Serif TC", serif';
  ctx.fillStyle = '#5C554C';
  ctx.fillText('本週生活行為統計', PAD, y);
  y += 22;

  const avgWater =
    behaviors.length > 0
      ? Math.round(behaviors.reduce((s, b) => s + (b.waterMl || 0), 0) / behaviors.length)
      : 0;
  const exerciseDays = behaviors.filter((b) => b.hasExercise).length;
  const stepsDays = behaviors.filter((b) => b.steps !== null && b.steps > 0);
  const avgSteps =
    stepsDays.length > 0
      ? Math.round(stepsDays.reduce((s, b) => s + (b.steps || 0), 0) / stepsDays.length)
      : 0;

  drawRoundedRect(ctx, PAD, y, INNER_W, 130, 14);
  ctx.fillStyle = '#EFECE5';
  ctx.fill();
  ctx.font = '500 26px "Noto Sans TC", sans-serif';
  ctx.fillStyle = '#231F1B';
  ctx.fillText(`平均每日喝水：${avgWater} ml`, PAD + 28, y + 48);
  ctx.fillText(`運動天數：${exerciseDays} 天`, PAD + 480, y + 48);
  ctx.fillText(`平均每日步數：${avgSteps.toLocaleString()} 步`, PAD + 28, y + 96);
  ctx.fillText(`行為打卡天數：${behaviors.length} / 7 天`, PAD + 480, y + 96);

  drawFooter(ctx, totalH - 96, '週期統計總覽');
  return canvas.toDataURL('image/png');
}

export function downloadDataUrl(dataUrl: string, filename: string) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export async function shareCardImage(dataUrl: string, filename: string, title: string): Promise<boolean> {
  try {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    const file = new File([blob], filename, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        title,
        text: `${title} — 熱量計算系統`,
        files: [file],
      });
      return true;
    }
  } catch {
    // User cancelled or unsupported
  }
  downloadDataUrl(dataUrl, filename);
  return false;
}
