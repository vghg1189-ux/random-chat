const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));

let waitingUser = null;
const partners = new Map();

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('find_partner', () => {
    if (partners.has(socket.id)) return;

    if (waitingUser && waitingUser.id !== socket.id && waitingUser.connected) {
      const partner = waitingUser;
      waitingUser = null;

      partners.set(socket.id, partner.id);
      partners.set(partner.id, socket.id);

      socket.emit('partner_found');
      partner.emit('partner_found');
    } else {
      waitingUser = socket;
      socket.emit('waiting');
    }
  });

  socket.on('chat_message', (msg) => {
    const partnerId = partners.get(socket.id);
    if (partnerId && typeof msg === 'string' && msg.trim().length > 0) {
      io.to(partnerId).emit('chat_message', msg.trim());
    }
  });

  socket.on('leave_chat', () => {
    disconnectPair(socket.id, true);
  });

  socket.on('disconnect', () => {
    if (waitingUser && waitingUser.id === socket.id) {
      waitingUser = null;
    }
    disconnectPair(socket.id, false);
  });

  function disconnectPair(userId, requesterLeft) {
    const partnerId = partners.get(userId);
    if (!partnerId) return;

    partners.delete(userId);
    partners.delete(partnerId);

    if (requesterLeft) {
      io.to(userId).emit('chat_ended', 'لقد أنهيت الدردشة.');
    }
    io.to(partnerId).emit('chat_ended', 'غادر الطرف الآخر الدردشة.');
  }
});

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
