import express from "express";
import { executeQuery } from "../server.js";

const router = express.Router();

router.post("/eventdata", async (req, res) => {
  const { emp_id, date } = req.body;

  if (!emp_id || !date) {
    return res.status(400).json({ message: "emp_id and date are required" });
  }

  try {
    const query = `
      SELECT 
        id, 
        emp_id, 
        event_type, 
        DATE_FORMAT(event_time, '%Y-%m-%d %H:%i:%s') as event_time,
        ip,
        location
      FROM user_activity_log
      WHERE emp_id = ?
        AND DATE(event_time) = ?
      ORDER BY event_time ASC
    `;

    const result = await executeQuery(query, [emp_id, date]);
    console.log(result);
    res.status(200).json({
      result: 1,
      data: result,
      message: "Events fetched successfully",
    });
  } catch (err) {
    console.error("Database error:", err);
    res
      .status(500)
      .json({ message: "Internal Server Error", err: err.message });
  }
});
export default router;
