const STORAGE_KEYS = {
  profile: 'pinkGamesProfile',
  stopHistory: 'pinkGamesStopHistory',
  termoState: 'pinkGamesTermoState'
};

const AVATAR_OPTIONS = ['💖', '🌸', '🩷', '✨', '💫', '🎀', '🐰', '🍓'];
const TYPING_WORDS = [
  'amora', 'brilho', 'rosa', 'celular', 'pirata', 'sonho', 'futuro', 'parque',
  'maravilha', 'caderno', 'jardim', 'luz', 'estrela', 'coelho', 'floresta', 'cafe',
  'musica', 'vitoria', 'amizade', 'cintura', 'safira', 'jogo', 'nuvem', 'passeio', 'mochila', 'banquinho'
];

const TERM_WORDS = Array.isArray(window.TERMO_WORDS) && window.TERMO_WORDS.length
  ? window.TERMO_WORDS
  : ['amora', 'bravo', 'canto', 'dente', 'gosto', 'jovem', 'lapis', 'muito', 'nuvem', 'piano', 'quase', 'rural', 'sabor', 'tigre', 'ultra', 'viver', 'zebra', 'amiga', 'beijo', 'cesta', 'deusa', 'festa'];

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz'.split('');
const DEFAULT_CATEGORIES = [
  'Nome próprio',
  'Cidade',
  'Animal',
  'Fruta',
  'Objeto',
  'Profissão',
  'Filme ou série',
  'Comida',
  'Marca',
  'País'
];

const profileModal = document.getElementById('profileModal');
const headerNick = document.getElementById('headerNick');
const headerAvatar = document.getElementById('headerAvatar');
const nickInput = document.getElementById('nickInput');
const avatarOptions = document.getElementById('avatarOptions');
const saveProfileBtn = document.getElementById('saveProfileBtn');
const profileBtn = document.getElementById('profileBtn');
const closeProfileModal = document.getElementById('closeProfileModal');
const openProfileFromHero = document.getElementById('openProfileFromHero');

const typingState = {
  isRunning: false,
  timer: 60,
  correct: 0,
  errors: 0,
  score: 0,
  currentWord: '',
  usedWords: [],
  intervalId: null,
  lastFinishedAt: null
};

const termoState = {
  dateKey: '',
  answer: '',
  guesses: [],
  evaluations: [],
  keyboard: {},
  completed: false,
  won: false,
  message: 'Digite sua tentativa.'
};

const stopState = {
  categories: [...DEFAULT_CATEGORIES],
  currentLetter: '',
  answers: {},
  roundScore: 0,
  score: 0,
  history: readStorage(STORAGE_KEYS.stopHistory, [])
};

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    // O navegador pode bloquear ou estar com espaço insuficiente no armazenamento.
  }
}

function readStorage(key, fallback) {
  try {
    const rawValue = localStorage.getItem(key);
    if (!rawValue) return fallback;

    const parsedValue = JSON.parse(rawValue);

    if (Array.isArray(fallback)) {
      return Array.isArray(parsedValue) ? parsedValue : fallback;
    }

    if (!parsedValue || typeof parsedValue !== 'object' || Array.isArray(parsedValue)) {
      return fallback;
    }

    if (key === STORAGE_KEYS.profile) {
      return typeof parsedValue.nick === 'string' && typeof parsedValue.avatar === 'string'
        ? parsedValue
        : fallback;
    }

    return parsedValue;
  } catch (error) {
    return fallback;
  }
}

function getProfile() {
  return readStorage(STORAGE_KEYS.profile, { nick: 'Jogador', avatar: '💖' });
}

function saveProfile() {
  const nick = nickInput.value.trim();
  const selectedAvatar = document.querySelector('.avatar-option.selected')?.dataset.avatar || '💖';

  if (!/^[A-Za-zÀ-ÿ0-9_\s-]{2,12}$/.test(nick)) {
    alert('Digite um nick válido com 2 a 12 caracteres.');
    return;
  }

  const profile = { nick, avatar: selectedAvatar };
  writeStorage(STORAGE_KEYS.profile, profile);
  renderProfile();
  profileModal.classList.add('hidden');
  profileModal.setAttribute('aria-hidden', 'true');
}

function renderProfile() {
  const profile = getProfile();
  headerNick.textContent = profile.nick;
  headerAvatar.textContent = profile.avatar;
}

function initializeAvatarOptions() {
  avatarOptions.innerHTML = '';
  const profile = getProfile();

  AVATAR_OPTIONS.forEach((avatar) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'avatar-option';
    button.dataset.avatar = avatar;
    button.textContent = avatar;
    button.setAttribute('aria-label', `Selecionar avatar ${avatar}`);

    if (profile.avatar === avatar) {
      button.classList.add('selected');
    }

    button.addEventListener('click', () => {
      document.querySelectorAll('.avatar-option').forEach((item) => item.classList.remove('selected'));
      button.classList.add('selected');
    });

    avatarOptions.appendChild(button);
  });
}

