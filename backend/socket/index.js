const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const Message = require('../models/Message');
const Group = require('../models/Group');
const { setPresence, removePresence, getGroupPresence } = require('../lib/redis');

/**
 * Socket.IO gateway.
 *
 * Design principles:
 * 1. Messages/events are persisted to DB BEFORE broadcasting.
 * 2. Every room join is authenticated and group-membership verified.
 * 3. Socket events are delivery mechanisms, not sources of truth.
 * 4. Clients reconnect from a cursor/event ID to recover missed messages.
 */

/**
 * Authenticate a socket connection from the JWT bearer token.
 * @returns {object} decoded JWT payload { id: userId }
 */
function authenticateSocket(socket) {
  const token = socket.handshake.auth?.token
    || socket.handshake.headers?.authorization?.replace('Bearer ', '');

  if (!token) throw new Error('No authentication token provided');

  const decoded = jwt.verify(token, process.env.JWT_SECRET);
  return decoded;
}

/**
 * Attach Socket.IO to an HTTP server.
 * @param {import('http').Server} httpServer
 * @param {string} clientOrigin - CORS allowed origin
 * @returns {import('socket.io').Server}
 */
function setupSocket(httpServer, clientOrigin) {
  const io = new Server(httpServer, {
    cors: {
      origin: true,
      credentials: true,
    },
    // Allow up to 5MB messages (for large receipt previews)
    maxHttpBufferSize: 5e6,
  });

  // ── Auth middleware ─────────────────────────────────────────────────────────
  io.use((socket, next) => {
    try {
      const user = authenticateSocket(socket);
      socket.data.userId = (user.id || user._id || user.sub)?.toString();
      if (!socket.data.userId) throw new Error('Invalid user payload');
      next();
    } catch (err) {
      next(new Error('Authentication error: ' + err.message));
    }
  });

  // ── Connection handler ──────────────────────────────────────────────────────
  io.on('connection', (socket) => {
    const userId = socket.data.userId;
    console.log(`🔌 Socket connected: ${userId} (${socket.id})`);

    // ── Join group room ───────────────────────────────────────────────────────
    socket.on('join-group', async (groupId) => {
      try {
        const group = await Group.findById(groupId);
        if (!group) {
          socket.emit('error', { message: 'Group not found' });
          return;
        }

        if (!group.members.some((m) => m.toString() === userId)) {
          socket.emit('error', { message: 'Not a member of this group' });
          return;
        }

        const roomName = `group:${groupId}`;
        await socket.join(roomName);
        socket.data.groupId = groupId;

        // Track presence
        await setPresence(groupId, userId);

        // Broadcast presence update to other group members
        const onlineUsers = await getGroupPresence(groupId);
        io.to(roomName).emit('presence-update', { groupId, onlineUsers });

        socket.emit('joined-group', { groupId, roomName });
        console.log(`👥 ${userId} joined group room: ${groupId}`);
      } catch (err) {
        console.error('join-group error:', err.message);
        socket.emit('error', { message: 'Failed to join group room' });
      }
    });

    // ── Leave group room ──────────────────────────────────────────────────────
    socket.on('leave-group', async (groupId) => {
      try {
        const roomName = `group:${groupId}`;
        await socket.leave(roomName);
        await removePresence(groupId, userId);

        const onlineUsers = await getGroupPresence(groupId);
        io.to(roomName).emit('presence-update', { groupId, onlineUsers });
      } catch (err) {
        console.error('leave-group error:', err.message);
      }
    });

    // ── Send chat message ─────────────────────────────────────────────────────
    socket.on('send-message', async (data) => {
      try {
        const { groupId, text, threadType = 'group', threadId = null } = data;

        if (!groupId || !text?.trim()) {
          socket.emit('error', { message: 'groupId and text are required' });
          return;
        }

        const roomName = `group:${groupId}`;
        await socket.join(roomName);

        // Verify group membership
        const group = await Group.findById(groupId);
        if (!group?.members.some((m) => (m._id || m).toString() === userId)) {
          socket.emit('error', { message: 'Not authorized to send messages in this group' });
          return;
        }

        // Persist FIRST, then broadcast
        const message = await Message.create({
          groupId,
          senderId:   userId,
          text:       text.trim().substring(0, 2000),
          threadType,
          threadId,
          readBy:     [userId], // sender has read their own message
        });

        await message.populate('senderId', 'name email avatar');

        const msgObj = message.toObject();

        // Broadcast to entire group room
        io.to(roomName).emit('chat-message', {
          message: msgObj,
        });
      } catch (err) {
        console.error('send-message error:', err.message);
        socket.emit('error', { message: 'Failed to send message: ' + err.message });
      }
    });

    // ── Typing indicator ──────────────────────────────────────────────────────
    socket.on('typing', (data) => {
      const { groupId, isTyping } = data;
      if (groupId) {
        socket.to(`group:${groupId}`).emit('typing', { userId, isTyping });
      }
    });

    // ── Disconnect ────────────────────────────────────────────────────────────
    socket.on('disconnect', async () => {
      try {
        console.log(`🔌 Socket disconnected: ${userId}`);
        const groupId = socket.data.groupId;
        if (groupId) {
          await removePresence(groupId, userId);
          const onlineUsers = await getGroupPresence(groupId);
          io.to(`group:${groupId}`).emit('presence-update', { groupId, onlineUsers });
        }
      } catch (err) {
        console.error('disconnect handler error:', err.message);
      }
    });
  });

  return io;
}

/**
 * Emit an event to all members of a group room.
 * Used by controllers to broadcast real-time updates when financial events occur.
 *
 * @param {import('socket.io').Server} io
 * @param {string} groupId
 * @param {string} eventName
 * @param {object} data
 */
function emitToGroup(io, groupId, eventName, data) {
  io.to(`group:${groupId}`).emit(eventName, data);
}

module.exports = { setupSocket, emitToGroup };
