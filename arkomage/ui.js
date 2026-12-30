(() => {
  const E = ArkomageEngine;
  const $ = (id) => document.getElementById(id);
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  let state = null;
  let selected = null;
  let busy = false;
  let overlayMode = 'start';

  function cardStats(card) {
    if (card.type === 'creature') return `⚔${card.dmg} ❤️${card.hp}`;
    return card.text;
  }

  function creatureHtml(c, targetable) {
    const card = E.CARDS[c.key];
    return `<button type="button" class="creature${targetable ? ' targetable' : ''}" data-uid="${c.uid}">
      <span class="icon">${card.icon}</span>
      <span class="cname">${card.name}</span>
      <span class="cstats">⚔${c.dmg} ❤️${c.hp}</span>
    </button>`;
  }

  function renderStats() {
    for (const key of ['you', 'ai']) {
      const p = state.players[key];
      const el = $(key === 'you' ? 'player-stats' : 'opponent-stats');
      el.innerHTML = `
        <span class="hp">❤️ ${p.hp}</span>
        <span class="mana">💧 ${p.mana}</span>
        <span class="piles">🂠 ${p.deck.length}</span>`;
    }
    const ai = state.players.ai;
    const backs = ai.hand.map(() => '<i></i>').join('');
    $('opponent-piles').innerHTML = `
      <span>Рука:</span>
      <span class="card-back">${backs}</span>
      <span>${ai.hand.length}</span>`;
  }

  function renderBoards() {
    const you = state.players.you;
    const ai = state.players.ai;
    const ownTargets = selected && selected.mode === 'own' ? selected.uids : [];
    const enemyTargets = selected && selected.mode === 'enemy' ? selected.uids : [];
    $('player-board').innerHTML = you.creatures
      .map((c) => creatureHtml(c, ownTargets.includes(c.uid)))
      .join('');
    $('opponent-board').innerHTML = ai.creatures
      .map((c) => creatureHtml(c, enemyTargets.includes(c.uid)))
      .join('');
  }

  function renderHand() {
    const you = state.players.you;
    $('player-hand').innerHTML = you.hand
      .map((cardKey, i) => {
        const card = E.CARDS[cardKey];
        const playable = E.canPlay(state, 'you', i);
        const isSelected = selected && selected.handIndex === i;
        const cls = ['card', card.type, playable ? 'playable' : 'disabled', isSelected ? 'selected' : '']
          .filter(Boolean)
          .join(' ');
        return `<button type="button" class="${cls}" data-index="${i}">
          <span class="cost">${card.cost}</span>
          <span class="icon">${card.icon}</span>
          <span class="cname">${card.name}</span>
          <span class="ctext">${cardStats(card)}</span>
        </button>`;
      })
      .join('');
  }

  function renderCenter() {
    const indicator = $('turn-indicator');
    if (state.winner) {
      indicator.textContent = state.winner === 'you' ? 'Победа!' : 'Поражение';
    } else if (busy || state.turn === 'ai') {
      indicator.textContent = 'Ход противника…';
    } else if (selected) {
      indicator.textContent = selected.mode ? 'Выберите цель, нажмите на карту ещё раз для отмены' : 'Нажмите «Ход» или сыграйте ещё карту';
    } else {
      indicator.textContent = `Ваш ход ${state.turnNumber}`;
    }
    $('game-log').innerHTML = state.log
      .slice(-3)
      .map((entry) => `<div>${entry.text}</div>`)
      .join('');
    $('end-turn').disabled = busy || state.turn !== 'you' || !!state.winner;
  }

  function renderOverlay() {
    const overlay = $('overlay');
    if (overlayMode === 'start') {
      overlay.innerHTML = `
        <h1>ARKOMAGE</h1>
        <ul>
          <li>❤️ 30 HP, победа — снизить HP противника до нуля</li>
          <li>💧 Мана: +3 в начале каждого хода</li>
          <li>👹 Существа атакуют в конце вашего хода</li>
          <li>🔥 Заклинания: урон, исцеление, усиление</li>
          <li>🂠 Колода из 20 карт, добор 1 картой за ход</li>
        </ul>
        <button type="button" class="primary" id="start-button">Начать бой</button>`;
      overlay.classList.add('visible');
      return;
    }
    if (overlayMode === 'gameover' && state.winner) {
      const won = state.winner === 'you';
      overlay.innerHTML = `
        <h2>${won ? '🏆 Победа!' : '💀 Поражение'}</h2>
        <p>${state.winReason}</p>
        <p>Ходов: ${state.turnNumber}</p>
        <button type="button" class="primary" id="restart-button">Ещё раз</button>`;
      overlay.classList.add('visible');
      return;
    }
    overlay.classList.remove('visible');
  }

  function render() {
    if (!state) return;
    renderStats();
    renderBoards();
    renderHand();
    renderCenter();
    renderOverlay();
  }

  function startGame() {
    state = E.createGame();
    selected = null;
    busy = false;
    overlayMode = 'game';
    render();
  }

  function doPlay(handIndex, targetUid = null) {
    const result = E.playCard(state, 'you', handIndex, targetUid);
    selected = null;
    if (!result.ok) {
      render();
      return;
    }
    if (navigator.vibrate) navigator.vibrate(10);
    if (state.winner) overlayMode = 'gameover';
    render();
  }

  async function runAi() {
    busy = true;
    render();
    await sleep(700);
    while (state && !state.winner && state.turn === 'ai') {
      const action = E.aiChooseAction(state);
      if (action.type === 'end') {
        E.endTurn(state, 'ai');
      } else {
        E.playCard(state, 'ai', action.handIndex, action.targetUid);
      }
      if (state.winner) overlayMode = 'gameover';
      render();
      await sleep(700);
    }
    busy = false;
    selected = null;
    render();
  }

  $('player-hand').addEventListener('click', (event) => {
    const button = event.target.closest('.card');
    if (!button || busy || !state || state.turn !== 'you' || state.winner) return;
    const index = Number(button.dataset.index);
    if (selected && selected.handIndex === index) {
      selected = null;
      render();
      return;
    }
    if (!E.canPlay(state, 'you', index)) return;
    const targets = E.getTargets(state, 'you', index);
    if (targets.mode && targets.uids.length) {
      selected = { handIndex: index, mode: targets.mode, uids: targets.uids };
      render();
    } else {
      doPlay(index);
    }
  });

  function onBoardClick(event, mode) {
    const button = event.target.closest('.creature');
    if (!button || !selected || selected.mode !== mode || busy) return;
    if (!selected.uids.includes(Number(button.dataset.uid))) return;
    doPlay(selected.handIndex, Number(button.dataset.uid));
  }

  $('player-board').addEventListener('click', (event) => onBoardClick(event, 'own'));
  $('opponent-board').addEventListener('click', (event) => onBoardClick(event, 'enemy'));

  $('end-turn').addEventListener('click', () => {
    if (busy || !state || state.turn !== 'you' || state.winner) return;
    selected = null;
    E.endTurn(state, 'you');
    if (state.winner) overlayMode = 'gameover';
    render();
    if (state.turn === 'ai' && !state.winner) runAi();
  });

  $('overlay').addEventListener('click', (event) => {
    if (event.target.id === 'start-button' || event.target.id === 'restart-button') {
      startGame();
    }
  });

  overlayMode = 'start';
  renderOverlay();
})();
