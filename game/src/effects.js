// Juice: floating damage numbers, spark bursts, table shake. DOM only.
const fx = () => document.getElementById('fx');

export function popAt(el, text, colour = '#ff8f9e', holdMs = 1150) {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const pop = document.createElement('div');
  pop.className = 'pop';
  pop.textContent = text;
  pop.style.color = colour;
  pop.style.left = `${r.left + r.width / 2 - 20}px`;
  pop.style.top = `${r.top + 6}px`;
  fx().appendChild(pop);
  setTimeout(() => pop.remove(), holdMs);
  return pop;
}

export function burstAt(el, colour = '#ffc94d', count = 16) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  for (let i = 0; i < count; i++) {
    const spark = document.createElement('div');
    spark.className = 'spark';
    spark.style.background = colour;
    spark.style.left = `${r.left + r.width / 2}px`;
    spark.style.top = `${r.top + r.height / 2}px`;
    const angle = (i / count) * Math.PI * 2;
    const dist = 46 + Math.random() * 70;
    spark.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    spark.style.setProperty('--dy', `${Math.sin(angle) * dist - 30}px`);
    fx().appendChild(spark);
    setTimeout(() => spark.remove(), 850);
  }
}

export function shakeTable() {
  const table = document.getElementById('table');
  table.classList.remove('shake');
  void table.offsetWidth;
  table.classList.add('shake');
}

export function celebrate() {
  const colours = ['#ffc94d', '#7dffb0', '#aebfff', '#ff8f9e', '#e0aaff'];
  for (let i = 0; i < 5; i++) {
    setTimeout(() => {
      const el = document.getElementById('table');
      const r = el.getBoundingClientRect();
      const ghost = { getBoundingClientRect: () => ({ left: r.left + r.width * (0.15 + i * 0.18), top: r.top + 120, width: 10, height: 10 }) };
      burstAt(ghost, colours[i], 26);
    }, i * 160);
  }
}
