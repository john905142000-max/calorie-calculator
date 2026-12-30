import {
  TAG_META_MAP,
  type BehaviorRecord,
  type FoodItemEntry,
  type FoodSourceType,
  type FoodTagKey,
  type GeneratedCard,
  type MealPhoto,
  type MealRecord,
} from '../types';
import { aggregateMealTotals, formatDateDisplay, formatPortion } from './calculations';
import { computeNutrientsForItems, getItemsForPhoto } from './nutrition';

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

function formatFoodCaption(item: FoodItemEntry): string {
  const weightPart = item.unit !== 'serving' ? ` ${item.amount}${item.unit}` : '';
  if (item.unconverted) {
    return `${item.name || '未命名'}${weightPart}：未換算`;
  }
  const tagText = item.tags
    .map((t) => {
      const meta = TAG_META_MAP[t];
      const val = item.tagPortions[t] ?? 0;
      return t === 'other' ? `${meta.shortLabel}(未計入)` : `${meta.label} ${formatPortion(val)} 份`;
    })
    .join(' · ');
  return `${item.name || '未命名'}${weightPart}：${tagText || `${item.amount} ${item.unit}`}`;
}

async function renderSingleLongMealCard(meal: MealRecord): Promise<string> {
  await document.fonts.ready;

  const totals = aggregateMealTotals([meal]);
  const nutrients = computeNutrientsForItems(meal.items);
  const totalPhotos = meal.photos.length;
  const maxPhotoH = totalPhotos >= 3 ? 520 : 680;

  // Preload photos and compute exact heights
  const loadedPhotos: Array<{
    photo: MealPhoto;
    img: HTMLImageElement | null;
    drawH: number;
    items: FoodItemEntry[];
    captions: string[];
  }> = [];

  const tempCanvas = document.createElement('canvas');
  const tctx = tempCanvas.getContext('2d')!;

  for (let i = 0; i < totalPhotos; i++) {
    const p = meal.photos[i];
    let img: HTMLImageElement | null = null;
    let drawH = 420;
    try {
      img = await loadImage(p.dataUrl);
      const naturalH = Math.round((INNER_W * img.height) / Math.max(1, img.width));
      drawH = Math.max(260, Math.min(maxPhotoH, naturalH));
    } catch {
      img = null;
    }
    const pItems = getItemsForPhoto(meal.items, i, totalPhotos);
    const captions = pItems.map(formatFoodCaption);
    loadedPhotos.push({ photo: p, img, drawH, items: pItems, captions });
  }

  tctx.font = '400 24px "Noto Sans TC", sans-serif';
  const noteLines = meal.note ? wrapText(tctx, meal.note, INNER_W - 40) : [];
  const noteH = noteLines.length > 0 ? noteLines.length * 34 + 44 : 0;

  let photosBlockH = 0;
  for (const lp of loadedPhotos) {
    const capH = Math.max(1, lp.captions.length) * 52 + 24;
    photosBlockH += lp.drawH + capH + 20;
  }

  const itemizedH = Math.max(1, meal.items.length) * 44;
  const totalH = 180 + photosBlockH + 80 + itemizedH + 84 + 130 + noteH + 100;

  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = totalH;
  const ctx = canvas.getContext('2d')!;

  drawCardFrame(ctx, totalH);

  // Header
  let y = 88;
  ctx.font = '700 44px "Noto Serif TC", serif';
  ctx.fillStyle = '#111827';
  ctx.fillText(meal.slot, PAD, y);

  ctx.textAlign = 'right';
  ctx.font = '500 25px "Noto Sans TC", sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText(`${formatDateDisplay(meal.date)}  ${meal.time}`, CARD_W - PAD, y);
  ctx.textAlign = 'left';

  y += 28;
  ctx.strokeStyle = '#E2E8E4';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(PAD, y);
  ctx.lineTo(CARD_W - PAD, y);
  ctx.stroke();

  y += 28;

  // Vertical stack of all meal photos with per-photo captions underneath
  for (let i = 0; i < loadedPhotos.length; i++) {
    const lp = loadedPhotos[i];
    if (lp.img) {
      ctx.save();
      drawRoundedRect(ctx, PAD, y, INNER_W, lp.drawH, 16);
      ctx.clip();
      ctx.filter = `brightness(${lp.photo.brightness}%) contrast(${lp.photo.contrast}%)`;
      const scale = Math.max(INNER_W / lp.img.width, lp.drawH / lp.img.height);
      const dw = lp.img.width * scale;
      const dh = lp.img.height * scale;
      ctx.drawImage(lp.img, PAD + (INNER_W - dw) / 2, y + (lp.drawH - dh) / 2, dw, dh);
      ctx.restore();
    } else {
      drawRoundedRect(ctx, PAD, y, INNER_W, lp.drawH, 16);
      ctx.fillStyle = '#EDF3EF';
      ctx.fill();
    }

    if (totalPhotos > 1) {
      const badgeText = `照片 ${i + 1}/${totalPhotos}`;
      ctx.font = '700 20px "Noto Sans TC", sans-serif';
      const bw = ctx.measureText(badgeText).width + 26;
      const bx = CARD_W - PAD - bw - 14;
      const by = y + 14;
      drawRoundedRect(ctx, bx, by, bw, 36, 18);
      ctx.fillStyle = 'rgba(17, 24, 39, 0.72)';
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(badgeText, bx + 13, by + 25);
    }

    y += lp.drawH + 14;

    if (lp.captions.length === 0) {
      drawRoundedRect(ctx, PAD, y, INNER_W, 44, 10);
      ctx.fillStyle = '#F3F6F4';
      ctx.fill();
      ctx.font = '500 22px "Noto Sans TC", sans-serif';
      ctx.fillStyle = '#64748B';
      ctx.fillText('此照片尚未指定食物項目', PAD + 16, y + 30);
      y += 56;
    } else {
      for (const cap of lp.captions) {
        drawRoundedRect(ctx, PAD, y, INNER_W, 44, 10);
        ctx.fillStyle = '#ECFDF5';
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = '#A7F3D0';
        ctx.stroke();

        ctx.font = '600 22px "Noto Sans TC", sans-serif';
        ctx.fillStyle = '#065F46';
        ctx.fillText(cap, PAD + 16, y + 30);
        y += 52;
      }
    }

    y += 18;
  }

  // Bottom "這餐總覽" Section
  ctx.strokeStyle = '#E2E8E4';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(PAD, y);
  ctx.lineTo(CARD_W - PAD, y);
  ctx.stroke();
  y += 38;

  ctx.font = '700 30px "Noto Serif TC", serif';
  ctx.fillStyle = '#111827';
  ctx.fillText('這餐總覽', PAD, y);
  y += 28;

  for (const item of meal.items) {
    ctx.font = '500 24px "Noto Sans TC", sans-serif';
    ctx.fillStyle = '#334155';
    ctx.fillText(`• ${formatFoodCaption(item)}`, PAD + 8, y + 12);
    y += 44;
  }

  y += 12;

  // Highlighted 合計 bar
  const totalParts = [
    totals.grains > 0 ? `全穀雜糧 ${formatPortion(totals.grains)}` : '',
    totals.proteinTotal > 0 ? `豆魚蛋肉 ${formatPortion(totals.proteinTotal)}` : '',
    totals.dairy > 0 ? `乳品 ${formatPortion(totals.dairy)}` : '',
    totals.vegetables > 0 ? `蔬菜 ${formatPortion(totals.vegetables)}` : '',
    totals.fruits > 0 ? `水果 ${formatPortion(totals.fruits)}` : '',
    totals.fats > 0 ? `油脂堅果 ${formatPortion(totals.fats)}` : '',
    totals.protein_powder > 0 ? `高蛋白粉 ${formatPortion(totals.protein_powder)}` : '',
  ].filter(Boolean);

  drawRoundedRect(ctx, PAD, y, INNER_W, 60, 12);
  ctx.fillStyle = '#EDF3EF';
  ctx.fill();
  ctx.font = '700 24px "Noto Sans TC", sans-serif';
  ctx.fillStyle = '#059669';
  ctx.fillText(`合計：${totalParts.join(' · ') || '尚未計入六大類'}`, PAD + 18, y + 39);
  y += 78;

  // 營養素總覽 4 pills
  const macroBoxes = [
    { label: '熱量', val: `${nutrients.kcal}`, unit: 'kcal', fg: '#059669', bg: '#ECFDF5', bd: '#6EE7B7' },
    { label: '碳水', val: `${nutrients.carbsG}`, unit: 'g', fg: '#D97706', bg: '#FEF3C7', bd: '#FCD34D' },
    { label: '蛋白質', val: `${nutrients.proteinG}`, unit: 'g', fg: '#EA580C', bg: '#FFEDD5', bd: '#FDBA74' },
    { label: '脂肪', val: `${nutrients.fatG}`, unit: 'g', fg: '#CA8A04', bg: '#FEF9C3', bd: '#FDE047' },
  ];
  const mW = (INNER_W - 36) / 4;
  macroBoxes.forEach((m, i) => {
    const mx = PAD + i * (mW + 12);
    drawRoundedRect(ctx, mx, y, mW, 84, 12);
    ctx.fillStyle = m.bg;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = m.bd;
    ctx.stroke();

    ctx.font = '600 20px "Noto Sans TC", sans-serif';
    ctx.fillStyle = m.fg;
    ctx.fillText(m.label, mx + 14, y + 30);

    ctx.font = '700 28px "Noto Sans TC", sans-serif';
    ctx.fillStyle = '#111827';
    ctx.fillText(`${m.val} ${m.unit}`, mx + 14, y + 66);
  });

  y += 108;

  if (noteLines.length > 0) {
    drawRoundedRect(ctx, PAD, y, INNER_W, noteLines.length * 34 + 32, 12);
    ctx.fillStyle = '#F3F6F4';
    ctx.fill();
    ctx.font = '400 24px "Noto Sans TC", sans-serif';
    ctx.fillStyle = '#475569';
    noteLines.forEach((line, idx) => {
      ctx.fillText(line, PAD + 20, y + 36 + idx * 34);
    });
  }

  const usedSources = Array.from(new Set(meal.items.map((i) => SOURCE_LABELS[i.source])));
  drawFooter(ctx, totalH - 96, `資料來源：${usedSources.join('、') || '手動記錄'}`);

  return canvas.toDataURL('image/png');
}

