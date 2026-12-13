import 'dotenv/config';
import mongoose from 'mongoose';
import readline from 'readline';
import { connectDB } from '../src/config/db.js';
import User from '../src/models/User.js';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const askQuestion = (query) => new Promise((resolve) => rl.question(query, resolve));

const createAdmin = async () => {
  try {
    await connectDB();
    console.log('🛡️  --- Yasha Naturals: Create Administrator Account ---');

    let name = process.env.ADMIN_NAME;
    let email = process.env.ADMIN_EMAIL;
    let password = process.env.ADMIN_PASSWORD;

    // If environment variables are not preset, prompt in console
    if (!name || !email || !password) {
      name = await askQuestion('Enter Admin Full Name: ');
      email = await askQuestion('Enter Admin Email Address: ');
      password = await askQuestion('Enter Admin Password (min 8 characters): ');
    }

    if (!name || !email || !password) {
      console.error('❌ Name, email, and password are required.');
      process.exit(1);
    }

    if (password.length < 8) {
      console.error('❌ Password must be at least 8 characters long.');
      process.exit(1);
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Check if user already exists
    let user = await User.findOne({ email: normalizedEmail });

    if (user) {
      user.role = 'admin';
      user.isActive = true;
      user.emailVerified = true;
      user.passwordHash = await User.hashPassword(password);
      await user.save();
      console.log(`✅ Existing user '${normalizedEmail}' has been promoted to Administrator!`);
    } else {
      const passwordHash = await User.hashPassword(password);
      user = await User.create({
        name: name.trim(),
        email: normalizedEmail,
        passwordHash,
        role: 'admin',
        isActive: true,
        emailVerified: true,
      });
      console.log(`✅ New Administrator '${user.name}' (${normalizedEmail}) created successfully!`);
    }

    rl.close();
    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error('❌ Error creating admin:', error.message);
    process.exit(1);
  }
};

createAdmin();
