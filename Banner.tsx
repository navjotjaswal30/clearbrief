import React from "react";
export default function Banner() {
  return (
    <svg className="art" viewBox="0 0 500 150" aria-hidden="true">
      <defs>
        <linearGradient id="sheet" x2=".9" y2="1">
          <stop stopColor="white" />
          <stop offset="1" stopColor="#e0edff" />
        </linearGradient>
        <linearGradient id="pen" x2="1" y2="0">
          <stop stopColor="#508bff" />
          <stop offset=".45" stopColor="#2b66e5" />
          <stop offset="1" stopColor="#133c9e" />
        </linearGradient>
        <linearGradient id="wave">
          <stop stopColor="#74a8ff" stopOpacity="0" />
          <stop offset=".5" stopColor="#74a8ff" stopOpacity=".42" />
          <stop offset="1" stopColor="#6d9fff" stopOpacity=".75" />
        </linearGradient>
        <filter id="shadow" x="-60%" y="-60%" width="240%" height="240%">
          <feDropShadow
            dx="2"
            dy="8"
            stdDeviation="7"
            floodColor="#124cc9"
            floodOpacity=".20"
          />
        </filter>
        <path
          id="star"
          d="M0 -15 Q2 -2 14 0 Q2 2 0 15 Q-2 2 -14 0 Q-2 -2 0 -15"
        />
      </defs>
      {Array.from({ length: 21 }, (_, i) => (
        <path
          key={i}
          fill="none"
          stroke="url(#wave)"
          strokeWidth=".78"
          d={
            "M0 " +
            (105 + i * 4) +
            " C150 " +
            (170 - i * 8) +
            " 228 " +
            (12 + i * 9) +
            " 350 " +
            (90 + i * 2) +
            " S490 " +
            (20 + i * 4) +
            " 540 " +
            (33 + i * 3)
          }
        />
      ))}
      <g filter="url(#shadow)" transform="translate(269 17) rotate(10 49 63)">
        <rect
          width="101"
          height="129"
          rx="10"
          fill="#9fbeff"
          transform="rotate(6 50 65)"
        />
        <rect
          x="-7"
          y="4"
          width="100"
          height="129"
          rx="9"
          fill="#bfd6ff"
          transform="rotate(-14 50 65)"
        />
        <rect
          width="102"
          height="130"
          rx="9"
          fill="url(#sheet)"
          stroke="#b5cfff"
        />
        {[45, 68, 58, 66, 42, 58].map((w, i) => (
          <rect
            key={i}
            x="16"
            y={21 + i * 15}
            width={w}
            height={i ? 4 : 6}
            rx="2"
            fill={i ? "#9abaf8" : "#467fea"}
          />
        ))}
      </g>
      <g transform="translate(397 27) rotate(39)" filter="url(#shadow)">
        <rect x="-8" y="0" width="16" height="92" rx="7" fill="url(#pen)" />
        <path fill="#f9fbff" d="M-8 12h16v4h-16zM-8 87h16L0 108z" />
        <path fill="#163f9d" d="M-3 100h6l-3 8Z" />
        <path stroke="#c9dcff" strokeWidth="2" d="M-4 22v47" />
      </g>
      <g fill="#3a77f4">
        <use href="#star" transform="translate(238 46)" />
        <use href="#star" transform="translate(414 94) scale(.7)" />
        <use href="#star" transform="translate(258 24) scale(.52)" />
        <use href="#star" transform="translate(210 86) scale(.45)" />
      </g>
    </svg>
  );
}