function openProfileModal() {
  const profile = getProfile();
  nickInput.value = profile.nick;
  initializeAvatarOptions();
  profileModal.classList.remove('hidden');
  profileModal.setAttribute('aria-hidden', 'false');
}

function closeProfile() {
  profileModal.classList.add('hidden');
  profileModal.setAttribute('aria-hidden', 'true');
}

profileBtn.addEventListener('click', openProfileModal);
openProfileFromHero.addEventListener('click', openProfileModal);
closeProfileModal.addEventListener('click', closeProfile);
profileModal.addEventListener('click', (event) => {
  if (event.target === profileModal) {
    closeProfile();
  }
});
saveProfileBtn.addEventListener('click', saveProfile);

const typingWord = document.getElementById('typingWord');
const typingInput = document.getElementById('typingInput');
const typingTimer = document.getElementById('typingTimer');
const typingCorrect = document.getElementById('typingCorrect');
const typingScore = document.getElementById('typingScore');
const typingErrors = document.getElementById('typingErrors');
const typingResult = document.getElementById('typingResult');
const startTypingBtn = document.getElementById('startTypingBtn');
const restartTypingBtn = document.getElementById('restartTypingBtn');

function getNextTypingWord() {
  if (typingState.usedWords.length >= TYPING_WORDS.length) {
    typingState.usedWords = [];
  }

  let candidate = TYPING_WORDS[Math.floor(Math.random() * TYPING_WORDS.length)];
  let loopGuard = 0;

  while (typingState.usedWords.includes(candidate) && loopGuard < 20) {
    candidate = TYPING_WORDS[Math.floor(Math.random() * TYPING_WORDS.length)];
    loopGuard += 1;
  }

  typingState.usedWords.push(candidate);
  return candidate;
}

function updateTypingStats() {
  typingTimer.textContent = String(typingState.timer);
  typingCorrect.textContent = String(typingState.correct);
  typingScore.textContent = String(typingState.score);
  typingErrors.textContent = String(typingState.errors);
}

function finishTypingGame() {
  if (typingState.intervalId) {
    clearInterval(typingState.intervalId);
    typingState.intervalId = null;
  }

  typingState.isRunning = false;
  const elapsedMinutes = (60 - typingState.timer) / 60 || 1 / 60;
  const wpm = Math.max(0, Math.round(typingState.correct / elapsedMinutes));

  typingResult.textContent = `Tempo encerrado! Você acertou ${typingState.correct} palavras, marcou ${typingState.score} pontos e ficou com ${wpm} WPM.`;
  typingWord.textContent = 'Fim da partida';
  typingInput.value = '';
  typingInput.disabled = true;
}

function startTypingGame() {
  typingState.isRunning = true;
  typingState.timer = 60;
  typingState.correct = 0;
  typingState.errors = 0;
  typingState.score = 0;
  typingState.usedWords = [];
  typingState.currentWord = getNextTypingWord();
  typingInput.disabled = false;
  typingInput.focus();
  typingInput.value = '';
  typingResult.textContent = 'Partida iniciada. Digite as palavras sem errar!';
  typingWord.textContent = typingState.currentWord;
  updateTypingStats();

  if (typingState.intervalId) {
    clearInterval(typingState.intervalId);
  }

  typingState.intervalId = setInterval(() => {
    typingState.timer -= 1;
    updateTypingStats();

    if (typingState.timer <= 0) {
      finishTypingGame();
    }
  }, 1000);
}

typingInput.addEventListener('input', () => {
  if (!typingState.isRunning) {
    return;
  }

  const currentValue = typingInput.value.trim().toLowerCase();

  if (currentValue.length === typingState.currentWord.length) {
    if (currentValue === typingState.currentWord) {
      typingState.correct += 1;
      typingState.score += 10;
      typingState.currentWord = getNextTypingWord();
      typingWord.textContent = typingState.currentWord;
      typingInput.value = '';
      typingResult.textContent = 'Boa! Palavra correta.';
    } else {
      typingState.errors += 1;
      typingState.currentWord = getNextTypingWord();
      typingWord.textContent = typingState.currentWord;
      typingInput.value = '';
      typingResult.textContent = 'Palavra descartada. A próxima já chegou!';
    }

    updateTypingStats();
  }
});

startTypingBtn.addEventListener('click', startTypingGame);
restartTypingBtn.addEventListener('click', startTypingGame);

const keyboardLayout = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const termoBoard = document.getElementById('termoBoard');
const termoKeyboard = document.getElementById('termoKeyboard');
const termoCurrentGuess = document.getElementById('termoCurrentGuess');
const termoMessage = document.getElementById('termoMessage');
const submitTermoBtn = document.getElementById('submitTermoBtn');
const clearTermoBtn = document.getElementById('clearTermoBtn');
const shareTermoBtn = document.getElementById('shareTermoBtn');
const termoGame = document.getElementById('termo-game');
const termoHiddenInput = document.createElement('input');

