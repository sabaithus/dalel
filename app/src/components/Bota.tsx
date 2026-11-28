"use client";

import { useEffect, useRef, useState } from "react";
import type { BotaMood } from "@/lib/engine/bota";

/** Временный векторный Бота — пока нет иллюстраций в /public/bota. Плоско, контур, без градиентов. */
function BotaSvg({ mood }: { mood: BotaMood }) {
  const ink = "#121417";
  const fur = "#E3A53B";
  const muzzle = "#F6DDB0";
  const eyes = {
    confident: (
      <>
        <path d="M138 60 q6 -5 12 0" stroke={ink} strokeWidth="5" fill="none" strokeLinecap="round" />
        <path d="M158 58 q6 -5 12 0" stroke={ink} strokeWidth="5" fill="none" strokeLinecap="round" />
        <path d="M160 86 q8 4 14 -2" stroke={ink} strokeWidth="4" fill="none" strokeLinecap="round" />
      </>
    ),
    puzzled: (
      <>
        <circle cx="144" cy="60" r="5" fill={ink} />
        <circle cx="164" cy="60" r="8" fill="#fff" stroke={ink} strokeWidth="4" />
        <circle cx="165" cy="61" r="3.5" fill={ink} />
        <path d="M155 46 l16 -6" stroke={ink} strokeWidth="5" strokeLinecap="round" />
        <path d="M160 88 h12" stroke={ink} strokeWidth="4" strokeLinecap="round" />
      </>
    ),
    thinking: (
      <>
        <circle cx="144" cy="60" r="7" fill="#fff" stroke={ink} strokeWidth="4" />
        <circle cx="141" cy="56" r="3" fill={ink} />
        <circle cx="164" cy="60" r="7" fill="#fff" stroke={ink} strokeWidth="4" />
        <circle cx="161" cy="56" r="3" fill={ink} />
        <path d="M162 87 q5 -3 10 0" stroke={ink} strokeWidth="4" fill="none" strokeLinecap="round" />
      </>
    ),
    aha: (
      <>
        <circle cx="144" cy="58" r="9" fill="#fff" stroke={ink} strokeWidth="4" />
        <circle cx="145" cy="59" r="4" fill={ink} />
        <circle cx="166" cy="58" r="9" fill="#fff" stroke={ink} strokeWidth="4" />
        <circle cx="167" cy="59" r="4" fill={ink} />
        <path d="M156 82 q10 14 20 0 z" fill={ink} />
      </>
    ),
  }[mood];
  const earTilt = mood === "aha" ? -18 : mood === "puzzled" ? 12 : 0;
  return (
    <svg viewBox="0 0 220 210" role="img" aria-label={`Бота — ${mood}`} className="h-full w-full">
      {[52, 78, 118, 144].map((x) => (
        <rect key={x} x={x} y="150" width="16" height="44" rx="6" fill={fur} stroke={ink} strokeWidth="5" />
      ))}
      <ellipse cx="96" cy="104" rx="30" ry="26" fill={fur} stroke={ink} strokeWidth="5" />
      <ellipse cx="100" cy="138" rx="66" ry="34" fill={fur} stroke={ink} strokeWidth="5" />
      <path d="M150 128 L146 84 L172 84 L170 128 Z" fill={fur} stroke={ink} strokeWidth="5" strokeLinejoin="round" />
      <g transform={`rotate(${earTilt} 140 40)`}>
        <ellipse cx="138" cy="38" rx="7" ry="12" fill={fur} stroke={ink} strokeWidth="5" />
      </g>
      <g transform={`rotate(${-earTilt} 176 40)`}>
        <ellipse cx="178" cy="38" rx="7" ry="12" fill={fur} stroke={ink} strokeWidth="5" />
      </g>
      <circle cx="156" cy="64" r="32" fill={fur} stroke={ink} strokeWidth="5" />
      <ellipse cx="166" cy="82" rx="20" ry="14" fill={muzzle} stroke={ink} strokeWidth="5" />
      {eyes}
      <path d="M36 128 q-12 6 -8 22" stroke={ink} strokeWidth="5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** Иллюстрация из /public/bota/<mood>.png, если она есть; иначе — векторная временная версия. */
export default function Bota({ mood, className = "" }: { mood: BotaMood; className?: string }) {
  const [missing, setMissing] = useState<Record<string, boolean>>({});
  const img = useRef<HTMLImageElement>(null);
  const anim = mood === "aha" ? "bota-aha" : "bota-react";
  // onError может сработать до гидрации — тогда проверяем состояние картинки после монтирования
  useEffect(() => {
    const el = img.current;
     
    if (el && el.complete && el.naturalWidth === 0) setMissing((m) => ({ ...m, [mood]: true }));
  }, [mood]);
  return (
    <div key={mood} className={`${anim} ${className}`}>
      {missing[mood] ? (
        <BotaSvg mood={mood} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- нужен onError-фолбэк на SVG
        <img
          ref={img}
          src={`/bota/${mood}.png`}
          alt={`Бота — ${mood}`}
          width={1024}
          height={1024}
          className="h-full w-full object-contain"
          onError={() => setMissing((m) => ({ ...m, [mood]: true }))}
        />
      )}
    </div>
  );
}
