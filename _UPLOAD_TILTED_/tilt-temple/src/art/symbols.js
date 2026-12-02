// Tilt Temple: all symbol art as one SVG sprite (<symbol> per id, shared gradients).
const INK = "#071820";
const ART = `
<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true">
<defs>
  <linearGradient id="gGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4b8"/><stop offset=".45" stop-color="#f4c24a"/><stop offset="1" stop-color="#a8691a"/></linearGradient>
  <linearGradient id="gGoldD" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d99a2b"/><stop offset="1" stop-color="#7a4a10"/></linearGradient>
  <linearGradient id="gTeal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c8fff4"/><stop offset=".5" stop-color="#3fd6c3"/><stop offset="1" stop-color="#0f6c6a"/></linearGradient>
  <linearGradient id="gPurple" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0c4ff"/><stop offset=".45" stop-color="#b058ec"/><stop offset="1" stop-color="#4e1882"/></linearGradient>
  <linearGradient id="gPurpleT" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b058ec"/><stop offset="1" stop-color="#5a1f8e"/></linearGradient>
  <linearGradient id="gJade" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d6ffe2"/><stop offset=".45" stop-color="#4fd08a"/><stop offset="1" stop-color="#14663c"/></linearGradient>
  <linearGradient id="gOrange" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0c8"/><stop offset=".5" stop-color="#ffa64a"/><stop offset="1" stop-color="#b8481a"/></linearGradient>
  <linearGradient id="gPink" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe0e8"/><stop offset=".5" stop-color="#ff8fb0"/><stop offset="1" stop-color="#b83a68"/></linearGradient>
  <linearGradient id="gCoral" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb8a8"/><stop offset=".5" stop-color="#ff5348"/><stop offset="1" stop-color="#a0182a"/></linearGradient>
  <linearGradient id="gStar" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff2a0"/><stop offset=".5" stop-color="#ffc23a"/><stop offset="1" stop-color="#e0601c"/></linearGradient>
  <linearGradient id="gGlass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eaffff"/><stop offset=".45" stop-color="#5ee8ff"/><stop offset="1" stop-color="#1468b0"/></linearGradient>
  <radialGradient id="gPearl" cx=".38" cy=".34" r=".7"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#eaf0ff"/><stop offset="1" stop-color="#9fb0d8"/></radialGradient>
  <radialGradient id="gEye" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#9ffcff"/><stop offset="1" stop-color="#14b8d0"/></radialGradient>
  <radialGradient id="gVortex" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#e8fffb"/><stop offset=".35" stop-color="#46e6d2"/><stop offset="1" stop-color="#0a4f62"/></radialGradient>
  <radialGradient id="gHalo" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#7ffcf0" stop-opacity=".7"/><stop offset="1" stop-color="#7ffcf0" stop-opacity="0"/></radialGradient>
</defs>

<!-- 1 · Golden sea-king mask with a trident crown -->
<symbol id="s-mask" viewBox="0 0 100 100">
  <g stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
    <path d="M50 4 L57 18 L53.5 18 L53.5 30 L46.5 30 L46.5 18 L43 18 Z" fill="url(#gGold)"/>
    <path d="M27 11 L33 24 L30.5 24 L32 32 L26 33 L25.5 25 L22.5 25.5 Z" fill="url(#gGold)"/>
    <path d="M73 11 L77.5 25.5 L74.5 25 L74 33 L68 32 L69.5 24 L67 24 Z" fill="url(#gGold)"/>
    <path d="M30 70 Q34 82 41 78 Q45 90 50 85 Q55 90 59 78 Q66 82 70 70 Q66 96 50 97 Q34 96 30 70 Z" fill="url(#gTeal)"/>
    <path d="M22 32 Q50 22 78 32 Q83 54 73 68 Q63 82 50 85 Q37 82 27 68 Q17 54 22 32 Z" fill="url(#gGold)"/>
  </g>
  <path d="M64 30 Q78 34 76 52 Q72 70 56 80 Q70 62 64 30 Z" fill="#8a5412" opacity=".35"/>
  <path d="M28 38 Q30 31 44 29" fill="none" stroke="#fffbe0" stroke-width="3" stroke-linecap="round" opacity=".85"/>
  <path d="M30 42 Q40 36 47 43 M53 43 Q60 36 70 42" fill="none" stroke="${INK}" stroke-width="3.6" stroke-linecap="round"/>
  <path d="M32 49 Q40 43 47 50 Q40 55 32 49 Z M68 49 Q60 43 53 50 Q60 55 68 49 Z" fill="url(#gEye)" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
  <path d="M50 48 L45.5 62 Q50 65 54.5 62 Z" fill="url(#gGoldD)" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M40 70 Q50 76 60 70" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
  <circle cx="50" cy="36" r="4.2" fill="#ff5a6e" stroke="${INK}" stroke-width="2.2"/><circle cx="48.8" cy="34.8" r="1.2" fill="#fff"/>
</symbol>

<!-- 2 · Kraken idol -->
<symbol id="s-kraken" viewBox="0 0 100 100">
  <g fill="none" stroke-linecap="round">
    <g stroke="${INK}" stroke-width="13">
      <path d="M36 58 C24 66 14 62 17 52"/><path d="M43 64 C39 80 27 88 23 79"/><path d="M50 66 C50 82 57 92 65 85"/>
      <path d="M58 63 C65 79 78 82 80 72"/><path d="M64 57 C76 63 86 57 82 48"/>
    </g>
    <g stroke="url(#gPurpleT)" stroke-width="7.5">
      <path d="M36 58 C24 66 14 62 17 52"/><path d="M43 64 C39 80 27 88 23 79"/><path d="M50 66 C50 82 57 92 65 85"/>
      <path d="M58 63 C65 79 78 82 80 72"/><path d="M64 57 C76 63 86 57 82 48"/>
    </g>
  </g>
  <g fill="#ffc6e6"><circle cx="28" cy="63" r="1.6"/><circle cx="35" cy="80" r="1.6"/><circle cx="54" cy="83" r="1.6"/><circle cx="68" cy="76" r="1.6"/><circle cx="75" cy="60" r="1.6"/></g>
  <path d="M50 10 C74 10 80 30 78 44 C76 58 64 64 50 64 C36 64 24 58 22 44 C20 30 26 10 50 10 Z" fill="url(#gPurple)" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M64 16 C76 26 76 44 70 54 C74 40 72 26 64 16 Z" fill="#3a0d66" opacity=".35"/>
  <ellipse cx="36" cy="22" rx="7" ry="4" fill="#fff" opacity=".7" transform="rotate(-30 36 22)"/>
  <g fill="#d68cff" opacity=".7"><circle cx="58" cy="22" r="3"/><circle cx="66" cy="30" r="2.2"/><circle cx="30" cy="36" r="2.4"/></g>
  <g stroke="${INK}" stroke-width="2.6">
    <ellipse cx="39" cy="44" rx="8" ry="7.5" fill="#ffe24a"/><ellipse cx="61" cy="44" rx="8" ry="7.5" fill="#ffe24a"/>
  </g>
  <rect x="37.6" y="38" width="2.8" height="12" rx="1.4" fill="${INK}"/><rect x="59.6" y="38" width="2.8" height="12" rx="1.4" fill="${INK}"/>
  <path d="M30 37 L44 40 M70 37 L56 40" stroke="${INK}" stroke-width="3.4" stroke-linecap="round"/>
</symbol>

<!-- 3 · Jade seahorse -->
<symbol id="s-horse" viewBox="6 2 90 94">
  <path d="M66 30 L78 26 L74 34 L82 36 L74 42 L80 48 L72 50 L76 58 L68 58" fill="url(#gTeal)" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
  <path d="M58 10 C70 9 77 20 72 30 L67 37 C76 45 75 61 66 70 C60 76 57 81 59 87 C61 94 52 97 47 91 C42 84 48 77 53 80 C55 82 53 85 51 84 C54 77 46 70 47 60 C48 51 53 46 51 40 L39 40 C30 40 25 36 27 31 C29 27 36 29 43 27 L49 21 C50 14 53 10 58 10 Z"
    fill="url(#gJade)" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M57 4 L60 11 L64 5 L65 13 L70 9 L68 16" fill="url(#gJade)" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
  <path d="M60 44 C66 50 66 60 61 66 M56 50 L63 50 M55 56 L64 56 M56 62 L62 62" fill="none" stroke="#14663c" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M52 18 C55 14 60 13 63 15" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".85"/>
  <circle cx="59" cy="22" r="4.6" fill="#fff" stroke="${INK}" stroke-width="2.2"/><circle cx="60" cy="22.5" r="2.4" fill="${INK}"/><circle cx="58.6" cy="21" r=".9" fill="#fff"/>
  <path d="M32 33 Q36 31 40 33" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
</symbol>

<!-- 4 · Nautilus shell -->
<symbol id="s-shell" viewBox="0 0 100 100">
  <defs><clipPath id="cpNaut"><path d="M54 10 C78 10 92 30 90 54 C88 78 70 92 48 90 C30 88 16 76 14 60 C22 66 30 66 34 60 C24 52 22 36 34 24 C40 16 46 10 54 10 Z"/></clipPath></defs>
  <path d="M54 10 C78 10 92 30 90 54 C88 78 70 92 48 90 C30 88 16 76 14 60 C22 66 30 66 34 60 C24 52 22 36 34 24 C40 16 46 10 54 10 Z" fill="url(#gOrange)"/>
  <g clip-path="url(#cpNaut)" stroke="#b0461a" stroke-width="6" opacity=".55" fill="none">
    <path d="M52 52 L56 0"/><path d="M52 52 L92 14"/><path d="M52 52 L104 50"/><path d="M52 52 L90 98"/><path d="M52 52 L44 104"/>
  </g>
  <path d="M54 10 C78 10 92 30 90 54 C88 78 70 92 48 90 C30 88 16 76 14 60 C22 66 30 66 34 60 C24 52 22 36 34 24 C40 16 46 10 54 10 Z" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M14 60 C10 70 18 80 28 78 C24 72 26 66 34 60 Z" fill="#fff0d8" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
  <path d="M34 60 C26 48 32 32 46 30 C62 28 72 42 68 56 C64 68 50 70 44 62 C38 54 44 44 52 46 C58 48 58 56 53 57" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M60 16 C72 18 82 28 86 40" fill="none" stroke="#fff6d8" stroke-width="3" stroke-linecap="round" opacity=".85"/>
</symbol>

<!-- 5 · Clam with pearl -->
<symbol id="s-pearl" viewBox="0 0 100 100">
  <path d="M14 46 Q50 6 86 46 Q50 38 14 46 Z" fill="#c95a84" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M10 52 Q50 44 90 52 Q86 84 50 90 Q14 84 10 52 Z" fill="url(#gPink)" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M50 88 L50 56 M32 86 L38 56 M68 86 L62 56 M18 76 L26 54 M82 76 L74 54" stroke="#a8335f" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>
  <circle cx="50" cy="48" r="15" fill="url(#gPearl)" stroke="${INK}" stroke-width="3"/>
  <ellipse cx="44" cy="42" rx="5" ry="3.4" fill="#fff" transform="rotate(-30 44 42)"/>
  <path d="M16 56 Q30 52 40 53" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".7"/>
</symbol>

<!-- 6 · Red coral -->
<symbol id="s-coral" viewBox="0 0 100 100">
  <g fill="none" stroke-linecap="round" stroke-linejoin="round">
    <g stroke="${INK}" stroke-width="14">
      <path d="M50 92 L50 56 L34 36 L30 18 M34 36 L20 30 M50 56 L64 38 L62 20 M64 38 L78 30 L82 16 M50 70 L70 62 L82 52"/>
    </g>
    <g stroke="url(#gCoral)" stroke-width="8.5">
      <path d="M50 92 L50 56 L34 36 L30 18 M34 36 L20 30 M50 56 L64 38 L62 20 M64 38 L78 30 L82 16 M50 70 L70 62 L82 52"/>
    </g>
    <path d="M47 86 L47 58 L32 39 L28 21" stroke="#ffd6cc" stroke-width="2.4" opacity=".75"/>
  </g>
  <path d="M36 94 Q50 86 64 94 Z" fill="#d9b98a" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
  <g fill="#ffe6dc"><circle cx="30" cy="18" r="2"/><circle cx="62" cy="20" r="2"/><circle cx="82" cy="16" r="2"/><circle cx="20" cy="30" r="1.8"/><circle cx="82" cy="52" r="1.8"/></g>
</symbol>

<!-- 7 · Starfish -->
<symbol id="s-star" viewBox="0 0 100 100">
  <path d="M50 8 C55 8 57 28 62 34 C68 40 90 34 92 40 C94 46 74 56 72 63 C70 70 82 88 78 92 C74 96 58 80 50 80 C42 80 26 96 22 92 C18 88 30 70 28 63 C26 56 6 46 8 40 C10 34 32 40 38 34 C43 28 45 8 50 8 Z"
    fill="url(#gStar)" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
  <g fill="#c8501a" opacity=".7"><circle cx="50" cy="26" r="2.2"/><circle cx="50" cy="38" r="2.4"/><circle cx="72" cy="44" r="2.2"/><circle cx="62" cy="50" r="2.2"/><circle cx="66" cy="74" r="2.2"/><circle cx="58" cy="64" r="2.2"/><circle cx="34" cy="74" r="2.2"/><circle cx="42" cy="64" r="2.2"/><circle cx="28" cy="44" r="2.2"/><circle cx="38" cy="50" r="2.2"/></g>
  <circle cx="50" cy="54" r="5" fill="#ffe28a" stroke="${INK}" stroke-width="2.2"/>
  <path d="M46 14 C44 22 42 28 38 32" fill="none" stroke="#fffbe0" stroke-width="2.6" stroke-linecap="round" opacity=".85"/>
</symbol>

<!-- 8 · Sea-glass crystal -->
<symbol id="s-glass" viewBox="0 0 100 100">
  <path d="M50 8 L80 26 L80 66 L50 92 L20 66 L20 26 Z" fill="url(#gGlass)" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M50 8 L50 36 L80 26 M50 36 L20 26 M50 36 L64 62 L80 66 M64 62 L50 92 M50 36 L36 62 L20 66 M36 62 L50 92 M36 62 L64 62" fill="none" stroke="#0e4f86" stroke-width="2" stroke-linejoin="round" opacity=".75"/>
  <path d="M50 8 L20 26 L50 36 Z" fill="#fff" opacity=".55"/><path d="M36 62 L64 62 L50 92 Z" fill="#0b3f70" opacity=".35"/>
  <path d="M26 30 L26 58" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>
</symbol>

<!-- Scatter · Tidestone (bonus) -->
<symbol id="s-tide" viewBox="0 0 100 100">
  <circle cx="50" cy="50" r="48" fill="url(#gHalo)"/>
  <circle cx="50" cy="50" r="38" fill="url(#gGold)" stroke="${INK}" stroke-width="3"/>
  <g fill="url(#gGoldD)" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round">
    <path d="M50 4 L56 14 L44 14 Z"/><path d="M96 50 L86 56 L86 44 Z"/><path d="M50 96 L44 86 L56 86 Z"/><path d="M4 50 L14 44 L14 56 Z"/>
  </g>
  <circle cx="50" cy="50" r="27" fill="url(#gVortex)" stroke="${INK}" stroke-width="3"/>
  <g fill="none" stroke="#e8fffb" stroke-width="3" stroke-linecap="round" opacity=".9">
    <path d="M50 30 A20 20 0 0 1 70 50"/><path d="M50 70 A20 20 0 0 1 30 50"/>
    <path d="M50 38 A12 12 0 0 1 62 50"/><path d="M50 62 A12 12 0 0 1 38 50"/>
  </g>
  <path d="M70 50 L74 42 L64 44 Z M30 50 L26 58 L36 56 Z" fill="#e8fffb"/>
  <circle cx="50" cy="50" r="5" fill="#fff" stroke="${INK}" stroke-width="2"/>
  <path d="M24 34 Q30 22 42 18" fill="none" stroke="#fffbe0" stroke-width="3" stroke-linecap="round" opacity=".85"/>
</symbol>
</svg>`;
