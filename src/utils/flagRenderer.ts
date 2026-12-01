import { FlagCountry, FlagEmblem } from '../types/game';

const rectSpriteCache = new Map<string, HTMLCanvasElement>();
const circleSpriteCache = new Map<string, HTMLCanvasElement>();
const dataUrlCache = new Map<string, string>();

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points: number,
  color: string
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawEmblem(
  ctx: CanvasRenderingContext2D,
  emblem: FlagEmblem | undefined,
  color: string,
  w: number,
  h: number
) {
  if (!emblem || emblem === 'none') return;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const r = Math.min(w, h) * 0.16;

  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;

  switch (emblem) {
    case 'star':
      drawStar(ctx, cx, cy, r * 1.15, r * 0.48, 5, color);
      break;
    case 'stars3':
      drawStar(ctx, cx - w * 0.16, cy, r * 0.65, r * 0.28, 5, color);
      drawStar(ctx, cx, cy, r * 0.65, r * 0.28, 5, color);
      drawStar(ctx, cx + w * 0.16, cy, r * 0.65, r * 0.28, 5, color);
      break;
    case 'stars5':
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        drawStar(
          ctx,
          cx + Math.cos(a) * r * 1.1,
          cy + Math.sin(a) * r * 1.1,
          r * 0.36,
          r * 0.15,
          5,
          color
        );
      }
      break;
    case 'circle':
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.05, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'sun':
      drawStar(ctx, cx, cy, r * 1.25, r * 0.72, 12, color);
      break;
    case 'crescent': {
      ctx.beginPath();
      ctx.arc(cx - r * 0.15, cy, r * 1.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(cx + r * 0.22, cy, r * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      drawStar(ctx, cx + r * 0.78, cy, r * 0.45, r * 0.2, 5, color);
      break;
    }
    case 'crest':
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.75, cy - r * 0.85);
      ctx.lineTo(cx + r * 0.75, cy - r * 0.85);
      ctx.lineTo(cx + r * 0.75, cy + r * 0.15);
      ctx.quadraticCurveTo(cx, cy + r * 1.15, cx - r * 0.75, cy + r * 0.15);
      ctx.closePath();
      ctx.fill();
      break;
    case 'wheel':
      ctx.lineWidth = Math.max(1.5, h * 0.025);
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.95, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * r * 0.95, cy + Math.sin(a) * r * 0.95);
        ctx.stroke();
      }
      break;
    case 'maple':
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 1.35);
      ctx.lineTo(cx + r * 0.45, cy - r * 0.35);
      ctx.lineTo(cx + r * 1.25, cy - r * 0.45);
      ctx.lineTo(cx + r * 0.65, cy + r * 0.35);
      ctx.lineTo(cx + r * 0.9, cy + r * 0.75);
      ctx.lineTo(cx + r * 0.18, cy + r * 0.65);
      ctx.lineTo(cx + r * 0.14, cy + r * 1.25);
      ctx.lineTo(cx - r * 0.14, cy + r * 1.25);
      ctx.lineTo(cx - r * 0.18, cy + r * 0.65);
      ctx.lineTo(cx - r * 0.9, cy + r * 0.75);
      ctx.lineTo(cx - r * 0.65, cy + r * 0.35);
      ctx.lineTo(cx - r * 1.25, cy - r * 0.45);
      ctx.lineTo(cx - r * 0.45, cy - r * 0.35);
      ctx.closePath();
      ctx.fill();
      break;
    case 'eagle':
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 0.85, r * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'diamond':
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 1.0);
      ctx.lineTo(cx + r * 0.7, cy);
      ctx.lineTo(cx, cy + r * 1.0);
      ctx.lineTo(cx - r * 0.7, cy);
      ctx.closePath();
      ctx.fill();
      break;
  }
  ctx.restore();
}

function drawUnionJack(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  ctx.fillStyle = '#012169';
  ctx.fillRect(x, y, w, h);

  // White diagonals
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = h * 0.22;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y + h);
  ctx.moveTo(x + w, y);
  ctx.lineTo(x, y + h);
  ctx.stroke();

  // Red diagonals
  ctx.strokeStyle = '#C8102E';
  ctx.lineWidth = h * 0.09;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y + h);
  ctx.moveTo(x + w, y);
  ctx.lineTo(x, y + h);
  ctx.stroke();

  // White cross
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(x + w * 0.38, y, w * 0.24, h);
  ctx.fillRect(x, y + h * 0.34, w, h * 0.32);

  // Red cross
  ctx.fillStyle = '#C8102E';
  ctx.fillRect(x + w * 0.43, y, w * 0.14, h);
  ctx.fillRect(x, y + h * 0.41, w, h * 0.18);

  ctx.restore();
}

