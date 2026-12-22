import React, { useId } from 'react';

function CodeCards({ glass, rim }) {
  return (
    <g transform="translate(240 135) skewY(-9)">
      <rect x="-60" y="-76" width="196" height="125" rx="14" fill={glass} stroke={rim} />
      <g strokeLinecap="round" strokeWidth="5">
        <path d="M-37-54h34M9-54h78M-37-39h113M-22-24h126M-22-9h89M-22 6h111" stroke="currentColor" />
        <path d="M87-39h22M57-24h47M80-9h19M68 6h21" stroke="white" opacity=".65" />
      </g>
      <rect x="-130" y="-55" width="194" height="138" rx="14" fill="#061524" opacity=".6" />
      <rect x="-136" y="-60" width="194" height="138" rx="14" fill="#071d25" />
      <rect x="-136" y="-60" width="194" height="138" rx="14" fill={glass} stroke={rim} strokeWidth="1.5" />
      <path d="M-136-34H58" stroke="white" opacity=".25" />
      <path d="M-119-47h.1m11 0h.1m11 0h.1" stroke="white" strokeWidth="5" strokeLinecap="round" />
      <g fill="none" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M-67 2l-25 20 25 20M-11 2l25 20-25 20" stroke="white" />
        <path d="M-29-7l-20 58" stroke="currentColor" />
      </g>
    </g>
  );
}

function Aperture({ glass, rim }) {
  return (
    <g transform="translate(240 135)">
      <path d="M-160-52v-29h29m262 0h29v29m0 104v29h-29m-262 0h-29V52" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle r="113" fill="none" stroke="currentColor" opacity=".36" strokeDasharray="1 5" strokeWidth="6" />
      <circle r="99" fill="#0c1132" stroke={rim} strokeWidth="2" />
      <circle r="92" fill={glass} />
      {Array.from({ length: 6 }, (_, i) => (
        <path key={i} transform={`rotate(${i * 60})`} d="M0-89A89 89 0 0 1 77-44.5L17-29.44H-17Z" fill={rim} stroke="#080c27" strokeWidth="2" />
      ))}
      <circle r="29" fill="#050e24" />
      <circle r="25" fill={glass} />
      <circle r="14" fill="#060824" />
      <ellipse cy="-15" rx="9" ry="4" fill="white" opacity=".75" transform="rotate(-35)" />
      <circle cx="10" cy="10" r="3" fill="currentColor" />
    </g>
  );
}

function TestLayers({ glass, rim }) {
  return (
    <g transform="translate(240 85)" stroke={rim}>
      {[2, 1, 0].map(i => (
        <g key={i} transform={`translate(0 ${i * 44}) scale(${1 + i * .1})`}>
          <path d="M-100 0v11q0 4 8 8l76 37q16 8 32 0l76-37q8-4 8-8V0q0 4-8 8L16 45q-16 8-32 0L-92 8q-8-4-8-8Z" fill={glass} />
          <path d="M-92-8l76-37q16-8 32 0l76 37q16 8 0 16L16 45q-16 8-32 0L-92 8q-16-8 0-16Z" fill={i ? glass : rim} strokeWidth="1.5" />
        </g>
      ))}
      <path d="M-37 0l22 15 54-32" fill="none" stroke="#241642" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

function Benchmark({ glass, rim }) {
  return (
    <g transform="translate(240 135)">
      {[-40, -72, -58, -98, -130].map((height, i) => (
        <g key={i} transform={`translate(${(i - 2) * 52} 80)`} stroke={rim}>
          <rect x="-19" y={height} width="38" height={-height} rx="5" fill={glass} />
          <rect x="-19" y={height} width="38" height="7" rx="4" fill={rim} />
        </g>
      ))}
      <path d="M-130 27l78-51 52 13 107-75m-31-2 31 2-4 31" fill="none" stroke="white" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

const covers = {
  '/algorithm-memorizer': [CodeCards, '#59ffcd', '#079885'],
  '/projects/cameraFx': [Aperture, '#62daff', '#4759ff'],
  '/projects/qaLab': [TestLayers, '#ffa6e5', '#8651f3'],
  '/projects/lqftBenchmark': [Benchmark, '#ffc099', '#fa6359'],
};

export function ProjectArtwork({ project }) {
  const id = useId();
  const cover = Object.hasOwn(covers, project.liveUrl) && covers[project.liveUrl];
  if (!cover) {
    return <div aria-hidden="true" className="grid w-full h-full place-items-center px-6 text-center font-semibold text-gray-300">{project.title}</div>;
  }
  const [Illustration, light, shade] = cover;

  return (
    <svg aria-hidden="true" className="block w-full h-full" viewBox="0 0 480 270" preserveAspectRatio="xMidYMid slice" color={light}>
      <defs>
        <radialGradient id={`${id}-sky`} r="72%">
          <stop stopColor={shade} stopOpacity=".62" />
          <stop offset="1" stopColor={shade} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-rim`} x2="1" y2="1">
          <stop stopColor="white" />
          <stop offset=".53" stopColor={light} />
          <stop offset="1" stopColor={shade} />
        </linearGradient>
        <linearGradient id={`${id}-glass`} x2=".64" y2="1">
          <stop stopColor={light} stopOpacity=".65" />
          <stop offset=".55" stopColor={shade} stopOpacity=".32" />
          <stop offset="1" stopColor="#081024" stopOpacity=".86" />
        </linearGradient>
        <pattern id={`${id}-dots`} width="18" height="18" patternUnits="userSpaceOnUse">
          <circle cx="6" cy="9" r=".9" fill={light} opacity=".29" />
        </pattern>
      </defs>
      <rect width="480" height="270" fill="#070f1e" />
      <rect width="480" height="270" fill={`url(#${id}-sky)`} />
      <rect width="480" height="270" fill={`url(#${id}-dots)`} />
      <path d="M37 135h10m-5-5v10m391-5h10m-5-5v10" stroke={light} opacity=".8" />
      <Illustration glass={`url(#${id}-glass)`} rim={`url(#${id}-rim)`} />
    </svg>
  );
}
