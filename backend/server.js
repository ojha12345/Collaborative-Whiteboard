const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" }
});

const rooms = {}; 
// Structure: { [roomCode]: { users: [], whiteboardData: [], undoneStack: [], password: string|null } }

io.on('connection', (socket) => {
  let currentRoom = null;
  let username = null;

  // Handle room creation with password
  socket.on('create-room', ({ roomCode, username: uname, password }) => {
    if (!roomCode || !uname) return;
    if (rooms[roomCode]) {
      socket.emit('join-error', 'Room already exists');
      return;
    }
    rooms[roomCode] = { users: [], whiteboardData: [], undoneStack: [], password: password || null };
    currentRoom = roomCode;
    username = uname;
    socket.join(roomCode);
    rooms[roomCode].users.push({
      id: socket.id,
      username,
      isOwner: true,
      canDraw: true,
    });
    io.to(roomCode).emit('users-in-room', rooms[roomCode].users);
    socket.emit('init-canvas', rooms[roomCode].whiteboardData);
  });

  // Handle join-room with password check
  socket.on('join-room', ({ roomCode, username: uname, password }) => {
    if (!roomCode || !uname) return;
    if (!rooms[roomCode]) {
      socket.emit('join-error', 'Room does not exist');
      return;
    }
    if (rooms[roomCode].password && rooms[roomCode].password !== password) {
      socket.emit('join-error', 'Incorrect password');
      return;
    }
    currentRoom = roomCode;
    username = uname;
    socket.join(roomCode);

    rooms[roomCode].users.push({
      id: socket.id,
      username,
      isOwner: false,
      canDraw: false,
    });

    io.to(roomCode).emit('users-in-room', rooms[roomCode].users);
    socket.emit('init-canvas', rooms[roomCode].whiteboardData);
  });

  socket.on('set-can-draw', ({ userId, canDraw }) => {
    if (!currentRoom || !rooms[currentRoom]) return;
    const room = rooms[currentRoom];
    const owner = room.users.find(u => u.isOwner && u.id === socket.id);
    if (!owner) return;

    const user = room.users.find(u => u.id === userId);
    if (user) {
      user.canDraw = canDraw;
      io.to(currentRoom).emit('users-in-room', room.users);
    }
  });

  socket.on('draw', (data) => {
    if (!currentRoom || !rooms[currentRoom]) return;
    const user = rooms[currentRoom].users.find(u => u.id === socket.id);
    if (!user?.canDraw) return;
    rooms[currentRoom].whiteboardData.push(data);
    rooms[currentRoom].undoneStack = [];
    io.to(currentRoom).emit('draw', data);
  });

  socket.on('undo', () => {
    if (!currentRoom || !rooms[currentRoom]) return;
    const room = rooms[currentRoom];
    if (room.whiteboardData.length > 0) {
      const undoneEvent = room.whiteboardData.pop();
      room.undoneStack.push(undoneEvent);
      io.to(currentRoom).emit('init-canvas', room.whiteboardData);
    }
  });

  socket.on('redo', () => {
    if (!currentRoom || !rooms[currentRoom]) return;
    const room = rooms[currentRoom];
    if (room.undoneStack.length > 0) {
      const redoneEvent = room.undoneStack.pop();
      room.whiteboardData.push(redoneEvent);
      io.to(currentRoom).emit('init-canvas', room.whiteboardData);
    }
  });

  socket.on('clear', () => {
    if (!currentRoom || !rooms[currentRoom]) return;
    rooms[currentRoom].whiteboardData = [];
    rooms[currentRoom].undoneStack = [];
    io.to(currentRoom).emit('clear');
  });

  socket.on('disconnect', () => {
    if (!currentRoom || !rooms[currentRoom]) return;
    rooms[currentRoom].users = rooms[currentRoom].users.filter(u => u.id !== socket.id);

    if (rooms[currentRoom].users.length > 0 && !rooms[currentRoom].users.some(u => u.isOwner)) {
      rooms[currentRoom].users[0].isOwner = true;
      rooms[currentRoom].users[0].canDraw = true;
    }

    io.to(currentRoom).emit('users-in-room', rooms[currentRoom].users);
    if (rooms[currentRoom].users.length === 0) {
      delete rooms[currentRoom];
    }
    console.log('User disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`Whiteboard backend running on port ${PORT}`);
});