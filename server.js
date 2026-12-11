const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config();

const app = express();
app.use(cors());
app.use(express.json());

// Connect to MongoDB
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("MongoDB Connected"))
  .catch((err) => console.error("MongoDB Error:", err));

// Database Structure
const voteSchema = new mongoose.Schema({
  studentName: { type: String, required: true, trim: true },
  usn: { type: String, required: true, trim: true },
  meal: { type: String, enum: ["Breakfast", "Lunch", "Dinner"], default: "Lunch" },
  status: { type: String, enum: ["Eating", "Skipping"], required: true },
  timeSlot: { type: String, default: "12:30 PM - 1:00 PM" },
  createdAt: { type: Date, default: Date.now },
});

const Vote = mongoose.model("Vote", voteSchema);

// Test Route
app.get("/", (req, res) => {
  res.send("MessMate Backend API is Live!");
});

// READ: Fetch all entries and calculate crowd stats
app.get("/api/votes", async (req, res) => {
  try {
    const votes = await Vote.find().sort({ createdAt: -1 });
    const eatingVotes = votes.filter((v) => v.status === "Eating");
    const skippingCount = votes.filter((v) => v.status === "Skipping").length;

    const slotCounts = {};
    eatingVotes.forEach((v) => {
      slotCounts[v.timeSlot] = (slotCounts[v.timeSlot] || 0) + 1;
    });

    let peakSlot = "No crowd yet";
    let maxCount = 0;
    for (const [slot, count] of Object.entries(slotCounts)) {
      if (count > maxCount) {
        maxCount = count;
        peakSlot = `${slot} (${count})`;
      }
    }

    res.json({
      votes,
      stats: {
        eatingCount: eatingVotes.length,
        skippingCount,
        peakSlot,
        slotCounts,
      },
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch data" });
  }
});

// CREATE: Save a new student meal response
app.post("/api/votes", async (req, res) => {
  try {
    const { studentName, usn, meal, status, timeSlot } = req.body;

    if (!studentName || !studentName.trim() || !usn || !usn.trim()) {
      return res.status(400).json({ error: "Student Name and USN are required." });
    }

    const newVote = await Vote.create({
      studentName: studentName.trim(),
      usn: usn.trim().toUpperCase(),
      meal: meal || "Lunch",
      status: status || "Eating",
      timeSlot: status === "Skipping" ? "Not Visiting" : timeSlot,
    });

    res.status(201).json(newVote);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// UPDATE: Switch Eating <-> Skipping
app.put("/api/votes/:id", async (req, res) => {
  try {
    const vote = await Vote.findById(req.params.id);
    if (!vote) return res.status(404).json({ error: "Record not found" });

    vote.status = vote.status === "Eating" ? "Skipping" : "Eating";
    vote.timeSlot = vote.status === "Skipping" ? "Not Visiting" : "1:00 PM - 1:30 PM";
    await vote.save();

    res.json(vote);
  } catch (err) {
    res.status(400).json({ error: "Failed to update record" });
  }
});

// DELETE: Remove a student record
app.delete("/api/votes/:id", async (req, res) => {
  try {
    await Vote.findByIdAndDelete(req.params.id);
    res.json({ message: "Deleted successfully" });
  } catch (err) {
    res.status(400).json({ error: "Failed to delete record" });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));