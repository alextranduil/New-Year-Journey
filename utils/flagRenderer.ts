// Zero-dependency crisp SVG vector flags (36x24) for all 34 countries/cultures.
// Solves Windows' lack of native regional-indicator flag emojis (where UA, DK, GR render as plain letters)
// and works identically in React DOM (<CountryFlag />) and HTML5 2D Canvas (3D Globe pins).

const FLAG_BODIES: Record<string, string> = {
  spain: `
    <rect width="36" height="24" fill="#AA151B"/>
    <rect y="6" width="36" height="12" fill="#F1BF00"/>
    <rect x="8.5" y="9" width="4" height="6" rx="1" fill="#AA151B" stroke="#8A6D00" stroke-width="0.6"/>
  `,
  scotland: `
    <rect width="36" height="24" fill="#005EB8"/>
    <path d="M0,0 L36,24 M36,0 L0,24" stroke="#FFFFFF" stroke-width="4.5"/>
  `,
  denmark: `
    <rect width="36" height="24" fill="#C60C30"/>
    <rect x="10.5" width="4" height="24" fill="#FFFFFF"/>
    <rect y="10" width="36" height="4" fill="#FFFFFF"/>
  `,
  germany_austria: `
    <rect width="36" height="8" fill="#111111"/>
    <rect y="8" width="36" height="8" fill="#DD0000"/>
    <rect y="16" width="36" height="8" fill="#FFCE00"/>
    <clipPath id="atHalf"><polygon points="36,0 36,24 14,24"/></clipPath>
    <g clip-path="url(#atHalf)">
      <rect width="36" height="8" fill="#ED2939"/>
      <rect y="8" width="36" height="8" fill="#FFFFFF"/>
      <rect y="16" width="36" height="8" fill="#ED2939"/>
    </g>
    <line x1="36" y1="0" x2="14" y2="24" stroke="#FFFFFF" stroke-opacity="0.75" stroke-width="0.8"/>
  `,
  italy: `
    <rect width="12" height="24" fill="#009246"/>
    <rect x="12" width="12" height="24" fill="#FFFFFF"/>
    <rect x="24" width="12" height="24" fill="#CE2B37"/>
  `,
  greece: `
    <rect width="36" height="24" fill="#0D5EAF"/>
    <rect y="2.67" width="36" height="2.67" fill="#FFFFFF"/>
    <rect y="8.0" width="36" height="2.67" fill="#FFFFFF"/>
    <rect y="13.33" width="36" height="2.67" fill="#FFFFFF"/>
    <rect y="18.67" width="36" height="2.67" fill="#FFFFFF"/>
    <rect width="14" height="13.33" fill="#0D5EAF"/>
    <rect x="5.6" width="2.8" height="13.33" fill="#FFFFFF"/>
    <rect y="5.3" width="14" height="2.8" fill="#FFFFFF"/>
  `,
  ukraine: `
    <rect width="36" height="12" fill="#0057B7"/>
    <rect y="12" width="36" height="12" fill="#FFD700"/>
  `,
  romania: `
    <rect width="12" height="24" fill="#002B7F"/>
    <rect x="12" width="12" height="24" fill="#FCD116"/>
    <rect x="24" width="12" height="24" fill="#CE1126"/>
  `,
  estonia: `
    <rect width="36" height="8" fill="#0072CE"/>
    <rect y="8" width="36" height="8" fill="#111111"/>
    <rect y="16" width="36" height="8" fill="#FFFFFF"/>
  `,
  netherlands: `
    <rect width="36" height="8" fill="#AE1C28"/>
    <rect y="8" width="36" height="8" fill="#FFFFFF"/>
    <rect y="16" width="36" height="8" fill="#21468B"/>
  `,
  japan: `
    <rect width="36" height="24" fill="#FFFFFF"/>
    <circle cx="18" cy="12" r="6.8" fill="#BC002D"/>
  `,
  philippines: `
    <rect width="36" height="12" fill="#0038A8"/>
    <rect y="12" width="36" height="12" fill="#CE1126"/>
    <polygon points="0,0 16,12 0,24" fill="#FFFFFF"/>
    <circle cx="6.2" cy="12" r="2.6" fill="#FCD116"/>
    <circle cx="2.5" cy="4.2" r="1" fill="#FCD116"/>
    <circle cx="2.5" cy="19.8" r="1" fill="#FCD116"/>
    <circle cx="12.5" cy="12" r="1" fill="#FCD116"/>
  `,
  brazil: `
    <rect width="36" height="24" fill="#009C3B"/>
    <polygon points="18,2.5 32.5,12 18,21.5 3.5,12" fill="#FFDF00"/>
    <circle cx="18" cy="12" r="5.2" fill="#002776"/>
    <path d="M13.2,11 Q18,9.5 22.9,12.8" fill="none" stroke="#FFFFFF" stroke-width="1.2"/>
  `,
  colombia: `
    <rect width="36" height="12" fill="#FCD116"/>
    <rect y="12" width="36" height="6" fill="#003893"/>
    <rect y="18" width="36" height="6" fill="#CE1126"/>
  `,
  ecuador: `
    <rect width="36" height="12" fill="#FFD100"/>
    <rect y="12" width="36" height="6" fill="#0033A0"/>
    <rect y="18" width="36" height="6" fill="#EF3340"/>
    <ellipse cx="18" cy="12" rx="3" ry="3.5" fill="#7C5329" stroke="#FFD100" stroke-width="0.7"/>
  `,
  mexico: `
    <rect width="12" height="24" fill="#006847"/>
    <rect x="12" width="12" height="24" fill="#FFFFFF"/>
    <rect x="24" width="12" height="24" fill="#CE1126"/>
    <circle cx="18" cy="12" r="2.7" fill="#7C4D25"/>
    <circle cx="18" cy="12" r="1.4" fill="#15803D"/>
  `,
  haiti: `
    <rect width="36" height="12" fill="#00209F"/>
    <rect y="12" width="36" height="12" fill="#D21034"/>
    <rect x="14" y="8.5" width="8" height="7" fill="#FFFFFF"/>
    <polygon points="18,10 20.5,14 15.5,14" fill="#15803D"/>
  `,
  united_states: `
    <rect width="36" height="24" fill="#FFFFFF"/>
    <rect y="0" width="36" height="2.4" fill="#B22234"/>
    <rect y="4.8" width="36" height="2.4" fill="#B22234"/>
    <rect y="9.6" width="36" height="2.4" fill="#B22234"/>
    <rect y="14.4" width="36" height="2.4" fill="#B22234"/>
    <rect y="19.2" width="36" height="2.4" fill="#B22234"/>
    <rect y="22.0" width="36" height="2.0" fill="#B22234"/>
    <rect width="16" height="12.5" fill="#3C3B6E"/>
    <g fill="#FFFFFF">
      <circle cx="3" cy="3" r="0.9"/><circle cx="7" cy="3" r="0.9"/><circle cx="11" cy="3" r="0.9"/><circle cx="14" cy="3" r="0.9"/>
      <circle cx="5" cy="6.2" r="0.9"/><circle cx="9" cy="6.2" r="0.9"/><circle cx="13" cy="6.2" r="0.9"/>
      <circle cx="3" cy="9.4" r="0.9"/><circle cx="7" cy="9.4" r="0.9"/><circle cx="11" cy="9.4" r="0.9"/><circle cx="14" cy="9.4" r="0.9"/>
    </g>
  `,
  south_africa: `
    <rect width="36" height="12" fill="#E03C31"/>
    <rect y="12" width="36" height="12" fill="#001489"/>
    <polygon points="0,0 16,12 0,24" fill="#000000"/>
    <path d="M0,0 L15,12 L0,24" fill="none" stroke="#FFB81C" stroke-width="3.2"/>
    <path d="M2,0 L16,12 L2,24 M15,12 L36,12" fill="none" stroke="#FFFFFF" stroke-width="6.6"/>
    <path d="M0,0 L15,12 L0,24 M14,12 L36,12" fill="none" stroke="#007749" stroke-width="4.4"/>
  `,
  australia: `
    <rect width="36" height="24" fill="#00008B"/>
    <rect width="16" height="10" fill="#012169"/>
    <path d="M0,0 L16,10 M16,0 L0,10" stroke="#FFFFFF" stroke-width="2.2"/>
    <path d="M0,0 L16,10 M16,0 L0,10" stroke="#C8102E" stroke-width="0.9"/>
    <path d="M8,0 V10 M0,5 H16" stroke="#FFFFFF" stroke-width="3.2"/>
    <path d="M8,0 V10 M0,5 H16" stroke="#C8102E" stroke-width="1.6"/>
    <g fill="#FFFFFF">
      <circle cx="8" cy="17.5" r="2.2"/>
      <circle cx="27" cy="5.5" r="1.2"/><circle cx="23" cy="11" r="1.2"/>
      <circle cx="31" cy="10" r="1.2"/><circle cx="27" cy="18.5" r="1.3"/><circle cx="29" cy="14" r="0.8"/>
    </g>
  `,
  china: `
    <rect width="36" height="24" fill="#DE2910"/>
    <polygon points="7,3.5 8.1,6.8 11.5,6.8 8.7,8.8 9.8,12 7,10 4.2,12 5.3,8.8 2.5,6.8 5.9,6.8" fill="#FFDE00"/>
    <g fill="#FFDE00">
      <circle cx="13.5" cy="3.5" r="1.1"/><circle cx="15.5" cy="6.2" r="1.1"/>
      <circle cx="15.5" cy="9.8" r="1.1"/><circle cx="13.5" cy="12.5" r="1.1"/>
    </g>
  `,
  south_korea: `
    <rect width="36" height="24" fill="#FFFFFF"/>
    <circle cx="18" cy="12" r="5.5" fill="#0047A0"/>
    <path d="M12.5,12 A5.5,5.5 0 0,1 23.5,12 A2.75,2.75 0 0,1 18,12 A2.75,2.75 0 0,0 12.5,12 Z" fill="#CD2E3A"/>
    <g stroke="#111111" stroke-width="1.1">
      <line x1="6" y1="7" x2="10" y2="3.5"/><line x1="7.4" y1="8.4" x2="11.4" y2="4.9"/>
      <line x1="26" y1="3.5" x2="30" y2="7"/><line x1="24.6" y1="4.9" x2="28.6" y2="8.4"/>
      <line x1="6" y1="17" x2="10" y2="20.5"/><line x1="7.4" y1="15.6" x2="11.4" y2="19.1"/>
      <line x1="26" y1="20.5" x2="30" y2="17"/><line x1="24.6" y1="19.1" x2="28.6" y2="15.6"/>
    </g>
  `,
  vietnam: `
    <rect width="36" height="24" fill="#DA251D"/>
    <polygon points="18,4.2 19.9,10 26,10 21,13.6 22.9,19.4 18,15.8 13.1,19.4 15,13.6 10,10 16.1,10" fill="#FFFF00"/>
  `,
  indonesia_bali: `
    <rect width="36" height="12" fill="#CE1126"/>
    <rect y="12" width="36" height="12" fill="#FFFFFF"/>
  `,
  iran: `
    <rect width="36" height="8" fill="#239F40"/>
    <rect y="8" width="36" height="8" fill="#FFFFFF"/>
    <rect y="16" width="36" height="8" fill="#DA0000"/>
    <circle cx="18" cy="12" r="2.6" fill="none" stroke="#DA0000" stroke-width="1.1"/>
    <line x1="18" y1="9.2" x2="18" y2="14.8" stroke="#DA0000" stroke-width="1.1"/>
  `,
  kazakhstan: `
    <rect width="36" height="24" fill="#00AFCA"/>
    <rect x="2" y="2" width="2.2" height="20" fill="#FEC50C" opacity="0.85"/>
    <circle cx="19" cy="11" r="4.2" fill="#FEC50C"/>
    <path d="M12.5,17 Q19,14.5 25.5,17 Q19,18.2 12.5,17 Z" fill="#FEC50C"/>
  `,
  uzbekistan: `
    <rect width="36" height="8" fill="#0099B5"/>
    <rect y="8" width="36" height="8" fill="#FFFFFF"/>
    <rect y="16" width="36" height="8" fill="#1EB53A"/>
    <rect y="7.5" width="36" height="1" fill="#CE1126"/>
    <rect y="15.5" width="36" height="1" fill="#CE1126"/>
    <circle cx="6.2" cy="4" r="2.3" fill="#FFFFFF"/>
    <circle cx="7.2" cy="4" r="1.9" fill="#0099B5"/>
    <g fill="#FFFFFF">
      <circle cx="11" cy="3" r="0.6"/><circle cx="13" cy="3" r="0.6"/><circle cx="15" cy="3" r="0.6"/>
      <circle cx="11" cy="5.2" r="0.6"/><circle cx="13" cy="5.2" r="0.6"/><circle cx="15" cy="5.2" r="0.6"/>
    </g>
  `,
  india: `
    <rect width="36" height="8" fill="#FF9933"/>
    <rect y="8" width="36" height="8" fill="#FFFFFF"/>
    <rect y="16" width="36" height="8" fill="#138808"/>
    <circle cx="18" cy="12" r="3" fill="none" stroke="#000080" stroke-width="1"/>
    <circle cx="18" cy="12" r="0.7" fill="#000080"/>
  `,
  thailand: `
    <rect width="36" height="4" fill="#A51931"/>
    <rect y="4" width="36" height="4" fill="#FFFFFF"/>
    <rect y="8" width="36" height="8" fill="#2D2A4A"/>
    <rect y="16" width="36" height="4" fill="#FFFFFF"/>
    <rect y="20" width="36" height="4" fill="#A51931"/>
  `,
  islamic_world: `
    <rect width="36" height="24" fill="#006C35"/>
    <circle cx="16.5" cy="12" r="6" fill="#FDE047"/>
    <circle cx="19" cy="12" r="5" fill="#006C35"/>
    <polygon points="24,8.5 24.8,10.8 27.2,10.8 25.2,12.2 26,14.5 24,13.1 22,14.5 22.8,12.2 20.8,10.8 23.2,10.8" fill="#FDE047"/>
  `,
  new_zealand: `
    <rect width="36" height="24" fill="#00247D"/>
    <rect width="16" height="10" fill="#012169"/>
    <path d="M0,0 L16,10 M16,0 L0,10" stroke="#FFFFFF" stroke-width="2.2"/>
    <path d="M0,0 L16,10 M16,0 L0,10" stroke="#CC142B" stroke-width="0.9"/>
    <path d="M8,0 V10 M0,5 H16" stroke="#FFFFFF" stroke-width="3.2"/>
    <path d="M8,0 V10 M0,5 H16" stroke="#CC142B" stroke-width="1.6"/>
    <g fill="#CC142B" stroke="#FFFFFF" stroke-width="0.6">
      <circle cx="26.5" cy="5.5" r="1.4"/><circle cx="22.5" cy="11" r="1.3"/>
      <circle cx="30.5" cy="10" r="1.3"/><circle cx="26.5" cy="18.2" r="1.6"/>
    </g>
  `,
  ethiopia: `
    <rect width="36" height="8" fill="#078930"/>
    <rect y="8" width="36" height="8" fill="#FCDD09"/>
    <rect y="16" width="36" height="8" fill="#DA121A"/>
    <circle cx="18" cy="12" r="4.6" fill="#0F47AF"/>
    <polygon points="18,8.5 19,11.2 21.8,11.2 19.5,12.8 20.4,15.5 18,13.8 15.6,15.5 16.5,12.8 14.2,11.2 17,11.2" fill="#FCDD09"/>
  `,
  egypt_coptic: `
    <rect width="36" height="8" fill="#CE1126"/>
    <rect y="8" width="36" height="8" fill="#FFFFFF"/>
    <rect y="16" width="36" height="8" fill="#111111"/>
    <polygon points="18,9 20.5,13 18,15 15.5,13" fill="#C09300"/>
  `,
  israel: `
    <rect width="36" height="24" fill="#FFFFFF"/>
    <rect y="2.5" width="36" height="3" fill="#0038B8"/>
    <rect y="18.5" width="36" height="3" fill="#0038B8"/>
    <polygon points="18,7.2 22.2,14.5 13.8,14.5" fill="none" stroke="#0038B8" stroke-width="1.2"/>
    <polygon points="18,16.8 22.2,9.5 13.8,9.5" fill="none" stroke="#0038B8" stroke-width="1.2"/>
  `,
};

const dataUrlCache = new Map<string, string>();
const imageCache = new Map<string, HTMLImageElement>();

export const getCountryFlagDataUrl = (countryId: string): string => {
  const cached = dataUrlCache.get(countryId);
  if (cached) return cached;

  const body =
    FLAG_BODIES[countryId] ||
    `<rect width="36" height="24" fill="#1e293b"/><circle cx="18" cy="12" r="6" fill="#f59e0b"/>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 24">${body}</svg>`;
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
  dataUrlCache.set(countryId, url);
  return url;
};

export const getCountryFlagImage = (countryId: string): HTMLImageElement | null => {
  if (typeof Image === 'undefined') return null;
  let img = imageCache.get(countryId);
  if (!img) {
    img = new Image();
    img.src = getCountryFlagDataUrl(countryId);
    imageCache.set(countryId, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
};
