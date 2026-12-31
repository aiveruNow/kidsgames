// KuttiPlay TV SDK v1. One session and one input listener per game document.
(function (root) {
  'use strict';
  const colors = Object.freeze(['#ff737b', '#65aeff', '#ffd23f', '#62da8b']);
  const symbols = Object.freeze([...'0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', null, null, null, 'Æ', 'Ø', 'Å', '10']);
  const seat = n => Number.isInteger(n) && n >= 1 && n <= colors.length;

  function question(table = 0, random = Math.random) {
    if (!Number.isInteger(table) || table < 0 || table > 12) throw RangeError('table');
    const pick = n => Math.floor(random() * n);
    const a = 1 + pick(10), b = pick(a + 1), subtract = pick(2);
    const answer = table ? a * table : subtract ? a - b : a;
    const text = table ? a + ' × ' + table : subtract ? a + ' − ' + b : (a-b) + ' + ' + b;
    const pool = [];
    for (let n = Math.max(0, answer-3); n <= Math.min((table || 1)*10, answer+3); n++) {
      if (n !== answer) pool.push(n);
    }
    const take = () => pool.splice(pick(pool.length), 1)[0];
    return {text, answer, choices: [answer, take(), take()].sort((x,y) => x-y)};
  }

  function turns(ids) {
    const order = Array.from(ids);
    if (!order.length || !order.every(seat) || new Set(order).size !== order.length) throw RangeError('players');
    let index = 0;
    return Object.freeze({
      get current() { return order[index]; },
      accepts: id => order[index] === id,
      advance() { index = (index + 1) % order.length; return order[index]; }
    });
  }

  // Local JSON only. No fallback from one profile to another.
  function storage(game, profile, backend) {
    function valid(s) {
      if (typeof s !== 'string' || !/^[a-zA-Z0-9._-]{1,80}$/.test(s)) throw Error('Invalid storage key');
      return s;
    }
    const prefix = 'kp.game.v1:' + valid(game) + ':' + valid(profile) + ':';
    const store = () => backend || root.localStorage;
    return Object.freeze({
      get(key, fallback = null) {
        valid(key);
        try {
          const raw = store().getItem(prefix + key);
          return raw === null ? fallback : JSON.parse(raw);
        } catch { return fallback; }
      },
      set(key, value) {
        valid(key);
        try {
          const raw = JSON.stringify(value);
          if (!raw || raw.length > 65536) return false;
          store().setItem(prefix + key, raw);
          return true;
        } catch { return false; }
      },
      remove(key) {
        valid(key);
        try { store().removeItem(prefix + key); return true; } catch { return false; }
      }
    });
  }

  let sequence = 0, disposeCurrent;
  function connect(game, bridge = root.KuttiRemote) {
    if (!/^[a-z0-9-]{1,80}$/.test(game)) throw Error('Invalid game');
    disposeCurrent?.();
    let closed = false, listener, round, active, timer, previous;
    const list = () => [...new Set(String(bridge?.connected?.() || '').split(',').map(Number).filter(seat))];
    function watch(callback, interval = 400) {
      if (closed) throw Error('Closed');
      clearInterval(timer);
      previous = undefined;
      const check = () => {
        const ids = list(), key = ids.join(',');
        if (key !== previous) { previous = key; callback(ids); }
      };
      timer = setInterval(check, Math.max(250, interval));
      const handle = timer;
      check();
      return () => clearInterval(handle);
    }
    const input = {
      press(packet, player) {
        if (closed || !listener || (active && player !== active)) return;
        const match = /^p([0-9]{1,14}):(0|[1-9][0-9]{0,2})$/.exec(packet);
        if (match && match[1] === String(round)) listener(Number(match[2]), player);
      }
    };
    root.KuttiController = input;
    function layout(profile, items = [], player = 0) {
      if (closed || (player !== 0 && !seat(player)) || !Array.isArray(items) || items.length > 30)
        throw Error('Invalid layout or closed session');
      active = player;
      sequence = round = Math.max(sequence + 1, Date.now());
      const packet = {game, round, profile: {...profile, version: 1}, items};
      if (player && bridge?.players) {
        const own = colors.map((_,i) => i+1 === player ? packet : {
          game, round, profile: {version:1, waiting:true, layout:'numbers', title:'…'}, items:['…']
        });
        bridge.players(JSON.stringify(own));
      } else bridge?.layout?.(JSON.stringify(packet));
      return round;
    }
    function dispose() {
      closed = true;
      clearInterval(timer);
      listener = null;
      if (root.KuttiController === input) delete root.KuttiController;
      root.removeEventListener?.('pagehide', dispose);
    }
    disposeCurrent = dispose;
    root.addEventListener?.('pagehide', dispose);
    return Object.freeze({
      players: Object.freeze({list, watch, host: () => Number(bridge?.host?.()) || 0}),
      controller: Object.freeze({layout}),
      input: Object.freeze({onPress(fn) { listener = fn; }}),
      storage: profile => storage(game, profile),
      dispose
    });
  }
let ctx;
function feedback(win){
 try{
  ctx??=new AudioContext();
  ctx.resume().catch(()=>{});
  function blip(delay,from,to,duration,volume){
   const t=ctx.currentTime+delay,o=ctx.createOscillator(),g=ctx.createGain();
   o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(to,t+duration*.75);
   g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(volume,t+.012);
   g.gain.exponentialRampToValueAtTime(.0001,t+duration);
   o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+duration);
  }
  if(win){blip(0,610,1080,.23,.17);blip(.13,1150,1590,.38,.14);blip(.17,2300,3180,.25,.034)}
  else{blip(0,420,245,.21,.18);blip(.19,310,168,.32,.16)}
 }catch{}
}

  function closeAudio() {
    ctx?.close().catch(() => {});
    ctx = null;
  }
  root.addEventListener?.('pagehide', closeAudio);
  root.KuttiPlay = Object.freeze({
    version: 1, connect, colors, symbols, storage,
    math: Object.freeze({question}),
    multiplayer: Object.freeze({turns}),
    audio: Object.freeze({feedback, close: closeAudio})
  });
})(globalThis);
