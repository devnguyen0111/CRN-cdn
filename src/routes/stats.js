const express = require("express");
const router = express.Router();
const File = require("../models/File");
const { isAuthenticated } = require("../middleware/auth");

// Statistics page
router.get("/", isAuthenticated, async (req, res) => {
  try {
    // Total stats
    const totalFiles = await File.countDocuments();
    const totalSize = await File.aggregate([
      { $group: { _id: null, total: { $sum: "$size" } } },
    ]).then((result) => result[0]?.total || 0);

    // Files by category
    const byCategory = await File.aggregate([
      {
        $group: {
          _id: "$category",
          count: { $sum: 1 },
          size: { $sum: "$size" },
        },
      },
      { $sort: { count: -1 } },
    ]);

    // Files by type
    const byType = await File.aggregate([
      {
        $group: {
          _id: {
            $cond: [
              { $regexMatch: { input: "$mimetype", regex: /^image\// } },
              "Images",
              {
                $cond: [
                  { $regexMatch: { input: "$mimetype", regex: /^video\// } },
                  "Videos",
                  {
                    $cond: [
                      {
                        $regexMatch: { input: "$mimetype", regex: /^audio\// },
                      },
                      "Audio",
                      "Others",
                    ],
                  },
                ],
              },
            ],
          },
          count: { $sum: 1 },
          size: { $sum: "$size" },
        },
      },
      { $sort: { count: -1 } },
    ]);

    // Files by month (last 6 months)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const byMonth = await File.aggregate([
      { $match: { created_at: { $gte: sixMonthsAgo } } },
      {
        $group: {
          _id: {
            year: { $year: "$created_at" },
            month: { $month: "$created_at" },
          },
          count: { $sum: 1 },
          size: { $sum: "$size" },
        },
      },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
    ]);

    // Top tags
    const topTags = await File.aggregate([
      { $unwind: "$tags" },
      { $group: { _id: "$tags", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]);

    // Recent uploads
    const recentFiles = await File.find()
      .sort({ created_at: -1 })
      .limit(10)
      .select("name size created_at category");

    // Largest files
    const largestFiles = await File.find()
      .sort({ size: -1 })
      .limit(10)
      .select("name size created_at");

    res.render("statistics", {
      totalFiles,
      totalSize,
      byCategory,
      byType,
      byMonth,
      topTags,
      recentFiles,
      largestFiles,
    });
  } catch (error) {
    console.error("Stats error:", error);
    res.status(500).send("Error loading statistics");
  }
});

module.exports = router;
