const express = require('express');
const router = express.Router({ mergeParams: true }); // mergeParams to access :id from parent
const { protect } = require('../middleware/authMiddleware');
const { createPlan, listPlans, getPlan } = require('../controllers/settlementPlanController');
const { getGroupPayments } = require('../controllers/paymentController');

router.route('/')
  .post(protect, createPlan)
  .get(protect, listPlans);

router.route('/:planId')
  .get(protect, getPlan);

module.exports = router;
