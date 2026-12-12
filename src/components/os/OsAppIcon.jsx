import React, { useId } from 'react';
import './OsAppIcon.css';

function Compass({ uid }) {
  return (
    <>
      <defs>
        <radialGradient id={`${uid}-dial`} cx="25%" cy="0%" r="105%">
          <stop stopColor="#27a7fd" />
          <stop offset=".46" stopColor="#004990" />
          <stop offset=".76" stopColor="#00183b" />
          <stop offset="1" stopColor="#003b75" />
        </radialGradient>
        <linearGradient id={`${uid}-rim`} x2=".45" y2="1">
          <stop stopColor="#fff" />
          <stop offset=".6" stopColor="#2eb4fb" />
          <stop offset="1" stopColor="#1163aa" />
        </linearGradient>
      </defs>
      <circle cx="36" cy="36" r="27" fill={`url(#${uid}-dial)`} stroke={`url(#${uid}-rim)`} strokeWidth="1.8" />
      <circle cx="36" cy="36" r="24" fill="none" stroke="#b5e8ff" strokeWidth="2" opacity=".72"
        pathLength="60" strokeDasharray=".13 .87" />
      <path d="M36 11v5 M36 56v5 M11 36h5 M56 36h5" stroke="#9bd6ff" />
      <g transform="rotate(45 36 36)">
        <path d="M36 7 41 36H31Z" fill="#ff3a31" />
        <path d="M36 7V36H31Z" fill="#ffa597" />
        <path d="M36 65 41 36H31Z" fill="#fff" />
        <path d="M36 65V36H41Z" fill="#b8dbff" />
        <circle cx="36" cy="36" r="1.7" fill="#486484" stroke="white" />
      </g>
    </>
  );
}

function Folder({ uid }) {
  return (
    <>
      <defs>
        <linearGradient id={`${uid}-tab`} x2="0" y2="1">
          <stop stopColor="#ffefab" />
          <stop offset=".16" stopColor="#ffb31e" />
          <stop offset=".39" stopColor="#7a3400" />
        </linearGradient>
        <linearGradient id={`${uid}-gold`} x2=".48" y2="1">
          <stop stopColor="#fff2a6" />
          <stop offset=".18" stopColor="#f3aa30" />
          <stop offset=".55" stopColor="#9c5000" />
          <stop offset=".86" stopColor="#fda600" />
          <stop offset="1" stopColor="#ffe766" />
        </linearGradient>
      </defs>
      <path d="M10 50V19q0-4 4-4h11l5 5h25q4 0 4 4v27q0 6-5 6H15q-5 0-5-7Z"
        fill={`url(#${uid}-tab)`} stroke="#ffdb80" strokeWidth="1.5" />
      <rect x="15" y="24" width="42" height="12" rx="2" fill="#fff1cc" />
      <path d="M12 52l2-22q.4-4 4-4h40q4 0 3.6 4l-2 23q-.3 4-4.6 4H16q-4 0-4-5Z"
        fill={`url(#${uid}-gold)`} stroke="#ffcd4e" strokeWidth="1.5" />
      <path d="M14 32q0-6 4-6h40q4 0 3.6 4" fill="none" stroke="#fff5bf" strokeWidth="1.6" />
    </>
  );
}

function Prompt({ uid }) {
  return (
    <>
      <defs>
        <linearGradient id={`${uid}-screen`} x2=".32" y2="1">
          <stop stopColor="#138761" />
          <stop offset=".35" stopColor="#003b26" />
          <stop offset=".7" stopColor="#00130f" />
          <stop offset="1" stopColor="#001e13" />
        </linearGradient>
      </defs>
      <rect x="6" y="7" width="60" height="58" rx="9" fill={`url(#${uid}-screen)`} stroke="#1ac57d" strokeOpacity=".55" />
      <path d="M16 21 32 32 16 43 M38 47H56" stroke="#56ffb3" strokeWidth="4.2" strokeLinecap="round"
        strokeLinejoin="round" fill="none" className="os-app-icon__light" />
    </>
  );
}

function Gear({ uid }) {
  return (
    <>
      <defs>
        <linearGradient id={`${uid}-metal`} x2=".18" y2="1">
          <stop stopColor="#fff" />
          <stop offset=".38" stopColor="#d2e3f6" />
          <stop offset=".68" stopColor="#607387" />
          <stop offset="1" stopColor="#bccfdb" />
        </linearGradient>
      </defs>
      <path fill={`url(#${uid}-metal)`} stroke="#e4f5ff" strokeLinejoin="round" strokeWidth="1.25" fillRule="evenodd"
        d="M33 11h6l1 6 6 2 5-3 5 5-3 5 2 6 6 1v6l-6 1-2 6 3 5-5 5-5-3-6 2-1 6h-6l-1-6-6-2-5 3-5-5 3-5-2-6-6-1v-6l6-1 2-6-3-5 5-5 5 3 6-2ZM36 25a11 11 0 1 0 0 22 11 11 0 1 0 0-22Z" />
      <circle cx="36" cy="36" r="14" stroke="#fff" strokeWidth="1.6" fill="none" />
      <circle cx="36" cy="36" r="10" stroke="#526a83" strokeWidth="2" fill="#071829" />
    </>
  );
}

function Store({ uid }) {
  return (
    <>
      <defs>
        <radialGradient id={`${uid}-blue`} cx=".51" cy=".60" r=".65">
          <stop stopColor="#002d88" />
          <stop offset=".45" stopColor="#0064dc" />
          <stop offset=".78" stopColor="#00acff" />
          <stop offset="1" stopColor="#74faff" />
        </radialGradient>
      </defs>
      <path d="M16 22H56L59 57Q59 61 55 61H17Q13 61 13 57Z" stroke="#6eeaff" strokeWidth="1.6"
        strokeLinejoin="round" fill={`url(#${uid}-blue)`} className="os-app-icon__light" />
      <path d="M14 60Q36 48 58 60Z" fill="#72cfff" opacity=".48" />
      <path d="M25 30V20a11 11 0 0 1 22 0V30" fill="none" stroke="#003c97" strokeWidth="5" strokeLinecap="round" />
      <path d="M25 30V20a11 11 0 0 1 22 0V30" fill="none" stroke="#adf9ff" strokeWidth="2.8" strokeLinecap="round" />
    </>
  );
}

function Waveform() {
  return (
    <path d="M18 33v6 M27 27v18 M36 18v36 M45 27v18 M54 33v6" stroke="#00ffd5"
      strokeWidth="5.4" strokeLinecap="round" className="os-app-icon__light" />
  );
}

const symbols = { browser: Compass, filesystem: Folder, terminal: Prompt, settings: Gear, appstore: Store, assistant: Waveform };

export function OsAppIcon({ id, icon }) {
  const uid = useId();
  const Symbol = symbols[id];
  return (
    <span aria-hidden="true" className="os-app-icon" data-app={id}>
      {Symbol ? (
        <svg viewBox="0 0 72 72" focusable="false"><Symbol uid={uid} /></svg>
      ) : icon}
    </span>
  );
}
