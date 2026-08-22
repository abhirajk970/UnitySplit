const Friendship = require('../models/Friendship');
const User = require('../models/User');
const Group = require('../models/Group');
const { AppError } = require('../middleware/errorHandler');

// ── Helpers ────────────────────────────────────────────────────────────────────

/**
 * Build a public user profile object (strip password).
 */
function publicProfile(user) {
  return {
    _id:    user._id,
    name:   user.name,
    email:  user.email,
    avatar: user.avatar,
    bio:    user.bio,
  };
}

/**
 * Find an existing friendship document between two users (in either direction).
 */
async function findFriendship(userA, userB) {
  return Friendship.findOne({
    $or: [
      { requester: userA, recipient: userB },
      { requester: userB, recipient: userA },
    ],
  });
}

// ── Controllers ────────────────────────────────────────────────────────────────

// @desc    Send a friend request
// @route   POST /api/friends/request
// @access  Private
const sendFriendRequest = async (req, res, next) => {
  try {
    const { userId, message = '' } = req.body;
    const requesterId = req.user.id;

    if (!userId) return next(new AppError('userId is required', 400));
    if (userId === requesterId) return next(new AppError('You cannot send a friend request to yourself', 400));

    // Check recipient exists
    const recipient = await User.findById(userId).select('name avatar');
    if (!recipient) return next(new AppError('User not found', 404));

    // Check for existing relationship
    const existing = await findFriendship(requesterId, userId);
    if (existing) {
      if (existing.status === 'ACCEPTED')  return next(new AppError('You are already friends', 409));
      if (existing.status === 'PENDING')   return next(new AppError('Friend request already sent', 409));
      if (existing.status === 'BLOCKED')   return next(new AppError('Unable to send request', 403));
      if (existing.status === 'DECLINED') {
        // Allow re-send by resetting the existing record
        existing.status  = 'PENDING';
        existing.message = message;
        // Swap requester/recipient so new request is from current user
        existing.requester = requesterId;
        existing.recipient = userId;
        await existing.save();
        return res.status(200).json({ success: true, message: 'Friend request re-sent', friendship: existing });
      }
    }

    const friendship = await Friendship.create({
      requester: requesterId,
      recipient: userId,
      message:   message.trim().substring(0, 200),
    });

    res.status(201).json({
      success: true,
      message: `Friend request sent to ${recipient.name}`,
      friendship,
    });
  } catch (error) {
    if (error.code === 11000) {
      return next(new AppError('Friend request already exists', 409));
    }
    next(error);
  }
};

