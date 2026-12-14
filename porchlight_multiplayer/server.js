const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const crypto = require('crypto');
const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: true, methods: ['GET','POST'] }, maxHttpBufferSize: 2e6 });
const PORT = process.env.PORT || 3000;
const lobbies = new Map();
const makeCode = () => { let c; do { c = crypto.randomBytes(3).toString('hex').toUpperCase(); } while (lobbies.has(c)); return c; };
const publicList = () => [...lobbies.values()].filter(l => l.visibility === 'public' && !l.started && l.players.size < l.max).map(l => ({ code:l.code, name:l.name, players:l.players.size, max:l.max, host:l.hostName }));
function lobbyInfo(l) { return { code:l.code, name:l.name, visibility:l.visibility, max:l.max, started:l.started, host:l.host, players:[...l.players.values()].map(p=>({id:p.id,name:p.name,host:p.id===l.host})) }; }
function sendLobby(l) { io.to(l.code).emit('lobby:update', lobbyInfo(l)); io.emit('lobbies:list', publicList()); }
function leave(socket) {
  const code = socket.data.code; if (!code) return;
  const l = lobbies.get(code); socket.leave(code); socket.data.code = null;
  if (!l) return;
  l.players.delete(socket.id);
  if (!l.players.size) lobbies.delete(code);
  else { if (l.host === socket.id) l.host = l.players.keys().next().value; sendLobby(l); }
  io.emit('lobbies:list', publicList());
}
app.use(express.static('public'));
app.get('/api/lobbies', (_,res)=>res.json(publicList()));
app.get('/health', (_,res)=>res.json({ok:true, service:'Porch Light multiplayer', lobbies:lobbies.size}));
io.on('connection', socket => {
  socket.emit('lobbies:list', publicList());
  socket.on('lobbies:get', ()=>socket.emit('lobbies:list', publicList()));
  socket.on('lobby:create', (data={}, cb=()=>{}) => {
    leave(socket);
    const name = String(data.name || 'Survivor').slice(0,12);
    const visibility = data.visibility === 'private' ? 'private' : 'public';
    const code = makeCode();
    const l = { code, name: String(data.lobbyName || `${name}'s lobby`).slice(0,28), visibility, max: Math.max(2,Math.min(8,Number(data.max)||(visibility==='public'?8:4))), host:socket.id, hostName:name, started:false, players:new Map(), states:new Map() };
    lobbies.set(code,l); l.players.set(socket.id,{id:socket.id,name,host:true}); socket.data.code=code; socket.data.name=name; socket.join(code);
    cb({ok:true, code, lobby:lobbyInfo(l)}); sendLobby(l);
  });
  socket.on('lobby:join', (data={}, cb=()=>{}) => {
    const code=String(data.code||'').trim().toUpperCase(), l=lobbies.get(code);
    if(!l) return cb({ok:false,error:'That lobby code was not found.'});
    if(l.started) return cb({ok:false,error:'That game has already started.'});
    if(l.players.size>=l.max) return cb({ok:false,error:'That lobby is full.'});
    if(l.visibility==='private' && !data.code) return cb({ok:false,error:'A private lobby needs its code.'});
    leave(socket);
    const name=String(data.name||'Survivor').slice(0,12);
    l.players.set(socket.id,{id:socket.id,name,host:false}); l.states.set(socket.id,{}); socket.data.code=code; socket.data.name=name; socket.join(code);
    cb({ok:true,code,lobby:lobbyInfo(l)}); sendLobby(l);
  });
  socket.on('lobby:start', cb=>{
    const l=lobbies.get(socket.data.code); if(!l) return cb&&cb({ok:false,error:'Lobby no longer exists.'});
    if(l.host!==socket.id) return cb&&cb({ok:false,error:'Only the host can start the game.'});
    l.started=true; io.to(l.code).emit('game:start'); sendLobby(l); if(cb)cb({ok:true});
  });
  socket.on('lobby:leave', ()=>leave(socket));
  socket.on('presence', state=>{
    const l=lobbies.get(socket.data.code); if(!l || !l.started) return;
    l.states.set(socket.id, state && typeof state==='object' ? state : {});
    const peers=[...l.players.values()].map(p=>({peer:p.id,name:p.name,presence:l.states.get(p.id)||{},sameTab:false}));
    io.to(l.code).emit('presence:all', peers);
  });
  socket.on('disconnect',()=>leave(socket));
});
server.listen(PORT,()=>console.log(`Porch Light server listening on ${PORT}`));
