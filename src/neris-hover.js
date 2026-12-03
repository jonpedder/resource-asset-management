export const NERIS_HOVER_LAYER_TITLE = 'NERIS candidate hover highlight';

export function clearNerisCandidateHover(layer) {
  layer?.removeAll();
}

export function drawNerisCandidateHover(layer, Graphic, candidate) {
  clearNerisCandidateHover(layer);
  if (!layer || !Graphic || !candidate?.geometry) return;

  const rings = [
    { size: 34, color: '#071824', width: 7 },
    { size: 31, color: '#f2a900', width: 4 },
    { size: 23, color: '#8bd3ff', width: 3 },
    { size: 16, color: '#ffffff', width: 2 }
  ];
  layer.addMany(rings.map(({ size, color, width }) => new Graphic({
    geometry: candidate.geometry,
    symbol: {
      type: 'simple-marker',
      style: 'circle',
      color: [0, 0, 0, 0],
      size,
      outline: { color, width }
    }
  })));
}

export function bindNerisCandidateHover(button, candidate, { layer, Graphic, hasKeyboardFocus } = {}) {
  const focused = hasKeyboardFocus || (() => button.matches(':focus'));
  const show = () => drawNerisCandidateHover(layer, Graphic, candidate);
  const leave = () => { if (!focused()) clearNerisCandidateHover(layer); };
  const clear = () => clearNerisCandidateHover(layer);

  button.addEventListener('mouseenter', show);
  button.addEventListener('focus', show);
  button.addEventListener('mouseleave', leave);
  button.addEventListener('blur', clear);
}
