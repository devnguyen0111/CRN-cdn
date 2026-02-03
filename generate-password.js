const bcrypt = require('bcryptjs');

const password = process.argv[2] || 'admin123';
const hash = bcrypt.hashSync(password, 10);

console.log('\n=================================');
console.log('Password Hash Generator');
console.log('=================================\n');
console.log('Password:', password);
console.log('Hash:', hash);
console.log('\nCopy hash này vào file .env:');
console.log(`ADMIN_PASSWORD=${hash}`);
console.log('\n=================================\n');
