const test = require('node:test');
const assert = require('node:assert/strict');
require('../../shared/kuttiplay.js');
require('../../android-tv/connect/services/handwriting.js');
require('../../android-tv/connect/local-word.js');
const kp = globalThis.KuttiPlay;

test('Connect rejects stale rounds, malformed input, wrong players and disposed listeners', () => {
  const events = [];
  let packets;
  const bridge = {connected:()=> '3,0,1,1,5', host:()=>3, players:x=>packets=JSON.parse(x)};
  const game = kp.connect('test', bridge);
  assert.deepEqual(game.players.list(),[3,1]);
  assert.equal(game.players.host(),3);
  game.input.onPress((v,p)=>events.push([v,p]));
  const old = game.controller.layout({layout:'ink'},[],3);
  const round = game.controller.layout({layout:'ink'},[],3);
  assert.equal(packets[0].profile.waiting,true);
  assert.equal(packets[2].profile.layout,'ink');
  const input = globalThis.KuttiController;
  for (const packet of ['p'+old+':4','p'+round+':4.5','p'+round+':', 'p'+round+':3:0']) input.press(packet,3);
  input.press('p'+round+':4',1);
  input.press('p'+round+':4',3);
  game.dispose();
  input.press('p'+round+':4',3);
  assert.deepEqual(events,[[4,3]]);
});

test('one presence watcher with cleanup', () => {
  const events = [];
  const session = kp.connect('test',{connected:()=> '2'});
  const stop = session.players.watch(ids=>events.push(ids));
  stop();
  session.dispose();
  assert.deepEqual(events,[[2]]);
});

test('turns follow paired seats even if numbers are nonconsecutive', () => {
  assert.throws(()=>kp.multiplayer.turns([1,1]));
  const turns = kp.multiplayer.turns([4,2]);
  assert.equal(turns.accepts(2),false);
  assert.equal(turns.advance(),2);
  assert.equal(turns.advance(),4);
});

test('local data belongs to one game and profile, errors fail gracefully', () => {
  const db = new Map();
  const backend = {setItem:(k,v)=>db.set(k,v),getItem:k=>db.get(k)??null,removeItem:k=>db.delete(k)};
  const store = kp.storage('math','a',backend);
  assert.equal(store.set('score',8),true);
  assert.equal(store.get('score'),8);
  assert.equal(kp.storage('math','b',backend).get('score'),null);
  assert.equal(kp.storage('read','a',backend).get('score'),null);
  assert.equal(store.set('bad','x'.repeat(65537)),false);
  store.remove('score');
  assert.equal(store.get('score',0),0);
  assert.equal(kp.storage('math','a',{}).set('score',5),false);
});

test('math includes one correct answer and two distinct alternatives', () => {
  for (const table of [0,2,3,5,12]) for (let n=0;n<100;n++) {
    const {text,answer,choices}=kp.math.question(table,()=>n/100);
    const [a,op,b]=text.split(' ');
    assert.equal(answer,op==='×'?a*b:op==='+'?Number(a)+Number(b):a-b);
    assert.ok(choices.includes(answer));
    assert.equal(new Set(choices).size,3);
    assert.ok(choices.every(v=>v>=0&&v<=(table||1)*10));
  }
  assert.throws(()=>kp.math.question(-1));
});

test('ink recognizes numbers and letters, rejects malformed or oversized strokes', () => {
  const recognize = KuttiHandwriting.recognize;
  assert.equal(recognize([[[5,0],[5,9]]]),'1');
  assert.equal(recognize([[[0,0],[9,0],[0,9],[9,9]]],'letters'),'Z');
  assert.equal(recognize([[[0,0],[0,9]],[[9,0],[9,9]],[[0,4],[9,4]]],'letters'),'H');
  for(const sample of [null,[],[[]],[[[NaN,0]]],[Array(1601).fill([0,1])]])assert.equal(recognize(sample),null);
});
test('local audio matching validates model dimensions and rejects different audio', () => {
  const data = require('../../remote/words/Vanakkam.json');
  const model = KuttiSpeechModel.create(data.examples,6.6);
  assert.ok(model.matches(data.examples[0]));
  assert.equal(model.matches(null),false);
  assert.equal(model.matches(data.examples[0].map(row=>row.map(()=>-45))),false);
  assert.throws(()=>KuttiSpeechModel.create([[[]]],6.6));
});
