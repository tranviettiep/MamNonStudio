import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Gauge,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Sliders,
  Volume2,
  X,
} from 'lucide-react';
import { LessonConfig, Point2D } from '../types/lesson';
import { VOICE_BANK_CUTE, VOICE_BANK_TEACHER } from '../data/voiceBank';
import { audioManager } from '../utils/audio';
import { getSpeechLookupKey } from '../utils/vnPhonetics';
import { ConfettiOverlay } from './ConfettiOverlay';
import detectiveIntroStage from '../assets/detective-intro-stage.webp';
import detectiveIntroChar from '../assets/detective-intro-char.webp';
import detectiveIntroHand from '../assets/detective-intro-hand.webp';
import detectiveScanningImg from '../assets/detective-scanning.webp';
import detectiveRevealedImg from '../assets/detective-revealed.webp';

interface Stage12LetterDetectiveProps {
  lesson: LessonConfig;
  onBackHub: () => void;
  onOpenVoiceSettings: () => void;
}

interface DetectiveGroupDef {
  id: string;
  label: string;
  letters: readonly string[];
  activeCls: string;
}

interface DetectiveCard {
  id: string;
  char: string;
  lower: string;
  isUpper: boolean;
  color: string;
}

type TurnPhase = 'intro' | 'scanning' | 'revealed';
type LensSpeed = 'normal' | 'slow';
type MouthViseme = 0 | 1 | 2 | 3;

const DETECTIVE_INTRO_SPEECH =
  'Xin chào các bạn nhỏ! Tớ là Thám tử Tí Hon đây! Chào mừng cả lớp đến với trò chơi Truy tìm chữ cái! Các bạn hãy nhìn thật tinh qua chiếc kính lúp của tớ xem chữ cái nào đang trốn nhé!';

const DETECTIVE_GROUPS: readonly DetectiveGroupDef[] = [
  {
    id: 'e-ehat',
    label: 'e, ê',
    letters: ['e', 'ê'],
    activeCls: 'border-rose-700 bg-rose-500 text-white shadow-[0_3px_0_#9F1239]',
  },
  {
    id: 'o-group',
    label: 'o, ô, ơ',
    letters: ['o', 'ô', 'ơ'],
    activeCls: 'border-amber-600 bg-amber-500 text-white shadow-[0_3px_0_#B45309]',
  },
  {
    id: 'a-group',
    label: 'a, ă, â',
    letters: ['a', 'ă', 'â'],
    activeCls: 'border-emerald-700 bg-emerald-500 text-white shadow-[0_3px_0_#047857]',
  },
  {
    id: 'bdd-group',
    label: 'b, d, đ',
    letters: ['b', 'd', 'đ'],
    activeCls: 'border-violet-700 bg-violet-500 text-white shadow-[0_3px_0_#5B21B6]',
  },
  {
    id: 'u-group',
    label: 'u, ư',
    letters: ['u', 'ư'],
    activeCls: 'border-sky-700 bg-sky-500 text-white shadow-[0_3px_0_#0369A1]',
  },
];

const LETTER_COLORS: readonly string[] = [
  '#DC2626',
  '#2563EB',
  '#059669',
  '#7C3AED',
  '#EA580C',
];

const INTRO_CANDY_STYLES: ReadonlyArray<{
  color: string;
  shadow: string;
  tilt: string;
}> = [
  { color: '#0284C7', shadow: '#075985', tilt: '-rotate-6' },
  { color: '#F59E0B', shadow: '#B45309', tilt: 'rotate-3' },
  { color: '#10B981', shadow: '#047857', tilt: '-rotate-3' },
  { color: '#EF4444', shadow: '#991B1B', tilt: 'rotate-6' },
  { color: '#8B5CF6', shadow: '#5B21B6', tilt: '-rotate-4' },
  { color: '#EC4899', shadow: '#9D174D', tilt: 'rotate-4' },
];

function decodeBase64DataUrlToBuffer(dataUrl: string): ArrayBuffer | null {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return null;
  try {
    const b64 = dataUrl.slice(commaIdx + 1);
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes.buffer;
  } catch {
    return null;
  }
}

function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getInitialSelectedGroupIds(targetLetters: string[]): string[] {
  const base = ['e-ehat', 'o-group', 'a-group', 'bdd-group'];
  const normalized = targetLetters.map((c) => c.toLocaleLowerCase('vi-VN'));
  if (normalized.some((c) => c === 'u' || c === 'ư')) {
    base.push('u-group');
  }
  return base;
}

function matchLessonGroupIds(targetLetters: string[]): string[] {
  const normalized = targetLetters.map((c) => c.toLocaleLowerCase('vi-VN'));
  const matched = DETECTIVE_GROUPS.filter((g) =>
    g.letters.some((l) => normalized.includes(l))
  ).map((g) => g.id);
  return matched.length > 0 ? matched : ['e-ehat'];
}

function getActiveLowerLetters(selectedGroupIds: string[]): string[] {
  const uniqueLowers: string[] = [];
  for (const group of DETECTIVE_GROUPS) {
    if (!selectedGroupIds.includes(group.id)) continue;
    for (const ch of group.letters) {
      if (!uniqueLowers.includes(ch)) {
        uniqueLowers.push(ch);
      }
    }
  }
  return uniqueLowers.length > 0 ? uniqueLowers : ['e', 'ê'];
}