termoHiddenInput.type = 'text';
termoHiddenInput.className = 'termo-hidden-input';
termoHiddenInput.setAttribute('aria-label', 'Campo oculto para digitação do termo');
termoHiddenInput.autocomplete = 'off';
termoHiddenInput.autocapitalize = 'none';
termoHiddenInput.spellcheck = false;
termoGame.appendChild(termoHiddenInput);

function focusTermoInput() {
  if (termoGame.classList.contains('is-visible')) {
    setTimeout(() => {
      termoHiddenInput.focus();
      termoHiddenInput.setSelectionRange(termoHiddenInput.value.length, termoHiddenInput.value.length);
    }, 50);
  }
}

termoHiddenInput.addEventListener('input', () => {
  const sanitizedValue = termoHiddenInput.value.replace(/[^a-z]/gi, '').slice(0, 5).toLowerCase();
  currentGuess = sanitizedValue;
  termoHiddenInput.value = '';
  updateCurrentGuessDisplay();
});

termoHiddenInput.addEventListener('keydown', (event) => {
  // O teclado físico é processado apenas pelo listener global abaixo.
  if (event.key === 'Enter' || event.key === 'Backspace') {
    event.preventDefault();
  }
});

termoGame.addEventListener('click', () => {
  if (!termoState.completed) {
    focusTermoInput();
  }
});

function getRandomWord(excludeWord = '') {
  let candidate = TERM_WORDS[Math.floor(Math.random() * TERM_WORDS.length)];

  if (TERM_WORDS.length > 1) {
    while (candidate === excludeWord) {
      candidate = TERM_WORDS[Math.floor(Math.random() * TERM_WORDS.length)];
    }
  }

  return candidate;
}

function initializeTermoState() {
  const savedState = readStorage(STORAGE_KEYS.termoState, null);

  if (savedState && savedState.answer) {
    termoState.answer = savedState.answer;
    termoState.guesses = savedState.guesses || [];
    termoState.evaluations = savedState.evaluations || [];
    termoState.keyboard = savedState.keyboard || {};
    termoState.completed = Boolean(savedState.completed);
    termoState.won = Boolean(savedState.won);
    termoState.message = savedState.message || 'Digite sua tentativa.';
    return;
  }

  termoState.answer = getRandomWord();
  termoState.guesses = [];
  termoState.evaluations = [];
  termoState.keyboard = {};
  termoState.completed = false;
  termoState.won = false;
  termoState.message = 'Digite sua tentativa.';
}

function evaluateGuess(guess, answer) {
  const evaluation = Array(5).fill('absent');
  const remaining = answer.split('');

  // Marca primeiro as letras nas posições corretas.
  for (let index = 0; index < 5; index += 1) {
    if (guess[index] === answer[index]) {
      evaluation[index] = 'correct';
      remaining[index] = null;
    }
  }

  // Depois marca as letras presentes em posições diferentes.
  for (let index = 0; index < 5; index += 1) {
    if (evaluation[index] === 'correct') {
      continue;
    }

    const matchIndex = remaining.indexOf(guess[index]);
    if (matchIndex !== -1) {
      evaluation[index] = 'present';
      remaining[matchIndex] = null;
    }
  }

  return evaluation;
}

function updateKeyboardFromEvaluation(guess, evaluation) {
  const priority = { absent: 1, present: 2, correct: 3 };

  for (let index = 0; index < guess.length; index += 1) {
    const letter = guess[index];
    const state = evaluation[index];
    if (!termoState.keyboard[letter] || priority[state] > priority[termoState.keyboard[letter]]) {
      termoState.keyboard[letter] = state;
    }
  }
}

function renderKeyboard() {
  termoKeyboard.innerHTML = '';

  keyboardLayout.forEach((row) => {
    const keyRow = document.createElement('div');
    keyRow.className = 'keyboard-key-row';

    row.split('').forEach((letter) => {
      const key = document.createElement('button');
      key.type = 'button';
      key.className = 'key';
      key.textContent = letter;

      const letterState = termoState.keyboard[letter];
      if (letterState) {
        key.classList.add(letterState);
      }

      key.addEventListener('click', () => {
        if (termoState.completed) {
          return;
        }
        onLetterInput(letter);
      });

      keyRow.appendChild(key);
    });

    termoKeyboard.appendChild(keyRow);
  });
}

function renderBoard() {
  termoBoard.innerHTML = '';

  for (let rowIndex = 0; rowIndex < 6; rowIndex += 1) {
    const guess = termoState.guesses[rowIndex] || '';

    for (let colIndex = 0; colIndex < 5; colIndex += 1) {
      const cell = document.createElement('div');
      const cellLetter = guess[colIndex] || '';

      cell.className = 'termo-cell';
      if (cellLetter) {
        cell.classList.add('filled');
      }

      const evaluation = termoState.evaluations[rowIndex]?.[colIndex];
      if (evaluation) {
        cell.classList.add(evaluation);
      }

      cell.textContent = cellLetter;
      termoBoard.appendChild(cell);
    }
  }
}

let currentGuess = '';

function updateCurrentGuessDisplay() {
  termoCurrentGuess.textContent = currentGuess ? currentGuess.toUpperCase() : 'Digite sua tentativa';
}

