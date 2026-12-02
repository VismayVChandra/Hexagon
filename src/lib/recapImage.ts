import { LOGO_INNER } from '../components/logoArt';
import { recapSummary, WEEKDAYS, type Recap } from './recap';
import { formatDuration } from './time';

/**
 * The recap as a picture, drawn on a canvas so it can be shared anywhere: 1080 by 1350, the shape social apps like best.
 * It carries only what the recap carries (time, honey, days, best day, league), never subject names.
 */
const W = 1080;
const H = 1350;
const FONT = '"Figtree Variable", Figtree, system-ui, sans-serif';

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('logo'));
    img.src = src;
  });

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

export async function recapImage(r: Recap, name: string): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');
  if (!c) throw new Error('canvas');
  const sum = recapSummary(r);

  // Background: the app icon's fresh green, with a soft honey glow behind the main number.
  const bg = c.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#5CD670');
  bg.addColorStop(1, '#189856');
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);
  const glow = c.createRadialGradient(W / 2, 560, 40, W / 2, 560, 620);
  glow.addColorStop(0, 'rgba(255,216,77,0.35)');
  glow.addColorStop(1, 'rgba(255,216,77,0)');
  c.fillStyle = glow;
  c.fillRect(0, 0, W, H);

  // Brand
  try {
    const logo = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${LOGO_INNER}</svg>`)}`);
    c.drawImage(logo, 70, 62, 118, 118);
  } catch {
    /* the picture is still fine without the logo */
  }
  c.fillStyle = '#ffffff';
  c.textBaseline = 'alphabetic';
  c.font = `800 60px ${FONT}`;
  c.fillText('Hexagon', 212, 140);

  // Title
  c.font = `800 92px ${FONT}`;
  c.fillText(name ? `${name.slice(0, 18)}’s week` : 'My week', 70, 300);
  c.font = `600 40px ${FONT}`;
  c.fillStyle = 'rgba(255,255,255,0.85)';
  c.fillText(sum.range, 70, 358);

  // Main panel
  c.fillStyle = '#ffffff';
  roundRect(c, 70, 410, 940, 520, 48);
  c.fill();
  c.fillStyle = '#1E2B26';
  c.font = `800 168px ${FONT}`;
  c.textAlign = 'center';
  c.fillText(sum.big, W / 2, 590);
  c.font = `600 40px ${FONT}`;
  c.fillStyle = '#5F6964';
  c.fillText(r.inProgress ? 'focused so far this week' : 'focused this week', W / 2, 646);
  c.fillStyle = '#8A5A00';
  c.font = `700 40px ${FONT}`;
  c.fillText(r.headline.length > 40 ? `${r.headline.slice(0, 38)}…` : r.headline, W / 2, 712);

  // Seven little bars, Monday to Sunday
  const max = Math.max(1, ...r.perDay);
  const barW = 72;
  const gap = 34;
  const left = (W - (7 * barW + 6 * gap)) / 2;
  r.perDay.forEach((ms, i) => {
    const h = ms === 0 ? 8 : Math.max(16, (ms / max) * 120);
    c.fillStyle = ms === 0 ? '#E7E1D2' : '#F5A623';
    roundRect(c, left + i * (barW + gap), 880 - h, barW, h, Math.min(16, h / 2));
    c.fill();
    c.fillStyle = '#5F6964';
    c.font = `700 28px ${FONT}`;
    c.fillText(WEEKDAYS[i][0], left + i * (barW + gap) + barW / 2, 916);
  });

  // Four numbers
  c.textAlign = 'left';
  sum.stats.forEach((st, i) => {
    const x = 70 + (i % 2) * 480;
    const y = 970 + Math.floor(i / 2) * 150;
    c.fillStyle = 'rgba(255,255,255,0.95)';
    roundRect(c, x, y, 460, 130, 36);
    c.fill();
    c.fillStyle = '#1E2B26';
    c.font = `800 54px ${FONT}`;
    c.fillText(st.value, x + 34, y + 70);
    c.fillStyle = '#5F6964';
    c.font = `600 30px ${FONT}`;
    c.fillText(st.label, x + 34, y + 110);
  });

  // Footer
  c.textAlign = 'center';
  c.fillStyle = '#ffffff';
  c.font = `700 38px ${FONT}`;
  c.fillText('Study together and quietly', W / 2, 1300);

  return new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('png'))), 'image/png'));
}

/** Share the picture with the phone's share sheet when it can take files; otherwise save it. */
export async function shareRecap(r: Recap, name: string, link: string): Promise<'shared' | 'saved' | 'cancelled'> {
  const blob = await recapImage(r, name);
  const file = new File([blob], 'my-week-on-hexagon.png', { type: 'image/png' });
  const text = `${name ? `${name}’s` : 'My'} week on Hexagon: ${formatDuration(r.focusMs)} focused, ${r.cells} honey cells. Study with me: ${link}`;
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text, title: 'My week on Hexagon' });
      return 'shared';
    }
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.click();
  URL.revokeObjectURL(url);
  try {
    await navigator.clipboard?.writeText(text);
  } catch {
    /* optional */
  }
  return 'saved';
}
