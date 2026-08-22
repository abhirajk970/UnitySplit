/**
 * Receipt OCR Worker (BullMQ)
 *
 * Processes receipt import jobs from the 'receipt-ocr' queue.
 * Each job: fetch Cloudinary URL → call Mindee → update ReceiptImport → emit Socket.IO event.
 *
 * Features:
 * - Exponential backoff retries (3 attempts)
 * - Dead-letter handling (marks record FAILED on exhaustion)
 * - Duplicate detection via job deduplication (jobId = receiptImportId)
 *
 * Usage: Run as a separate process: node workers/receiptWorker.js
 * In development: automatically imported by server.js
 */

const { Worker, Queue, QueueEvents } = require('bullmq');
const mongoose = require('mongoose');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const REDIS_CONNECTION = process.env.UPSTASH_REDIS_REST_URL
  ? null  // BullMQ needs raw Redis, not Upstash REST. See note below.
  : { host: process.env.REDIS_HOST || 'localhost', port: parseInt(process.env.REDIS_PORT) || 6379 };

/**
 * NOTE on Upstash compatibility:
 * Upstash REST API is NOT compatible with BullMQ (which requires raw Redis commands/pub-sub).
 * For the BullMQ queue, use either:
 *   a) Upstash Redis with the ioredis client (UPSTASH_REDIS_TLS_URL)
 *   b) A local Redis instance
 *   c) Render Redis / Railway Redis
 *
 * We gracefully fall back to in-process async execution if Redis isn't available.
 */

const QUEUE_NAME = 'receipt-ocr';

let receiptQueue = null;
let receiptWorker = null;
let useQueue = false;

/**
 * Initialize the BullMQ queue and worker.
 * Silently skips if Redis is not available (falls back to inline processing).
 * @param {object} [ioredisClient] - Optional pre-configured ioredis client
 */
async function initReceiptWorker(ioredisClient) {
  if (!ioredisClient && !REDIS_CONNECTION) {
    console.warn('⚠️  BullMQ: Redis not configured. Receipt jobs will run inline (no retry).');
    return;
  }

  try {
    const connection = ioredisClient || REDIS_CONNECTION;

    receiptQueue = new Queue(QUEUE_NAME, { connection });

    receiptWorker = new Worker(
      QUEUE_NAME,
      async (job) => {
        const { receiptImportId, cloudinaryUrl } = job.data;

        // Lazy-load models (worker may run in separate process)
        const ReceiptImport = require('../models/ReceiptImport');
        const { processReceiptFromUrl } = require('../services/mindeeService');

        console.log(`🔄 Processing receipt job ${job.id}: ${receiptImportId}`);

        const extracted = await processReceiptFromUrl(cloudinaryUrl);

        await ReceiptImport.findByIdAndUpdate(receiptImportId, {
          status:            'REVIEW',
          merchant:          extracted.merchant,
          receiptDate:       extracted.receiptDate,
          currency:          extracted.currency,
          subtotalMinor:     extracted.subtotalMinor,
          taxMinor:          extracted.taxMinor,
          discountMinor:     extracted.discountMinor,
          totalMinor:        extracted.totalMinor,
          confidence:        extracted.confidence,
          extractionWarnings: extracted.extractionWarnings,
          items:             extracted.items,
          rawMindeeResponse: extracted.rawMindeeResponse,
        });

        console.log(`✅ Receipt ${receiptImportId} processed → REVIEW`);
        return { receiptImportId, status: 'REVIEW' };
      },
      {
        connection,
        concurrency: 3,
        // Retry with exponential backoff
        settings: {
          backoffStrategy: (attemptsMade) => Math.min(attemptsMade * 5000, 30000),
        },
      },
    );

    receiptWorker.on('failed', async (job, err) => {
      console.error(`❌ Receipt job ${job.id} failed (attempt ${job.attemptsMade}):`, err.message);

      // On final failure, mark record as FAILED
      if (job.attemptsMade >= (job.opts.attempts || 3)) {
        const ReceiptImport = require('../models/ReceiptImport');
        await ReceiptImport.findByIdAndUpdate(job.data.receiptImportId, {
          status:       'FAILED',
          errorMessage: err.message,
        });
      }
    });

    receiptWorker.on('completed', (job) => {
      console.log(`✔ Receipt job ${job.id} completed`);
    });

    useQueue = true;
    console.log('✅ BullMQ receipt-ocr worker started');
  } catch (err) {
    console.warn('⚠️  BullMQ init failed:', err.message, '→ falling back to inline processing');
  }
}

/**
 * Enqueue a receipt import job.
 * Falls back to inline processing if queue isn't available.
 *
 * @param {string} receiptImportId
 * @param {string} cloudinaryUrl
 * @param {object} [io] - Socket.IO server for emitting receipt-ready event
 */
async function enqueueReceiptJob(receiptImportId, cloudinaryUrl, io) {
  if (useQueue && receiptQueue) {
    await receiptQueue.add(
      'process-receipt',
      { receiptImportId, cloudinaryUrl },
      {
        jobId:    receiptImportId, // deduplicate by receiptImportId
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: { age: 24 * 3600 },
        removeOnFail:     { age: 7 * 24 * 3600 },
      },
    );
    console.log(`📬 Receipt job enqueued: ${receiptImportId}`);
  } else {
    // Fallback: run inline without retry
    setImmediate(async () => {
      try {
        const ReceiptImport = require('../models/ReceiptImport');
        const { processReceiptFromUrl } = require('../services/mindeeService');

        const extracted = await processReceiptFromUrl(cloudinaryUrl);

        await ReceiptImport.findByIdAndUpdate(receiptImportId, {
          status:            'REVIEW',
          merchant:          extracted.merchant,
          receiptDate:       extracted.receiptDate,
          currency:          extracted.currency,
          subtotalMinor:     extracted.subtotalMinor,
          taxMinor:          extracted.taxMinor,
          discountMinor:     extracted.discountMinor,
          totalMinor:        extracted.totalMinor,
          confidence:        extracted.confidence,
          extractionWarnings: extracted.extractionWarnings,
          items:             extracted.items,
          rawMindeeResponse: extracted.rawMindeeResponse,
        });

        console.log(`✅ Receipt ${receiptImportId} processed inline → REVIEW`);

        // Emit Socket.IO event if io is available
        if (io) {
          const record = await require('../models/ReceiptImport').findById(receiptImportId);
          if (record) {
            io.to(`group:${record.groupId}`).emit('receipt-ready', {
              receiptImportId,
              groupId:    record.groupId.toString(),
              confidence: record.confidence,
              totalMinor: record.totalMinor,
            });
          }
        }
      } catch (err) {
        console.error(`❌ Inline receipt processing failed for ${receiptImportId}:`, err.message);
        const ReceiptImport = require('../models/ReceiptImport');
        await ReceiptImport.findByIdAndUpdate(receiptImportId, {
          status:       'FAILED',
          errorMessage: err.message,
        });
      }
    });
  }
}

module.exports = { initReceiptWorker, enqueueReceiptJob };
