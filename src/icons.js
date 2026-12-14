// A 40-unit drawing grid keeps the outlines legible on small tool buttons.
const ink = '#242339'
const svg = (...layers) => `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 40 40" aria-hidden="true" focusable="false" stroke-linecap="round" stroke-linejoin="round">${layers.join('')}</svg>`
const shape = (fill, d) => `<path fill="${fill}" d="${d}"/>`
const edge = (d, stroke = ink, width = 1.85) => `<path fill="none" stroke="${stroke}" stroke-width="${width}" d="${d}"/>`
const solid = (fill, d) => shape(fill, d) + edge(d)
const dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`

const blades = 'M9 34C9 29 6 24 2.5 19Q8 18 13 24Q12 15 7 8C13 9 18 16 19 20Q20 10 25 4Q27 14 24 23Q29 15 36 14Q30 21 29 27Q33 24 37.5 25Q32 29 31 34Q22 37 9 34Z'
const crown = 'M6 25C1 22 2 14 8 12C8 7 13 6 15 7C18 1 28 3 29 10C34 10 37 14 35 18C40 23 33 30 27 27Q23 31 17 28Q9 31 6 25Z'
const shrub = 'M7 32C2 31 1 24 5 21Q3 15 10 14C11 8 18 7 21 11C27 7 33 11 32 17Q39 18 36 25C39 32 30 36 24 34Q19 37 14 34Q8 35 7 32Z'
const boulder = 'M4 28L6 17L13 10L24 8L32 13L36 25L31 31L15 34L6 32Z'
const drop = 'M20 2.8C18 9 7 17 7 25C7 32 13 37 20 37C28 37 33 31 33 25C33 17 23 10 20 2.8Z'
const road = 'M8 35C13 26 30 26 24 21C20 18 7 18 11 12Q13 8 24 5L28 6C18 10 12 12 20 14C44 19 36 24 27 35Q17 37 8 35Z'
const glass = 'M10 15L29 15L27 31L12 31Z'
const rubber = 'M4 24L19 7Q21 5 24 6L35 11Q37 12 37 15L36 21L23 35L18 35L4 30Z'

export const icons = {
  grass: svg(
    shape('#86c354', blades),
    shape('#4e9163', 'M4 20Q11 24 15 31Q13 19 9 11Q17 19 18 32L20 35L10 34Q9 28 4 20M25 7Q25 18 22 31Q28 19 34 16Q29 22 28 30L35 26L31 34L20 35Z'),
    shape('#d2e975', 'M8 9Q16 12 18 22L17 26Q14 16 8 9M24 6Q19 15 19 29L21 32Q21 18 24 6M34 15Q26 18 24 27Q29 19 34 15'),
    edge(blades),
    edge('M15 34Q15 28 12 24M23 33Q25 28 28 25', '#335c4a', 1.5),
    edge('M28 15L31 9', '#e1bb6d', 1.6),
    solid('#ffe49a', 'M31 12C28 10 30 6 34 5Q36 10 31 12Z')
  ),

  flower: svg(
    edge('M18 35Q22 27 19 17', ink, 5),
    edge('M18 35Q22 27 19 17', '#7cb762', 2),
    solid('#99ce63', 'M18 33Q6 34 5 24Q15 23 18 33Z'),
    solid('#69ba73', 'M20 31Q23 22 34 23Q31 33 20 31Z'),
    edge('M8 26L13 29M25 28L30 25.5', '#d7ed89', 1.5),
    ...Array.from({ length: 8 }, (_, n) =>
      `<g transform="rotate(${n * 45 + 7} 20 15)"><ellipse cx="20" cy="8" rx="4.1" ry="6" fill="#fdf9e4" stroke="${ink}" stroke-width="1.45"/><path fill="#d6d6ed" d="M22 4Q23 8 18 11L21 13Q26 8 22 4"/></g>`
    ),
    dot(20, 15, 6.9, ink),
    dot(20, 15, 5.25, '#ec993e'),
    dot(19.4, 14, 4.35, '#ffda57'),
    edge('M17 14Q17.5 12 19 12', '#fff6b0', 1.8)
  ),

  bush: svg(
    shape('#64ad72', shrub),
    shape('#387967', 'M4 24Q7 31 13 27Q18 32 22 27Q31 30 30 23Q35 23 36 19Q38 24 36 26Q38 34 25 34Q20 37 14 34Q3 35 4 24'),
    shape('#b1d968', 'M6 21Q3 16 10 14C12 7 19 8 21 11Q29 7 32 15Q26 12 22 17Q18 14 15 19Q11 17 6 21M12 25Q14 19 20 21Q19 26 12 25M24 21Q25 16 30 18Q29 22 24 21'),
    edge(shrub),
    edge('M13 14Q14 11 17 12M8 25L10 27M23 31L26 30', '#daf192', 1.6),
    ...[[20,18], [24,22], [11,22], [30,26]].map(([x,y]) =>
      dot(x, y, 2.5, '#50404b') + dot(x, y, 1.72, '#fb7e70') + dot(x-.4, y-.5, .72, '#ffe7b9')
    )
  ),

  tree: svg(
    solid('#ca8b59', 'M17 28L23 28L24 36Q20 38 16 36Z'),
    edge('M19 32V35', '#ffcb77', 1.6),
    solid('#469378', 'M20 12Q13 22 4 29Q8 31 13 30L11 33Q18 34 22 31Q26 34 32 32L30 30L36 29Q27 22 20 12Z'),
    shape('#75bd86', 'M7 29L15 20L21 20Q17 25 7 29M15 31L21 24L25 26L21 27Q19 31 15 31'),
    solid('#69bd85', 'M20 6Q15 16 7 22L13 22L11 25Q16 25 21 22Q25 25 30 24L28 22L34 22Q25 15 20 6Z'),
    shape('#358771', 'M20 12Q24 19 31 21L26 21L28 23L21 21L16 23Z'),
    solid('#96d370', 'M20 2Q16 10 10 16L16 15L15 18Q20 17 22 14Q25 17 30 16Q24 11 20 2Z'),
    edge('M15.5 12L19 7M13 20L16 19M18 28L20 26', '#d5f3a0', 1.7)
  ),

  birch: svg(
    shape('#b3cf5e', crown),
    shape('#669953', 'M4 21Q8 25 12 21Q19 25 22 20Q31 22 30 16Q34 16 34 13L35 18C40 23 33 30 27 27Q23 31 17 28Q8 32 4 21'),
    shape('#f4df71', 'M5 18Q6 13 9 12Q10 6 15 7Q21 0 27 8Q21 7 20 12Q16 11 14 16Q9 14 5 18'),
    edge(crown),
    edge('M10 13L13 10M22 9L24 8M27 16L30 14', '#fff19d', 2.2),
    solid('#f1ce95', 'M15 36Q19 32 17 24L11 18L18 21L20 13L22 23L30 18L23 26Q22 33 25 36Q20 38 15 36Z'),
    edge('M18 27H20M22 31H20M18 34H19', '#875046', 1.45)
  ),

  rock: svg(
    shape('#aaa8c9', boulder),
    shape('#716f99', 'M24 20L31 13L36 25L31 31L15 34L10 31L24 29Z'),
    shape('#8887ae', 'M6 17L13 21L15 33L5 31Z'),
    shape('#dfd6e4', 'M6 17L13 10L24 8L32 13L23 21L13 22Z'),
    edge(boulder),
    edge('M16 24L21 23M8 23L8 26M26 21L29 18', '#ede3d9', 1.65),
    solid('#83b161', 'M5 17Q4 11 10 11Q12 5 18 8Q23 3 27 9Q34 10 30 15Q27 16 24 14Q20 18 17 16Q15 19 12 17Q9 23 5 17Z'),
    edge('M9 14L12 13M15 11L17 11M20 10L23 9', '#d4e87f', 2),
    solid('#bebcd3', 'M25 34L25 30L30 26L36 27L38 33L34 35Z'),
    shape('#f0e8e0', 'M28 30L31 27.5L35 28L33 30Z')
  ),

  path: svg(
    solid('#73ad65', 'M3 32Q4 24 15 21L7 18L3 10L9 13Q9 8 19 6L28 5L34 9L25 12L35 16L38 23L33 31L36 34L27 35Z'),
    shape('#c29663', road),
    shape('#f2cd8b', 'M9 35C14 26 31 26 25 20C21 17 8 17 12 12Q14 8 24 5L28 6C17 10 12 13 20 15C39 20 31 24 22 35Z'),
    edge(road),
    edge('M6 29L4 24M7 29L10 25M29 12L32 8M32 12L36 10M34 31L37 28', '#bce171', 2.2),
    edge('M16 31L19 30M24 27L26 26M19 16L21 16.5', '#fff0ad', 1.8)
  ),

  water: svg(
    shape('#62d6e6', drop),
    shape('#5295df', 'M20 3Q21 10 26 18C33 32 14 36 8 25Q9 37 20 37C28 37 33 31 33 25C33 17 23 10 20 3Z'),
    shape('#98eee4', 'M10 23C11 19 17 12 19 8C19 16 24 17 23 22Q22 26 16 27Q9 28 10 23Z'),
    edge(drop),
    edge('M12 23Q13 19 16 16', '#ffffef', 3.2),
    edge('M20 33Q24 33 27 30', '#b6f3fa', 1.6),
    dot(12.7, 27.5, 1.4, '#fff'),
    shape('#e5ffef', 'M31 3Q32 9 36 9Q32 10 31 15Q30 10 26 9Q30 8 31 3')
  ),

  light: svg(
    edge('M14 12C10 0 29 0 26 12', ink, 5.5),
    edge('M14 12C10 0 29 0 26 12', '#ecac5f', 2.1),
    shape('#ef9445', glass),
    shape('#ffc74f', 'M12 17L27 17L25 30L14 30Z'),
    shape('#fff5ac', 'M20 17Q20 22 25 23Q21 24 19 30Q18 24 14 24Q18 22 20 17Z'),
    edge(glass),
    solid('#cc774a', 'M7 16L13 10Q19 8 26 10L33 16Q21 18 7 16Z'),
    solid('#b46441', 'M11 30Q20 29 28 30L31 35Q20 38 8 35Z'),
    edge('M12 14L15 12L21 12M13 33L18 33', '#ffce76', 2.1),
    edge('M4 20L6 21M6 27L4 29M33 21L36 19M33 27L35 29', '#ffdb77', 2)
  ),

  eraser: svg(
    shape('#ed91a6', rubber),
    shape('#bf637e', 'M4 24L20 30L36 13L36 21L23 35L18 35L4 30Z'),
    shape('#fff0df', 'M4 24L11 16L27 22L27 30L22 35L18 35L4 30Z'),
    shape('#c7bed2', 'M4 24L20 30L27 22V30L22 35L18 35L4 30Z'),
    solid('#9ed9d4', 'M10 17L15 11L31 17L31 26L26 31L26 23Z'),
    shape('#4d96a4', 'M27 23L30 19L30 25L27 29Z'),
    edge('M5 24L20 30L36 13M20 30V35', ink, 1.55),
    edge(rubber),
    edge('M19 10L21 8L25 9M14 16L16 14M9 23L11 21', '#fff5ec', 1.8),
    edge('M4 35L9 35M32 34L34 32', '#ffb7aa', 2.2)
  )
}
