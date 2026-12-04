// Two offline light exposures on identical geometry allow continuous relighting.
const field = document.querySelector('.field');
const exhibit = document.querySelector('.exhibit');
const detail = document.getElementById('detail');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
function inspect(event) {
  if (reduced.matches) return;
  const box = field.getBoundingClientRect();
  const x = Math.max(0, Math.min(1, (event.clientX-box.left)/box.width));
  const y = Math.max(0, Math.min(1, (event.clientY-box.top)/box.height));
  exhibit.style.setProperty('--light', x.toFixed(3));
  exhibit.style.setProperty('--u', x*100+'%');
  exhibit.style.setProperty('--v', y*100+'%');
}
field.addEventListener('pointermove', inspect);
field.addEventListener('pointerdown', inspect);
field.addEventListener('pointerleave', () => {
  exhibit.style.removeProperty('--light');
  exhibit.style.removeProperty('--u');
  exhibit.style.removeProperty('--v');
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') detail.checked = false;
});
