const express = require("express");
const router = express.Router();
const fs = require("fs");
const File = require("../models/File");

// Get file by hash
router.get("/:hash", async (req, res) => {
  try {
    const file = await File.findOne({ hash: req.params.hash });

    if (!file) {
      return res.status(404).send("File not found");
    }

    // Check if file exists
    if (!fs.existsSync(file.path)) {
      return res.status(404).send("File not found on disk");
    }

    // Set headers
    res.setHeader("Content-Type", file.mimetype);
    res.setHeader("Content-Length", file.size);
    res.setHeader("Content-Disposition", `inline; filename="${file.name}"`);
    res.setHeader("Cache-Control", "public, max-age=31536000");

    // Stream file
    const stream = fs.createReadStream(file.path);
    stream.pipe(res);
  } catch (error) {
    console.error("CDN error:", error);
    res.status(500).send("Error serving file");
  }
});

// Download file (force download)
router.get("/:hash/download", async (req, res) => {
  try {
    const file = await File.findOne({ hash: req.params.hash });

    if (!file) {
      return res.status(404).send("File not found");
    }

    res.setHeader("Content-Disposition", `attachment; filename="${file.name}"`);
    res.sendFile(file.path);
  } catch (error) {
    res.status(500).send("Error downloading file");
  }
});

module.exports = router;