function onLetterInput(letter) {
  if (termoState.completed) {
    return;
  }

  const nextLetter = letter.toLowerCase();
  if (currentGuess.length < 5 && /^[a-z]$/.test(nextLetter)) {
    currentGuess += nextLetter;
    termoHiddenInput.value = '';
    updateCurrentGuessDisplay();
  }
}

function clearGuess() {
  currentGuess = '';
  termoHiddenInput.value = '';
  updateCurrentGuessDisplay();
}

function startNewTermoRound() {
  const previousAnswer = termoState.answer;
  let nextAnswer = getRandomWord(previousAnswer);

  if (TERM_WORDS.length > 1) {
    while (nextAnswer === previousAnswer) {
      nextAnswer = getRandomWord(previousAnswer);
    }
  }

  termoState.answer = nextAnswer;
  termoState.guesses = [];
  termoState.evaluations = [];
  termoState.keyboard = {};
  termoState.completed = false;
  termoState.won = false;
  termoState.message = 'Digite sua tentativa.';
  currentGuess = '';
  termoHiddenInput.value = '';
  updateCurrentGuessDisplay();
  saveTermoState();
  renderBoard();
  renderKeyboard();
  renderStatus();
}

function submitGuess() {
  if (termoState.completed) {
    return;
  }

  if (currentGuess.length !== 5) {
    termoState.message = 'A palavra precisa ter 5 letras.';
    renderStatus();
    return;
  }

  const normalizedGuess = currentGuess.toLowerCase();
  if (!TERM_WORDS.includes(normalizedGuess)) {
    termoState.message = 'Essa palavra não está na lista de palavras válidas.';
    renderStatus();
    return;
  }

  termoState.guesses.push(normalizedGuess);
  termoState.evaluations.push(evaluateGuess(normalizedGuess, termoState.answer));
  updateKeyboardFromEvaluation(normalizedGuess, termoState.evaluations.at(-1));
  currentGuess = '';
  updateCurrentGuessDisplay();

  const isWin = normalizedGuess === termoState.answer;
  if (isWin) {
    termoState.completed = true;
    termoState.won = true;
    termoState.message = 'Você acertou a palavra!';
    saveTermoState();
    renderBoard();
    renderKeyboard();
    renderStatus();
    return;
  }

  if (termoState.guesses.length >= 6) {
    termoState.completed = true;
    termoState.message = `Fim de jogo! A palavra era ${termoState.answer.toUpperCase()}.`;
    saveTermoState();
    renderBoard();
    renderKeyboard();
    renderStatus();
    return;
  }

  termoState.message = 'Continue tentando!';
  saveTermoState();
  renderBoard();
  renderKeyboard();
  renderStatus();
}

function renderStatus() {
  termoMessage.textContent = termoState.message;
}

function saveTermoState() {
  writeStorage(STORAGE_KEYS.termoState, {
    dateKey: termoState.dateKey,
    answer: termoState.answer,
    guesses: termoState.guesses,
    evaluations: termoState.evaluations,
    keyboard: termoState.keyboard,
    completed: termoState.completed,
    won: termoState.won,
    message: termoState.message
  });
}

function handlePhysicalKeyboard(event) {
  if (event.ctrlKey || event.metaKey || event.altKey) {
    return;
  }

  const activeTag = document.activeElement?.tagName;
  const isInputFocused = ['INPUT', 'TEXTAREA'].includes(activeTag || '');
  const isInTermoGame = !!document.activeElement?.closest('#termo-game');

  if (isInputFocused && !isInTermoGame) {
    return;
  }

  if (termoState.completed) {
    return;
  }

  const key = event.key.toLowerCase();
  if (/^[a-z]$/.test(key)) {
    event.preventDefault();
    onLetterInput(key);
  } else if (key === 'backspace') {
    event.preventDefault();
    currentGuess = currentGuess.slice(0, -1);
    termoHiddenInput.value = '';
    updateCurrentGuessDisplay();
  } else if (key === 'enter') {
    event.preventDefault();
    submitGuess();
  }
}

document.addEventListener('keydown', handlePhysicalKeyboard);

clearTermoBtn.addEventListener('click', clearGuess);
submitTermoBtn.addEventListener('click', submitGuess);
const newTermoBtn = document.getElementById('newTermoBtn');
newTermoBtn.addEventListener('click', startNewTermoRound);

shareTermoBtn.addEventListener('click', async () => {
  const shareText = `Termo ${termoState.dateKey}: ${termoState.guesses.length}/6\n${termoState.guesses.map((guess, index) => guess.toUpperCase()).join('\n') || 'Sem resultados ainda'}`;

  try {
    if (navigator.share) {
      await navigator.share({ title: 'Termo', text: shareText });
      return;
    }

    await navigator.clipboard.writeText(shareText);
    termoState.message = 'Resultado copiado para a área de transferência.';
    renderStatus();
  } catch (error) {
    termoState.message = 'Não foi possível compartilhar neste navegador.';
    renderStatus();
  }
});

