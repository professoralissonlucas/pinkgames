const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const WebSocket = require('ws');

const root = __dirname;
const mime = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.txt': 'text/plain' };
const rooms = new Map();

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  let file = url.pathname === '/' ? '/index.html' : url.pathname;
  file = path.normalize(file).replace(/^([/\\])+/, '');
  const full = path.join(root, file);
  if (!full.startsWith(root) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    res.writeHead(404); res.end('Not found'); return;
  }
  res.writeHead(200, { 'Content-Type': mime[path.extname(full)] || 'application/octet-stream' });
  fs.createReadStream(full).pipe(res);
});

const wss = new WebSocket.Server({ server });

function code() {
  let value;
  do value = Math.random().toString(36).substring(2, 8).toUpperCase();
  while (rooms.has(value));
  return value;
}

function publicRoom(room) {
  return {
    code: room.code, public: room.public, password: !!room.password,
    hostId: room.hostId, phase: room.phase, round: room.round,
    rounds: room.config.rounds, duration: room.config.duration,
    categories: room.categories, blockHard: room.config.blockHard,
    letter: room.letter, usedLetters: room.usedLetters,
    timerEnd: room.timerEnd, stopBy: room.stopBy,
    players: [...room.players.values()].map(p => ({ id:p.id, nick:p.nick, avatar:p.avatar, score:p.score, connected:p.ws.readyState === WebSocket.OPEN })),
    answers: room.answers, votes: room.votes, challenges: room.challenges,
    ranking: [...room.players.values()].sort((a,b) => b.score-a.score).map(p => ({ id:p.id,nick:p.nick,avatar:p.avatar,score:p.score }))
  };
}

function broadcast(room) {
  const data = JSON.stringify({ type:'room', room:publicRoom(room) });
  for (const p of room.players.values()) if (p.ws.readyState === WebSocket.OPEN) p.ws.send(data);
}

function send(ws, payload) { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(payload)); }

function findRoom(codeValue) { return rooms.get(String(codeValue || '').trim().toUpperCase()); }

wss.on('connection', ws => {
  ws.on('message', raw => {
    let msg; try { msg = JSON.parse(raw); } catch { return; }
    const type = msg.type;

    if (type === 'create') {
      const roomCode = code();
      const id = msg.clientId || crypto.randomUUID();
      const room = {
        code:roomCode, public:!!msg.config.public, password:String(msg.config.password||''), hostId:id,
        config:{ rounds:Number(msg.config.rounds)||10, duration:Number(msg.config.duration)||60, blockHard:!!msg.config.blockHard, limit:Number(msg.config.limit)||12 },
        categories:msg.categories?.length ? msg.categories : ['Nome','Animal','Cor','Fruta','CEP','Objeto','Profissão','Comida','Marca','Filme ou série','Personagem','Esporte'],
        players:new Map(), phase:'lobby', round:0, letter:'', usedLetters:[], timerEnd:0, stopBy:'', answers:{}, votes:{}, challenges:{}
      };
      const player={ id,nick:String(msg.nick).trim().slice(0,12),avatar:msg.avatar||'🎉',score:0,ws };
      room.players.set(id,player); ws.roomCode=roomCode; ws.playerId=id; rooms.set(roomCode,room);
      send(ws,{type:'created',roomCode,clientId:id}); broadcast(room);
      return;
    }

    if (type === 'join') {
      const room = findRoom(msg.roomCode);
      if (!room) return send(ws,{type:'error',message:'Sala não encontrada.'});
      if (room.password && room.password !== msg.password) return send(ws,{type:'error',message:'Senha incorreta.'});
      const nick=String(msg.nick).trim().slice(0,12);
      let player=room.players.get(msg.clientId);
      if (!player && room.players.size >= room.config.limit) return send(ws,{type:'error',message:'A sala está cheia.'});
      if (![...room.players.values()].every(p => p.id === msg.clientId && p.nick === nick) && [...room.players.values()].some(p => p.nick.toLowerCase()===nick.toLowerCase())) return send(ws,{type:'error',message:'Este apelido já está na sala.'});
      if (!player) {
        player={id:msg.clientId||crypto.randomUUID(),nick,avatar:msg.avatar||'🎉',score:0,ws,connected:true}; room.players.set(player.id,player);
      } else { player.nick=nick; player.avatar=msg.avatar||player.avatar; player.ws=ws; player.connected=true; }
      ws.roomCode=room.code; ws.playerId=player.id;
      send(ws,{type:'joined',roomCode:room.code,clientId:player.id}); broadcast(room);
      return;
    }

    const room=findRoom(ws.roomCode); if (!room) return;
    const player=room.players.get(ws.playerId); if (!player) return;

    if (type==='config' && player.id===room.hostId) {
      room.config.rounds=Number(msg.rounds)||room.config.rounds;
      room.config.duration=Number(msg.duration)||room.config.duration;
      room.config.blockHard=!!msg.blockHard;
      room.public=typeof msg.public==='boolean'?msg.public:room.public;
      if (typeof msg.password==='string') room.password=msg.password;
      if (Array.isArray(msg.categories)&&msg.categories.length) room.categories=msg.categories;
      broadcast(room);
    }

    if (type==='start' && player.id===room.hostId) startRound(room);

    if (type==='answer' && room.phase==='playing') {
      room.answers[player.id]=msg.answers||{}; broadcast(room);
    }

    if (type==='stop' && room.phase==='playing') {
      room.phase='evaluation'; room.stopBy=player.nick; room.timerEnd=Date.now(); broadcast(room);
    }

    if (type==='vote') {
      if (room.phase!=='evaluation') return;
      room.votes[player.id]=room.votes[player.id]||{};
      room.votes[player.id][`${msg.target}:${msg.category}`]=msg.status;
      broadcast(room);
    }

    if (type==='challenge') {
      room.challenges[`${msg.target}:${msg.category}`]={ by:player.nick, text:String(msg.text||'').slice(0,160) };
      broadcast(room);
    }

    if (type==='resolve' && player.id===room.hostId) {
      finalizeRound(room);
    }
  });

  ws.on('close', () => {
    const room=rooms.get(ws.roomCode); if (!room) return;
    const player=room.players.get(ws.playerId);
    if (player) player.connected=false;
    broadcast(room);
  });
});

