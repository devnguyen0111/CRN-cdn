const express = require("express");
const router = express.Router();
const User = require("../models/User");
const { isAuthenticated } = require("../middleware/auth");

// Middleware to check admin role
const isAdmin = (req, res, next) => {
  if (req.session.userRole !== "admin") {
    return res.status(403).send("Access denied. Admin only.");
  }
  next();
};

// User management page
router.get("/", isAuthenticated, isAdmin, async (req, res) => {
  try {
    const users = await User.find()
      .select("-password")
      .sort({ created_at: -1 });
    res.render("users", { users });
  } catch (error) {
    res.status(500).send("Error loading users");
  }
});

// Create user
router.post("/create", isAuthenticated, isAdmin, async (req, res) => {
  try {
    const { username, email, password, role } = req.body;

    const existingUser = await User.findOne({
      $or: [{ username }, { email }],
    });

    if (existingUser) {
      return res
        .status(400)
        .json({ error: "Username or email already exists" });
    }

    const user = new User({ username, email, password, role });
    await user.save();

    res.json({
      success: true,
      user: { ...user.toObject(), password: undefined },
    });
  } catch (error) {
    console.error("Create user error:", error);
    res.status(500).json({ error: "Failed to create user" });
  }
});

// Update user
router.put("/:id", isAuthenticated, isAdmin, async (req, res) => {
  try {
    const { role, is_active } = req.body;
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { role, is_active },
      { new: true },
    ).select("-password");

    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ error: "Failed to update user" });
  }
});

// Delete user
router.delete("/:id", isAuthenticated, isAdmin, async (req, res) => {
  try {
    await User.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: "Failed to delete user" });
  }
});

module.exports = router;
