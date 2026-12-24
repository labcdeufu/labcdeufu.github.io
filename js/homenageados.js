// Quem dá nome a cada computador do laboratório. O mapa (js/mapa.js) mostra na ficha e na lista.
//
// A chave é o número do computador, o mesmo de js/maquinas.js; P é o da mesa do professor.
// Se a numeração da sala mudar, os nomes acompanham o número: confira esta lista depois do inventário.
//   nome    a pessoa homenageada, como o computador é chamado
//   origem  país e época
//   feito   uma linha sobre o que a pessoa fez
window.LAB_HOMENAGEADOS = {
  // Bancada A
  1: { nome: 'Florence Nightingale', origem: 'Reino Unido, 1820–1910', feito: 'Enfermeira que usou gráficos para reformar a saúde pública.' },
  2: { nome: 'W. E. B. Du Bois', origem: 'EUA, 1868–1963', feito: 'Sociólogo; seus gráficos de 1900 sobre a população negra são um marco da visualização de dados.' },
  3: { nome: 'Elza Berquó', origem: 'Brasil, 1925–2026', feito: 'Bioestatística e demógrafa; fundou o Nepo, na Unicamp, e ajudou a fundar o Cebrap.' },
  4: { nome: 'P. C. Mahalanobis', origem: 'Índia, 1893–1972', feito: 'Criou a distância de Mahalanobis e fundou o Instituto Indiano de Estatística.' },
  5: { nome: 'Gladys West', origem: 'EUA, 1930–2026', feito: 'Matemática; seus modelos da forma da Terra estão na base do GPS.' },
  6: { nome: 'Thomas Bayes', origem: 'Reino Unido, c. 1701–1761', feito: 'Pastor e matemático; o teorema de Bayes leva o seu nome.' },
  7: { nome: 'Arianna Rosenbluth', origem: 'EUA, 1927–2020', feito: 'Programou a primeira simulação com o algoritmo de Metropolis, base do Monte Carlo moderno.' },
  // Bancada B
  8: { nome: 'Gertrude Cox', origem: 'EUA, 1900–1978', feito: 'Referência em planejamento de experimentos; fundou o departamento de Estatística Experimental da Universidade Estadual da Carolina do Norte.' },
  9: { nome: 'C. R. Rao', origem: 'Índia, 1920–2023', feito: 'Do limite de Cramér–Rao e do teorema de Rao–Blackwell.' },
  10: { nome: 'Ida B. Wells', origem: 'EUA, 1862–1931', feito: 'Jornalista que reuniu e publicou as estatísticas de linchamentos nos EUA.' },
  11: { nome: 'Bulhões Carvalho', origem: 'Brasil, 1866–1940', feito: 'Médico; organizou o censo de 1920 e fortaleceu a estatística no Brasil.' },
  12: { nome: 'Bin Yu', origem: 'China e EUA, contemporânea', feito: 'Pesquisadora de estatística e aprendizado de máquina.' },
  13: { nome: 'Ben Kiregyera', origem: 'Uganda, contemporâneo', feito: 'Primeiro diretor do Centro Africano de Estatística, da ONU.' },
  14: { nome: 'Klára Dán', origem: 'Hungria e EUA, 1911–1963', feito: 'Klára Dán von Neumann programou as primeiras simulações de Monte Carlo no computador ENIAC.' },
  // Bancada C
  15: { nome: 'Elizabeth Scott', origem: 'EUA, 1917–1988', feito: 'Levou a estatística à astronomia e mediu a desigualdade salarial entre professoras e professores.' },
  16: { nome: 'Hirotugu Akaike', origem: 'Japão, 1927–2009', feito: 'Criou o critério de informação de Akaike (AIC), usado para comparar modelos.' },
  17: { nome: 'Katherine Johnson', origem: 'EUA, 1918–2020', feito: 'Matemática da NASA; calculou trajetórias dos primeiros voos tripulados.' },
  18: { nome: 'Pimentel Gomes', origem: 'Brasil, 1921–2004', feito: 'Frederico Pimentel Gomes, referência da estatística experimental na agronomia, na Esalq.' },
  19: { nome: 'Pilar Iglesias', origem: 'Chile, 1960–2007', feito: 'Líder da estatística bayesiana na América Latina; dá nome a um prêmio internacional da área.' },
  20: { nome: 'Al-Kindi', origem: 'Iraque, século IX', feito: 'Usou a frequência das letras para decifrar mensagens, um dos usos mais antigos da estatística.' },
  21: { nome: 'Betty Allan', origem: 'Austrália, 1905–1952', feito: 'Primeira estatística da agência científica australiana.' },
  // Bancada D
  22: { nome: 'Dionne Price', origem: 'EUA, 1971–2024', feito: 'Bioestatística; primeira pessoa negra a presidir a American Statistical Association.' },
  23: { nome: 'John Tukey', origem: 'EUA, 1915–2000', feito: 'Pai da análise exploratória de dados; criou o boxplot.' },
  24: { nome: 'Atinuke Adebanji', origem: 'Nigéria e Gana, contemporânea', feito: 'Primeira professora titular de estatística de Gana.' },
  25: { nome: 'Pao-Lu Hsu', origem: 'China, 1910–1970', feito: 'Fundador da probabilidade e da estatística modernas na China.' },
  26: { nome: 'Kirstine Smith', origem: 'Dinamarca, 1878–1939', feito: 'Criou o planejamento ótimo de experimentos em sua tese de 1918.' },
  27: { nome: 'Ross Ihaka', origem: 'Nova Zelândia, contemporâneo', feito: 'Cocriador do R, a linguagem da estatística; de ascendência maori.' },
  28: { nome: 'Stanislaw Ulam', origem: 'Polônia e EUA, 1909–1984', feito: 'Matemático que inventou o método de Monte Carlo.' },
  // Mesa do professor
  P: { nome: 'David Blackwell', origem: 'EUA, 1919–2010', feito: 'Do teorema de Rao–Blackwell; primeiro negro na Academia Nacional de Ciências dos EUA e professor célebre.' },
};