function startRound(room) {
  if (room.round >= room.config.rounds) return finishGame(room);
  let alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').filter(l => !room.usedLetters.includes(l));
  if (room.config.blockHard) alphabet=alphabet.filter(l=>!['K','W','Y','Z'].includes(l));
  if (!alphabet.length) { room.usedLetters=[]; alphabet='ABCDEFGHIJKLMNOPQRSTUVX'.split(''); }
  room.letter=alphabet[Math.floor(Math.random()*alphabet.length)].toUpperCase();
  room.usedLetters.push(room.letter); room.round+=1; room.phase='playing'; room.stopBy=''; room.answers={}; room.votes={}; room.challenges={}; room.timerEnd=Date.now()+room.config.duration*1000;
  broadcast(room);
}

setInterval(() => {
  for (const room of rooms.values()) {
    if (room.phase==='playing' && room.timerEnd && Date.now()>=room.timerEnd) {
      room.phase='evaluation'; room.stopBy='Tempo encerrado'; room.timerEnd=Date.now(); broadcast(room);
    }
  }
},250);

function finalizeRound(room) {
  for (const [targetId, answers] of Object.entries(room.answers)) {
    const player=room.players.get(targetId); if (!player) continue;
    let gained=0;
    for (const category of room.categories) {
      const answer=String(answers[category]||'').trim().toLower();
      if (!answer || !answer.startsWith(room.letter.toLower())) continue;
      const same=[...Object.values(room.answers)].filter(a=>String(a[category]||'').trim().toLower()==answer).length;
      const counts={valid:0,invalid:0,repeated:0};
      for (const vs of Object.values(room.votes)) {
        const vote=vs[`${targetId}:${category}`]; if (vote && counts[vote]!=null) counts[vote]+=1;
      }
      const best=Object.entries(counts).sort((a,b)=>b[1]-a[1])[0];
      const status=best&&best[1]>0?best[0]: (same>1?'repeated':'valid');
      gained += status==='valid'?10:status==='repeated'?5:0;
    }
    player.score += gained;
  }
  room.phase = room.round >= room.config.rounds ? 'finished' : 'ranking';
  broadcast(room);
}

function finishGame(room) { room.phase='finished'; broadcast(room); }

const port=process.env.PORT||3000;
server.listen(port,()=>console.log(`STOP Online em http://localhost:${port}`));