import express from "express";
import { activeUsers, executeQuery } from "../server.js";

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const response = await executeQuery(
      `SELECT * FROM users WHERE role <> 'admin' AND is_deleted = 0`,
      [],
    );
    res.status(200).json(response);
  } catch (err) {
    console.log(err);
    res.status(500).json(err);
  }
});

router.get("/teams", async (req, res) => {
  try {
    const response = await executeQuery(
      "SELECT id, name FROM teams WHERE id <> 1 AND is_deleted = 0",
      [],
    );
    // const teams = response.map(val => val.team)
    res.status(200).json(response);
  } catch (err) {
    console.log(err);
    res.status(500).json(err);
  }
});

router.post("/team/members", async (req, res) => {
  try {
    const { team } = req.body;
    const response = await executeQuery(
      `SELECT emp_id FROM users WHERE team in (?) AND role <> 'admin' AND is_deleted = 0`,
      [team],
    );
    const teams = response.map((val) => val.emp_id);
    res.status(200).json(teams);
  } catch (err) {
    console.log(err);
    res.status(500).json(err);
  }
});

export default router;
