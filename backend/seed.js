const dotenv = require('dotenv');
const mongoose = require('mongoose');
const userModel = require('./models/user.model');

dotenv.config();

async function run() {
  try {
    if (!process.env.DB_CONNECT) throw new Error('DB_CONNECT missing');
    await mongoose.connect(process.env.DB_CONNECT, { useNewUrlParser: true });

    const email = 'test@gmail.com';
    const password = 'tester';
    const existing = await userModel.findOne({ email });
    if (existing) {
      console.log('Test user already exists');
      process.exit(0);
    }

    const hashed = await userModel.hashPassword(password);
    await userModel.create({
      fullname: { firstname: 'Test', lastname: 'User' },
      email,
      password: hashed,
    });

    console.log('Seeded test user: test@gmail.com / tester');
    process.exit(0);
  } catch (e) {
    console.error(e);
    process.exit(1);
  }
}

run();


