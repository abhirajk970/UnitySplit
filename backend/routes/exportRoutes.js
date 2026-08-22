const express = require('express');
const router = express.Router({ mergeParams: true });
const { protect } = require('../middleware/authMiddleware');
const { exportGroupReport } = require('../controllers/exportController');

router.get('/export', protect, exportGroupReport);

module.exports = router;
