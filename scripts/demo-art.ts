/** Arte de demonstração 100% fictícia (SVG). Não usa nenhuma imagem real. */

/** Familiares INVENTADOS para a demonstração. */
export const PEOPLE = [
  { name: 'Cotinha Querino', nickname: 'Vó Cotinha', skin: '#E8B796', hair: '#E6E6E6', glasses: true },
  { name: 'Tonico Querino', nickname: 'Vô Tonico', skin: '#C98E6A', hair: '#BDBDBD', glasses: false, beard: true },
  { name: 'Josefina Querino', nickname: 'Tia Fifi', skin: '#D9A07A', hair: '#6B3B1F', glasses: false },
  { name: 'Roberto Querino', nickname: 'Tio Bigode', skin: '#A8714F', hair: '#2B1A10', glasses: false, mustache: true },
  { name: 'Luiza Querino', nickname: 'Dinda Lulu', skin: '#8D5A3B', hair: '#1A0F08', glasses: true },
  { name: 'Jardel Querino', nickname: 'Primo Jajá', skin: '#E2AE8A', hair: '#C2611F', glasses: false },
  { name: 'Cristiane Querino', nickname: 'Cris', skin: '#6E4530', hair: '#140B06', glasses: false },
  { name: 'Juliana Querino', nickname: 'Juju', skin: '#F0C3A2', hair: '#8A5A2B', glasses: false },
  { name: 'Alberto Querino', nickname: 'Beto', skin: '#B97E5A', hair: '#3A2414', glasses: false, beard: true },
  { name: 'Fernandinha Querino', nickname: 'Nanda', skin: '#D49A73', hair: '#4A2A15', glasses: true },
]

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/**
 * Caricatura FICTÍCIA desenhada em SVG, imitando a direção de arte das
 * caricaturas reais (fundo dourado com bokeh, gorro, veludo, avental com nome).
 * Nenhuma imagem real é usada.
 */
export function caricatureSvg(p: (typeof PEOPLE)[number]) {
  const bokeh = Array.from({ length: 14 }, (_, i) => {
    const x = (i * 83) % 600
    const y = (i * 47) % 420
    const r = 18 + ((i * 29) % 40)
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#b)" opacity="${0.35 + (i % 4) * 0.15}"/>`
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 600 600">
  <defs>
    <radialGradient id="bg" cx="50%" cy="40%" r="75%"><stop offset="0" stop-color="#7a4a1c"/><stop offset=".6" stop-color="#3a2210"/><stop offset="1" stop-color="#1b120c"/></radialGradient>
    <radialGradient id="b"><stop offset="0" stop-color="#ffd27a"/><stop offset=".5" stop-color="#ffb648" stop-opacity=".5"/><stop offset="1" stop-color="#ffb648" stop-opacity="0"/></radialGradient>
    <linearGradient id="v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d23a44"/><stop offset="1" stop-color="#8a1f28"/></linearGradient>
  </defs>
  <rect width="600" height="600" fill="url(#bg)"/>${bokeh}
  <g stroke="#fff" stroke-width="16" stroke-linejoin="round" fill="none">
    <path d="M150 600 Q150 430 300 410 Q450 430 450 600"/><circle cx="300" cy="270" r="118"/>
  </g>
  <path d="M150 600 Q150 430 300 410 Q450 430 450 600Z" fill="url(#v)"/>
  <path d="M220 600 L230 470 Q300 455 370 470 L380 600Z" fill="#fff4e2" stroke="#e8d3b5" stroke-width="4"/>
  <text x="300" y="540" text-anchor="middle" font-family="Brush Script MT, cursive" font-style="italic" font-weight="700" font-size="44" fill="#b52c36">${esc(p.nickname)}</text>
  <path d="M290 560 q10 -12 20 0 q-10 14 -20 0z" fill="#b52c36"/>
  <path d="M170 455 Q300 500 430 455 L430 480 Q300 525 170 480Z" fill="#fff"/>
  <circle cx="300" cy="270" r="118" fill="${p.skin}"/>
  <path d="M182 250 Q300 120 418 250 L418 200 Q300 110 182 200Z" fill="${p.hair}"/>
  <ellipse cx="258" cy="282" rx="12" ry="16" fill="#2a1a14"/><ellipse cx="342" cy="282" rx="12" ry="16" fill="#2a1a14"/>
  <circle cx="262" cy="276" r="4" fill="#fff"/><circle cx="346" cy="276" r="4" fill="#fff"/>
  ${p.glasses ? '<g fill="none" stroke="#2a1a14" stroke-width="7"><circle cx="258" cy="282" r="28"/><circle cx="342" cy="282" r="28"/><path d="M286 282h28"/></g>' : ''}
  <ellipse cx="232" cy="318" rx="18" ry="10" fill="#f28c9b" opacity=".55"/><ellipse cx="368" cy="318" rx="18" ry="10" fill="#f28c9b" opacity=".55"/>
  ${p.mustache ? `<path d="M262 330 Q300 312 338 330 Q318 322 300 328 Q282 322 262 330Z" fill="${p.hair}"/>` : ''}
  ${p.beard ? `<path d="M190 300 Q300 440 410 300 Q395 375 300 385 Q205 375 190 300Z" fill="${p.hair}"/>` : ''}
  <path d="M265 340 Q300 372 335 340" stroke="#2a1a14" stroke-width="8" fill="none" stroke-linecap="round"/>
  <path d="M170 200 Q240 60 400 90 Q480 110 470 230 Q430 190 410 205 L430 200 Q300 150 170 200Z" fill="url(#v)" stroke="#fff" stroke-width="10" stroke-linejoin="round"/>
  <rect x="160" y="178" width="280" height="50" rx="25" fill="#fff"/>
  <circle cx="470" cy="236" r="26" fill="#fff"/>
  <g stroke="#2a1a14" stroke-width="13" stroke-linecap="round"><path d="M110 120 L128 150"/><path d="M80 175 L112 185"/></g>
  <g stroke="#ffd24a" stroke-width="7" stroke-linecap="round"><path d="M110 120 L128 150"/><path d="M80 175 L112 185"/></g>
</svg>`
}
