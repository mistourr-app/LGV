const ArcomageEngine = (() => {
  const HAND_SIZE = 5;
  const START_TOWER = 20;
  const START_WALL = 10;
  const START_PRODUCER = 2;
  const START_RESOURCE = 5;
  const TOWER_TARGET = 30;
  const RESOURCE_TARGET = 100;

  const CARDS = {
    amethyst: { name: 'Amethyst', color: 'gem', cost: 2, text: '+3 башня', effects: [{ type: 'tower', amount: 3 }] },
    ruby: { name: 'Ruby', color: 'gem', cost: 3, text: '+5 башня', effects: [{ type: 'tower', amount: 5 }] },
    crystallize: { name: 'Crystallize', color: 'gem', cost: 8, text: '+11 башня, −6 стена', effects: [{ type: 'tower', amount: 11 }, { type: 'wall', amount: -6 }] },
    diamond: { name: 'Diamond', color: 'gem', cost: 16, text: '+15 башня', effects: [{ type: 'tower', amount: 15 }] },
    sanctuary: { name: 'Sanctuary', color: 'gem', cost: 15, text: '+10 башня, +5 стена, +5 наёмников', effects: [{ type: 'tower', amount: 10 }, { type: 'wall', amount: 5 }, { type: 'resource', resource: 'recruits', amount: 5 }] },
    fireRuby: { name: 'Fire Ruby', color: 'gem', cost: 13, text: '+6 башня, 4 урона башне противника', effects: [{ type: 'tower', amount: 6 }, { type: 'directTowerDamage', amount: 4 }] },
    empathyGem: { name: 'Empathy Gem', color: 'gem', cost: 14, text: '+8 башня, +1 подземелье', effects: [{ type: 'tower', amount: 8 }, { type: 'producer', producer: 'dungeon', amount: 1 }] },
    reinforcedWall: { name: 'Reinforced Wall', color: 'brick', cost: 8, text: '+8 стена', effects: [{ type: 'wall', amount: 8 }] },
    dwarvenMiners: { name: 'Dwarven Miners', color: 'brick', cost: 7, text: '+4 стена, +1 карьер', effects: [{ type: 'wall', amount: 4 }, { type: 'producer', producer: 'quarry', amount: 1 }] },
    portcullis: { name: 'Portcullis', color: 'brick', cost: 9, text: '+5 стена, +1 подземелье', effects: [{ type: 'wall', amount: 5 }, { type: 'producer', producer: 'dungeon', amount: 1 }] },
    faerie: { name: 'Faerie', color: 'recruit', cost: 1, text: '2 урона, ещё ход', playAgain: true, effects: [{ type: 'damage', amount: 2 }] },
    orc: { name: 'Orc', color: 'recruit', cost: 3, text: '5 урона', effects: [{ type: 'damage', amount: 5 }] },
    slasher: { name: 'Slasher', color: 'recruit', cost: 5, text: '6 урона', effects: [{ type: 'damage', amount: 6 }] },
    dwarves: { name: 'Dwarves', color: 'recruit', cost: 5, text: '4 урона, +3 стена', effects: [{ type: 'damage', amount: 4 }, { type: 'wall', amount: 3 }] },
    husbandry: { name: 'Husbandry', color: 'recruit', cost: 3, text: '+1 подземелье', effects: [{ type: 'producer', producer: 'dungeon', amount: 1 }] },
    moodyGoblins: { name: 'Moody Goblins', color: 'recruit', cost: 1, text: '4 урона, −3 самоцвета', effects: [{ type: 'damage', amount: 4 }, { type: 'resource', resource: 'gems', amount: -3 }] },
  };

  const DECK = [
    'amethyst', 'amethyst', 'amethyst',
    'ruby', 'ruby', 'ruby',
    'crystallize', 'crystallize',
    'diamond',
    'sanctuary',
    'fireRuby',
    'empathyGem',
    'reinforcedWall', 'reinforcedWall', 'reinforcedWall',
    'dwarvenMiners', 'dwarvenMiners',
    'portcullis',
    'faerie', 'faerie', 'faerie',
    'orc', 'orc',
    'slasher', 'slasher',
    'dwarves', 'dwarves',
    'husbandry', 'husbandry',
    'moodyGoblins', 'moodyGoblins',
  ];

  function other(key) {
    return key === 'you' ? 'ai' : 'you';
  }

  function nameOf(key) {
    return key === 'you' ? 'Вы' : 'Противник';
  }

  function colorResource(color) {
    if (color === 'brick') return 'bricks';
    if (color === 'gem') return 'gems';
    return 'recruits';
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
      tower: START_TOWER,
      wall: START_WALL,
      quarry: START_PRODUCER,
      magic: START_PRODUCER,
      dungeon: START_PRODUCER,
      bricks: START_RESOURCE,
      gems: START_RESOURCE,
      recruits: START_RESOURCE,
      hand: [],
      deck: shuffle(DECK, rng),
      discard: [],
    };
  }

  function createGame(rng = Math.random) {
    const state = {
      players: { you: createPlayer('you', rng), ai: createPlayer('ai', rng) },
      turn: 'you',
      turnNumber: 1,
      winner: null,
      winReason: null,
      lastPlayAgain: false,
      log: [],
      rng,
    };
    for (const key of ['you', 'ai']) drawToHand(state, key);
    startTurn(state, 'you');
    return state;
  }

  function drawOne(state, key) {
    const p = state.players[key];
    if (!p.deck.length) {
      if (!p.discard.length) return null;
      p.deck = shuffle(p.discard, state.rng);
      p.discard = [];
      log(state, key, 'Колода перетасована');
    }
    const cardKey = p.deck.pop();
    p.hand.push(cardKey);
    return cardKey;
  }

  function drawToHand(state, key) {
    const p = state.players[key];
    while (p.hand.length < HAND_SIZE) {
      if (!drawOne(state, key)) break;
    }
  }

  function setWinner(state, winner, reason) {
    state.winner = winner;
    state.winReason = reason;
    log(state, winner, reason);
  }

  function checkWinner(state, actor) {
    if (state.winner) return;
    for (const key of ['you', 'ai']) {
      const p = state.players[key];
      p.tower = Math.max(0, p.tower);
      p.wall = Math.max(0, p.wall);
      p.bricks = Math.max(0, p.bricks);
      p.gems = Math.max(0, p.gems);
      p.recruits = Math.max(0, p.recruits);
    }
    const me = state.players[actor];
    const opp = state.players[other(actor)];
    if (opp.tower <= 0) {
      setWinner(state, actor, `${nameOf(actor)} побеждает: башня противника разрушена`);
      return;
    }
    if (me.tower >= TOWER_TARGET) {
      setWinner(state, actor, `${nameOf(actor)} побеждает: башня достигла ${TOWER_TARGET}`);
      return;
    }
    if (me.bricks >= RESOURCE_TARGET) {
      setWinner(state, actor, `${nameOf(actor)} побеждает: ${RESOURCE_TARGET} кирпичей`);
      return;
    }
    if (me.gems >= RESOURCE_TARGET) {
      setWinner(state, actor, `${nameOf(actor)} побеждает: ${RESOURCE_TARGET} самоцветов`);
      return;
    }
    if (me.recruits >= RESOURCE_TARGET) {
      setWinner(state, actor, `${nameOf(actor)} побеждает: ${RESOURCE_TARGET} наёмников`);
      return;
    }
    if (me.tower <= 0) {
      setWinner(state, other(actor), `${nameOf(actor)}: башня разрушена`);
    }
  }

  function startTurn(state, key) {
    if (state.winner) return;
    state.turn = key;
    state.lastPlayAgain = false;
    const p = state.players[key];
    p.bricks += p.quarry;
    p.gems += p.magic;
    p.recruits += p.dungeon;
    drawToHand(state, key);
    log(state, key, `${nameOf(key)}: ход ${state.turnNumber}`);
    checkWinner(state, key);
  }

  function endTurn(state, key) {
    if (state.winner) return;
    state.turnNumber += 1;
    startTurn(state, other(key));
  }

  function damageEnemy(state, key, amount) {
    const opp = state.players[other(key)];
    const absorbed = Math.min(opp.wall, amount);
    opp.wall -= absorbed;
    opp.tower -= amount - absorbed;
  }

  function applyEffect(state, key, effect) {
    const me = state.players[key];
    const opp = state.players[other(key)];
    switch (effect.type) {
      case 'tower':
        me.tower += effect.amount;
        break;
      case 'wall':
        me.wall += effect.amount;
        break;
      case 'damage':
        damageEnemy(state, key, effect.amount);
        break;
      case 'directTowerDamage':
        opp.tower -= effect.amount;
        break;
      case 'resource':
        me[effect.resource] = Math.max(0, me[effect.resource] + effect.amount);
        break;
      case 'producer':
        me[effect.producer] = Math.max(0, me[effect.producer] + effect.amount);
        break;
    }
  }

  function canPlay(state, key, handIndex) {
    if (state.winner || state.turn !== key) return false;
    const p = state.players[key];
    const card = CARDS[p.hand[handIndex]];
    if (!card) return false;
    return p[colorResource(card.color)] >= card.cost;
  }

  function playCard(state, key, handIndex) {
    if (state.winner) return { ok: false, error: 'Игра завершена' };
    if (state.turn !== key) return { ok: false, error: 'Сейчас не ваш ход' };
    const p = state.players[key];
    const cardKey = p.hand[handIndex];
    const card = CARDS[cardKey];
    if (!card) return { ok: false, error: 'Нет такой карты' };
    const resource = colorResource(card.color);
    if (p[resource] < card.cost) return { ok: false, error: 'Не хватает ресурса' };
    p[resource] -= card.cost;
    p.hand.splice(handIndex, 1);
    p.discard.push(cardKey);
    log(state, key, `${nameOf(key)}: ${card.name}`);
    for (const effect of card.effects) applyEffect(state, key, effect);
    checkWinner(state, key);
    if (state.winner) return { ok: true, playAgain: false };
    if (card.playAgain) {
      state.lastPlayAgain = true;
      drawToHand(state, key);
      log(state, key, 'Ещё ход');
    } else {
      endTurn(state, key);
    }
    return { ok: true, playAgain: !!card.playAgain };
  }

  function discardCard(state, key, handIndex) {
    if (state.winner) return { ok: false, error: 'Игра завершена' };
    if (state.turn !== key) return { ok: false, error: 'Сейчас не ваш ход' };
    const p = state.players[key];
    const cardKey = p.hand[handIndex];
    if (!cardKey) return { ok: false, error: 'Нет такой карты' };
    const card = CARDS[cardKey];
    p.hand.splice(handIndex, 1);
    p.discard.push(cardKey);
    log(state, key, `${nameOf(key)}: сброс ${card.name}`);
    endTurn(state, key);
    return { ok: true };
  }

  function scoreCard(state, key, handIndex) {
    const me = state.players[key];
    const opp = state.players[other(key)];
    const card = CARDS[state.players[key].hand[handIndex]];
    let score = -card.cost * 0.05;
    for (const effect of card.effects) {
      if (effect.type === 'tower') {
        score += effect.amount * 2;
        if (me.tower + effect.amount >= TOWER_TARGET) score += 1000;
        if (me.tower <= 10) score += effect.amount;
      } else if (effect.type === 'wall') {
        score += effect.amount * 0.5;
        if (me.tower <= 10) score += effect.amount * 0.5;
      } else if (effect.type === 'damage') {
        const towerDamage = Math.max(0, effect.amount - opp.wall);
        score += effect.amount * 1.2;
        if (opp.tower - towerDamage <= 0) score += 1000;
        if (opp.tower <= 10) score += effect.amount;
      } else if (effect.type === 'directTowerDamage') {
        score += effect.amount * 2;
        if (opp.tower - effect.amount <= 0) score += 1000;
      } else if (effect.type === 'resource') {
        score += effect.amount * 0.2;
        if (me[effect.resource] + effect.amount >= RESOURCE_TARGET) score += 1000;
      } else if (effect.type === 'producer') {
        score += effect.amount * 2;
      }
    }
    if (card.playAgain) score += 2;
    return score;
  }

  function aiChooseAction(state) {
    if (state.winner || state.turn !== 'ai') return { type: 'end' };
    const ai = state.players.ai;
    const playable = [];
    ai.hand.forEach((cardKey, i) => {
      if (canPlay(state, 'ai', i)) playable.push(i);
    });
    if (!playable.length) {
      if (!ai.hand.length) return { type: 'end' };
      let discardIndex = 0;
      let maxCost = -1;
      ai.hand.forEach((cardKey, i) => {
        if (CARDS[cardKey].cost > maxCost) {
          maxCost = CARDS[cardKey].cost;
          discardIndex = i;
        }
      });
      return { type: 'discard', handIndex: discardIndex };
    }
    let bestIndex = playable[0];
    let bestScore = -Infinity;
    for (const i of playable) {
      const score = scoreCard(state, 'ai', i);
      if (score > bestScore) {
        bestScore = score;
        bestIndex = i;
      }
    }
    return { type: 'play', handIndex: bestIndex };
  }

  return {
    CARDS,
    HAND_SIZE,
    START_TOWER,
    START_WALL,
    START_PRODUCER,
    START_RESOURCE,
    TOWER_TARGET,
    RESOURCE_TARGET,
    createGame,
    playCard,
    discardCard,
    canPlay,
    aiChooseAction,
    other,
    colorResource,
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ArcomageEngine;
}