function renderWordle() {
  initializeTermoState();
  renderBoard();
  renderKeyboard();
  renderStatus();
  updateCurrentGuessDisplay();
}

renderWordle();

const categoryList = document.getElementById('categoryList');
const customCategoryInput = document.getElementById('customCategoryInput');
const addCategoryBtn = document.getElementById('addCategoryBtn');
const drawLetterBtn = document.getElementById('drawLetterBtn');
const drawnLetter = document.getElementById('drawnLetter');
const stopAnswers = document.getElementById('stopAnswers');
const submitStopBtn = document.getElementById('submitStopBtn');
const stopScore = document.getElementById('stopScore');
const stopSummary = document.getElementById('stopSummary');
const stopHistory = document.getElementById('stopHistory');
const newStopRoundBtn = document.getElementById('newStopRoundBtn');

function renderCategoryList() {
  categoryList.innerHTML = '';

  stopState.categories.forEach((category) => {
    const pill = document.createElement('div');
    pill.className = 'category-pill active';

    const label = document.createElement('span');
    label.textContent = category;

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.textContent = '×';
    removeBtn.setAttribute('aria-label', `Remover categoria ${category}`);
    removeBtn.addEventListener('click', () => removeCategory(category));

    pill.append(label, removeBtn);
    categoryList.appendChild(pill);
  });
}

function removeCategory(category) {
  const filtered = stopState.categories.filter((item) => item !== category);
  if (filtered.length === 0) {
    stopState.categories = [...DEFAULT_CATEGORIES];
  } else {
    stopState.categories = filtered;
  }
  renderCategoryList();
  renderStopAnswers();
}

function addCustomCategory() {
  const category = customCategoryInput.value.trim();
  if (!category) {
    alert('Digite uma categoria antes de adicionar.');
    return;
  }

  if (stopState.categories.includes(category)) {
    alert('Essa categoria já existe.');
    return;
  }

  stopState.categories.push(category);
  customCategoryInput.value = '';
  renderCategoryList();
  renderStopAnswers();
}

function renderStopAnswers() {
  stopAnswers.innerHTML = '';
  stopState.answers = {};

  stopState.categories.forEach((category) => {
    stopState.answers[category] = '';

    const item = document.createElement('div');
    item.className = 'stop-answer';

    const label = document.createElement('label');
    label.htmlFor = `stop-${category}`;
    label.textContent = category;

    const input = document.createElement('input');
    input.id = `stop-${category}`;
    input.type = 'text';
    input.placeholder = `Resposta para ${category}`;
    input.maxLength = 30;
    input.addEventListener('input', (event) => {
      stopState.answers[category] = event.target.value.trim();
    });

    item.append(label, input);
    stopAnswers.appendChild(item);
  });
}

function drawStopLetter() {
  const letter = ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  stopState.currentLetter = letter;
  drawnLetter.textContent = letter.toUpperCase();
  stopSummary.textContent = `Letra sorteada: ${letter.toUpperCase()}. Preencha as categorias.`;
}

function calculateStopScore() {
  const entries = Object.entries(stopState.answers);
  const values = entries.map(([category, answer]) => ({ category, answer: (answer || '').trim().toLowerCase() }));

  const validValues = values.filter(({ answer }) => answer && answer.startsWith(stopState.currentLetter.toLowerCase()));
  const counts = validValues.reduce((acc, { answer }) => {
    acc[answer] = (acc[answer] || 0) + 1;
    return acc;
  }, {});

  let total = 0;
  const resultRows = values.map(({ category, answer }) => {
    if (!answer || !answer.startsWith(stopState.currentLetter.toLowerCase())) {
      return { category, score: 0, value: answer || 'Vazia' };
    }

    const score = counts[answer] > 1 ? 5 : 10;
    total += score;
    return { category, score, value: answer };
  });

  stopState.roundScore = total;
  stopScore.textContent = String(total);
  stopSummary.innerHTML = `
    <strong>Resultado da rodada</strong><br>
    ${resultRows.map((row) => `${row.category}: ${row.score} pontos`).join('<br>')}
  `;

  const history = readStorage(STORAGE_KEYS.stopHistory, []);
  history.push({
    date: new Date().toLocaleDateString('pt-BR'),
    letter: stopState.currentLetter.toUpperCase(),
    score: total,
    categories: stopState.categories,
    results: resultRows
  });
  writeStorage(STORAGE_KEYS.stopHistory, history);
  renderHistory();
}

function renderHistory() {
  const history = readStorage(STORAGE_KEYS.stopHistory, []);
  if (!history.length) {
    stopHistory.innerHTML = '<strong>Histórico</strong><p>Ainda não há pontuações salvas.</p>';
    return;
  }

  stopHistory.innerHTML = `<strong>Histórico</strong><ul>${history.slice(-5).reverse().map((item) => `<li>${item.date} • Letra ${item.letter} • ${item.score} pontos</li>`).join('')}</ul>`;
}