// @desc    Accept an incoming friend request
// @route   PUT /api/friends/:id/accept
// @access  Private
const acceptFriendRequest = async (req, res, next) => {
  try {
    const friendship = await Friendship.findById(req.params.id);
    if (!friendship) return next(new AppError('Friend request not found', 404));

    // Only recipient can accept
    if (friendship.recipient.toString() !== req.user.id) {
      return next(new AppError('You can only accept requests sent to you', 403));
    }
    if (friendship.status !== 'PENDING') {
      return next(new AppError(`Request is already ${friendship.status.toLowerCase()}`, 400));
    }

    friendship.status = 'ACCEPTED';
    await friendship.save();

    const requester = await User.findById(friendship.requester).select('name avatar bio');
    res.status(200).json({
      success: true,
      message: `You are now friends with ${requester.name}`,
      friend:  publicProfile(requester),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Decline an incoming friend request
// @route   PUT /api/friends/:id/decline
// @access  Private
const declineFriendRequest = async (req, res, next) => {
  try {
    const friendship = await Friendship.findById(req.params.id);
    if (!friendship) return next(new AppError('Friend request not found', 404));

    if (friendship.recipient.toString() !== req.user.id) {
      return next(new AppError('You can only decline requests sent to you', 403));
    }
    if (friendship.status !== 'PENDING') {
      return next(new AppError(`Request is already ${friendship.status.toLowerCase()}`, 400));
    }

    friendship.status = 'DECLINED';
    await friendship.save();

    res.status(200).json({ success: true, message: 'Friend request declined' });
  } catch (error) {
    next(error);
  }
};

// @desc    Unfriend — delete the friendship document
// @route   DELETE /api/friends/:id
// @access  Private
const unfriend = async (req, res, next) => {
  try {
    const friendship = await Friendship.findById(req.params.id);
    if (!friendship) return next(new AppError('Friendship not found', 404));

    const userId = req.user.id;
    const isParty = [friendship.requester.toString(), friendship.recipient.toString()].includes(userId);
    if (!isParty) return next(new AppError('Not authorized', 403));

    await friendship.deleteOne();
    res.status(200).json({ success: true, message: 'Unfriended successfully' });
  } catch (error) {
    next(error);
  }
};

// @desc    List all accepted friends with profile data
// @route   GET /api/friends
// @access  Private
const getFriends = async (req, res, next) => {
  try {
    const userId = req.user.id;

    const friendships = await Friendship.find({
      status: 'ACCEPTED',
      $or: [{ requester: userId }, { recipient: userId }],
    })
      .populate('requester', 'name email avatar bio')
      .populate('recipient', 'name email avatar bio')
      .sort({ updatedAt: -1 });

    // Compute mutual groups count for each friend
    const myGroups = await Group.find({ members: userId }).select('members');
    const myGroupIds = myGroups.map((g) => g._id.toString());

    const friends = await Promise.all(friendships.map(async (f) => {
      const friend = f.requester._id.toString() === userId
        ? f.recipient
        : f.requester;

      // Count groups this friend is also in
      const mutualGroups = myGroups.filter((g) =>
        g.members.some((m) => m.toString() === friend._id.toString()),
      ).length;

      return {
        friendshipId: f._id,
        since:        f.updatedAt,
        ...publicProfile(friend),
        email:        friend.email,
        mutualGroups,
      };
    }));

    res.status(200).json({ success: true, count: friends.length, friends });
  } catch (error) {
    next(error);
  }
};

// @desc    List incoming PENDING friend requests
// @route   GET /api/friends/requests
// @access  Private
const getIncomingRequests = async (req, res, next) => {
  try {
    const requests = await Friendship.find({
      recipient: req.user.id,
      status:    'PENDING',
    })
      .populate('requester', 'name email avatar bio')
      .sort({ createdAt: -1 });

    const formatted = requests.map((r) => ({
      friendshipId: r._id,
      message:      r.message,
      createdAt:    r.createdAt,
      from:         publicProfile(r.requester),
    }));

    res.status(200).json({ success: true, count: formatted.length, requests: formatted });
  } catch (error) {
    next(error);
  }
};

// @desc    List outgoing PENDING friend requests
// @route   GET /api/friends/sent
// @access  Private
const getSentRequests = async (req, res, next) => {
  try {
    const sent = await Friendship.find({
      requester: req.user.id,
      status:    'PENDING',
    })
      .populate('recipient', 'name email avatar bio')
      .sort({ createdAt: -1 });

    const formatted = sent.map((r) => ({
      friendshipId: r._id,
      message:      r.message,
      createdAt:    r.createdAt,
      to:           publicProfile(r.recipient),
    }));

    res.status(200).json({ success: true, count: formatted.length, sent: formatted });
  } catch (error) {
    next(error);
  }
};

// @desc    Cancel a sent (PENDING) friend request
// @route   DELETE /api/friends/request/:id
// @access  Private
const cancelFriendRequest = async (req, res, next) => {
  try {
    const friendship = await Friendship.findById(req.params.id);
    if (!friendship) return next(new AppError('Request not found', 404));

    if (friendship.requester.toString() !== req.user.id) {
      return next(new AppError('You can only cancel requests you sent', 403));
    }
    if (friendship.status !== 'PENDING') {
      return next(new AppError('Can only cancel pending requests', 400));
    }

    await friendship.deleteOne();
    res.status(200).json({ success: true, message: 'Friend request cancelled' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  sendFriendRequest,
  acceptFriendRequest,
  declineFriendRequest,
  unfriend,
  getFriends,
  getIncomingRequests,
  getSentRequests,
  cancelFriendRequest,
};
