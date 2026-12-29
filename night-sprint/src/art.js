const paths={
  film:'<path d="M3 9h18v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zm0 0L2 5l18-3 1 4zM7 4.5l3 3m3-4 3 3"/><path d="M10 12v6l5-3z" fill="currentColor" stroke="none"/>',
  camera:'<path d="M3 6h4l2-3h6l2 3h4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="4.3"/>',
  play:'<path d="M6 3.8 20 12 6 20z" fill="currentColor"/>',
  pause:'<path d="M8 5v14m8-14v14" stroke-width="4"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  expand:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  dry:'<circle cx="12" cy="12" r="4.3"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
  rain:'<path d="M6 15a4.5 4.5 0 0 1-.2-9A6.2 6.2 0 0 1 17.5 7a4 4 0 0 1 .5 8M9 13l-2 5m7-5-3 8m6-4-1.6 4"/>',
  drying:'<path d="M10 19a4 4 0 0 1-.5-8 5 5 0 0 1 9-.1 4.2 4.2 0 0 1 .4 8.1ZM4.5 13A5 5 0 0 1 13 7M8 2v1M3 4l1 1m-3 5h1m11-6 1-1"/>',
  coin:'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="7" stroke-width="1"/><path d="m13 7-5 6h4l-1 4 5-6h-4z" fill="currentColor" stroke-width=".8"/>',
  winner:'<path d="M6 3h12v5c0 4-2.5 7-6 7s-6-3-6-7zM6 5H2q0 7 6 7m10-7h4q0 7-6 7m-4 3v5m-5 1h10"/>',
  top2:'<path d="M3 20v-9h6V5h6v10h6v5zM9 11v9m6-5v5"/>',
  flag:'<path d="M4 22V3h16v13H4" stroke-width="2"/><path fill="currentColor" stroke="none" d="M4 3h5v4H4zm10 0h6v4h-6zM9 7h5v5H9zm-5 5h5v4H4zm10 0h6v4h-6z"/>',
  arrow:'<path d="M4 12h16m-7-7 7 7-7 7"/>',
  rotate:'<path d="M19 11c2 .7 3 1.6 3 3 0 2.4-4.4 4-10 4S2 16.4 2 14c0-1.8 2.5-3.4 6-3.8M6 7l3 3-3 3"/>',
  help:'<path d="M7.5 8a4.4 4.4 0 1 1 6.8 3.5Q12 13 12 15"/><circle cx="12" cy="19" r=".65" fill="currentColor"/>',
  mute:'<path d="M3 9h4l5-4v14l-5-4H3zm13 1 5 5m-5 0 5-5"/>',
  sound:'<path d="M3 9h4l5-4v14l-5-4H3zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  garage:'<path d="m2 20 1-3 9-9a5.8 5.8 0 0 1 7-6l-3.5 4 3 3L22 5a5.6 5.6 0 0 1-6 7l-9 9q-3 2-5-1Z"/>',
  replay:'<path d="M4 9a9 9 0 1 1 0 7M4 3v6h6"/><path fill="currentColor" d="m11 10 4 2.5-4 2.5Z"/>'
};
export const icon=k=>'<svg aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.85" viewBox="0 0 24 24">'+paths[k]+'</svg>';

export function helmet(i,paint,visor,trim="#fff") {
  const color=paint||['#ff5124','#28b7fe','#bd75ff'][i];
  const dark=paint?'#0e1726':['#92110a','#1240b5','#5714bd'][i];
  const stripes=[
    'M5 42 25 47 11 31 34 39 15 13 44 24 31 7 67 18 58 26 33 19 51 35 33 31 47 47 27 43 34 51Z',
    'M5 28 43 6 63 8 39 17 20 36 49 25 43 44 14 55 6 48 32 36 7 43Z',
    'M4 32 43 8 28 28 61 11 44 36 53 34 13 62 28 42 7 53 19 33 6 40Z'
  ];
  return `<svg class="helmet" viewBox="0 0 86 72" aria-hidden="true">
    <defs>
      <linearGradient id="shell${i}" x1=".28" x2=".6" y2="1"><stop stop-color="#fff"/><stop offset=".18" stop-color="${color}"/><stop offset=".66" stop-color="${color}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
      <linearGradient id="glass${i}" x1=".2" x2=".78" y2="1"><stop stop-color="#0b1019"/><stop offset=".35" stop-color="${visor||'#233554'}"/><stop offset=".5" stop-color="#060811"/><stop offset=".85" stop-color="#131a26"/><stop offset="1" stop-color="#35456c"/></linearGradient>
    </defs>
    <path d="M11 53Q-1 22 21 9 39-2 61 9 73 14 77 30L80 57 74 64 25 61Z" fill="#060911" stroke="#525762"/>
    <path d="M12 51Q2 21 24 10 47-2 66 15L74 25 67 38 79 48 79 56 70 60 41 55 24 57Z" fill="url(#shell${i})"/>
    <path d="${stripes[i]}" fill="#10131e"/>
    <path d="M16 21Q31 3 60 12L37 10Z M13 37 31 50 16 44Z M35 54 62 52 73 59Z" fill="${trim}" opacity=".94"/>
    <path d="M39 28Q55 22 74 24L79 41 57 43 41 36Z" fill="url(#glass${i})" stroke="#030509" stroke-width="2"/>
    <path d="m43 28 26-3-16 4 12 9-19-6Z" fill="#7fa7cd" opacity=".56"/>
    <path d="m45 21 18-3 9 4zM58 44l17-2 4 6-9 4ZM22 54l8-5 17 5 24 6-30-2Z" fill="#0b0d17"/>
    <path d="M60 45 76 43M57 47l9 5M14 48l19 8" fill="none" stroke="#fff" opacity=".68" stroke-width="1.4"/>
    <circle cx="40" cy="31" r="6.1" fill="#161925" stroke="#bcc1cf"/><circle cx="40" cy="31" r="2.8" fill="#5c677c"/>
    <path d="M35 41 64 53 46 50Z" fill="${trim}"/><path d="M19 58 77 63 66 66Z" fill="#06070e"/>
  </svg>`;
}