function resetStopRound() {
  stopState.currentLetter = '';
  stopState.roundScore = 0;
  stopState.answers = {};
  drawnLetter.textContent = '—';
  stopScore.textContent = '0';
  stopSummary.textContent = 'Sorteie uma letra para começar a rodada.';
  renderStopAnswers();
}

addCategoryBtn.addEventListener('click', addCustomCategory);
customCategoryInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    addCustomCategory();
  }
});
drawLetterBtn.addEventListener('click', drawStopLetter);
submitStopBtn.addEventListener('click', () => {
  if (!stopState.currentLetter) {
    stopSummary.textContent = 'Você precisa sortear uma letra antes de finalizar a rodada.';
    return;
  }
  calculateStopScore();
});
newStopRoundBtn.addEventListener('click', resetStopRound);

const stopMultiplayer = (() => {
  let savedClientId = '';
  try {
    savedClientId = localStorage.getItem('stopClientId') || '';
  } catch (_) {}

  return {
    ws:null,
    clientId:savedClientId || crypto.randomUUID(),
    room:null,
    answers:{},
    reconnectTimer:null,
    roomCode:'',
    roomPassword:''
  };
})();

try { localStorage.setItem('stopClientId', stopMultiplayer.clientId); } catch (_) {}

const stopEls={
 nick:document.getElementById('stopNick'), joinRow:document.getElementById('stopJoinRow'), code:document.getElementById('stopRoomCode'), password:document.getElementById('stopRoomPassword'), message:document.getElementById('stopConnectionMessage'),
 entry:document.getElementById('stopLobbyEntry'), room:document.getElementById('stopRoom'), lobby:document.getElementById('stopLobby'), players:document.getElementById('stopPlayers'), codeTitle:document.getElementById('stopRoomCodeTitle'),
 admin:document.getElementById('stopAdminConfig'), waiting:document.getElementById('stopWaitingAdmin'), categoryEditor:document.getElementById('stopCategoryEditor'),
 game:document.getElementById('stopGameArea'), answerGrid:document.getElementById('stopAnswerGrid'), letter:document.getElementById('stopLetter'), timer:document.getElementById('stopTimer'), round:document.getElementById('stopRoundNumber'), total:document.getElementById('stopRoundTotal'),
 evaluation:document.getElementById('stopEvaluation'), evalTable:document.getElementById('stopEvaluationTable'), resolve:document.getElementById('resolveStopRoundBtn'), ranking:document.getElementById('stopRanking'), rankingList:document.getElementById('stopRankingList'), next:document.getElementById('nextStopRoundBtn'),
 finished:document.getElementById('stopFinished'), podium:document.getElementById('stopPodium'), again:document.getElementById('playAgainStopBtn')
};

const STOP_CATEGORIES=['Nome','Animal','Cor','Fruta','CEP','Objeto','Profissão','Comida','Marca','Filme ou série','Personagem','Esporte'];
let stopCategories=[...STOP_CATEGORIES];

function connectStopSocket() {
  if (stopMultiplayer.ws && stopMultiplayer.ws.readyState < 2) return;
  const protocol=location.protocol==='https:'?'wss':'ws';
  stopMultiplayer.ws=new WebSocket(`${protocol}://${location.host}`);
  stopMultiplayer.ws.addEventListener('open',()=>{ stopEls.message.textContent='Conectado ao servidor.';
    if (stopMultiplayer.roomCode) {
      sendStop({
        type:'join',
        nick:getStopNick(),
        avatar:stopProfile().avatar,
        clientId:stopMultiplayer.clientId,
        roomCode:stopMultiplayer.roomCode,
        password:stopMultiplayer.roomPassword
      });
    }
  });
  stopMultiplayer.ws.addEventListener('message',event=>{
    let msg; try{msg=JSON.parse(event.data)}catch{return}
    if(msg.type==='created'||msg.type==='joined'){
      stopMultiplayer.clientId=msg.clientId||stopMultiplayer.clientId;
      stopMultiplayer.roomCode=msg.roomCode||stopMultiplayer.roomCode;
      try { localStorage.setItem('stopClientId',stopMultiplayer.clientId); } catch (_) {}
      stopEls.entry.classList.add('hidden'); stopEls.room.classList.remove('hidden'); stopEls.codeTitle.textContent=`Código: ${msg.roomCode}`;
    }
    if(msg.type==='error') stopEls.message.textContent=msg.message;
    if(msg.type==='room') renderStopRoom(msg.room);
  });
  stopMultiplayer.ws.addEventListener('close',()=>{
    stopEls.message.textContent='Reconectando...'; clearTimeout(stopMultiplayer.reconnectTimer);
    stopMultiplayer.reconnectTimer=setTimeout(connectStopSocket,1500);
  });
}

function sendStop(payload){ if(!stopMultiplayer.ws||stopMultiplayer.ws.readyState!==1){connectStopSocket();setTimeout(()=>sendStop(payload),300);return;} stopMultiplayer.ws.send(JSON.stringify(payload)); }
function stopProfile(){return getProfile();}
function getStopNick(){ const saved=(stopEls.nick.value||stopProfile().nick||'Jogador').trim(); return saved.slice(0,12); }