export async function renderMealCards(meal: MealRecord): Promise<GeneratedCard[]> {
  const dataUrl = await renderSingleLongMealCard(meal);
  return [
    {
      id: `${meal.id}-card`,
      label: meal.slot,
      dataUrl,
      filename: `calorie-system-meal-${meal.date}-${meal.slot}.png`,
    },
  ];
}

export async function renderMealCard(meal: MealRecord): Promise<string> {
  return renderSingleLongMealCard(meal);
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
  tctx.font = '400 24px "Noto Sans TC", sans-serif';
  const reflLines = behavior.reflection ? wrapText(tctx, behavior.reflection, INNER_W - 40) : [];

  const reflBoxH = reflLines.length > 0 ? reflLines.length * 36 + 36 : 0;
  const reflSectionH = reflLines.length > 0 ? 14 + 42 + reflBoxH : 0;
  // Exact sum of all sections + 40px breathing room + 96px footer
  const contentEndY = 88 + (cycleBadge ? 42 : 0) + 28 + 38 + 20 + 168 + 20 + 9 * 58 + reflSectionH;
  const footerY = contentEndY + 40;
  const totalH = footerY + 96;

  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = totalH;
  const ctx = canvas.getContext('2d')!;

  drawCardFrame(ctx, totalH);

  let y = 88;
  ctx.font = '700 42px "Noto Serif TC", serif';
  ctx.fillStyle = '#111827';
  ctx.fillText('每日行為指標紀錄卡', PAD, y);

  ctx.textAlign = 'right';
  ctx.font = '500 26px "Noto Sans TC", sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText(formatDateDisplay(behavior.date), CARD_W - PAD, y);
  ctx.textAlign = 'left';

  if (cycleBadge) {
    y += 42;
    drawRoundedRect(ctx, PAD, y - 28, 320, 38, 19);
    ctx.fillStyle = '#FCE7F3';
    ctx.fill();
    ctx.font = '600 22px "Noto Sans TC", sans-serif';
    ctx.fillStyle = '#DB2777';
    ctx.fillText(`週期狀態：${cycleBadge}`, PAD + 16, y - 2);
  }

  y += 28;
  ctx.strokeStyle = '#E2E8E4';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(PAD, y);
  ctx.lineTo(CARD_W - PAD, y);
  ctx.stroke();

  y += 38;
  ctx.font = '600 26px "Noto Serif TC", serif';
  ctx.fillStyle = '#475569';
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
  ctx.fillStyle = '#F3F6F4';
  ctx.fill();
  ctx.font = '500 24px "Noto Sans TC", sans-serif';
  ctx.fillStyle = '#111827';
  dietRows.forEach((txt, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    ctx.fillText(txt, PAD + 22 + col * 480, y + 38 + row * 38);
  });

  y += 168;
  ctx.font = '600 26px "Noto Serif TC", serif';
  ctx.fillStyle = '#475569';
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
    ctx.strokeStyle = '#E2E8E4';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = '600 23px "Noto Sans TC", sans-serif';
    ctx.fillStyle = '#475569';
    ctx.fillText(label, PAD + 18, y + 33);

    ctx.textAlign = 'right';
    ctx.font = '500 23px "Noto Sans TC", sans-serif';
    ctx.fillStyle = '#111827';
    ctx.fillText(val.slice(0, 38), CARD_W - PAD - 18, y + 33);
    ctx.textAlign = 'left';
    y += 58;
  });

  if (reflLines.length > 0) {
    y += 14;
    ctx.font = '600 26px "Noto Serif TC", serif';
    ctx.fillStyle = '#475569';
    ctx.fillText('今天的心得', PAD, y + 18);
    y += 42;

    drawRoundedRect(ctx, PAD, y, INNER_W, reflBoxH, 12);
    ctx.fillStyle = '#ECFDF5';
    ctx.fill();
    ctx.font = '400 24px "Noto Sans TC", sans-serif';
    ctx.fillStyle = '#111827';
    reflLines.forEach((line, idx) => {
      ctx.fillText(line, PAD + 20, y + 38 + idx * 36);
    });
    y += reflBoxH;
  }

  drawFooter(ctx, y + 40, '每日行為指標紀錄');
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

export async function shareCardImages(
  cards: Array<{ dataUrl: string; filename: string }>,
  title: string
): Promise<'shared' | 'downloaded'> {
  try {
    const files = await Promise.all(
      cards.map(async (c) => {
        const res = await fetch(c.dataUrl);
        const blob = await res.blob();
        return new File([blob], c.filename, { type: 'image/png' });
      })
    );
    if (navigator.canShare && navigator.canShare({ files })) {
      await navigator.share({
        title,
        text: `${title} — 熱量計算系統`,
        files,
      });
      return 'shared';
    }
  } catch {
    // User cancelled or unsupported
  }
  for (const c of cards) {
    downloadDataUrl(c.dataUrl, c.filename);
  }
  return 'downloaded';
}

export async function shareCardImage(dataUrl: string, filename: string, title: string): Promise<boolean> {
  const result = await shareCardImages([{ dataUrl, filename }], title);
  return result === 'shared';
}
