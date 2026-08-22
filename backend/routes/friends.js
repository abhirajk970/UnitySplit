const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  sendFriendRequest,
  acceptFriendRequest,
  declineFriendRequest,
  unfriend,
  getFriends,
  getIncomingRequests,
  getSentRequests,
  cancelFriendRequest,
} = require('../controllers/friendshipController');

// All routes require authentication
router.use(protect);

/**
 * @openapi
 * /api/friends:
 *   get:
 *     summary: List all accepted friends with profile data and mutual groups
 *     tags: [Friends]
 */
router.get('/', getFriends);

/**
 * @openapi
 * /api/friends/requests:
 *   get:
 *     summary: List incoming PENDING friend requests
 *     tags: [Friends]
 */
router.get('/requests', getIncomingRequests);

/**
 * @openapi
 * /api/friends/sent:
 *   get:
 *     summary: List outgoing PENDING friend requests
 *     tags: [Friends]
 */
router.get('/sent', getSentRequests);

/**
 * @openapi
 * /api/friends/request:
 *   post:
 *     summary: Send a friend request
 *     tags: [Friends]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [userId]
 *             properties:
 *               userId:  { type: string }
 *               message: { type: string, maxLength: 200 }
 */
router.post('/request', sendFriendRequest);

/**
 * @openapi
 * /api/friends/request/{id}:
 *   delete:
 *     summary: Cancel a sent PENDING friend request
 *     tags: [Friends]
 */
router.delete('/request/:id', cancelFriendRequest);

/**
 * @openapi
 * /api/friends/{id}/accept:
 *   put:
 *     summary: Accept an incoming friend request
 *     tags: [Friends]
 */
router.put('/:id/accept', acceptFriendRequest);

/**
 * @openapi
 * /api/friends/{id}/decline:
 *   put:
 *     summary: Decline an incoming friend request
 *     tags: [Friends]
 */
router.put('/:id/decline', declineFriendRequest);

/**
 * @openapi
 * /api/friends/{id}:
 *   delete:
 *     summary: Unfriend — removes an ACCEPTED friendship
 *     tags: [Friends]
 */
router.delete('/:id', unfriend);

module.exports = router;