function createStopRoom(){
  const profile=stopProfile(); stopEls.nick.value=stopEls.nick.value||profile.nick;
  const password=document.getElementById('stopPasswordConfig').value.trim();
  const config={public:document.getElementById('stopPublic').value==='true',password:password,rounds:Number(document.getElementById('stopRounds').value),duration:Number(document.getElementById('stopDuration').value),blockHard:document.getElementById('stopBlockHard').checked,limit:Number(document.getElementById('stopPlayerLimit').value)||12};
  stopMultiplayer.roomCode='';
  stopMultiplayer.roomPassword=password;
  sendStop({type:'create',nick:getStopNick(),avatar:profile.avatar,clientId:stopMultiplayer.clientId,config,categories:stopCategories});
}

function joinStopRoom(){
  const profile=stopProfile(); const code=stopEls.code.value.trim().toUpperCase(); if(!code){stopEls.message.textContent='Digite o código da sala.';return}
  stopMultiplayer.roomCode=code;
  stopMultiplayer.roomPassword=stopEls.password.value.trim();
  sendStop({type:'join',nick:getStopNick(),avatar:profile.avatar,clientId:stopMultiplayer.clientId,roomCode:code,password:stopMultiplayer.roomPassword});
}

function renderStopCategories(){
  stopEls.categoryEditor.innerHTML=''; stopCategories.forEach(category=>{const pill=document.createElement('button');pill.type='button';pill.className='category-chip';pill.textContent=`${category} ×`;pill.onclick=()=>{if(stopCategories.length>1){stopCategories=stopCategories.filter(c=>c!==category);renderStopCategories();sendStopConfig();}};stopEls.categoryEditor.appendChild(pill);});
}
function sendStopConfig(){
  sendStop({
    type:'config',
    public:document.getElementById('stopPublic').value==='true',
    password:document.getElementById('stopPasswordConfig').value.trim(),
    rounds:Number(document.getElementById('stopRounds').value),
    duration:Number(document.getElementById('stopDuration').value),
    blockHard:document.getElementById('stopBlockHard').checked,
    categories:stopCategories
  });
}

function renderStopRoom(room){
  stopMultiplayer.room=room;
  stopEls.codeTitle.textContent=`Código: ${room.code}`;
  stopEls.players.innerHTML=room.players.map(p=>`<div class="player-row ${p.id===room.hostId?'host':''}"><span class="player-avatar">${p.avatar}</span><strong>${escapeHtml(p.nick)}</strong><span>${p.score} pts</span>${p.id===room.hostId?' <em>ADMIN</em>':''}</div>`).join('');
  const isHost=room.hostId===stopMultiplayer.clientId;
  stopEls.admin.classList.toggle('hidden',!isHost||room.phase!=='lobby'); stopEls.waiting.classList.toggle('hidden',isHost||room.phase!=='lobby');
  stopEls.lobby.classList.toggle('hidden',room.phase!=='lobby');
  stopEls.game.classList.toggle('hidden',room.phase!=='playing');
  stopEls.evaluation.classList.toggle('hidden',room.phase!=='evaluation');
  stopEls.ranking.classList.toggle('hidden',room.phase!=='ranking');
  stopEls.finished.classList.toggle('hidden',room.phase!=='finished');
  stopEls.resolve.classList.toggle('hidden',!isHost||room.phase!=='evaluation'); stopEls.next.classList.toggle('hidden',!isHost||room.phase!=='ranking'); stopEls.again.classList.toggle('hidden',!isHost||room.phase!=='finished');
  stopEls.round.textContent=room.round; stopEls.total.textContent=room.rounds; stopEls.letter.textContent=room.letter||'—';
  if(room.phase==='playing'){
    renderStopAnswers(room.categories,room.letter);
    updateStopTimer(room.timerEnd);
  }
  if(room.phase==='evaluation') renderStopEvaluation(room);
  if(room.phase==='ranking'||room.phase==='finished') renderStopRanking(room);
}

function renderStopAnswers(categories,letter){
  if(stopEls.answerGrid.dataset.phase===`${letter}-${stopMultiplayer.room?.round}`) return;
  stopEls.answerGrid.dataset.phase=`${letter}-${stopMultiplayer.room?.round}`; stopEls.answerGrid.innerHTML=''; stopMultiplayer.answers={};
  categories.forEach(category=>{const card=document.createElement('div');card.className='stop-answer';card.innerHTML=`<label>${escapeHtml(category)}</label><input maxlength="30" placeholder="Começa com ${letter}" data-category="${escapeHtml(category)}" />`;const input=card.querySelector('input');input.addEventListener('input',()=>{stopMultiplayer.answers[category]=input.value.trim();sendStop({type:'answer',answers:stopMultiplayer.answers});});stopEls.answerGrid.appendChild(card);});
}

