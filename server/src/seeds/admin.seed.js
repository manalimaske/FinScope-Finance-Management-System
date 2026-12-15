import dns from 'node:dns';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { loadConfig } from '../config/env.js';
import { User } from '../models/User.js';

// Configure reliable DNS servers for SRV record resolution on Windows local resolvers
if (process.platform === 'win32') {
  try {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  } catch {
    // Ignore in restricted environments
  }
}

export async function seedAdmin({
  email = process.env.ADMIN_EMAIL ||
    (process.env.NODE_ENV === 'production' ? '' : 'admin@finscope.local'),
  password = process.env.ADMIN_PASSWORD ||
    (process.env.NODE_ENV === 'production' ? '' : 'Admin@FinScope2026!'),
  name = process.env.ADMIN_NAME || 'System Administrator',
  cost = 12,
} = {}) {
  if (!email || !password) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD must be provided in production.');
  }
  const normalizedEmail = email.trim().toLowerCase();
  let user = await User.findOne({ email: normalizedEmail });

  const passwordHash = await bcrypt.hash(password, cost);

  if (user) {
    user.role = 'admin';
    user.name = name;
    user.passwordHash = passwordHash;
    user.status = 'active';
    user.deactivatedBy = null;
    user.deactivationReason = null;
    user.deactivatedAt = null;
    if (!user.emailVerifiedAt) {
      user.emailVerifiedAt = new Date();
    }
    await user.save();
    return { created: false, email: normalizedEmail, id: user._id };
  }

  user = await User.create({
    name,
    email: normalizedEmail,
    passwordHash,
    role: 'admin',
    status: 'active',
    emailVerifiedAt: new Date(),
    setupCompleted: true,
  });

  return { created: true, email: normalizedEmail, id: user._id };
}

// Direct execution
if (process.argv[1]?.endsWith('admin.seed.js')) {
  const config = loadConfig();
  console.log('Connecting to MongoDB...');
  mongoose
    .connect(config.mongoUri)
    .then(async () => {
      const res = await seedAdmin();
      console.log(`Admin account ${res.created ? 'created' : 'updated'}: ${res.email}`);
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch((err) => {
      console.error('Failed to seed admin:', err);
      process.exit(1);
    });
}
