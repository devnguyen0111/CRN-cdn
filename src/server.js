require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const session = require("express-session");
const helmet = require("helmet");
const cors = require("cors");
const path = require("path");

const adminRoutes = require("./routes/admin");
const cdnRoutes = require("./routes/cdn");
const galleryRoutes = require("./routes/gallery");
const usersRoutes = require("./routes/users");

const app = express();
const PORT = process.env.PORT || 3000;

// MongoDB connection
mongoose
  .connect(process.env.MONGODB_URI || "mongodb://localhost:27017/cdn", {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(() => console.log("✅ MongoDB connected"))
  .catch((err) => console.error("❌ MongoDB connection error:", err));

// Middleware
app.use(
  helmet({
    contentSecurityPolicy: false,
  }),
);
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Session
app.use(
  session({
    secret: process.env.SESSION_SECRET || "your-secret-key-change-this",
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: process.env.NODE_ENV === "production",
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
    },
  }),
);

// View engine
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// Static files
app.use("/static", express.static(path.join(__dirname, "../public")));

// Routes
app.use("/admin", adminRoutes);
app.use("/cdn", cdnRoutes);
app.use("/gallery", galleryRoutes);
app.use("/users", usersRoutes);

// Home redirect
app.get("/", (req, res) => {
  res.redirect("/gallery");
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 CDN Server running on http://localhost:${PORT}`);
});