export function drawFlagToContext(
  ctx: CanvasRenderingContext2D,
  flag: FlagCountry,
  w: number,
  h: number
): void {
  const c = flag.colors;
  const c0 = c[0] ?? '#1E293B';
  const c1 = c[1] ?? '#FFFFFF';
  const c2 = c[2] ?? '#EF4444';
  const c3 = c[3] ?? '#F59E0B';
  const c4 = c[4] ?? '#111111';

  ctx.save();
  ctx.fillStyle = c0;
  ctx.fillRect(0, 0, w, h);

  switch (flag.pattern) {
    case 'h2':
      ctx.fillStyle = c0;
      ctx.fillRect(0, 0, w, h * 0.5);
      ctx.fillStyle = c1;
      ctx.fillRect(0, h * 0.5, w, h * 0.5);
      break;

    case 'v2':
      ctx.fillStyle = c0;
      ctx.fillRect(0, 0, w * 0.5, h);
      ctx.fillStyle = c1;
      ctx.fillRect(w * 0.5, 0, w * 0.5, h);
      break;

    case 'h3':
      ctx.fillStyle = c0;
      ctx.fillRect(0, 0, w, h / 3);
      ctx.fillStyle = c1;
      ctx.fillRect(0, h / 3, w, h / 3);
      ctx.fillStyle = c2;
      ctx.fillRect(0, (h * 2) / 3, w, h / 3 + 1);
      break;

    case 'v3':
      ctx.fillStyle = c0;
      ctx.fillRect(0, 0, w / 3, h);
      ctx.fillStyle = c1;
      ctx.fillRect(w / 3, 0, w / 3, h);
      ctx.fillStyle = c2;
      ctx.fillRect((w * 2) / 3, 0, w / 3 + 1, h);
      break;

    case 'h4':
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = c[i] ?? c0;
        ctx.fillRect(0, (h * i) / 4, w, h / 4 + 1);
      }
      break;

    case 'h5':
    case 'h6': {
      const n = flag.pattern === 'h6' ? 6 : 5;
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = c[i % c.length];
        ctx.fillRect(0, (h * i) / n, w, h / n + 1);
      }
      break;
    }

    case 'nordic':
      ctx.fillStyle = c0;
      ctx.fillRect(0, 0, w, h);
      if (c[2]) {
        ctx.fillStyle = c1;
        ctx.fillRect(w * 0.25, 0, w * 0.18, h);
        ctx.fillRect(0, h * 0.36, w, h * 0.28);
        ctx.fillStyle = c2;
        ctx.fillRect(w * 0.295, 0, w * 0.09, h);
        ctx.fillRect(0, h * 0.43, w, h * 0.14);
      } else {
        ctx.fillStyle = c1;
        ctx.fillRect(w * 0.27, 0, w * 0.14, h);
        ctx.fillRect(0, h * 0.4, w, h * 0.2);
      }
      break;

    case 'swiss':
      ctx.fillStyle = c0;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = c1;
      ctx.fillRect(w * 0.42, h * 0.2, w * 0.16, h * 0.6);
      ctx.fillRect(w * 0.26, h * 0.38, w * 0.48, h * 0.24);
      break;

    case 'cross':
      ctx.fillStyle = c0;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = c1;
      ctx.fillRect(w * 0.42, 0, w * 0.16, h);
      ctx.fillRect(0, h * 0.39, w, h * 0.22);
      break;

    case 'saltire':
      ctx.fillStyle = c0;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = c1;
      ctx.lineWidth = h * 0.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w, h);
      ctx.moveTo(w, 0);
      ctx.lineTo(0, h);
      ctx.stroke();
      if (c[2]) {
        ctx.fillStyle = c1;
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.5, h * 0.24, 0, Math.PI * 2);
        ctx.fill();
        drawStar(ctx, w * 0.5, h * 0.5, h * 0.12, h * 0.05, 5, c2);
      }
      break;

    case 'jamaica':
      ctx.fillStyle = c0;
      ctx.fillRect(0, 0, w, h);
      // Left & right triangles
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * 0.5, h * 0.5);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(w, 0);
      ctx.lineTo(w * 0.5, h * 0.5);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
      // Gold saltire
      ctx.strokeStyle = c2;
      ctx.lineWidth = h * 0.18;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w, h);
      ctx.moveTo(w, 0);
      ctx.lineTo(0, h);
      ctx.stroke();
      break;

    case 'diagonal':
      ctx.fillStyle = c0;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.moveTo(w, 0);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      if (c[3]) {
        ctx.strokeStyle = c3;
        ctx.lineWidth = h * 0.32;
        ctx.beginPath();
        ctx.moveTo(0, h);
        ctx.lineTo(w, 0);
        ctx.stroke();
      }
      ctx.strokeStyle = c1;
      ctx.lineWidth = h * 0.22;
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(w, 0);
      ctx.stroke();
      break;

    case 'triangle-h2':
      ctx.fillStyle = c1;
      ctx.fillRect(0, 0, w, h * 0.5);
      ctx.fillStyle = c2;
      ctx.fillRect(0, h * 0.5, w, h * 0.5);
      ctx.fillStyle = c0;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * 0.48, h * 0.5);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      break;

    case 'triangle-h3':
      ctx.fillStyle = c1;
      ctx.fillRect(0, 0, w, h / 3);
      ctx.fillStyle = c2;
      ctx.fillRect(0, h / 3, w, h / 3);
      ctx.fillStyle = c3;
      ctx.fillRect(0, (h * 2) / 3, w, h / 3 + 1);
      ctx.fillStyle = c0;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * 0.44, h * 0.5);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      break;

    case 'triangle-stripes':
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 === 0 ? c1 : c2;
        ctx.fillRect(0, (h * i) / 5, w, h / 5 + 1);
      }
      ctx.fillStyle = c0;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * 0.46, h * 0.5);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      drawStar(ctx, w * 0.16, h * 0.5, h * 0.14, h * 0.06, 5, '#FFFFFF');
      break;

    case 'usa': {
      for (let i = 0; i < 13; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#B22234' : '#FFFFFF';
        ctx.fillRect(0, (h * i) / 13, w, h / 13 + 0.8);
      }
      ctx.fillStyle = '#3C3B6E';
      ctx.fillRect(0, 0, w * 0.42, (h * 7) / 13);
      ctx.fillStyle = '#FFFFFF';
      for (let r = 0; r < 4; r++) {
        for (let col = 0; col < 5; col++) {
          ctx.beginPath();
          ctx.arc(w * (0.055 + col * 0.078), h * (0.075 + r * 0.12), Math.max(1.2, h * 0.024), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case 'canton-stripes': {
      for (let i = 0; i < 9; i++) {
        ctx.fillStyle = i % 2 === 0 ? c0 : c1;
        ctx.fillRect(0, (h * i) / 9, w, h / 9 + 0.8);
      }
      ctx.fillStyle = c2;
      ctx.fillRect(0, 0, w * 0.44, h * 0.54);
      drawStar(ctx, w * 0.22, h * 0.27, h * 0.14, h * 0.06, 5, c3);
      break;
    }

    case 'canton-solid':
      ctx.fillStyle = c0;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = c1;
      ctx.fillRect(0, 0, w * 0.46, h * 0.52);
      drawStar(ctx, w * 0.23, h * 0.26, h * 0.14, h * 0.06, 5, c2);
      break;

    case 'uk':
      drawUnionJack(ctx, 0, 0, w, h);
      break;

    case 'uk-ensign':
      ctx.fillStyle = c0;
      ctx.fillRect(0, 0, w, h);
      drawUnionJack(ctx, 0, 0, w * 0.5, h * 0.5);
      drawStar(ctx, w * 0.74, h * 0.34, h * 0.09, h * 0.04, 5, c1);
      drawStar(ctx, w * 0.82, h * 0.62, h * 0.08, h * 0.035, 5, c2);
      drawStar(ctx, w * 0.66, h * 0.72, h * 0.1, h * 0.045, 5, c1);
      break;

    case 'circle':
      ctx.fillStyle = c0;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, h * 0.3, 0, Math.PI * 2);
      ctx.fill();
      break;

    case 'star':
      ctx.fillStyle = c0;
      ctx.fillRect(0, 0, w, h);
      drawStar(ctx, w * 0.5, h * 0.5, h * 0.28, h * 0.11, 5, c1);
      break;

    case 'crescent':
      ctx.fillStyle = c0;
      ctx.fillRect(0, 0, w, h);
      if (c[2]) {
        ctx.fillStyle = c2;
        ctx.fillRect(w * 0.14, h * 0.16, w * 0.72, h * 0.68);
      }
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.arc(w * 0.44, h * 0.5, h * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c[2] ? c2 : c0;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, h * 0.19, 0, Math.PI * 2);
      ctx.fill();
      drawStar(ctx, w * 0.63, h * 0.5, h * 0.11, h * 0.045, 5, c1);
      break;

    case 'brazil':
      ctx.fillStyle = '#009C3B';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#FFDF00';
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.12);
      ctx.lineTo(w * 0.88, h * 0.5);
      ctx.lineTo(w * 0.5, h * 0.88);
      ctx.lineTo(w * 0.12, h * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#002776';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, h * 0.23, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = h * 0.045;
      ctx.beginPath();
      ctx.arc(w * 0.47, h * 0.66, h * 0.26, -Math.PI * 0.72, -Math.PI * 0.25);
      ctx.stroke();
      break;

    case 'india':
      ctx.fillStyle = '#FF9933';
      ctx.fillRect(0, 0, w, h / 3);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, h / 3, w, h / 3);
      ctx.fillStyle = '#138808';
      ctx.fillRect(0, (h * 2) / 3, w, h / 3 + 1);
      drawEmblem(ctx, 'wheel', '#000080', w, h);
      break;

    case 'canada':
      ctx.fillStyle = '#D80621';
      ctx.fillRect(0, 0, w * 0.26, h);
      ctx.fillRect(w * 0.74, 0, w * 0.26, h);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(w * 0.26, 0, w * 0.48, h);
      drawEmblem(ctx, 'maple', '#D80621', w, h);
      break;

    case 'south-korea':
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#CD2E3A';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, h * 0.25, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#0047A0';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, h * 0.25, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = '#CD2E3A';
      ctx.beginPath();
      ctx.arc(w * 0.5 - h * 0.125, h * 0.5, h * 0.125, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0047A0';
      ctx.beginPath();
      ctx.arc(w * 0.5 + h * 0.125, h * 0.5, h * 0.125, 0, Math.PI * 2);
      ctx.fill();
      // Corner trigram bars
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = h * 0.045;
      const drawBar = (x1: number, y1: number, x2: number, y2: number) => {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      };
      drawBar(w * 0.14, h * 0.26, w * 0.25, h * 0.14);
      drawBar(w * 0.75, h * 0.14, w * 0.86, h * 0.26);
      drawBar(w * 0.14, h * 0.74, w * 0.25, h * 0.86);
      drawBar(w * 0.75, h * 0.86, w * 0.86, h * 0.74);
      break;

    case 'south-africa':
      ctx.fillStyle = '#E03C31';
      ctx.fillRect(0, 0, w, h * 0.5);
      ctx.fillStyle = '#001489';
      ctx.fillRect(0, h * 0.5, w, h * 0.5);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = h * 0.3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * 0.42, h * 0.5);
      ctx.lineTo(w, h * 0.5);
      ctx.moveTo(0, h);
      ctx.lineTo(w * 0.42, h * 0.5);
      ctx.stroke();
      ctx.strokeStyle = '#007749';
      ctx.lineWidth = h * 0.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * 0.42, h * 0.5);
      ctx.lineTo(w, h * 0.5);
      ctx.moveTo(0, h);
      ctx.lineTo(w * 0.42, h * 0.5);
      ctx.stroke();
      ctx.fillStyle = '#FFB81C';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.14);
      ctx.lineTo(w * 0.29, h * 0.5);
      ctx.lineTo(0, h * 0.86);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#111111';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.24);
      ctx.lineTo(w * 0.21, h * 0.5);
      ctx.lineTo(0, h * 0.76);
      ctx.closePath();
      ctx.fill();
      break;

    case 'china':
      ctx.fillStyle = '#DE2910';
      ctx.fillRect(0, 0, w, h);
      drawStar(ctx, w * 0.22, h * 0.3, h * 0.16, h * 0.065, 5, '#FFDE00');
      drawStar(ctx, w * 0.38, h * 0.16, h * 0.06, h * 0.025, 5, '#FFDE00');
      drawStar(ctx, w * 0.43, h * 0.28, h * 0.06, h * 0.025, 5, '#FFDE00');
      drawStar(ctx, w * 0.42, h * 0.42, h * 0.06, h * 0.025, 5, '#FFDE00');
      drawStar(ctx, w * 0.36, h * 0.52, h * 0.06, h * 0.025, 5, '#FFDE00');
      break;

    case 'greece':
      for (let i = 0; i < 9; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#0D5EAF' : '#FFFFFF';
        ctx.fillRect(0, (h * i) / 9, w, h / 9 + 0.8);
      }
      ctx.fillStyle = '#0D5EAF';
      ctx.fillRect(0, 0, w * 0.4, (h * 5) / 9);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(w * 0.16, 0, w * 0.08, (h * 5) / 9);
      ctx.fillRect(0, (h * 2) / 9, w * 0.4, h / 9);
      break;

    case 'israel':
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#0038B8';
      ctx.fillRect(0, h * 0.12, w, h * 0.14);
      ctx.fillRect(0, h * 0.74, w, h * 0.14);
      ctx.strokeStyle = '#0038B8';
      ctx.lineWidth = Math.max(1.5, h * 0.045);
      // Star of David
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.32);
      ctx.lineTo(w * 0.62, h * 0.58);
      ctx.lineTo(w * 0.38, h * 0.58);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.68);
      ctx.lineTo(w * 0.62, h * 0.42);
      ctx.lineTo(w * 0.38, h * 0.42);
      ctx.closePath();
      ctx.stroke();
      break;

    case 'spain':
      ctx.fillStyle = '#AA151B';
      ctx.fillRect(0, 0, w, h * 0.25);
      ctx.fillStyle = '#F1BF00';
      ctx.fillRect(0, h * 0.25, w, h * 0.5);
      ctx.fillStyle = '#AA151B';
      ctx.fillRect(0, h * 0.75, w, h * 0.25);
      ctx.fillStyle = '#AD1519';
      ctx.fillRect(w * 0.26, h * 0.36, w * 0.12, h * 0.26);
      break;

    case 'portugal':
      ctx.fillStyle = '#006600';
      ctx.fillRect(0, 0, w * 0.4, h);
      ctx.fillStyle = '#FF0000';
      ctx.fillRect(w * 0.4, 0, w * 0.6, h);
      ctx.fillStyle = '#FFCC00';
      ctx.beginPath();
      ctx.arc(w * 0.4, h * 0.5, h * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FF0000';
      ctx.fillRect(w * 0.355, h * 0.4, w * 0.09, h * 0.18);
      break;

    case 'pakistan':
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w * 0.26, h);
      ctx.fillStyle = '#01411C';
      ctx.fillRect(w * 0.26, 0, w * 0.74, h);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(w * 0.6, h * 0.5, h * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#01411C';
      ctx.beginPath();
      ctx.arc(w * 0.66, h * 0.45, h * 0.2, 0, Math.PI * 2);
      ctx.fill();
      drawStar(ctx, w * 0.71, h * 0.4, h * 0.09, h * 0.04, 5, '#FFFFFF');
      break;

    case 'uae':
      ctx.fillStyle = c1;
      ctx.fillRect(w * 0.26, 0, w * 0.74, h / 3);
      ctx.fillStyle = c2;
      ctx.fillRect(w * 0.26, h / 3, w * 0.74, h / 3);
      ctx.fillStyle = c3;
      ctx.fillRect(w * 0.26, (h * 2) / 3, w * 0.74, h / 3 + 1);
      ctx.fillStyle = c0;
      ctx.fillRect(0, 0, w * 0.26, h);
      break;

    case 'madagascar':
      ctx.fillStyle = c0;
      ctx.fillRect(0, 0, w * 0.34, h);
      ctx.fillStyle = c1;
      ctx.fillRect(w * 0.34, 0, w * 0.66, h * 0.5);
      ctx.fillStyle = c2;
      ctx.fillRect(w * 0.34, h * 0.5, w * 0.66, h * 0.5);
      break;

    case 'serrated': {
      ctx.fillStyle = c1;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = c0;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * 0.3, 0);
      const teeth = 7;
      for (let i = 0; i < teeth; i++) {
        const yMid = ((i + 0.5) * h) / teeth;
        const yEnd = ((i + 1) * h) / teeth;
        ctx.lineTo(w * 0.4, yMid);
        ctx.lineTo(w * 0.3, yEnd);
      }
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'panama':
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#DA121A';
      ctx.fillRect(w * 0.5, 0, w * 0.5, h * 0.5);
      ctx.fillStyle = '#072357';
      ctx.fillRect(0, h * 0.5, w * 0.5, h * 0.5);
      drawStar(ctx, w * 0.25, h * 0.25, h * 0.13, h * 0.05, 5, '#072357');
      drawStar(ctx, w * 0.75, h * 0.75, h * 0.13, h * 0.05, 5, '#DA121A');
      break;

    case 'dominican':
      ctx.fillStyle = '#002D62';
      ctx.fillRect(0, 0, w * 0.5, h * 0.5);
      ctx.fillRect(w * 0.5, h * 0.5, w * 0.5, h * 0.5);
      ctx.fillStyle = '#CE1126';
      ctx.fillRect(w * 0.5, 0, w * 0.5, h * 0.5);
      ctx.fillRect(0, h * 0.5, w * 0.5, h * 0.5);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(w * 0.43, 0, w * 0.14, h);
      ctx.fillRect(0, h * 0.4, w, h * 0.2);
      break;

    case 'seychelles': {
      const rays = [
        [c0, [0, 0], [w * 0.36, 0]],
        [c1, [w * 0.36, 0], [w * 0.72, 0]],
        [c2, [w * 0.72, 0], [w, 0], [w, h * 0.36]],
        [c3, [w, h * 0.36], [w, h * 0.68]],
        [c4, [w, h * 0.68], [w, h]],
      ] as const;
      rays.forEach((ray) => {
        ctx.fillStyle = ray[0];
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let i = 1; i < ray.length; i++) {
          const pt = ray[i] as readonly [number, number];
          ctx.lineTo(pt[0], pt[1]);
        }
        ctx.closePath();
        ctx.fill();
      });
      break;
    }

    case 'bosnia':
      ctx.fillStyle = '#002395';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#FECB00';
      ctx.beginPath();
      ctx.moveTo(w * 0.28, 0);
      ctx.lineTo(w * 0.78, 0);
      ctx.lineTo(w * 0.78, h);
      ctx.closePath();
      ctx.fill();
      for (let i = 0; i < 5; i++) {
        drawStar(ctx, w * (0.24 + i * 0.1), h * (0.14 + i * 0.18), h * 0.06, h * 0.025, 5, '#FFFFFF');
      }
      break;

    case 'nepal':
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#DC143C';
      ctx.strokeStyle = '#003893';
      ctx.lineWidth = h * 0.07;
      ctx.beginPath();
      ctx.moveTo(w * 0.15, h * 0.08);
      ctx.lineTo(w * 0.82, h * 0.45);
      ctx.lineTo(w * 0.45, h * 0.45);
      ctx.lineTo(w * 0.85, h * 0.92);
      ctx.lineTo(w * 0.15, h * 0.92);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawStar(ctx, w * 0.36, h * 0.72, h * 0.11, h * 0.055, 8, '#FFFFFF');
      break;

    case 'sri-lanka':
      ctx.fillStyle = '#FFBE29';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#00534E';
      ctx.fillRect(w * 0.06, h * 0.1, w * 0.14, h * 0.8);
      ctx.fillStyle = '#EB7400';
      ctx.fillRect(w * 0.2, h * 0.1, w * 0.14, h * 0.8);
      ctx.fillStyle = '#8D153A';
      ctx.fillRect(w * 0.39, h * 0.1, w * 0.55, h * 0.8);
      drawStar(ctx, w * 0.66, h * 0.5, h * 0.18, h * 0.08, 6, '#FFBE29');
      break;

    case 'car':
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = c[i];
        ctx.fillRect(0, (h * i) / 4, w, h / 4 + 1);
      }
      ctx.fillStyle = c4;
      ctx.fillRect(w * 0.42, 0, w * 0.16, h);
      drawStar(ctx, w * 0.16, h * 0.13, h * 0.09, h * 0.04, 5, '#FFCE00');
      break;

    case 'greenland':
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h * 0.5);
      ctx.fillStyle = '#D00C33';
      ctx.fillRect(0, h * 0.5, w, h * 0.5);
      ctx.fillStyle = '#D00C33';
      ctx.beginPath();
      ctx.arc(w * 0.4, h * 0.5, h * 0.28, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(w * 0.4, h * 0.5, h * 0.28, 0, Math.PI);
      ctx.fill();
      break;

    case 'macedonia':
      ctx.fillStyle = '#D20000';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#FFE600';
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(w * 0.5, h * 0.5);
        ctx.lineTo(w * 0.5 + Math.cos(a - 0.14) * w, h * 0.5 + Math.sin(a - 0.14) * w);
        ctx.lineTo(w * 0.5 + Math.cos(a + 0.14) * w, h * 0.5 + Math.sin(a + 0.14) * w);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#D20000';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, h * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFE600';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, h * 0.15, 0, Math.PI * 2);
      ctx.fill();
      break;

    case 'thailand':
      ctx.fillStyle = c0;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = c1;
      ctx.fillRect(0, h * 0.16, w, h * 0.68);
      ctx.fillStyle = c2;
      ctx.fillRect(0, h * 0.33, w, h * 0.34);
      break;

    case 'botswana':
      ctx.fillStyle = c0;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = c1;
      ctx.fillRect(0, h * 0.34, w, h * 0.32);
      ctx.fillStyle = c2;
      ctx.fillRect(0, h * 0.4, w, h * 0.2);
      break;

    case 'kenya':
      ctx.fillStyle = c0;
      ctx.fillRect(0, 0, w, h * 0.32);
      ctx.fillStyle = c3;
      ctx.fillRect(0, h * 0.32, w, h * 0.36);
      ctx.fillStyle = c1;
      ctx.fillRect(0, h * 0.36, w, h * 0.28);
      ctx.fillStyle = c2;
      ctx.fillRect(0, h * 0.68, w, h * 0.32);
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.5, w * 0.08, h * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      break;

    case 'saudi':
      ctx.fillStyle = '#006C35';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(w * 0.2, h * 0.34, w * 0.6, h * 0.13);
      ctx.fillRect(w * 0.24, h * 0.59, w * 0.52, h * 0.06);
      break;

    case 'dprk':
      ctx.fillStyle = '#024FA2';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, h * 0.18, w, h * 0.64);
      ctx.fillStyle = '#ED1C27';
      ctx.fillRect(0, h * 0.23, w, h * 0.54);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(w * 0.34, h * 0.5, h * 0.18, 0, Math.PI * 2);
      ctx.fill();
      drawStar(ctx, w * 0.34, h * 0.5, h * 0.15, h * 0.06, 5, '#ED1C27');
      break;
  }

  if (flag.emblem && flag.emblem !== 'none') {
    drawEmblem(ctx, flag.emblem, flag.emblemColor ?? '#FFFFFF', w, h);
  }

  ctx.restore();
}

