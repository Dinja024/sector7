const express = require('express');
const http = require('http');
const path = require('path');
const { WebSocketServer } = require('ws');
const crypto = require('crypto');

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

app.use(express.static(path.join(__dirname, 'public')));

// In-memory room registry: roomCode -> { code, map, players: Map<id, { id, name, side, ws }> }
const rooms = new Map();

function makeRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return rooms.has(code) ? makeRoomCode() : code;
}

function broadcastRoom(room, payload, excludeId = null) {
  const raw = JSON.stringify(payload);
  for (const [pid, p] of room.players.entries()) {
    if (pid !== excludeId && p.ws.readyState === 1) {
      p.ws.send(raw);
    }
  }
}

function broadcastRoster(room) {
  const players = Array.from(room.players.values()).map(p => ({
    id: p.id,
    name: p.name,
    side: p.side
  }));
  broadcastRoom(room, { type: 'room_players', players });
}

wss.on('connection', (ws) => {
  const clientId = crypto.randomUUID().slice(0, 8);
  let currentRoom = null;

  ws.on('message', (data) => {
    let msg;
    try {
      msg = JSON.parse(data.toString());
    } catch {
      return;
    }

    if (msg.type === 'create_room') {
      const code = makeRoomCode();
      const room = {
        code,
        map: msg.map || 'courtyard',
        players: new Map()
      };
      const name = String(msg.name || 'Operative').slice(0, 20);
      const side = msg.side === 'syndicate' ? 'syndicate' : 'vanguard';
      room.players.set(clientId, { id: clientId, name, side, ws });
      rooms.set(code, room);
      currentRoom = room;

      ws.send(JSON.stringify({ type: 'room_joined', code, id: clientId }));
      broadcastRoster(room);
    } else if (msg.type === 'join_room') {
      const code = String(msg.code || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room) {
        ws.send(JSON.stringify({ type: 'error', message: `Room "${code}" not found.` }));
        return;
      }
      if (room.players.size >= 10) {
        ws.send(JSON.stringify({ type: 'error', message: `Room "${code}" is full (10/10).` }));
        return;
      }
      const name = String(msg.name || 'Operative').slice(0, 20);
      const side = msg.side === 'syndicate' ? 'syndicate' : 'vanguard';
      room.players.set(clientId, { id: clientId, name, side, ws });
      currentRoom = room;

      ws.send(JSON.stringify({ type: 'room_joined', code, id: clientId }));
      broadcastRoster(room);
    } else if (msg.type === 'start_match' && currentRoom) {
      if (msg.map) currentRoom.map = msg.map;
      broadcastRoom(currentRoom, { type: 'match_start', map: currentRoom.map });
    } else if (msg.type === 'state' && currentRoom) {
      const p = currentRoom.players.get(clientId);
      if (!p) return;
      broadcastRoom(currentRoom, {
        type: 'state',
        id: clientId,
        name: p.name,
        side: p.side,
        x: msg.x,
        y: msg.y,
        z: msg.z,
        yaw: msg.yaw,
        hp: msg.hp,
        alive: msg.alive
      }, clientId);
    } else if (msg.type === 'hit' && currentRoom) {
      const target = currentRoom.players.get(msg.targetId);
      if (target && target.ws.readyState === 1) {
        target.ws.send(JSON.stringify({
          type: 'hit',
          targetId: msg.targetId,
          dmg: msg.dmg,
          isHS: !!msg.isHS,
          fx: msg.fx,
          fy: msg.fy,
          fz: msg.fz,
          fromId: clientId,
          fromName: msg.fromName || 'Opponent'
        }));
      }
    } else if (msg.type === 'kill' && currentRoom) {
      broadcastRoom(currentRoom, {
        type: 'kill',
        killerId: msg.killerId,
        killerName: msg.killerName,
        victimName: msg.victimName,
        isHS: !!msg.isHS
      });
    }
  });

  ws.on('close', () => {
    if (!currentRoom) return;
    currentRoom.players.delete(clientId);
    broadcastRoom(currentRoom, { type: 'peer_left', id: clientId });
    if (currentRoom.players.size === 0) {
      rooms.delete(currentRoom.code);
    } else {
      broadcastRoster(currentRoom);
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`SECTOR-7 Online Server listening on http://localhost:${PORT}`);
});
