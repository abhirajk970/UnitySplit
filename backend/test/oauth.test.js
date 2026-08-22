const authService = require('../services/authService');

describe('Google OAuth Service', () => {
  describe('googleAuth validation', () => {
    test('throws 400 when no google ID token is provided', async () => {
      await expect(authService.googleAuth(null)).rejects.toThrow('Google ID Token is required');
    });

    test('throws 401 on invalid Google token', async () => {
      const originalFetch = global.fetch;
      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        json: async () => ({ error_description: 'Invalid Value' }),
      });

      await expect(authService.googleAuth('invalid-token')).rejects.toThrow('Invalid or expired Google token');

      global.fetch = originalFetch;
    });
  });
});