export function getCircleFlagSprite(flag: FlagCountry): HTMLCanvasElement {
  const cached = circleSpriteCache.get(flag.code);
  if (cached) return cached;

  const size = 160;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const r = size * 0.5 - 4;
    ctx.save();
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    // Draw flag slightly oversized horizontally so circular crop looks crisp and balanced
    ctx.save();
    ctx.translate(-size * 0.15, 0);
    drawFlagToContext(ctx, flag, size * 1.3, size);
    ctx.restore();

    // Subtle spherical sheen highlight at top-left
    const sheen = ctx.createRadialGradient(
      size * 0.34,
      size * 0.26,
      3,
      size * 0.5,
      size * 0.5,
      r
    );
    sheen.addColorStop(0, 'rgba(255,255,255,0.22)');
    sheen.addColorStop(0.55, 'rgba(255,255,255,0)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, size, size);
    ctx.restore();

    // Crisp medallion border so dark flags stand out vividly on dark arena
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.88)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  circleSpriteCache.set(flag.code, canvas);
  return canvas;
}

export function getRectFlagDataUrl(flag: FlagCountry): string {
  const cached = dataUrlCache.get(flag.code);
  if (cached) return cached;

  if (typeof document === 'undefined') return '';
  const w = 192;
  const h = 128;
  let canvas = rectSpriteCache.get(flag.code);
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      drawFlagToContext(ctx, flag, w, h);
    }
    rectSpriteCache.set(flag.code, canvas);
  }
  const url = canvas.toDataURL('image/png');
  dataUrlCache.set(flag.code, url);
  return url;
}
