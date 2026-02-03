const express = require("express");
const router = express.Router();
const bcrypt = require("bcryptjs");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const File = require("../models/File");
const { generateFileHash } = require("../utils/hash");
const { isAuthenticated } = require("../middleware/auth");
const { DEFAULT_CATEGORIES, DEFAULT_TAGS } = require("../utils/seedCategories");

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, "../../uploads");
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB limit
});

// Login page
router.get("/login", (req, res) => {
  res.render("login", { error: null });
});

// Login POST
router.post("/login", async (req, res) => {
  const { username, password } = req.body;

  // Simple auth (in production, use database)
  const ADMIN_USERNAME = process.env.ADMIN_USERNAME || "admin";
  const ADMIN_PASSWORD =
    process.env.ADMIN_PASSWORD || "$2a$10$YourHashedPasswordHere";

  if (
    username === ADMIN_USERNAME &&
    (await bcrypt.compare(password, ADMIN_PASSWORD))
  ) {
    req.session.isAdmin = true;
    return res.redirect("/admin/dashboard");
  }

  res.render("login", { error: "Invalid credentials" });
});

// Dashboard
router.get("/dashboard", isAuthenticated, async (req, res) => {
  try {
    const files = await File.find().sort({ created_at: -1 }).limit(50);
    const stats = {
      totalFiles: await File.countDocuments(),
      totalSize: await File.aggregate([
        { $group: { _id: null, total: { $sum: "$size" } } },
      ]).then((result) => result[0]?.total || 0),
    };

    res.render("dashboard", {
      files,
      stats,
      predefinedCategories: DEFAULT_CATEGORIES,
      predefinedTags: DEFAULT_TAGS,
    });
  } catch (error) {
    res.status(500).send("Error loading dashboard");
  }
});

// Upload file
router.post(
  "/upload",
  isAuthenticated,
  upload.single("file"),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const filePath = req.file.path;
      const hash = await generateFileHash(filePath);

      // Check if file already exists
      let existingFile = await File.findOne({ hash });
      if (existingFile) {
        // Delete the duplicate upload
        fs.unlinkSync(filePath);
        return res.json({
          success: true,
          file: existingFile,
          message: "File already exists",
        });
      }

      // Create file record
      const file = new File({
        name: req.file.originalname,
        ext: path.extname(req.file.originalname),
        hash,
        size: req.file.size,
        path: filePath,
        mimetype: req.file.mimetype,
        category: req.body.category || "uncategorized",
        tags: req.body.tags
          ? req.body.tags.split(",").map((t) => t.trim())
          : [],
        description: req.body.description || "",
        uploaded_by: req.session.userId || null,
      });

      await file.save();

      res.json({
        success: true,
        file,
        url: `${req.protocol}://${req.get("host")}/cdn/${hash}`,
      });
    } catch (error) {
      console.error("Upload error:", error);
      res.status(500).json({ error: "Upload failed" });
    }
  },
);

// Update file metadata
router.put("/file/:id", isAuthenticated, async (req, res) => {
  try {
    const { name, category, tags, description } = req.body;
    const file = await File.findByIdAndUpdate(
      req.params.id,
      {
        name,
        category,
        tags: tags ? tags.split(",").map((t) => t.trim()) : [],
        description,
      },
      { new: true },
    );

    res.json({ success: true, file });
  } catch (error) {
    res.status(500).json({ error: "Update failed" });
  }
});

// Delete file
router.delete("/file/:id", isAuthenticated, async (req, res) => {
  try {
    const file = await File.findById(req.params.id);
    if (!file) {
      return res.status(404).json({ error: "File not found" });
    }

    // Delete physical file
    if (fs.existsSync(file.path)) {
      fs.unlinkSync(file.path);
    }

    // Delete database record
    await File.findByIdAndDelete(req.params.id);

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: "Delete failed" });
  }
});

// Bulk delete files
router.post("/bulk-delete", isAuthenticated, async (req, res) => {
  try {
    const { fileIds } = req.body;

    if (!Array.isArray(fileIds) || fileIds.length === 0) {
      return res.status(400).json({ error: "No files selected" });
    }

    const files = await File.find({ _id: { $in: fileIds } });

    // Delete physical files
    for (const file of files) {
      if (fs.existsSync(file.path)) {
        fs.unlinkSync(file.path);
      }
    }

    // Delete database records
    await File.deleteMany({ _id: { $in: fileIds } });

    res.json({ success: true, count: files.length });
  } catch (error) {
    console.error("Bulk delete error:", error);
    res.status(500).json({ error: "Bulk delete failed" });
  }
});

// Logout
router.get("/logout", (req, res) => {
  req.session.destroy();
  res.redirect("/admin/login");
});

module.exports = router;
