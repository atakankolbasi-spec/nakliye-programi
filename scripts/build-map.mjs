import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { feature } from 'topojson-client';
import { geoMercator, geoPath } from 'd3-geo';
const world = JSON.parse(await readFile(new URL('../node_modules/world-atlas/countries-50m.json', import.meta.url), 'utf8'));
// Natural Earth geometry, redistributed by world-atlas. Static SVG, no external requests.
const projection = geoMercator().center([19.5,45.5]).scale(1060).translate([500,250]).clipExtent([[-2,-2],[1002,542]]);
const path = geoPath(projection);
const countries = feature(world,world.objects.countries).features;
const body = countries.map(f => `<path d="${path(f)}"/>`).join('');
await mkdir(new URL('../assets/',import.meta.url),{recursive:true});
await writeFile(new URL('../assets/europe.svg',import.meta.url),`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 540"><defs>
<filter id="rock" color-interpolation-filters="sRGB">
  <feTurbulence baseFrequency=".032 .065" numOctaves="5" type="fractalNoise" seed="14"/>
  <feDiffuseLighting surfaceScale="6" diffuseConstant=".46" lighting-color="#b3a89c">
    <feDistantLight azimuth="310" elevation="16"/>
  </feDiffuseLighting>
</filter>
<g id="land">${body}</g>
<mask id="relief"><use href="#land" fill="white"/></mask></defs>
<rect width="1000" height="540" fill="#0c0c0e"/>
<use href="#land" fill="#212022" stroke="#edb56e" stroke-opacity=".85" stroke-width="1.3"/>
<rect width="1000" height="540" mask="url(#relief)" filter="url(#rock)" opacity=".48"/></svg>`);
console.log('MAP BUILT');
