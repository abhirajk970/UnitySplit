const mongoose = require('mongoose');
const User = require('../models/User');
const Group = require('../models/Group');
const Friendship = require('../models/Friendship');
const Transaction = require('../models/Transaction');
const Message = require('../models/Message');
const Payment = require('../models/Payment');
const RecurringExpense = require('../models/RecurringExpense');
const authService = require('./authService');

/**
 * Demo Service
 *
 * Generates a pre-seeded playground workspace for a guest demo user:
 * 1. Creates Guest user + companion users (expires in 24 hours)
 * 2. Creates mutual friendships between Guest and companions
 * 3. Creates TWO groups:
 *    - "Goa Trip 🏖" (Trip Expedition Group)
 *    - "Bandra Shared Apartment 🏡" (Shared Place Group with Recurring Bills & Monthly History)
 * 4. Seeds sample expenses, recurring bills, past monthly history, and chat lounge messages
 */

async function createDemoWorkspace(guestName, ip = null, userAgent = null) {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours from now
    const suffix = Math.random().toString(36).substring(2, 8);

    // ── 1. Create Users ──────────────────────────────────────────────────────
    const guestUser = await User.create([{
      name: `${guestName} (Guest)`,
      email: `guest_${suffix}@unitysplit.demo`,
      password: `guest_pass_${suffix}`,
      upiId: 'guest@upi',
      isDemo: true,
      expiresAt,
    }], { session });

    const alice = await User.create([{
      name: 'Alice Smith (Demo)',
      email: `alice_${suffix}@unitysplit.demo`,
      password: `alice_pass_${suffix}`,
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150',
      upiId: 'alice@okaxis',
      isDemo: true,
      expiresAt,
    }], { session });

    const bob = await User.create([{
      name: 'Bob Jones (Demo)',
      email: `bob_${suffix}@unitysplit.demo`,
      password: `bob_pass_${suffix}`,
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150',
      upiId: 'bob@paytm',
      isDemo: true,
      expiresAt,
    }], { session });

    const charlie = await User.create([{
      name: 'Charlie Brown (Demo)',
      email: `charlie_${suffix}@unitysplit.demo`,
      password: `charlie_pass_${suffix}`,
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
      upiId: 'charlie@ybl',
      isDemo: true,
      expiresAt,
    }], { session });

    const guest   = guestUser[0];
    const uAlice   = alice[0];
    const uBob     = bob[0];
    const uCharlie = charlie[0];

    // ── 2. Create Friendships ────────────────────────────────────────────────
    const friendshipData = [
      { requester: guest._id, recipient: uAlice._id, status: 'ACCEPTED', expiresAt },
      { requester: guest._id, recipient: uBob._id, status: 'ACCEPTED', expiresAt },
      { requester: guest._id, recipient: uCharlie._id, status: 'ACCEPTED', expiresAt },
    ];
    await Friendship.insertMany(friendshipData, { session });

    // ── 3. Create Group 1: Goa Trip 🏖 (Trip Expedition) ─────────────────────
    const tripGroup = await Group.create([{
      name: 'Goa Trip 🏖',
      description: 'A weekend beach getaway with friends!',
      emoji: '🏖',
      groupType: 'TRIP',
      renewalDay: 1,
      members: [guest._id, uAlice._id, uBob._id, uCharlie._id],
      createdBy: guest._id,
      inviteCode: `demo-${suffix}`,
      ledgerVersion: 3,
      expiresAt,
    }], { session });

    const tripGroupDoc = tripGroup[0];

    // Seed Trip Expenses
    const allMembers = [guest._id, uAlice._id, uBob._id, uCharlie._id];

    await Transaction.create([{
      description: 'Villa Booking 🏡',
      amountMinor: 1200000, // ₹12,000
      category: 'Rent',
      splitType: 'EQUAL',
      group: tripGroupDoc._id,
      paidBy: uAlice._id,
      splits: allMembers.map(uid => ({ user: uid, amountMinor: 300000, status: 'APPROVED' })),
      expiresAt,
    }], { session });

    await Transaction.create([{
      description: 'Beach Dinner & Drinks 🍹',
      amountMinor: 400000, // ₹4,000
      category: 'Food',
      splitType: 'EQUAL',
      group: tripGroupDoc._id,
      paidBy: uBob._id,
      splits: allMembers.map(uid => ({ user: uid, amountMinor: 100000, status: 'APPROVED' })),
      expiresAt,
    }], { session });

    await Transaction.create([{
      description: 'Rental Scooters 🛵',
      amountMinor: 150000, // ₹1,500
      category: 'Travel',
      splitType: 'EQUAL',
      group: tripGroupDoc._id,
      paidBy: guest._id,
      splits: allMembers.map(uid => ({ user: uid, amountMinor: 37500, status: 'APPROVED' })),
      expiresAt,
    }], { session });

    // Seed Trip Chat Messages
    await Message.insertMany([
      {
        groupId: tripGroupDoc._id,
        senderId: uAlice._id,
        text: "Hey everyone! Welcome to the group chat for our Goa trip. I've added the villa booking cost.",
        threadType: 'group',
        readBy: allMembers,
        expiresAt,
      },
      {
        groupId: tripGroupDoc._id,
        senderId: uBob._id,
        text: "Awesome, thanks Alice! I just paid for dinner and drinks at the beach diner last night.",
        threadType: 'group',
        readBy: allMembers,
        expiresAt,
      },
    ], { session });

    // ── 4. Create Group 2: Bandra Shared Apartment 🏡 (Shared Place) ─────────
    const houseGroup = await Group.create([{
      name: 'Bandra Shared Apartment 🏡',
      description: 'Flat 302, Sea Crest Apartments. Rent & monthly bills.',
      emoji: '🏡',
      groupType: 'HOUSE',
      renewalDay: 1, // Renews on the 1st of every month
      members: [guest._id, uAlice._id, uBob._id, uCharlie._id],
      createdBy: guest._id,
      inviteCode: `house-${suffix}`,
      ledgerVersion: 12,
      expiresAt,
    }], { session });

    const houseGroupDoc = houseGroup[0];

    // Seed Recurring House Bills
    await RecurringExpense.insertMany([
      {
        groupId: houseGroupDoc._id,
        description: 'Monthly Apartment Rent (3BHK)',
        amountMinor: 4500000, // ₹45,000
        category: 'Rent',
        paidBy: guest._id,
        participants: allMembers,
        frequency: 'MONTHLY',
        nextRunDate: new Date('2026-09-01'),
        renewalDay: 1,
        createdBy: guest._id,
        expiresAt,
      },
      {
        groupId: houseGroupDoc._id,
        description: 'Airtel Fiber 1Gbps WiFi',
        amountMinor: 149900, // ₹1,499
        category: 'Utilities',
        paidBy: uAlice._id,
        participants: allMembers,
        frequency: 'MONTHLY',
        nextRunDate: new Date('2026-09-01'),
        renewalDay: 1,
        createdBy: uAlice._id,
        expiresAt,
      },
      {
        groupId: houseGroupDoc._id,
        description: 'Cook & Maid Monthly Salary',
        amountMinor: 1200000, // ₹12,000
        category: 'Utilities',
        paidBy: uBob._id,
        participants: allMembers,
        frequency: 'MONTHLY',
        nextRunDate: new Date('2026-09-01'),
        renewalDay: 1,
        createdBy: uBob._id,
        expiresAt,
      },
      {
        groupId: houseGroupDoc._id,
        description: 'TATA Power Electricity',
        amountMinor: 420000, // ₹4,200
        category: 'Utilities',
        paidBy: uCharlie._id,
        participants: allMembers,
        frequency: 'MONTHLY',
        nextRunDate: new Date('2026-09-01'),
        renewalDay: 1,
        createdBy: uCharlie._id,
        overrides: [
          { month: '2026-07', amountMinor: 485000, status: 'APPROVED', requestedBy: uCharlie._id }
        ],
        expiresAt,
      },
    ], { session });

    // Seed House Monthly History Transactions (August 2026, July 2026, June 2026)
    const now = new Date();
    const aug2026 = new Date(2026, 7, 5); // Aug 5, 2026
    const jul2026 = new Date(2026, 6, 1); // Jul 1, 2026
    const jun2026 = new Date(2026, 5, 1); // Jun 1, 2026

    // August 2026 (Current Month)
    await Transaction.insertMany([
      {
        description: 'Living Room Bean Bags & Rug 🛋',
        amountMinor: 650000, // ₹6,500
        category: 'Shopping',
        splitType: 'EQUAL',
        group: houseGroupDoc._id,
        paidBy: guest._id,
        splits: allMembers.map(uid => ({ user: uid, amountMinor: 162500, status: 'APPROVED' })),
        expenseDate: aug2026,
        expiresAt,
      },
      {
        description: 'Urban Company House Deep Cleaning 🧹',
        amountMinor: 320000, // ₹3,200
        category: 'Utilities',
        splitType: 'EQUAL',
        group: houseGroupDoc._id,
        paidBy: uAlice._id,
        splits: allMembers.map(uid => ({ user: uid, amountMinor: 80000, status: 'APPROVED' })),
        expenseDate: aug2026,
        expiresAt,
      },
    ], { session });

    // July 2026 (Past Month 1)
    await Transaction.insertMany([
      {
        description: 'July Rent & Maintenance',
        amountMinor: 4500000, // ₹45,000
        category: 'Rent',
        splitType: 'EQUAL',
        group: houseGroupDoc._id,
        paidBy: guest._id,
        splits: allMembers.map(uid => ({ user: uid, amountMinor: 1125000, status: 'APPROVED' })),
        expenseDate: jul2026,
        expiresAt,
      },
      {
        description: 'July Airtel Fiber WiFi',
        amountMinor: 149900, // ₹1,499
        category: 'Utilities',
        splitType: 'EQUAL',
        group: houseGroupDoc._id,
        paidBy: uAlice._id,
        splits: allMembers.map(uid => ({ user: uid, amountMinor: 37475, status: 'APPROVED' })),
        expenseDate: jul2026,
        expiresAt,
      },
      {
        description: 'July Cook & Maid Salary',
        amountMinor: 1200000, // ₹12,000
        category: 'Utilities',
        splitType: 'EQUAL',
        group: houseGroupDoc._id,
        paidBy: uBob._id,
        splits: allMembers.map(uid => ({ user: uid, amountMinor: 300000, status: 'APPROVED' })),
        expenseDate: jul2026,
        expiresAt,
      },
      {
        description: 'July TATA Power Bill (Summer Peak AC)',
        amountMinor: 485000, // ₹4,850
        category: 'Utilities',
        splitType: 'EQUAL',
        group: houseGroupDoc._id,
        paidBy: uCharlie._id,
        splits: allMembers.map(uid => ({ user: uid, amountMinor: 121250, status: 'APPROVED' })),
        expenseDate: jul2026,
        expiresAt,
      },
    ], { session });

    // June 2026 (Past Month 2)
    await Transaction.insertMany([
      {
        description: 'June Rent & Maintenance',
        amountMinor: 4500000, // ₹45,000
        category: 'Rent',
        splitType: 'EQUAL',
        group: houseGroupDoc._id,
        paidBy: guest._id,
        splits: allMembers.map(uid => ({ user: uid, amountMinor: 1125000, status: 'APPROVED' })),
        expenseDate: jun2026,
        expiresAt,
      },
      {
        description: 'June Cook & Maid Salary',
        amountMinor: 1200000, // ₹12,000
        category: 'Utilities',
        splitType: 'EQUAL',
        group: houseGroupDoc._id,
        paidBy: uBob._id,
        splits: allMembers.map(uid => ({ user: uid, amountMinor: 300000, status: 'APPROVED' })),
        expenseDate: jun2026,
        expiresAt,
      },
      {
        description: 'Plumber Visit - Bathroom Repair 🔧',
        amountMinor: 120000, // ₹1,200
        category: 'Other',
        splitType: 'EQUAL',
        group: houseGroupDoc._id,
        paidBy: uBob._id,
        splits: allMembers.map(uid => ({ user: uid, amountMinor: 30000, status: 'APPROVED' })),
        expenseDate: jun2026,
        expiresAt,
      },
    ], { session });

    // House Lounge Chat Messages
    await Message.insertMany([
      {
        groupId: houseGroupDoc._id,
        senderId: guest._id,
        text: "Hey flatmates! Welcome to the Bandra Apartment workspace on UnitySplit. All rent & monthly bills are listed under Recurring Bills.",
        threadType: 'group',
        readBy: allMembers,
        expiresAt,
      },
      {
        groupId: houseGroupDoc._id,
        senderId: uAlice._id,
        text: "Super clean! I paid the Urban Company cleaning bill yesterday, added it to August.",
        threadType: 'group',
        readBy: allMembers,
        expiresAt,
      },
    ], { session });

    // ── 5. Seed Pending Payment Proposal for Demo ─────────────────────────────
    await Payment.create([{
      groupId: tripGroupDoc._id,
      fromUserId: uCharlie._id,
      toUserId: guest._id,
      amountMinor: 100000, // ₹1,000.00
      status: 'PROPOSED',
      note: 'Sent ₹1,000 via UPI (GPay ref #998234) for villa share',
      expiresAt,
    }], { session });

    await session.commitTransaction();
    session.endSession();

    // ── 6. Issue Tokens ──────────────────────────────────────────────────────
    const tokenMeta = { ip, userAgent };
    const { accessToken, refreshToken } = await authService.createSession(guest, tokenMeta);

    return {
      user: {
        _id: guest._id,
        name: guest.name,
        email: guest.email,
        avatar: guest.avatar,
        currencyPreference: guest.currencyPreference,
        isDemo: true,
      },
      accessToken,
      refreshToken,
    };

  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    throw error;
  }
}

module.exports = { createDemoWorkspace };
