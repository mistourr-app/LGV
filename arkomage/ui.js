(() => {
  const E = ArcomageEngine;
  const $ = (id) => document.getElementById(id);
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  let state = null;
  let mode = 'play';
  let busy = false;
  let overlayMode = 'start';

  function statsHtml(p) {
    return `
      <span class="res">🧱 ${p.bricks}<small>+${p.quarry}</small></span>
      <span class="res">💎 ${p.gems}<small>+${p.magic}</small></span>
      <span class="res">🐲 ${p.recruits}<small>+${p.dungeon}</small></span>`;
  }

  function towerHtml(p, label) {
    const height = 30 + p.tower * 2;
    return `
      <div class="tower-label">${label}</div>
      <div class="tower" style="height:${height}px">
        <span class="tower-hp">${p.tower}<small>/${E.TOWER_TARGET}</small></span>
      </div>
      <div class="wall">🛡️ ${p.wall}</div>`;
  }

  function renderBattlefield() {
    $('opponent-tower').innerHTML = towerHtml(state.players.ai, 'Противник');
    $('player-tower').innerHTML = towerHtml(state.players.you, 'Вы');
  }

  function renderStats() {
    $('player-stats').innerHTML = statsHtml(state.players.you);
    $('opponent-stats').innerHTML = statsHtml(state.players.ai);
    const ai = state.players.ai;
    const backs = ai.hand.map(() => '<i></i>').join('');
    $('opponent-piles').innerHTML = `
      <span>Рука:</span>
      <span class="card-back">${backs}</span>
      <span>${ai.hand.length}</span>
      <span>🂠 ${ai.deck.length}</span>`;
  }

  function renderHand() {
    const you = state.players.you;
    $('player-hand').innerHTML = you.hand
      .map((cardKey, i) => {
        const card = E.CARDS[cardKey];
        const playable = E.canPlay(state, 'you', i);
        const cls = ['card', card.color];
        if (mode === 'play') cls.push(playable ? 'playable' : 'disabled');
        else cls.push('discard-mode');
        return `<button type="button" class="${cls.join(' ')}" data-index="${i}">
          <span class="cost">${card.cost}</span>
          <span class="cname">${card.name}</span>
          <span class="ctext">${card.text}</span>
        </button>`;
      })
      .join('');
    $('mode-play').classList.toggle('active', mode === 'play');
    $('mode-discard').classList.toggle('active', mode === 'discard');
  }

  function renderCenter() {
    const indicator = $('turn-indicator');
    if (state.winner) {
      indicator.textContent = state.winner === 'you' ? 'Победа!' : 'Поражение';
    } else if (busy || state.turn === 'ai') {
      indicator.textContent = 'Ход противника…';
    } else if (state.lastPlayAgain) {
      indicator.textContent = 'Ещё ход!';
    } else if (mode === 'discard') {
      indicator.textContent = 'Выберите карту для сброса';
    } else {
      indicator.textContent = `Ваш ход ${state.turnNumber}`;
    }
    $('game-log').innerHTML = state.log
      .slice(-3)
      .map((entry) => `<div>${entry.text}</div>`)
      .join('');
  }

  function renderOverlay() {
    const overlay = $('overlay');
    if (overlayMode === 'start') {
      overlay.innerHTML = `
        <h1>ARCOMAGE</h1>
        <ul>
          <li>🗼 Ваша башня: 20, цель — 30 или разрушить башню противника</li>
          <li>🛡️ Стена поглощает урон первой</li>
          <li>🧱 Кирпичи даёт карьер, 💎 самоцветы — магия, 🐲 наёмников — подземелье</li>
          <li>🂠 Рука 5 карт: за ход одна карта или сброс</li>
        </ul>
        <button type="button" class="primary" id="start-button">Начать игру</button>`;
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
    renderBattlefield();
    renderHand();
    renderCenter();
    renderOverlay();
  }

  function startGame() {
    state = E.createGame();
    mode = 'play';
    busy = false;
    overlayMode = 'game';
    render();
  }

  function afterAction() {
    mode = 'play';
    if (state.winner) overlayMode = 'gameover';
    render();
    if (state.turn === 'ai' && !state.winner) runAi();
  }

  async function runAi() {
    busy = true;
    render();
    await sleep(600);
    while (state && !state.winner && state.turn === 'ai') {
      const action = E.aiChooseAction(state);
      if (action.type === 'play') {
        E.playCard(state, 'ai', action.handIndex);
      } else if (action.type === 'discard') {
        E.discardCard(state, 'ai', action.handIndex);
      } else {
        break;
      }
      if (state.winner) overlayMode = 'gameover';
      render();
      await sleep(600);
    }
    busy = false;
    render();
  }

  $('player-hand').addEventListener('click', (event) => {
    const button = event.target.closest('.card');
    if (!button || busy || !state || state.turn !== 'you' || state.winner) return;
    const index = Number(button.dataset.index);
    if (mode === 'discard') {
      const result = E.discardCard(state, 'you', index);
      if (result.ok) afterAction();
      return;
    }
    if (!E.canPlay(state, 'you', index)) return;
    const result = E.playCard(state, 'you', index);
    if (result.ok) afterAction();
  });

  $('mode-play').addEventListener('click', () => {
    mode = 'play';
    render();
  });

  $('mode-discard').addEventListener('click', () => {
    if (busy || !state || state.turn !== 'you' || state.winner) return;
    mode = 'discard';
    render();
  });

  $('overlay').addEventListener('click', (event) => {
    if (event.target.id === 'start-button' || event.target.id === 'restart-button') {
      startGame();
    }
  });

  overlayMode = 'start';
  renderOverlay();
})();
