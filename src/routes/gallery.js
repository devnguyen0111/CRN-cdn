const express = require("express");
const router = express.Router();
const File = require("../models/File");

// Public gallery page
router.get("/", async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const category = req.query.category;
    const tag = req.query.tag;
    const limit = 20;
    const skip = (page - 1) * limit;

    // Build query
    const query = {};
    if (category && category !== "all") {
      query.category = category;
    }
    if (tag) {
      query.tags = tag;
    }

    const totalFiles = await File.countDocuments(query);
    const files = await File.find(query)
      .sort({ created_at: -1 })
      .skip(skip)
      .limit(limit);

    // Get categories and tags for filters
    const categories = await File.distinct("category");
    const allTags = await File.distinct("tags");

    const totalPages = Math.ceil(totalFiles / limit);

    res.render("gallery", {
      files,
      currentPage: page,
      totalPages,
      totalFiles,
      categories,
      allTags,
      selectedCategory: category || "all",
      selectedTag: tag || "",
    });
  } catch (error) {
    console.error("Gallery error:", error);
    res.status(500).send("Error loading gallery");
  }
});

// Search files
router.get("/search", async (req, res) => {
  try {
    const query = req.query.q || "";
    const files = await File.find({
      $or: [
        { name: { $regex: query, $options: "i" } },
        { description: { $regex: query, $options: "i" } },
        { tags: { $regex: query, $options: "i" } },
      ],
    })
      .sort({ created_at: -1 })
      .limit(50);

    const categories = await File.distinct("category");
    const allTags = await File.distinct("tags");

    res.render("gallery", {
      files,
      currentPage: 1,
      totalPages: 1,
      totalFiles: files.length,
      searchQuery: query,
      categories,
      allTags,
      selectedCategory: "all",
      selectedTag: "",
    });
  } catch (error) {
    console.error("Search error:", error);
    res.status(500).send("Error searching files");
  }
});

module.exports = router;
