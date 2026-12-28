const Admin = require('../models/Admin');
const { isHash, hash } = require('./passwords');

// Runs before the server accepts requests.
module.exports = async () => {
  // Older versions stored the password as plain text. Hash it in place; the password itself is unchanged.
  for (const admin of await Admin.find()) {
    if (isHash(admin.password)) continue;
    await Admin.updateOne(
      { _id: admin._id, password: admin.password },
      { password: await hash(admin.password) }
    );
    console.log('Stored admin password has been hashed');
  }

  if (!await Admin.exists({ username: process.env.ADMIN_USERNAME })) {
    if (!process.env.ADMIN_USERNAME || !process.env.ADMIN_PASSWORD) {
      throw new Error('ADMIN_USERNAME and ADMIN_PASSWORD are required to create the admin');
    }
    await Admin.create({
      username: process.env.ADMIN_USERNAME,
      password: await hash(process.env.ADMIN_PASSWORD),
    });
    console.log('Admin seeded from env vars');
  }
};