let stopTimerInterval=null;
function updateStopTimer(end){ clearInterval(stopTimerInterval); const tick=()=>{const left=Math.max(0,Math.ceil((end-Date.now())/1000));stopEls.timer.textContent=`${String(Math.floor(left/60)).padStart(2,'0')}:${String(left%60).padStart(2,'0')}`;stopEls.timer.classList.toggle('urgent',left<=10);if(left<=0)clearInterval(stopTimerInterval)};tick();stopTimerInterval=setInterval(tick,250); }

function renderStopEvaluation(room){
  stopEls.evalTable.innerHTML='';
  for(const target of room.players){const answers=room.answers[target.id]||{};for(const category of room.categories){const answer=String(answers[category]||'').trim();const key=`${target.id}:${category}`;const card=document.createElement('div');card.className='evaluation-row';card.innerHTML=`<strong>${escapeHtml(target.nick)}</strong><span>${escapeHtml(category)}</span><b>${escapeHtml(answer||'—')}</b><div class="vote-actions"><button data-status="valid">✓ 10</button><button data-status="repeated">= 5</button><button data-status="invalid">× 0</button></div>`;card.querySelectorAll('button').forEach(btn=>btn.onclick=()=>sendStop({type:'vote',target:target.id,category,status:btn.dataset.status}));stopEls.evalTable.appendChild(card)}}
}

function renderStopRanking(room){
  stopEls.rankingList.innerHTML=room.ranking.map((p,i)=>`<div class="ranking-row ${i===0?'leader':''}"><b>${i+1}º</b><span>${p.avatar} ${escapeHtml(p.nick)}</span><strong>${p.score} pts</strong></div>`).join('');
  if(room.phase==='finished'){
    stopEls.podium.innerHTML=room.ranking.slice(0,3).map((p,i)=>`<div class="podium-place place-${i+1}"><span>${i+1}</span><div>${p.avatar}</div><strong>${escapeHtml(p.nick)}</strong><em>${p.score} pts</em></div>`).join('');
  }
}

function escapeHtml(value){return String(value).replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));}

document.getElementById('createStopRoomBtn').onclick=createStopRoom;
document.getElementById('showJoinStopBtn').onclick=()=>stopEls.joinRow.classList.toggle('hidden');
document.getElementById('joinStopRoomBtn').onclick=joinStopRoom;
document.getElementById('stopAddCategoryBtn').onclick=()=>{const value=document.getElementById('stopCustomCategory').value.trim();if(value&&!stopCategories.includes(value)){stopCategories.push(value);document.getElementById('stopCustomCategory').value='';renderStopCategories();sendStopConfig();}};
document.getElementById('startStopGameBtn').onclick=sendStopConfigAndStart;
function sendStopConfigAndStart(){sendStopConfig();sendStop({type:'start'});}
document.getElementById('stopButton').onclick=()=>sendStop({type:'stop'});
stopEls.resolve.onclick=()=>sendStop({type:'resolve'}); stopEls.next.onclick=()=>sendStop({type:'start'});
document.getElementById('copyStopInviteBtn').onclick=()=>navigator.clipboard?.writeText(location.href.split('#')[0]+`#stop-${stopEls.codeTitle.textContent.replace('Código: ','')}`);
document.getElementById('leaveStopRoomBtn').onclick=()=>location.reload();
stopEls.again.onclick=()=>sendStop({type:'start'});
document.getElementById('backStopMenuBtn').onclick=()=>location.reload();

renderStopCategories();connectStopSocket();

const gamePanels = document.querySelectorAll('.game-panel');
const gamesGrid = document.getElementById('games');

function showGamePanel(gameId, updateHash = true) {
  let foundPanel = false;

  gamePanels.forEach((panel) => {
    const isSelected = panel.id === gameId;
    panel.classList.toggle('is-visible', isSelected);
    if (isSelected) foundPanel = true;
  });

  if (foundPanel) {
    gamesGrid.classList.add('is-hidden');
    if (updateHash && location.hash !== `#${gameId}`) {
      history.pushState(null, '', `#${gameId}`);
    }
    const panel = document.getElementById(gameId);
    if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function showGamesMenu(updateHash = true) {
  gamePanels.forEach((panel) => panel.classList.remove('is-visible'));
  gamesGrid.classList.remove('is-hidden');

  if (updateHash) {
    if (location.hash) history.pushState(null, '', '#games');
  }

  gamesGrid.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function syncNavigationFromHash() {
  const hash = location.hash.replace('#', '');

  if (hash === 'typing-game' || hash === 'termo-game' || hash === 'stop-game') {
    showGamePanel(hash, false);
  } else {
    showGamesMenu(false);
  }

  if (hash.startsWith('stop-')) {
    const code = hash.replace('stop-', '').toUpperCase();
    if (code && stopEls.code) {
      stopEls.code.value = code;
      joinStopRoom();
    }
  }
}

document.querySelectorAll('[data-scroll]').forEach((button) => {
  button.addEventListener('click', () => showGamePanel(button.dataset.scroll));
});

document.querySelectorAll('[data-back-home]').forEach((button) => {
  button.addEventListener('click', () => showGamesMenu(true));
});

window.addEventListener('hashchange', syncNavigationFromHash);
syncNavigationFromHash();
