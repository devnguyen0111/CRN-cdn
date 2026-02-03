const crypto = require("crypto");
const fs = require("fs");

function generateFileHash(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash("sha256");
    const stream = fs.createReadStream(filePath);

    stream.on("data", (data) => hash.update(data));
    stream.on("end", () => resolve(hash.digest("hex")));
    stream.on("error", reject);
  });
}

function generateRandomHash(length = 32) {
  return crypto.randomBytes(length).toString("hex");
}

module.exports = { generateFileHash, generateRandomHash };
