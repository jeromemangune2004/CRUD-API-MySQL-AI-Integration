import express from "express";
import { db } from "../db.js";
import { getAIResponse } from "../services/aiService.js";

const router = express.Router();

// POST new mood
router.post("/", async (req, res) => {
  const { user_id, mood_text, category } = req.body;

  // Input validation
  if (!mood_text || mood_text.trim() === "") {
    return res.status(400).json({ error: "Mood cannot be empty" });
  }

  if (!category || category.trim() === "") {
    return res.status(400).json({ error: "Mood category is required" });
  }

  const [result] = await db.query(
    "INSERT INTO mood_entries (user_id, mood_text, category) VALUES (?, ?, ?)",
    [user_id, mood_text, category]
  );

  const aiMessage = await getAIResponse(mood_text);

  await db.query(
    "INSERT INTO ai_responses (mood_entry_id, ai_message) VALUES (?, ?)",
    [result.insertId, aiMessage]
  );

  res.json({ message: "Mood saved", aiMessage });
});

// GET all moods
router.get("/", async (req, res) => {
  const [rows] = await db.query(`
    SELECT u.full_name, m.mood_text, m.category, a.ai_message
    FROM users u
    JOIN mood_entries m ON u.id = m.user_id
    JOIN ai_responses a ON m.id = a.mood_entry_id
  `);

  res.json(rows);
});

// DELETE mood by ID
router.delete("/:id", async (req, res) => {
  const { id } = req.params;

  if (isNaN(id)) {
    return res.status(400).json({ error: "Invalid mood ID" });
  }

  const [rows] = await db.query("SELECT * FROM mood_entries WHERE id = ?", [id]);
  if (rows.length === 0) {
    return res.status(404).json({ error: "Mood not found" });
  }

  const mood = rows[0];

  if (!mood.mood_text || mood.mood_text.trim() === "") {
    return res.status(400).json({ error: "Cannot delete empty mood" });
  }

  await db.query("DELETE FROM mood_entries WHERE id = ?", [id]);
  await db.query("DELETE FROM ai_responses WHERE mood_entry_id = ?", [id]);

  res.json({
    message: "Mood deleted successfully",
    deletedMood: {
      id: mood.id,
      mood_text: mood.mood_text,
      category: mood.category
    }
  });
});

export default router;
