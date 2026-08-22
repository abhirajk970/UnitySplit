const Message = require('../models/Message');
const Group = require('../models/Group');
const { AppError } = require('../middleware/errorHandler');

// @desc    Get paginated messages for a group (cursor-based)
// @route   GET /api/groups/:groupId/messages?after=<lastId>&limit=50
// @access  Private
const getGroupMessages = async (req, res, next) => {
  try {
    const group = await Group.findById(req.params.groupId);
    if (!group) return next(new AppError('Group not found', 404));

    if (!group.members.some((m) => (m._id || m).toString() === req.user.id)) {
      return next(new AppError('Access denied', 403));
    }

    const limit      = Math.min(parseInt(req.query.limit) || 50, 100);
    const threadType = req.query.threadType || 'group';
    const threadId   = req.query.threadId   || null;

    const query = {
      groupId:    req.params.groupId,
      threadType,
    };

    if (threadId) query.threadId = threadId;

    // Cursor pagination — fetch messages older than `after` cursor
    if (req.query.after) {
      query._id = { $lt: req.query.after };
    }

    const messages = await Message.find(query)
      .populate('senderId', 'name email avatar')
      .sort({ _id: -1 })
      .limit(limit);

    // Return in chronological order
    messages.reverse();

    const hasMore   = messages.length === limit;
    const cursor    = messages.length > 0 ? messages[0]._id : null;

    res.status(200).json({
      success: true,
      messages,
      cursor:  cursor?.toString() || null,
      hasMore,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Post a message to a group (HTTP API fallback)
// @route   POST /api/groups/:groupId/messages
// @access  Private
const postGroupMessage = async (req, res, next) => {
  try {
    const { groupId } = req.params;
    const { text, threadType = 'group', threadId = null } = req.body;

    if (!text || !text.trim()) {
      return next(new AppError('Message text is required', 400));
    }

    const group = await Group.findById(groupId);
    if (!group) return next(new AppError('Group not found', 404));

    if (!group.members.some((m) => (m._id || m).toString() === req.user.id)) {
      return next(new AppError('Access denied: not a member of this group', 403));
    }

    const message = await Message.create({
      groupId,
      senderId:   req.user.id,
      text:       text.trim().substring(0, 2000),
      threadType,
      threadId,
      readBy:     [req.user.id],
    });

    await message.populate('senderId', 'name email avatar');

    const messageObj = message.toObject();

    // Broadcast socket event if IO is attached
    if (req.app.locals.io) {
      req.app.locals.io.to(`group:${groupId}`).emit('chat-message', {
        message: messageObj,
      });
    }

    res.status(201).json({
      success: true,
      message: messageObj,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mark messages as read up to a given message ID
// @route   PUT /api/groups/:groupId/messages/read
// @access  Private
const markMessagesRead = async (req, res, next) => {
  try {
    const { upToMessageId } = req.body;
    if (!upToMessageId) return next(new AppError('upToMessageId is required', 400));

    await Message.updateMany(
      {
        groupId: req.params.groupId,
        _id:     { $lte: upToMessageId },
        readBy:  { $ne: req.user.id },
      },
      { $addToSet: { readBy: req.user.id } },
    );

    res.status(200).json({ success: true });
  } catch (error) {
    next(error);
  }
};

module.exports = { getGroupMessages, postGroupMessage, markMessagesRead };