function buildDetectiveDeck(
  selectedGroupIds: string[],
  includeUppercase: boolean
): DetectiveCard[] {
  const baseLowers = getActiveLowerLetters(selectedGroupIds);
  const baseItems: Array<{ char: string; lower: string; isUpper: boolean }> = [];

  for (const ch of baseLowers) {
    baseItems.push({ char: ch, lower: ch, isUpper: false });
    if (includeUppercase) {
      baseItems.push({
        char: ch.toLocaleUpperCase('vi-VN'),
        lower: ch,
        isUpper: true,
      });
    }
  }

  let pool = shuffleArray(baseItems);
  if (pool.length < 4) {
    const expanded: Array<{ char: string; lower: string; isUpper: boolean }> = [...pool];
    let cursor = 0;
    while (expanded.length < 4) {
      expanded.push(baseItems[cursor % baseItems.length]);
      cursor += 1;
    }
    pool = shuffleArray(expanded);
    for (let i = 1; i < pool.length; i++) {
      if (pool[i].char === pool[i - 1].char) {
        const swapIdx = pool.findIndex((item, idx) => idx > i && item.char !== pool[i - 1].char);
        if (swapIdx !== -1) {
          [pool[i], pool[swapIdx]] = [pool[swapIdx], pool[i]];
        }
      }
    }
  }

  return pool.map((item, idx) => ({
    id: `${item.char}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    char: item.char,
    lower: item.lower,
    isUpper: item.isUpper,
    color: LETTER_COLORS[idx % LETTER_COLORS.length],
  }));
}

/**
 * 5 tọa độ đặc trưng theo nét/dấu của từng chữ cái sau khi tăng kích thước +30%
 * (viewBox 640x440, chữ thường fontSize=320 tại y=338; chữ hoa fontSize=305 tại y=364).
 */
function getInspectionWaypoints(lower: string, isUpper: boolean): Point2D[] {
  const hatY = isUpper ? 104 : 118;
  const hornX = isUpper ? 416 : 406;
  const hornY = isUpper ? 156 : 176;
  const bottomY = isUpper ? 346 : 322;

  switch (lower) {
    case 'ê':
    case 'ô':
    case 'â':
    case 'ă':
      return [
        { x: 320, y: hatY },
        { x: 248, y: isUpper ? 255 : 246 },
        { x: 382, y: isUpper ? 250 : 242 },
        { x: 320, y: bottomY },
        { x: 268, y: isUpper ? 185 : 188 },
      ];
    case 'ơ':
    case 'ư':
      return [
        { x: hornX, y: hornY },
        { x: 248, y: 256 },
        { x: 330, y: bottomY },
        { x: 392, y: 254 },
        { x: 274, y: 196 },
      ];
    case 'b':
      return [
        { x: 242, y: 145 },
        { x: 384, y: 268 },
        { x: 248, y: 304 },
        { x: 350, y: 196 },
        { x: 318, y: bottomY },
      ];
    case 'd':
      return [
        { x: 398, y: 145 },
        { x: 256, y: 268 },
        { x: 394, y: 304 },
        { x: 286, y: 196 },
        { x: 322, y: bottomY },
      ];
    case 'đ':
      return [
        { x: isUpper ? 265 : 386, y: isUpper ? 250 : 142 },
        { x: 256, y: 266 },
        { x: 394, y: 274 },
        { x: 345, y: 175 },
        { x: 320, y: bottomY },
      ];
    default:
      // e, o, a, u
      return [
        { x: 320, y: isUpper ? 168 : 186 },
        { x: 248, y: 260 },
        { x: 390, y: 254 },
        { x: 322, y: bottomY },
        { x: 295, y: 235 },
      ];
  }
}

/**
 * Cảnh mở đầu với Thám tử Tí Hon chuyển động sống động như đang trò chuyện thật:
 * - Nhép miệng khớp theo biên độ âm thanh thực của giọng nói (4 khẩu hình)
 * - Chớp mắt tự nhiên
 * - Nhún người / nghiêng đầu nhẹ theo nhịp nói và vẫy bàn tay chào các bé
 */
const TalkingIntroSceneSvg: React.FC<{
  isSpeaking: boolean;
  speechStartTs: number;
  uid: string;
  mobileCrop?: boolean;
}> = ({ isSpeaking, speechStartTs, uid, mobileCrop = false }) => {
  const mouthClipId = `${uid}-mouth-clip-${mobileCrop ? 'm' : 'd'}`;
  const [mouthViseme, setMouthViseme] = useState<MouthViseme>(0);
  const [isBlinking, setIsBlinking] = useState(false);
  const [pose, setPose] = useState({ bobY: 0, tiltDeg: 0, waveDeg: 0, glintOpacity: 0.55 });

  const pcmRef = useRef<{ samples: Float32Array; sampleRate: number } | null>(null);
  const lastVisemeSwapRef = useRef(0);
  const currentOpenVisemeRef = useRef<MouthViseme>(2);

  // Giải mã sẵn biên độ âm thanh của câu giới thiệu (OfflineAudioContext không cần unlock phần cứng)
  useEffect(() => {
    let cancelled = false;
    const key = getSpeechLookupKey(DETECTIVE_INTRO_SPEECH);
    const settings = audioManager.getSettings();
    const wantCute = settings.preset === 'cartoon_cute' || settings.preset === 'auto_role';
    const dataUrl = (wantCute ? VOICE_BANK_CUTE[key] : undefined) ?? VOICE_BANK_TEACHER[key];
    if (!dataUrl || typeof OfflineAudioContext === 'undefined') return;

    const rawBuf = decodeBase64DataUrlToBuffer(dataUrl);
    if (!rawBuf) return;

    try {
      const offlineCtx = new OfflineAudioContext(1, 1, 24000);
      offlineCtx
        .decodeAudioData(rawBuf.slice(0))
        .then((audioBuf) => {
          if (!cancelled) {
            pcmRef.current = {
              samples: audioBuf.getChannelData(0),
              sampleRate: audioBuf.sampleRate,
            };
          }
        })
        .catch(() => {});
    } catch {
      // Fallback sang nhịp âm tiết tự nhiên nếu trình duyệt không hỗ trợ OfflineAudioContext
    }

    return () => {
      cancelled = true;
    };
  }, []);

  // Vòng lặp chuyển động nhân vật & lip-sync mượt 60fps
  useEffect(() => {
    let rafId: number | null = null;
    let nextBlinkAt = performance.now() + 1800 + Math.random() * 1400;
    let blinkEndAt = 0;

    const animate = (now: number) => {
      const t = now / 1000;

      // 1. Chớp mắt tự nhiên (mỗi 2.6s - 4.2s)
      if (now >= nextBlinkAt) {
        blinkEndAt = now + 130;
        nextBlinkAt = now + 2600 + Math.random() * 1600;
      }
      setIsBlinking(now < blinkEndAt);

      // 2. Đo năng lượng giọng nói tức thời (RMS) để điều khiển khẩu hình & nhịp nhún đầu
      const settings = audioManager.getSettings();
      const speakingActive = isSpeaking && !settings.muted && settings.voiceVolume > 0.01;
      let rms = 0;

      if (speakingActive) {
        const presetFactor = settings.preset === 'slow_clear' ? 0.85 : 1.0;
        const effectiveRate = Math.min(1.4, Math.max(0.65, settings.rate * presetFactor));
        const elapsedSec = Math.max(0, ((now - speechStartTs) / 1000) * effectiveRate);
        const pcm = pcmRef.current;

        if (pcm && elapsedSec * pcm.sampleRate < pcm.samples.length) {
          const centerIdx = Math.floor(elapsedSec * pcm.sampleRate);
          const halfWin = Math.floor(pcm.sampleRate * 0.02); // cửa sổ 40ms
          const start = Math.max(0, centerIdx - halfWin);
          const end = Math.min(pcm.samples.length, centerIdx + halfWin);
          let sumSq = 0;
          for (let i = start; i < end; i += 2) {
            const s = pcm.samples[i];
            sumSq += s * s;
          }
          const count = Math.max(1, Math.ceil((end - start) / 2));
          rms = Math.sqrt(sumSq / count);
        } else {
          // Fallback nhịp âm tiết tự nhiên có nghỉ câu nếu đang dùng Web Speech API
          const phraseGate = Math.sin(elapsedSec * 2.3) > -0.62 ? 1 : 0;
          const syllableWave = Math.max(0, Math.sin(elapsedSec * 19.5) * 0.65 + Math.sin(elapsedSec * 11.3) * 0.45);
          rms = phraseGate * syllableWave * 0.12;
        }

        if (rms < 0.016) {
          setMouthViseme(0);
        } else if (rms < 0.055) {
          setMouthViseme(1);
        } else {
          if (now - lastVisemeSwapRef.current > 115) {
            lastVisemeSwapRef.current = now;
            currentOpenVisemeRef.current =
              rms > 0.115 ? 2 : currentOpenVisemeRef.current === 2 ? 3 : 2;
          }
          setMouthViseme(currentOpenVisemeRef.current);
        }

        const energy = Math.min(1, rms * 7.5);
        setPose({
          bobY: -energy * 4.2 - Math.sin(t * 3.1) * 1.6,
          tiltDeg: Math.sin(t * 3.6) * (0.85 + energy * 1.15),
          waveDeg: Math.sin(t * 6.4) * 11.5 + 2,
          glintOpacity: 0.55 + energy * 0.35,
        });
      } else {
        setMouthViseme(0);
        setPose({
          bobY: Math.sin(t * 1.9) * 2.0,
          tiltDeg: Math.sin(t * 1.35) * 0.65,
          waveDeg: Math.sin(t * 2.5) * 5.0,
          glintOpacity: 0.45 + Math.sin(t * 2.2) * 0.2,
        });
      }

      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [isSpeaking, speechStartTs]);

  return (
    <svg
      viewBox={mobileCrop ? '690 0 686 768' : '0 0 1376 768'}
      preserveAspectRatio={mobileCrop ? 'xMidYMid meet' : 'xMaxYMid slice'}
      className="pointer-events-none h-full w-full select-none"
      aria-hidden="true"
    >
      <defs>
        <clipPath id={mouthClipId}>
          <path d="M 275 337 Q 297 341 319 337 C 322 363, 272 363, 275 337 Z" />
        </clipPath>
      </defs>

      {/* Nền bầu trời, mây trắng & thảm cỏ hoa */}
      <image href={detectiveIntroStage} x="0" y="0" width="1376" height="768" />

      {/* Nhân vật Thám tử Tí Hon tách lớp chuyển động quanh điểm tựa đôi giày */}
      <g transform="translate(750, 18)">
        <g
          transform={`translate(0, ${pose.bobY.toFixed(2)}) rotate(${pose.tiltDeg.toFixed(2)}, 280, 715)`}
        >
          {/* Cánh tay trái vẫy chào (nằm lồng tự nhiên bên trong cổ tay áo sơ mi trắng) */}
          <g transform={`rotate(${pose.waveDeg.toFixed(2)}, 474, 431)`}>
            <image href={detectiveIntroHand} x="0" y="0" width="560" height="750" />
          </g>

          {/* Thân, đầu & kính lúp */}
          <image href={detectiveIntroChar} x="0" y="0" width="560" height="750" />

          {/* Ánh sáng lấp lánh nhẹ trên mặt kính lúp */}
          <ellipse
            cx="132"
            cy="318"
            rx="16"
            ry="8"
            transform="rotate(-38 132 318)"
            fill="#FFFFFF"
            opacity={pose.glintOpacity}
          />

          {/* Lớp chớp mắt tự nhiên */}
          {isBlinking && (
            <g>
              <ellipse cx="235" cy="296" rx="30.5" ry="33" fill="#FFDCC0" />
              <path
                d="M 206 303 Q 235 283 263 303"
                fill="none"
                stroke="#4D1A08"
                strokeWidth="7"
                strokeLinecap="round"
              />
              <ellipse cx="366.5" cy="299" rx="33.5" ry="33.5" fill="#FFDCC0" />
              <path
                d="M 336 306 Q 366.5 286 397 306"
                fill="none"
                stroke="#4D1A08"
                strokeWidth="7"
                strokeLinecap="round"
              />
            </g>
          )}

          {/* Lớp khẩu hình miệng nhép theo lời nói */}
          {mouthViseme === 1 && (
            <g>
              <ellipse cx="297" cy="345" rx="30" ry="14" fill="#FFDDC1" />
              <path
                d="M 281 341 Q 297 344 313 341 C 314 355, 280 355, 281 341 Z"
                fill="#A3261E"
                stroke="#591605"
                strokeWidth="4"
                strokeLinejoin="round"
              />
              <ellipse cx="297" cy="350.5" rx="9.5" ry="4" fill="#FF8B82" />
            </g>
          )}

          {mouthViseme === 2 && (
            <g>
              <ellipse cx="297" cy="346" rx="31" ry="15" fill="#FFDDC1" />
              <g clipPath={`url(#${mouthClipId})`}>
                <rect x="270" y="334" width="54" height="32" fill="#A3261E" />
                <rect x="274" y="335" width="46" height="7.5" rx="2" fill="#FFFFFF" />
                <ellipse cx="297" cy="358" rx="15" ry="8.5" fill="#FF8B82" />
              </g>
              <path
                d="M 275 337 Q 297 341 319 337 C 322 363, 272 363, 275 337 Z"
                fill="none"
                stroke="#591605"
                strokeWidth="4.2"
                strokeLinejoin="round"
              />
            </g>
          )}

          {mouthViseme === 3 && (
            <g>
              <ellipse cx="297" cy="346" rx="30" ry="14.5" fill="#FFDDC1" />
              <ellipse
                cx="297"
                cy="347"
                rx="11.5"
                ry="12.5"
                fill="#A3261E"
                stroke="#591605"
                strokeWidth="4.2"
              />
              <ellipse cx="297" cy="353.5" rx="7.5" ry="4.2" fill="#FF8B82" />
            </g>
          )}
        </g>
      </g>
    </svg>
  );
};

export const Stage12LetterDetective: React.FC<Stage12LetterDetectiveProps> = ({
  lesson,
  onBackHub,
  onOpenVoiceSettings,
}) => {
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, '');
  const lensClipId = `${uid}-lens-clip`;
  const curtainGradId = `${uid}-curtain-grad`;
  const rimGradId = `${uid}-rim-grad`;

  const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>(() =>
    getInitialSelectedGroupIds(lesson.targetLetters)
  );
  const [includeUppercase, setIncludeUppercase] = useState(false);
  const [deck, setDeck] = useState<DetectiveCard[]>(() =>
    buildDetectiveDeck(getInitialSelectedGroupIds(lesson.targetLetters), false)
  );
  const [cardIdx, setCardIdx] = useState(0);
  const [phase, setPhase] = useState<TurnPhase>('intro');
  const [isIntroSpeaking, setIsIntroSpeaking] = useState(false);
  const [introSpeechTs, setIntroSpeechTs] = useState<number>(() => performance.now());
  const [lensPaused, setLensPaused] = useState(false);
  const [lensSpeed, setLensSpeed] = useState<LensSpeed>('normal');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [completed, setCompleted] = useState(false);

  const currentCard = deck[cardIdx] ?? deck[0];

  const introPreviewLetters = useMemo(
    () => getActiveLowerLetters(selectedGroupIds),
    [selectedGroupIds]
  );

  const [lensPos, setLensPos] = useState<Point2D>(() => {
    const first = deck[0];
    return first ? getInspectionWaypoints(first.lower, first.isUpper)[0] : { x: 320, y: 220 };
  });

  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const patrolProgressRef = useRef<number>(0);

  const stopAnimationLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const clearTimers = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const triggerIntroGreeting = useCallback(() => {
    setIntroSpeechTs(performance.now());
    setIsIntroSpeaking(true);
    audioManager.speakVi(
      DETECTIVE_INTRO_SPEECH,
      undefined,
      () => {
        setIsIntroSpeaking(false);
      },
      'character'
    );
  }, []);

  // Speak Detective Intro Greeting on mount; clean up rAF, timers & speech on unmount
  useEffect(() => {
    const introTimer = window.setTimeout(() => {
      triggerIntroGreeting();
    }, 240);

    return () => {
      window.clearTimeout(introTimer);
      stopAnimationLoop();
      clearTimers();
      setIsIntroSpeaking(false);
      audioManager.stopSpeaking();
    };
  }, [clearTimers, stopAnimationLoop, triggerIntroGreeting]);

  // Reset patrol position when card changes or enters scanning
  useEffect(() => {
    if (!currentCard || phase !== 'scanning') return;
    patrolProgressRef.current = 0;
    const pts = getInspectionWaypoints(currentCard.lower, currentCard.isUpper);
    setLensPos(pts[0]);
  }, [currentCard?.id, phase]);

  // Automatic smooth magnifying-glass patrol (requestAnimationFrame)
  useEffect(() => {
    if (!currentCard || phase !== 'scanning' || lensPaused || completed || settingsOpen) {
      stopAnimationLoop();
      return;
    }

    const waypoints = getInspectionWaypoints(currentCard.lower, currentCard.isUpper);
    const segmentDurationMs = lensSpeed === 'slow' ? 2200 : 1400;
    let lastTs: number | null = null;

    const tick = (ts: number) => {
      if (lastTs === null) {
        lastTs = ts;
      }
      const dt = Math.min(100, ts - lastTs);
      lastTs = ts;

      patrolProgressRef.current =
        (patrolProgressRef.current + dt / segmentDurationMs) % waypoints.length;

      const total = patrolProgressRef.current;
      const segIdx = Math.floor(total) % waypoints.length;
      const nextIdx = (segIdx + 1) % waypoints.length;
      const rawT = total - Math.floor(total);
      const easedT = 0.5 - 0.5 * Math.cos(Math.PI * rawT);

      const p0 = waypoints[segIdx];
      const p1 = waypoints[nextIdx];
      setLensPos({
        x: p0.x + (p1.x - p0.x) * easedT,
        y: p0.y + (p1.y - p0.y) * easedT,
      });

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return stopAnimationLoop;
  }, [completed, currentCard, lensPaused, lensSpeed, phase, settingsOpen, stopAnimationLoop]);

  const rebuildRound = useCallback(
    (nextGroupIds: string[], nextUppercase: boolean, keepIntro = false) => {
      stopAnimationLoop();
      clearTimers();
      setIsIntroSpeaking(false);
      audioManager.stopSpeaking();
      const nextDeck = buildDetectiveDeck(nextGroupIds, nextUppercase);
      setDeck(nextDeck);
      setCardIdx(0);
      setPhase(keepIntro ? 'intro' : 'scanning');
      setLensPaused(false);
      setCompleted(false);
      patrolProgressRef.current = 0;
      if (nextDeck[0]) {
        setLensPos(getInspectionWaypoints(nextDeck[0].lower, nextDeck[0].isUpper)[0]);
      }
    },
    [clearTimers, stopAnimationLoop]
  );

  const handleToggleGroup = (groupId: string) => {
    audioManager.playClick();
    const stayOnIntro = phase === 'intro';
    if (selectedGroupIds.includes(groupId)) {
      if (selectedGroupIds.length === 1) {
        return; // Luôn giữ tối thiểu 1 nhóm chữ
      }
      const next = selectedGroupIds.filter((id) => id !== groupId);
      setSelectedGroupIds(next);
      rebuildRound(next, includeUppercase, stayOnIntro);
      return;
    }
    const next = [...selectedGroupIds, groupId];
    setSelectedGroupIds(next);
    rebuildRound(next, includeUppercase, stayOnIntro);
  };

  const handleSelectLessonGroups = () => {
    audioManager.playClick();
    const matched = matchLessonGroupIds(lesson.targetLetters);
    setSelectedGroupIds(matched);
    rebuildRound(matched, includeUppercase, phase === 'intro');
  };

  const handleSelectAllGroups = () => {
    audioManager.playClick();
    const allIds = DETECTIVE_GROUPS.map((g) => g.id);
    setSelectedGroupIds(allIds);
    rebuildRound(allIds, includeUppercase, phase === 'intro');
  };

  const handleToggleUppercase = () => {
    audioManager.playClick();
    const next = !includeUppercase;
    setIncludeUppercase(next);
    rebuildRound(selectedGroupIds, next, phase === 'intro');
  };

  const handleAdvanceStep = useCallback(() => {
    if (settingsOpen || completed || !currentCard) return;

    audioManager.unlock();
    clearTimers();

    if (phase === 'intro') {
      setIsIntroSpeaking(false);
      audioManager.stopSpeaking();
      audioManager.playPop();
      setCardIdx(0);
      setPhase('scanning');
      setLensPaused(false);
      audioManager.speakVi(
        'Truy tìm chữ cái! Đố các bé biết chữ cái nào đang trốn sau tấm màn xanh?'
      );
      return;
    }

    if (phase === 'scanning') {
      stopAnimationLoop();
      setPhase('revealed');
      setLensPaused(false);
      audioManager.playCorrect();
      const praiseText = currentCard.isUpper
        ? `Chính xác! Đây là chữ ${currentCard.lower} in hoa!`
        : `Chính xác! Đây là chữ ${currentCard.lower}!`;
      audioManager.speakVi(praiseText, undefined, undefined, 'character');
      return;
    }

    // phase === 'revealed' -> Next card or complete
    audioManager.stopSpeaking();
    if (cardIdx + 1 >= deck.length) {
      setCompleted(true);
      audioManager.playCelebration();
      audioManager.speakVi(
        'Hoan hô! Các thám tử nhí đã truy tìm xuất sắc tất cả các chữ cái!',
        undefined,
        undefined,
        'character'
      );
      return;
    }

    audioManager.playPop();
    setCardIdx((prev) => prev + 1);
    setPhase('scanning');
    setLensPaused(false);
  }, [cardIdx, clearTimers, completed, currentCard, deck.length, phase, settingsOpen, stopAnimationLoop]);

  const handleStepBack = useCallback(() => {
    if (settingsOpen || completed || !currentCard || phase === 'intro') return;

    audioManager.unlock();
    clearTimers();
    audioManager.stopSpeaking();
    audioManager.playClick();

    if (phase === 'revealed') {
      patrolProgressRef.current = 0;
      setLensPos(getInspectionWaypoints(currentCard.lower, currentCard.isUpper)[0]);
      setPhase('scanning');
      setLensPaused(false);
      return;
    }

    if (cardIdx > 0) {
      setCardIdx((prev) => prev - 1);
      setPhase('scanning');
      setLensPaused(false);
      return;
    }

    // Back from Card 1 returns to the Detective Intro Title Screen and speaks greeting
    setPhase('intro');
    setLensPaused(false);
    triggerIntroGreeting();
  }, [cardIdx, clearTimers, completed, currentCard, phase, settingsOpen, triggerIntroGreeting]);

  // Presenter pen (PageDown/PageUp), Space/Enter, Arrow keys, P pause, Escape modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (settingsOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setSettingsOpen(false);
        }
        return;
      }

      if (completed) {
        if (e.key === ' ' || e.key === 'Enter' || e.key === 'PageDown') {
          e.preventDefault();
          audioManager.playClick();
          rebuildRound(selectedGroupIds, includeUppercase, false);
        }
        return;
      }

      if (
        e.key === ' ' ||
        e.key === 'Enter' ||
        e.key === 'PageDown' ||
        e.key === 'ArrowRight' ||
        e.key === 'ArrowDown'
      ) {
        e.preventDefault();
        handleAdvanceStep();
      } else if (
        e.key === 'PageUp' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowUp' ||
        e.key === 'Backspace'
      ) {
        e.preventDefault();
        handleStepBack();
      } else if (e.key.toLowerCase() === 'p') {
        e.preventDefault();
        if (phase === 'scanning') {
          audioManager.playClick();
          setLensPaused((prev) => !prev);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    completed,
    handleAdvanceStep,
    handleStepBack,
    includeUppercase,
    phase,
    rebuildRound,
    selectedGroupIds,
    settingsOpen,
  ]);

  const activeDetectivePortrait =
    phase === 'revealed' ? detectiveRevealedImg : detectiveScanningImg;

  // Kích thước chữ cái sau tấm màn xanh tăng +30% (chữ thường 245 -> 320, chữ hoa -> 305)
  const hiddenFontSize = currentCard?.isUpper ? 305 : 320;
  const hiddenBaselineY = currentCard?.isUpper ? 364 : 338;
  const revealedFontSize = currentCard?.isUpper ? 310 : 335;
  const revealedBaselineY = currentCard?.isUpper ? 366 : 342;

  return (
    <div className="safe-pad relative h-full w-full overflow-hidden bg-gradient-to-br from-sky-200 via-blue-100 to-emerald-100 p-2 sm:p-3 select-none">
      <ConfettiOverlay active={completed} />

      {/* Minimal Floating Top-Corner Controls (never triggers stage click) */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-2 p-3 sm:p-5">
        <div
          className="pointer-events-auto flex items-center gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => {
              stopAnimationLoop();
              clearTimers();
              setIsIntroSpeaking(false);
              audioManager.stopSpeaking();
              audioManager.playClick();
              onBackHub();
            }}
            className="flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border-2 border-white/90 bg-white/85 px-3.5 py-1.5 font-heading text-xs sm:text-sm font-extrabold text-blue-950 shadow-md backdrop-blur-sm transition hover:bg-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Về sảnh</span>
          </button>

          {phase !== 'intro' && (
            <div className="flex min-h-[44px] items-center rounded-full border-2 border-white/90 bg-white/85 px-3.5 py-1 font-heading text-xs sm:text-sm font-extrabold text-sky-900 shadow-md backdrop-blur-sm">
              {Math.min(cardIdx + 1, deck.length)}/{deck.length}
            </div>
          )}
        </div>

        <div
          className="pointer-events-auto flex items-center gap-1.5 sm:gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          {phase === 'intro' && (
            <button
              type="button"
              onClick={() => {
                audioManager.unlock();
                audioManager.playClick();
                triggerIntroGreeting();
              }}
              aria-label="Nghe thám tử giới thiệu"
              className="flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border-2 border-white/90 bg-amber-400/95 px-3.5 py-1.5 font-heading text-xs sm:text-sm font-extrabold text-amber-950 shadow-md backdrop-blur-sm transition hover:bg-amber-300"
            >
              <Volume2 className="h-4 w-4" />
              <span className="hidden sm:inline">Nghe giới thiệu</span>
            </button>
          )}

          {phase === 'revealed' && currentCard && (
            <button
              type="button"
              onClick={() => {
                audioManager.playClick();
                audioManager.speakVi(
                  currentCard.isUpper
                    ? `Chữ ${currentCard.lower} in hoa`
                    : `Chữ ${currentCard.lower} in thường`
                );
              }}
              aria-label="Đọc lại chữ cái"
              className="flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border-2 border-white/90 bg-sky-500/95 px-3.5 py-1.5 font-heading text-xs sm:text-sm font-extrabold text-white shadow-md backdrop-blur-sm transition hover:bg-sky-500"
            >
              <Volume2 className="h-4 w-4" />
              <span className="hidden sm:inline">Đọc lại</span>
            </button>
          )}

          {phase === 'scanning' && (
            <button
              type="button"
              onClick={() => {
                audioManager.playClick();
                setLensPaused((prev) => !prev);
              }}
              aria-label={lensPaused ? 'Tiếp tục soi' : 'Tạm dừng kính'}
              className={`flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border-2 border-white/90 px-3.5 py-1.5 font-heading text-xs sm:text-sm font-extrabold shadow-md backdrop-blur-sm transition ${
                lensPaused
                  ? 'bg-emerald-500/95 text-white hover:bg-emerald-500'
                  : 'bg-white/85 text-amber-900 hover:bg-white'
              }`}
            >
              {lensPaused ? <Play className="h-4 w-4 fill-current" /> : <Pause className="h-4 w-4" />}
              <span className="hidden md:inline">
                {lensPaused ? 'Tiếp tục soi' : 'Tạm dừng kính'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              audioManager.playClick();
              setSettingsOpen(true);
            }}
            aria-label="Cài đặt cặp chữ cái"
            title="Cài đặt cặp chữ cái"
            className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-full border-2 border-white/90 bg-white/85 px-3 py-1.5 font-heading text-xs sm:text-sm font-extrabold text-slate-800 shadow-md backdrop-blur-sm transition hover:bg-white"
          >
            <Settings className="h-4 w-4 sm:h-5 sm:w-5" />
            <span className="hidden md:inline">Cài đặt chữ</span>
          </button>

          <button
            type="button"
            onClick={() => {
              audioManager.playClick();
              onOpenVoiceSettings();
            }}
            aria-label="Cài đặt giọng nói"
            title="Cài đặt giọng nói"
            className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full border-2 border-white/90 bg-pink-500/95 px-3 text-white shadow-md backdrop-blur-sm transition hover:bg-pink-500"
          >
            <Sliders className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>
        </div>
      </div>

      {/* =================================================================== */}
      {/* PHASE 1: ANIMATED TALKING DETECTIVE INTRO SCREEN (video 0:52-0:58)  */}
      {/* =================================================================== */}
      {phase === 'intro' ? (
        <main
          onClick={handleAdvanceStep}
          className="relative flex h-full w-full cursor-pointer flex-col justify-between overflow-hidden rounded-[28px] border-4 border-white bg-[#D2F0FF] shadow-xl sm:flex-row touch-manipulation"
        >
          {/* Full-screen Animated Talking Detective Scene (Desktop / TV / Tablet) */}
          <div className="pointer-events-none absolute inset-0 hidden sm:block">
            <TalkingIntroSceneSvg
              isSpeaking={isIntroSpeaking}
              speechStartTs={introSpeechTs}
              uid={uid}
            />
          </div>

          {/* Left ~56%: Playful Title + Bouncy Colorful 3D Letters + Start CTA */}
          <div className="relative z-10 flex w-full flex-1 flex-col items-center justify-center px-4 pt-16 pb-3 text-center sm:h-full sm:w-[57%] sm:flex-none sm:px-8 sm:pt-12 lg:px-12">
            {/* Sparkle Rays + "Trò chơi" */}
            <div className="relative inline-flex items-center gap-2">
              <svg
                viewBox="0 0 44 40"
                className="h-7 w-7 sm:h-10 sm:w-10 -mt-3 text-amber-400 drop-shadow-xs"
                aria-hidden="true"
              >
                <line x1="34" y1="32" x2="10" y2="24" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" />
                <line x1="36" y1="22" x2="16" y2="8" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" />
                <line x1="40" y1="14" x2="34" y2="3" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" />
              </svg>
              <span
                style={{
                  WebkitTextStroke: '6px #FFFFFF',
                  paintOrder: 'stroke fill',
                }}
                className="font-heading text-3xl sm:text-4xl md:text-5xl xl:text-6xl font-extrabold tracking-wide text-[#312E81] drop-shadow-[0_4px_0_rgba(30,58,138,0.18)]"
              >
                Trò chơi
              </span>
            </div>

            {/* Big Glossy Title: "Truy tìm chữ cái" */}
            <h1
              style={{
                WebkitTextStroke: '9px #FFFFFF',
                paintOrder: 'stroke fill',
              }}
              className="font-heading mt-1 sm:mt-2 text-4xl sm:text-5xl md:text-6xl xl:text-7xl 2xl:text-[5.25rem] font-extrabold leading-tight tracking-tight text-[#1D4ED8] drop-shadow-[0_6px_0_rgba(29,78,216,0.24)]"
            >
              Truy tìm chữ cái
            </h1>

            {/* Row of Bouncy 3D Candy Letters (from selected groups, like video 0:52) */}
            <div className="mt-4 sm:mt-7 flex max-w-xl flex-wrap items-center justify-center gap-x-4 gap-y-2 sm:gap-x-6 sm:gap-y-3">
              {introPreviewLetters.map((ch, idx) => {
                const st = INTRO_CANDY_STYLES[idx % INTRO_CANDY_STYLES.length];
                const sizeCls =
                  introPreviewLetters.length <= 6
                    ? 'text-6xl sm:text-7xl xl:text-8xl'
                    : 'text-5xl sm:text-6xl xl:text-7xl';
                return (
                  <span
                    key={ch}
                    style={{
                      color: st.color,
                      WebkitTextStroke: '8px #FFFFFF',
                      paintOrder: 'stroke fill',
                      filter: `drop-shadow(0 5px 0 ${st.shadow})`,
                      animationDelay: `${(idx % 5) * 0.22}s`,
                    }}
                    className={`font-letter inline-block font-extrabold leading-none animate-float-slow ${st.tilt} ${sizeCls}`}
                  >
                    {ch}
                  </span>
                );
              })}
            </div>

            {/* Playful Start Button */}
            <div className="mt-5 sm:mt-8 inline-flex items-center gap-2.5 rounded-full border-4 border-white bg-gradient-to-b from-emerald-400 to-emerald-600 px-7 py-2.5 sm:px-9 sm:py-3 font-heading text-lg sm:text-2xl font-extrabold text-white shadow-[0_6px_0_#047857] transition hover:scale-105 active:translate-y-0.5">
              <Play className="h-6 w-6 fill-current" />
              <span>Bắt đầu khám phá!</span>
            </div>
          </div>

          {/* Mobile Portrait Animated Talking Detective */}
          <div className="relative h-60 w-full shrink-0 sm:hidden">
            <TalkingIntroSceneSvg
              isSpeaking={isIntroSpeaking}
              speechStartTs={introSpeechTs}
              uid={uid}
              mobileCrop
            />
          </div>

          {/* Unobtrusive Presenter / Click Hint Pill */}
          <div className="pointer-events-none absolute bottom-3 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full bg-slate-900/45 px-3.5 py-1 text-[11px] sm:text-xs font-bold text-white/95 backdrop-blur-xs">
            Bấm chuột · Phím Space · Bút trình chiếu để bắt đầu
          </div>
        </main>
      ) : (
        /* =================================================================== */
        /* PHASE 2 & 3: FULL-SCREEN MAGNIFYING GLASS + CHIBI DETECTIVE SCENE   */
        /* =================================================================== */
        <main
          onClick={handleAdvanceStep}
          className="grid h-full w-full cursor-pointer grid-cols-1 grid-rows-[3fr_2fr] gap-2.5 sm:grid-cols-12 sm:grid-rows-1 sm:gap-3 touch-manipulation"
        >
          {/* Left Panel (~58%): Mystery Curtain & Auto-Moving Magnifying Glass (7 cols) */}
          <section
            className={`relative flex h-full min-h-0 items-center justify-center overflow-hidden rounded-[28px] border-4 border-white shadow-xl transition-colors duration-200 sm:col-span-7 ${
              phase === 'revealed'
                ? 'bg-white'
                : 'bg-gradient-to-br from-[#1D8BF8] via-[#0284C7] to-[#0369A1]'
            }`}
          >
            <svg
              viewBox="0 0 640 440"
              preserveAspectRatio="xMidYMid meet"
              className="h-full w-full select-none"
              role="img"
              aria-label={
                phase === 'revealed' && currentCard
                  ? `Chữ cái đã mở: ${currentCard.char}`
                  : 'Bảng kính lúp truy tìm chữ cái bí ẩn'
              }
            >
              <defs>
                <linearGradient id={curtainGradId} x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#1D8BF8" />
                  <stop offset="55%" stopColor="#0284C7" />
                  <stop offset="100%" stopColor="#0369A1" />
                </linearGradient>

                <linearGradient id={rimGradId} x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#FDE047" />
                  <stop offset="100%" stopColor="#F59E0B" />
                </linearGradient>

                <clipPath id={lensClipId}>
                  <circle cx={lensPos.x} cy={lensPos.y} r={68} />
                </clipPath>
              </defs>

              {phase === 'scanning' && currentCard && (
                <g>
                  {/* Clean Solid Royal-Blue Mystery Curtain */}
                  <rect x="0" y="0" width="640" height="440" fill={`url(#${curtainGradId})`} />

                  {/* Pure White Spotlight Inside Moving Magnifying Lens (+30% larger letter) */}
                  <g clipPath={`url(#${lensClipId})`}>
                    <rect x="0" y="0" width="640" height="440" fill="#FFFFFF" />
                    <text
                      x="320"
                      y={hiddenBaselineY}
                      textAnchor="middle"
                      fontSize={hiddenFontSize}
                      fontWeight="800"
                      fill={currentCard.color}
                      className="font-letter"
                    >
                      {currentCard.char}
                    </text>
                  </g>

                  {/* 3D Cartoon Magnifying Glass Frame & Handle */}
                  <g transform={`translate(${lensPos.x}, ${lensPos.y})`}>
                    <circle cx="4" cy="6" r="71" fill="none" stroke="rgba(15,23,42,0.28)" strokeWidth="12" />
                    <g transform="rotate(40)">
                      <rect
                        x="-11.5"
                        y="68"
                        width="23"
                        height="68"
                        rx="11.5"
                        fill="#F97316"
                        stroke="#9A3412"
                        strokeWidth="4.5"
                      />
                      <rect x="-4" y="76" width="6.5" height="48" rx="3.2" fill="#FDBA74" opacity="0.82" />
                    </g>
                    <circle cx="0" cy="0" r="69" fill="none" stroke={`url(#${rimGradId})`} strokeWidth="13.5" />
                    <circle cx="0" cy="0" r="63.5" fill="none" stroke="#FFFFFF" strokeWidth="4.5" />
                    <path
                      d="M -38 -35 A 52 52 0 0 1 22 -44"
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth="5.5"
                      strokeLinecap="round"
                      opacity="0.75"
                    />
                  </g>
                </g>
              )}

              {phase === 'revealed' && currentCard && (
                <g>
                  <rect x="0" y="0" width="640" height="440" fill="#FFFFFF" />
                  <text
                    x="320"
                    y={revealedBaselineY}
                    textAnchor="middle"
                    fontSize={revealedFontSize}
                    fontWeight="800"
                    fill={currentCard.color}
                    className="font-letter"
                  >
                    {currentCard.char}
                  </text>
                </g>
              )}
            </svg>

            {/* Unobtrusive Presenter / Click Hint Pill */}
            <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-slate-900/45 px-3.5 py-1 text-[11px] sm:text-xs font-bold text-white/95 backdrop-blur-xs">
              {phase === 'scanning'
                ? 'Bấm chuột · Phím Space · Bút trình chiếu để mở chữ'
                : 'Bấm tiếp để sang chữ mới'}
            </div>
          </section>

          {/* Right Panel (~42%): Storybook Chibi Detective Portrait (5 cols, matches 3:4 aspect) */}
          <section className="relative flex h-full min-h-0 items-center justify-center overflow-hidden rounded-[28px] border-4 border-white bg-[#99D98C] shadow-xl sm:col-span-5">
            <img
              src={activeDetectivePortrait}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover blur-md"
            />
            <img
              src={activeDetectivePortrait}
              alt={
                phase === 'revealed'
                  ? 'Thám tử Tí Hon chúc mừng tìm đúng chữ cái'
                  : 'Thám tử Tí Hon chỉ tay vào kính lúp bí ẩn'
              }
              className="pointer-events-none relative z-10 h-full w-full object-contain transition-transform duration-300"
            />
          </section>
        </main>
      )}

      {/* Hidden Settings Modal for Multi-Group Selection, Case & Speed */}
      {settingsOpen && (
        <div
          onClick={() => setSettingsOpen(false)}
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex w-full max-w-xl flex-col gap-4 rounded-[32px] border-4 border-sky-400 bg-white p-5 sm:p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
                  <Settings className="h-5 w-5" />
                </div>
                <h2 className="font-heading text-xl sm:text-2xl font-extrabold text-blue-950">
                  Cài Đặt Truy Tìm Chữ Cái
                </h2>
              </div>

              <button
                type="button"
                onClick={() => {
                  audioManager.playClick();
                  setSettingsOpen(false);
                }}
                aria-label="Đóng cài đặt"
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Letter Groups Multi-Select */}
            <div className="rounded-2xl border-2 border-slate-200 bg-slate-50/80 p-3.5">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="font-heading text-sm font-extrabold text-slate-800">
                  Chọn các cặp / nhóm chữ đưa vào trò chơi:
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleSelectLessonGroups}
                    className="min-h-[36px] cursor-pointer rounded-xl border-2 border-blue-300 bg-blue-50 px-2.5 py-1 font-heading text-xs font-extrabold text-blue-800 hover:bg-blue-100"
                  >
                    Theo bài học
                  </button>
                  <button
                    type="button"
                    onClick={handleSelectAllGroups}
                    className="min-h-[36px] cursor-pointer rounded-xl border-2 border-emerald-300 bg-emerald-50 px-2.5 py-1 font-heading text-xs font-extrabold text-emerald-800 hover:bg-emerald-100"
                  >
                    Chọn hết
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {DETECTIVE_GROUPS.map((group) => {
                  const isActive = selectedGroupIds.includes(group.id);
                  return (
                    <button
                      key={group.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => handleToggleGroup(group.id)}
                      className={`font-letter flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border-2 px-3.5 py-1.5 text-sm font-extrabold transition ${
                        isActive
                          ? group.activeCls
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {isActive && <Check className="h-4 w-4 stroke-[3]" />}
                      <span>{group.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Case & Speed Options */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-2 rounded-2xl border-2 border-slate-200 bg-slate-50/80 p-3.5">
                <span className="font-heading text-sm font-extrabold text-slate-800">
                  Kiểu mặt chữ hiển thị
                </span>
                <button
                  type="button"
                  aria-pressed={includeUppercase}
                  onClick={handleToggleUppercase}
                  className={`min-h-[44px] cursor-pointer rounded-xl border-2 px-3 py-2 font-heading text-sm font-extrabold transition ${
                    includeUppercase
                      ? 'border-indigo-700 bg-indigo-600 text-white shadow-[0_3px_0_#312E81]'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {includeUppercase ? 'Đang bật: Thường + IN HOA' : 'Mặc định: Chỉ chữ in thường'}
                </button>
              </div>

              <div className="flex flex-col gap-2 rounded-2xl border-2 border-slate-200 bg-slate-50/80 p-3.5">
                <span className="font-heading text-sm font-extrabold text-slate-800">
                  Tốc độ kính lúp di chuyển
                </span>
                <button
                  type="button"
                  onClick={() => {
                    audioManager.playClick();
                    setLensSpeed((prev) => (prev === 'normal' ? 'slow' : 'normal'));
                  }}
                  className="flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-sky-500 bg-sky-50 px-3 py-2 font-heading text-sm font-extrabold text-sky-900 hover:bg-sky-100"
                >
                  <Gauge className="h-4 w-4" />
                  <span>{lensSpeed === 'normal' ? 'Tốc độ: Vừa' : 'Tốc độ: Chậm'}</span>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-xs font-bold text-slate-500">
                Tổng {deck.length} thẻ chữ trong lượt chơi hiện tại
              </span>

              <button
                type="button"
                onClick={() => {
                  audioManager.playClick();
                  setSettingsOpen(false);
                }}
                className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-2xl border-4 border-emerald-700 bg-emerald-500 px-6 py-2 font-heading text-base font-extrabold text-white shadow-[0_4px_0_#047857] hover:bg-emerald-400"
              >
                <Check className="h-5 w-5" />
                <span>Áp dụng &amp; Đóng</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* End-of-Deck Celebration Modal */}
      {completed && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
        >
          <div className="flex w-full max-w-md flex-col items-center rounded-[32px] border-4 border-amber-400 bg-white p-6 text-center shadow-2xl">
            <img
              src={detectiveRevealedImg}
              alt="Thám tử Tí Hon chúc mừng"
              className="h-36 w-36 rounded-2xl border-3 border-amber-300 object-cover object-top shadow-sm"
            />

            <h2 className="font-heading mt-3 text-2xl sm:text-3xl font-extrabold text-blue-950">
              Hoan Hô Cả Lớp!
            </h2>
            <p className="mt-1.5 text-sm sm:text-base font-bold text-slate-600">
              Các thám tử nhí đã truy tìm xuất sắc toàn bộ {deck.length} chữ cái bí mật!
            </p>

            <div className="mt-5 flex w-full flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  audioManager.playClick();
                  rebuildRound(selectedGroupIds, includeUppercase, false);
                }}
                className="flex min-h-[56px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl border-4 border-amber-600 bg-amber-400 px-4 py-2 font-heading text-base font-extrabold text-amber-950 shadow-[0_4px_0_#B45309] hover:bg-amber-300"
              >
                <RotateCcw className="h-5 w-5" />
                <span>Chơi lượt mới</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  stopAnimationLoop();
                  clearTimers();
                  setIsIntroSpeaking(false);
                  audioManager.stopSpeaking();
                  audioManager.playClick();
                  onBackHub();
                }}
                className="flex min-h-[56px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl border-4 border-emerald-700 bg-emerald-500 px-4 py-2 font-heading text-base font-extrabold text-white shadow-[0_4px_0_#047857] hover:bg-emerald-400"
              >
                <Check className="h-5 w-5" />
                <span>Về sảnh chính</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
