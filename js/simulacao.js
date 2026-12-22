// Simulação de Monte Carlo da abertura. É o símbolo do laboratório em movimento:
// sorteia pontos em um quadrado e estima π pela proporção dos que caem dentro do quarto de círculo.
(() => {
  'use strict';
  const tela = document.getElementById('simulacao');
  if (!tela || !tela.getContext) return;
  const TOTAL = 1200;
  const RECUO = 0.07; // o quadrado do sorteio fica um pouco para dentro da tela
  const COR = { fundo: '#161c44', disco: '#2b3fe0', dentro: '#ffffff', fora: '#ffc629' };
  const c = tela.getContext('2d');
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');
  const numero = (v, casas) => v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
  const leituraN = document.getElementById('sim-n'), leituraPi = document.getElementById('sim-pi');
  let n = 0, dentro = 0, quadro = 0, comecou = false;

  function limpar() {
    const lado = tela.width, m = RECUO * lado;
    c.fillStyle = COR.fundo;
    c.fillRect(0, 0, lado, lado);
    c.fillStyle = COR.disco;
    c.beginPath();
    c.arc(m, lado - m, lado - 2 * m, 0, 2 * Math.PI);
    c.fill();
  }

  function sortear() {
    const lado = tela.width, m = RECUO * lado, x = Math.random(), y = Math.random();
    const acertou = x * x + y * y < 1;
    n++;
    if (acertou) dentro++;
    c.fillStyle = acertou ? COR.dentro : COR.fora;
    c.beginPath();
    c.arc(m + x * (lado - 2 * m), lado - m - y * (lado - 2 * m), lado * 0.0078, 0, 2 * Math.PI);
    c.fill();
  }

  function mostrar() {
    leituraN.textContent = `n = ${numero(n, 0)}`;
    leituraPi.textContent = `π ≈ ${numero((4 * dentro) / n, 3)}`;
  }

  function passo() {
    // Começa devagar, para dar para ver cada ponto, e acelera.
    for (let lote = Math.min(TOTAL - n, Math.ceil(n / 40) + 1); lote > 0; lote--) sortear();
    mostrar();
    quadro = n < TOTAL ? requestAnimationFrame(passo) : 0;
  }

  function simular() {
    cancelAnimationFrame(quadro);
    n = dentro = 0;
    limpar();
    if (calmo.matches) {
      while (n < TOTAL) sortear();
      mostrar();
    } else {
      quadro = requestAnimationFrame(passo);
    }
  }

  // Só roda quando a tela aparece (no celular ela fica escondida).
  new IntersectionObserver(([entrada], observador) => {
    if (!entrada.isIntersecting || comecou) return;
    comecou = true;
    observador.disconnect();
    tela.width = tela.height = Math.round(tela.clientWidth * Math.min(window.devicePixelRatio || 1, 2));
    simular();
  }).observe(tela);

  document.getElementById('sim-de-novo').addEventListener('click', simular);
})();
