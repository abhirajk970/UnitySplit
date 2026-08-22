const swaggerJsdoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'UnitySplit API',
      version: '2.0.0',
      description:
        'Real-time collaborative expense splitting platform with immutable ledger, versioned settlement plans, receipt import via Mindee, and Socket.IO live updates.',
      contact: {
        name: 'UnitySplit',
      },
    },
    servers: [
      {
        url: process.env.NODE_ENV === 'production'
          ? 'https://your-production-domain.com'
          : `http://localhost:${process.env.PORT || 5000}`,
        description: process.env.NODE_ENV === 'production' ? 'Production' : 'Development',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'JWT access token. Obtain from POST /api/auth/login',
        },
      },
      schemas: {
        Group: {
          type: 'object',
          properties: {
            _id:           { type: 'string', example: '64a9b2...' },
            name:          { type: 'string', example: 'Goa Trip 2026' },
            description:   { type: 'string' },
            emoji:         { type: 'string', example: '🏖️' },
            currency:      { type: 'string', enum: ['INR', 'USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD'] },
            members:       { type: 'array', items: { $ref: '#/components/schemas/UserRef' } },
            inviteCode:    { type: 'string', example: 'jB_8aLkP' },
            ledgerVersion: { type: 'integer', example: 7 },
            isArchived:    { type: 'boolean' },
          },
        },
        UserRef: {
          type: 'object',
          properties: {
            _id:    { type: 'string' },
            name:   { type: 'string' },
            email:  { type: 'string' },
            avatar: { type: 'string' },
          },
        },
        Expense: {
          type: 'object',
          properties: {
            _id:         { type: 'string' },
            description: { type: 'string' },
            amountMinor: { type: 'integer', description: 'Amount in minor units (paise). Divide by 100 for display.' },
            category:    { type: 'string' },
            splitType:   { type: 'string', enum: ['EQUAL', 'EXACT', 'PERCENTAGE'] },
            paidBy:      { $ref: '#/components/schemas/UserRef' },
          },
        },
        Payment: {
          type: 'object',
          properties: {
            _id:         { type: 'string' },
            groupId:     { type: 'string' },
            fromUserId:  { $ref: '#/components/schemas/UserRef' },
            toUserId:    { $ref: '#/components/schemas/UserRef' },
            amountMinor: { type: 'integer' },
            status:      { type: 'string', enum: ['PROPOSED', 'CONFIRMED', 'REJECTED'] },
            note:        { type: 'string' },
          },
        },
        SettlementPlan: {
          type: 'object',
          properties: {
            _id:           { type: 'string' },
            groupId:       { type: 'string' },
            name:          { type: 'string', example: 'Goa Trip — Final Plan v3' },
            ledgerVersion: { type: 'integer' },
            status:        { type: 'string', enum: ['ACTIVE', 'STALE', 'ARCHIVED'] },
            edges: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  from:        { $ref: '#/components/schemas/UserRef' },
                  to:          { $ref: '#/components/schemas/UserRef' },
                  amountMinor: { type: 'integer' },
                },
              },
            },
          },
        },
        Error: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            message: { type: 'string' },
          },
        },
      },
    },
    security: [{ bearerAuth: [] }],
  },
  apis: [
    './routes/*.js',
    './controllers/*.js',
  ],
};

const swaggerSpec = swaggerJsdoc(options);

/**
 * Mount Swagger UI at /api/docs
 * @param {import('express').Application} app
 */
function setupSwagger(app) {
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
    customSiteTitle: 'UnitySplit API Docs',
    customCss: '.swagger-ui .topbar { display: none }',
    swaggerOptions: {
      persistAuthorization: true,
    },
  }));

  // Also expose raw JSON spec
  app.get('/api/docs.json', (req, res) => {
    res.json(swaggerSpec);
  });

  console.log('📖 Swagger UI available at /api/docs');
}

module.exports = { setupSwagger };
