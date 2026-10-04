/**
 * Where a country sits on the site's world map, for one picture only: the gold
 * pin that puts a visitor's own previewed company name over their country
 * (components/name-preview.tsx). It marks a country, never a city or a company
 * location, and it is drawn only for a preview the visitor typed themselves.
 *
 * One point on land inside each country - near its middle, or near where most
 * of its people live when the middle would be empty or open sea - as
 * [latitude, longitude]. A test holds every point on the map's own land (the
 * Natural Earth 1:110m shapes in public/brand/world-map.svg), or within 2.5° of
 * it for a small state that scale leaves out. A country missing here gets no
 * pin, only its name.
 */
export const COUNTRY_CENTERS:Readonly<Record<string,readonly [number,number]>>={
  // Europe
  AD:[42.55,1.58],AL:[41.15,20.17],AT:[47.59,14.14],BA:[44.17,17.79],BE:[50.64,4.67],BG:[42.73,25.49],
  BY:[53.71,27.95],CH:[46.82,8.23],CY:[35.05,33.2],CZ:[49.8,15.47],DE:[51.17,10.45],DK:[56.1,9.3],
  EE:[58.6,25.01],ES:[40.46,-3.75],FI:[63.5,26.5],FR:[46.6,2.45],GB:[53,-1.5],GI:[36.14,-5.35],
  GR:[39.3,22],HR:[45.2,15.6],HU:[47.16,19.5],IE:[53.41,-8.24],IS:[64.96,-18.7],IT:[42.6,12.6],
  LI:[47.17,9.55],LT:[55.17,23.88],LU:[49.82,6.13],LV:[56.88,24.6],MC:[43.74,7.42],MD:[47.41,28.37],
  ME:[42.71,19.37],MK:[41.61,21.75],MT:[35.94,14.38],NL:[52.13,5.29],NO:[61,9],PL:[51.92,19.15],
  PT:[39.6,-8.2],RO:[45.94,24.97],RS:[44.02,21.01],RU:[61.5,105.3],SE:[62,15],SI:[46.15,14.99],
  SK:[48.67,19.7],SM:[43.94,12.46],UA:[48.38,31.17],VA:[41.9,12.45],XK:[42.6,20.9],
  // Asia
  AE:[23.42,53.85],AF:[33.94,67.71],AM:[40.07,45.04],AZ:[40.14,47.58],BD:[23.68,90.36],BH:[26.07,50.56],
  BN:[4.54,114.73],BT:[27.51,90.43],CN:[35.86,104.2],GE:[42.32,43.36],HK:[22.32,114.17],ID:[-1,113.9],
  IL:[31.05,34.85],IN:[22,79],IQ:[33.22,43.68],IR:[32.43,53.69],JO:[30.59,36.24],JP:[36.2,138.25],
  KG:[41.2,74.77],KH:[12.57,104.99],KP:[40.34,127.51],KR:[36.5,127.8],KW:[29.31,47.48],KZ:[48.02,66.92],
  LA:[19.86,102.5],LB:[33.85,35.86],LK:[7.87,80.77],MM:[21.91,95.96],MN:[46.86,103.85],MO:[22.2,113.54],
  MY:[4.21,101.98],NP:[28.39,84.12],OM:[21.51,55.92],PH:[15.5,121],PK:[30.38,69.35],PS:[31.95,35.23],
  QA:[25.35,51.18],SA:[23.89,45.08],SG:[1.35,103.82],SY:[34.8,38.99],TH:[15.87,100.99],TJ:[38.86,71.28],
  TL:[-8.87,125.73],TM:[38.97,59.56],TR:[39,35.24],TW:[23.7,120.96],UZ:[41.38,64.59],VN:[14.06,108.28],
  YE:[15.55,48.52],
  // Africa
  AO:[-11.2,17.87],BF:[12.24,-1.56],BI:[-3.37,29.92],BJ:[9.31,2.32],BW:[-22.33,24.68],CD:[-4.04,21.76],
  CF:[6.61,20.94],CG:[-0.23,15.83],CI:[7.54,-5.55],CM:[7.37,12.35],DJ:[11.83,42.59],DZ:[28.03,1.66],
  EG:[26.82,30.8],EH:[24.22,-12.89],ER:[15.18,39.78],ET:[9.15,40.49],GA:[-0.8,11.61],GH:[7.95,-1.02],
  GM:[13.44,-15.31],GN:[9.95,-9.7],GQ:[1.65,10.27],GW:[11.8,-15.18],KE:[0.02,37.91],LR:[6.43,-9.43],
  LS:[-29.61,28.23],LY:[26.34,17.23],MA:[31.79,-7.09],MG:[-18.77,46.87],ML:[17.57,-4],MR:[21.01,-10.94],
  MW:[-13.25,34.3],MZ:[-18.67,35.53],NA:[-22.96,18.49],NE:[17.61,8.08],NG:[9.08,8.68],RW:[-1.94,29.87],
  SD:[12.86,30.22],SL:[8.46,-11.78],SN:[14.5,-14.45],SO:[5.15,46.2],SS:[6.88,31.31],SZ:[-26.52,31.47],
  TD:[15.45,18.73],TG:[8.62,0.82],TN:[33.89,9.54],TZ:[-6.37,34.89],UG:[1.37,32.29],ZA:[-30.56,22.94],
  ZM:[-13.13,27.85],ZW:[-19.02,29.15],
  // The Americas
  AR:[-38.42,-63.62],BO:[-16.29,-63.59],BR:[-14.24,-51.93],BS:[24.5,-77.9],BZ:[17.19,-88.5],CA:[56.13,-106.35],
  CL:[-35.68,-71.54],CO:[4.57,-74.3],CR:[9.75,-83.75],CU:[21.52,-77.78],DO:[18.74,-70.16],EC:[-1.83,-78.18],
  GF:[3.93,-53.13],GL:[71.71,-42.6],GT:[15.78,-90.23],GY:[4.86,-58.93],HN:[15.2,-86.24],HT:[18.97,-72.29],
  JM:[18.11,-77.3],MX:[23.63,-102.55],NI:[12.87,-85.21],PA:[8.54,-80.78],PE:[-9.19,-75.02],PR:[18.22,-66.59],
  PY:[-23.44,-58.44],SR:[3.92,-56.03],SV:[13.79,-88.9],TT:[10.69,-61.22],US:[39.83,-98.58],UY:[-32.52,-55.77],
  VE:[6.42,-66.59],
  // Oceania
  AU:[-25.27,133.78],FJ:[-17.71,178.07],NC:[-21.3,165.4],NZ:[-39,175.5],PG:[-6.31,143.96],SB:[-9.65,160.16],
  VU:[-15.38,166.96],
};

/** The site's world map: equirectangular, 1080 × 450, from 90°N to 60°S (scripts/generate-world-map.mjs). */
export const MAP_WIDTH=1080, MAP_HEIGHT=450;

/** A country's pin on that map, in per cent of its width and height; null when it has none. */
export function mapPoint(code:string|null|undefined):{x:number;y:number}|null {
  const center=code?COUNTRY_CENTERS[code.toUpperCase()]:undefined;
  if(!center)return null;
  const [latitude,longitude]=center;
  return {x:(longitude+180)*3/MAP_WIDTH*100,y:(90-latitude)*3/MAP_HEIGHT*100};
}
