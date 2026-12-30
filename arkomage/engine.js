const ArkomageEngine = (() => {
  const START_HP = 30;
  const START_MANA = 5;
  const MANA_PER_TURN = 3;
  const MANA_MAX = 20;
  const START_HAND = 4;
  const HAND_MAX = 7;
  const MAX_CREATURES = 5;

  const CARDS = {
    skeleton: { name: 'Скелет', icon: '💀', type: 'creature', cost: 1, dmg: 1, hp: 2 },
    wolf: { name: 'Волк', icon: '🐺', type: 'creature', cost: 2, dmg: 2, hp: 3 },
    orc: { name: 'Орк', icon: '👹', type: 'creature', cost: 4, dmg: 4, hp: 5 },
    troll: { name: 'Тролль', icon: '🧌', type: 'creature', cost: 6, dmg: 6, hp: 8 },
    dragon: { name: 'Дракон', icon: '🐉', type: 'creature', cost: 8, dmg: 7, hp: 10 },
    firebolt: { name: 'Огненный шар', icon: '🔥', type: 'spell', cost: 3, effect: 'damageHero', amount: 4, text: '4 урона врагу' },
    arrows: { name: 'Дождь стрел', icon: '🏹', type: 'spell', cost: 2, effect: 'damageAllEnemies', amount: 2, text: '2 урона всем вражеским существам' },
    heal: { name: 'Исцеление', icon: '💚', type: 'spell', cost: 2, effect: 'heal', amount: 5, text: 'Восстановить 5 HP' },
    drain: { name: 'Похищение', icon: '🩸', type: 'spell', cost: 4, effect: 'drain', amount: 3, text: '3 урона врагу, исцелить 3' },
    lightning: { name: 'Молния', icon: '⚡', type: 'spell', cost: 5, effect: 'damageCreature', amount: 6, text: '6 урона существу' },
    bloodlust: { name: 'Ярость', icon: '📈', type: 'spell', cost: 3, effect: 'buffCreature', amount: 2, text: '+2 урона существу' },
  };

  const START_DECK = [
    'skeleton', 'skeleton',
    'wolf', 'wolf', 'wolf',
    'orc', 'orc',
    'troll',
    'dragon',
    'firebolt', 'firebolt',
    'arrows', 'arrows',
    'heal', 'heal',
    'drain',
    'lightning', 'lightning',
    'bloodlust', 'bloodlust',
  ];

  function other(key) {
    return key === 'you' ? 'ai' : 'you';
  }

  function nameOf(key) {
    return key === 'you' ? 'Вы' : 'Противник';
  }

  function shuffle(arr, rng) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function log(state, key, text) {
    state.log.push({ turn: state.turnNumber, player: key, text });
    if (state.log.length > 100) state.log.shift();
  }

  function createPlayer(key, rng) {
    return {
      key,
      hp: START_HP,
      maxHp: START_HP,
      mana: START_MANA,
      deck: shuffle(START_DECK, rng),
      hand: [],
      creatures: [],
    };
  }

  function createGame(rng = Math.random) {
    const state = {
      players: { you: createPlayer('you', rng), ai: createPlayer('ai', rng) },
      turn: 'you',
      turnNumber: 1,
      winner: null,
      winReason: null,
      log: [],
      nextUid: 1,
    };
    for (const key of ['you', 'ai']) {
      const p = state.players[key];
      for (let i = 0; i < START_HAND; i++) p.hand.push(p.deck.pop());
    }
    startTurn(state, 'you');
    return state;
  }

  function startTurn(state, key) {
    if (state.winner) return;
    const p = state.players[key];
    state.turn = key;
    p.mana = Math.min(MANA_MAX, p.mana + MANA_PER_TURN);
    if (p.deck.length === 0) {
      state.winner = other(key);
      state.winReason = `${nameOf(key)}: колода закончилась`;
      log(state, key, `${nameOf(key)}: колода пуста`);
      return;
    }
    if (p.hand.length >= HAND_MAX) {
      p.deck.pop();
      log(state, key, `${nameOf(key)}: рука переполнена, карта сброшена`);
    } else {
      p.hand.push(p.deck.pop());
    }
    log(state, key, `${nameOf(key)}: ход ${state.turnNumber}, +${MANA_PER_TURN} маны`);
  }

  function getTargets(state, key, handIndex) {
    const p = state.players[key];
    const card = CARDS[p.hand[handIndex]];
    if (!card) return null;
    if (card.effect === 'damageCreature') {
      return { mode: 'enemy', uids: state.players[other(key)].creatures.map((c) => c.uid) };
    }
    if (card.effect === 'buffCreature') {
      return { mode: 'own', uids: p.creatures.map((c) => c.uid) };
    }
    return { mode: null, uids: [] };
  }

  function canPlay(state, key, handIndex) {
    if (state.winner || state.turn !== key) return false;
    const p = state.players[key];
    const card = CARDS[p.hand[handIndex]];
    if (!card || p.mana < card.cost) return false;
    if (card.type === 'creature' && p.creatures.length >= MAX_CREATURES) return false;
    const t = getTargets(state, key, handIndex);
    if (t.mode && t.uids.length === 0) return false;
    return true;
  }

  function applySpell(state, key, card, target) {
    const p = state.players[key];
    const opp = state.players[other(key)];
    switch (card.effect) {
      case 'damageHero':
        opp.hp -= card.amount;
        break;
      case 'damageAllEnemies':
        for (const c of opp.creatures) c.hp -= card.amount;
        break;
      case 'heal':
        p.hp = Math.min(p.maxHp, p.hp + card.amount);
        break;
      case 'drain':
        opp.hp -= card.amount;
        p.hp = Math.min(p.maxHp, p.hp + card.amount);
        break;
      case 'damageCreature':
        target.hp -= card.amount;
        break;
      case 'buffCreature':
        target.dmg += card.amount;
        break;
    }
  }

  function cleanup(state) {
    for (const key of ['you', 'ai']) {
      const p = state.players[key];
      const dead = p.creatures.filter((c) => c.hp <= 0);
      if (dead.length) {
        p.creatures = p.creatures.filter((c) => c.hp > 0);
        log(state, key, `Погибло: ${dead.map((c) => CARDS[c.key].name).join(', ')}`);
      }
      if (p.hp <= 0 && !state.winner) {
        p.hp = 0;
        state.winner = other(key);
        state.winReason = `${nameOf(other(key))} побеждает: ${nameOf(key)} — 0 HP`;
      }
    }
  }

  function playCard(state, key, handIndex, targetUid = null) {
    if (state.winner) return { ok: false, error: 'Игра завершена' };
    if (state.turn !== key) return { ok: false, error: 'Сейчас не ваш ход' };
    const p = state.players[key];
    const cardKey = p.hand[handIndex];
    const card = CARDS[cardKey];
    if (!card) return { ok: false, error: 'Нет такой карты' };
    if (p.mana < card.cost) return { ok: false, error: 'Не хватает маны' };
    if (card.type === 'creature' && p.creatures.length >= MAX_CREATURES) {
      return { ok: false, error: 'Поле переполнено' };
    }
    let target = null;
    if (card.effect === 'damageCreature') {
      target = state.players[other(key)].creatures.find((c) => c.uid === targetUid);
      if (!target) return { ok: false, error: 'Выберите вражеское существо' };
    }
    if (card.effect === 'buffCreature') {
      target = p.creatures.find((c) => c.uid === targetUid);
      if (!target) return { ok: false, error: 'Выберите своё существо' };
    }
    p.mana -= card.cost;
    p.hand.splice(handIndex, 1);
    if (card.type === 'creature') {
      p.creatures.push({ uid: state.nextUid++, key: cardKey, dmg: card.dmg, hp: card.hp });
      log(state, key, `${nameOf(key)}: призван ${card.name} (⚔${card.dmg} ❤️${card.hp})`);
    } else {
      applySpell(state, key, card, target);
      log(state, key, `${nameOf(key)}: ${card.name}`);
    }
    cleanup(state);
    return { ok: true };
  }

  function endTurn(state, key) {
    if (state.winner) return { ok: false, error: 'Игра завершена' };
    if (state.turn !== key) return { ok: false, error: 'Сейчас не ваш ход' };
    const p = state.players[key];
    const opp = state.players[other(key)];
    if (p.creatures.length) {
      const total = p.creatures.reduce((s, c) => s + c.dmg, 0);
      opp.hp -= total;
      log(state, key, `Атака существ: ${total} урона`);
    }
    state.turnNumber += 1;
    cleanup(state);
    if (!state.winner) startTurn(state, other(key));
    return { ok: true };
  }

  function aiChooseAction(state) {
    if (state.winner || state.turn !== 'ai') return { type: 'end' };
    const ai = state.players.ai;
    const you = state.players.you;
    const playable = [];
    ai.hand.forEach((cardKey, i) => {
      if (canPlay(state, 'ai', i)) playable.push(i);
    });
    if (!playable.length) return { type: 'end' };
    const find = (cardKey) => playable.find((i) => ai.hand[i] === cardKey);
    const pick = (i, targetUid = null) => ({ type: 'play', handIndex: i, targetUid });
    const byCost = (a, b) => CARDS[ai.hand[b]].cost - CARDS[ai.hand[a]].cost;
    const strongestYou = you.creatures.slice().sort((a, b) => b.dmg - a.dmg)[0];
    const strongestAi = ai.creatures.slice().sort((a, b) => b.dmg - a.dmg)[0];

    const healIdx = find('heal');
    if (ai.hp <= 15 && healIdx !== undefined) return pick(healIdx);
    const lightningIdx = find('lightning');
    if (lightningIdx !== undefined && strongestYou && strongestYou.hp <= CARDS.lightning.amount) {
      return pick(lightningIdx, strongestYou.uid);
    }
    const arrowsIdx = find('arrows');
    if (arrowsIdx !== undefined && you.creatures.length >= 2) return pick(arrowsIdx);
    const creatures = playable.filter((i) => CARDS[ai.hand[i]].type === 'creature').sort(byCost);
    if (creatures.length) return pick(creatures[0]);
    const fireIdx = find('firebolt');
    if (fireIdx !== undefined) return pick(fireIdx);
    const drainIdx = find('drain');
    if (drainIdx !== undefined) return pick(drainIdx);
    const bloodIdx = find('bloodlust');
    if (bloodIdx !== undefined && strongestAi) return pick(bloodIdx, strongestAi.uid);
    if (lightningIdx !== undefined && strongestYou) return pick(lightningIdx, strongestYou.uid);
    if (arrowsIdx !== undefined && you.creatures.length) return pick(arrowsIdx);
    return { type: 'end' };
  }

  return {
    CARDS,
    START_HP,
    START_MANA,
    MANA_PER_TURN,
    MANA_MAX,
    START_HAND,
    HAND_MAX,
    MAX_CREATURES,
    createGame,
    playCard,
    endTurn,
    canPlay,
    getTargets,
    aiChooseAction,
    other,
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ArkomageEngine;
}
