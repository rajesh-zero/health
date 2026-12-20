import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { HttpError } from '../utils/httpError.js';
import { isValidTimezone } from '../utils/dateUtils.js';

export function createAuthService({ userRepository, plannerService, jwtSecret, jwtExpiresIn = '30d' }) {
  function signSessionToken(user) {
    return jwt.sign(
      {
        sub: String(user.id),
        email: user.email,
        name: user.name
      },
      jwtSecret,
      { expiresIn: jwtExpiresIn }
    );
  }

  return {
    async register({ name, email, password, timezone = 'UTC', templateKey = 'health-cut' }) {
      const existing = await userRepository.findByEmail(email);
      if (existing) {
        throw new HttpError(409, 'An account with this email already exists.');
      }
      if (password.length < 8) {
        throw new HttpError(400, 'Password must be at least 8 characters long.');
      }

      const safeTz = isValidTimezone(timezone) ? timezone : 'UTC';
      const passwordHash = await bcrypt.hash(password, 10);
      const userId = await userRepository.create({
        name,
        email,
        passwordHash,
        timezone: safeTz
      });

      await plannerService.createFromTemplate(userId, templateKey || 'health-cut', { isDefault: true });

      const user = await userRepository.findById(userId);
      const token = signSessionToken(user);
      return { user, token };
    },

    async login({ email, password }) {
      const record = await userRepository.findByEmail(email);
      if (!record) {
        throw new HttpError(401, 'Invalid email or password.');
      }
      const matches = await bcrypt.compare(password, record.password_hash);
      if (!matches) {
        throw new HttpError(401, 'Invalid email or password.');
      }
      const user = await userRepository.findById(record.id);
      const token = signSessionToken(user);
      return { user, token };
    },

    async changePassword(userId, { currentPassword, newPassword }) {
      if (newPassword.length < 8) {
        throw new HttpError(400, 'New password must be at least 8 characters long.');
      }
      const record = await userRepository.findAuthRecordById(userId);
      if (!record) {
        throw new HttpError(404, 'User not found.');
      }
      const matches = await bcrypt.compare(currentPassword, record.password_hash);
      if (!matches) {
        throw new HttpError(400, 'Current password is incorrect.');
      }
      const passwordHash = await bcrypt.hash(newPassword, 10);
      await userRepository.updatePassword(userId, passwordHash);
    },

    async deleteAccount(userId, { password }) {
      const record = await userRepository.findAuthRecordById(userId);
      if (!record) {
        throw new HttpError(404, 'User not found.');
      }
      const matches = await bcrypt.compare(password, record.password_hash);
      if (!matches) {
        throw new HttpError(400, 'Password is incorrect.');
      }
      await userRepository.deleteById(userId);
    }
  };
}
