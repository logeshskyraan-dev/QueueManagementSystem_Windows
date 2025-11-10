import express from "express";
import {
  executeQuery,
  updateAllUsers,
  updateSpecificUsers,
} from "../server.js";
import { activeUsers } from "../server.js";
import { getData } from "../server.js";
import { v4 as uuidv4 } from "uuid";
import addToQueue from "../utilities/queueOperations.js";

const router = express.Router();

router.get("/teamlist", async (req, res) => {
  try {
    const query = `
    SELECT *
    FROM teams
  `;
    const result = await executeQuery(query);

    res.status(200).json({ result: 1, data: result, message: "Team List" });
  } catch (err) {
    console.log(err);
    res
      .status(500)
      .json({ message: "Internal Server Error", err: err.message });
  }
});

// ------------------Upcoming Projects----------------//

router.get("/getprojectlist", async (req, res) => {
  try {
    const query = `
   SELECT 
    p.*, 
    GROUP_CONCAT(u.name) AS employee_names
    FROM roadmap p
    LEFT JOIN users u ON FIND_IN_SET(u.emp_id, p.project_members)
    GROUP BY p.id
ORDER BY p.end_date ASC`;
    const result = await executeQuery(query);

    res.status(200).json({ result: 1, data: result, message: "Task List" });
  } catch (err) {
    console.log(err);
    res
      .status(500)
      .json({ message: "Internal Server Error", err: err.message });
  }
});

router.get("/getprojectlistuser", async (req, res) => {
  const emp_id = req.query.emp_id;

  try {
    const query = `
      SELECT 
        p.*, 
        GROUP_CONCAT(u.name) AS employee_names
      FROM roadmap p
      LEFT JOIN users u ON FIND_IN_SET(u.emp_id, p.project_members)
      WHERE FIND_IN_SET(?, p.project_members)
      GROUP BY p.id
      ORDER BY p.id DESC;
    `;

    const result = await executeQuery(query, [emp_id]);

    res.status(200).json({ result: 1, data: result, message: "Project List" });
  } catch (err) {
    console.log(err);
    res
      .status(500)
      .json({ message: "Internal Server Error", err: err.message });
  }
});

router.post("/addnewproject", async (req, res) => {
  try {
    const {
      title,
      description,
      status,
      project_members,
      start_date,
      end_date,
      hold_description,
      pending_description,
    } = req.body;

    // Convert Unix timestamps to MySQL datetime format
    const formatDate = (timestamp) =>
      timestamp ? new Date(Number(timestamp) * 1000) : null;

    const parsedStartDate = formatDate(start_date);
    const parsedEndDate = formatDate(end_date);

    // SQL Insert
    const insertQuery = `
      INSERT INTO roadmap (
        title,
        description,
        status,
        project_members,
        start_date,
        end_date,
        hold_description,
        pending_description
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const values = [
      title,
      description,
      status,
      project_members,
      parsedStartDate,
      parsedEndDate,
      hold_description,
      pending_description,
    ];

    await executeQuery(insertQuery, values);

    res.status(200).json({ message: "Project added successfully!" });
  } catch (err) {
    console.error("Error in /addnewproject:", err.stack || err);
    res.status(500).json({
      message: "Internal Server Error",
      error: err.message,
    });
  }
});

router.post("/updatenewproject", async (req, res) => {
  try {
    const {
      project_id,
      title,
      description,
      status,
      project_members,
      start_date,
      end_date,
      hold_description,
      pending_description,
      // notes
    } = req.body;

    if (!project_id) {
      return res.status(400).json({ message: "Project ID is required" });
    }

    // Convert Unix timestamps to MySQL datetime format
    const formatDate = (timestamp) =>
      timestamp ? new Date(Number(timestamp) * 1000) : null;

    const parsedStartDate = formatDate(start_date);
    const parsedEndDate = formatDate(end_date);

    const updateQuery = `
      UPDATE roadmap
      SET
        title = ?,
        description = ?,
        status = ?,
        project_members = ?,
        start_date = ?,
        end_date = ?,
        hold_description = ?,
        pending_description = ?
      WHERE
        id = ?
    `;

    const values = [
      title,
      description,
      status,
      project_members,
      parsedStartDate,
      parsedEndDate,
      hold_description,
      pending_description,
      project_id,
    ];

    await executeQuery(updateQuery, values);

    res.status(200).json({ message: "Project updated successfully!" });
  } catch (err) {
    console.error("Error in /updateproject:", err.stack || err);
    res.status(500).json({
      message: "Internal Server Error",
      error: err.message,
    });
  }
});

router.delete("/deleteproject/:id", async (req, res) => {
  const { id } = req.params;

  try {
    // Fetch all tasks with employer names

    // Delete task from DB
    const deleteQuery = `DELETE FROM roadmap WHERE id = ?`;
    const result = await executeQuery(deleteQuery, [id]);

    if (result.affectedRows > 0) {
      // Updated list without the deleted task

      return res
        .status(200)
        .json({ result: 1, message: "Project deleted successfully." });
    } else {
      return res.status(404).json({ result: 0, message: "Project not found." });
    }
  } catch (err) {
    console.error("Error in /deleProject:", err);
    return res
      .status(500)
      .json({ message: "Internal Server Error", err: err.message });
  }
});

export default router;
