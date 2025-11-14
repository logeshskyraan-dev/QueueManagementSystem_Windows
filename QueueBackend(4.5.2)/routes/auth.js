import express from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import cookie from "cookie";
import { activeUsers, executeQuery } from "../server.js";
import rateLimit from "express-rate-limit";

const router = express.Router();

router.post("/login", async (req, res) => {
  try {
    console.log(req.ip, "pppppp");
    const { emp_id, password } = req.body;
    const { ip, location } = req.query;
    const query =
      "SELECT users.*, teams.name AS team_name FROM users JOIN teams ON users.team = teams.id WHERE users.emp_id = ?;";
    const response = await executeQuery(query, emp_id);
    if (response.length === 0)
      return res.status(404).json({ message: "User doesn't exist" });
    const data = response[0];
    if (bcrypt.compareSync(password, data.password)) {
      delete data.password;

      const expirationDate = new Date();
      expirationDate.setDate(expirationDate.getDate() + 7);

      const token = jwt.sign({ data: data }, process.env.SECRET_KEY);
      const cookieOptions = {
        secure: true,
        httpOnly: true,
        sameSite: "strict",
        expires: expirationDate,
      };
      const istTime = new Date(Date.now() + 5.5 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 19)
        .replace("T", " ");
      const checkInOffice = location === "true" ? 1 : 0;
      // console.log(location, "sdf");
      const logquery = `INSERT INTO user_activity_log (emp_id, event_type,event_time,ip,location) VALUES (?, ?, ?, ?,?)`;
      const logresponse = await executeQuery(logquery, [
        emp_id,
        "login",
        istTime,
        ip,
        checkInOffice,
      ]);
      const cookieString = cookie.serialize("jwttoken", token, cookieOptions);
      res.setHeader("Set-cookie", cookieString);
      res.status(200).json({ message: "Login Successful", data: data });
    } else {
      return res.status(401).json({ message: "Wrong password" });
    }
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Internal server error" });
  }
});

router.post("/register", async (req, res) => {
  try {
    const { emp_id, name, email, role, password, team, status } = req.body;
    const saltRounds = 9;
    const salt = await bcrypt.genSalt(saltRounds);
    console.log(salt, password);
    const hashedPassword = await bcrypt.hash(password, salt);
    const query =
      "INSERT INTO users (name, emp_id, email, role, password, team, status) VALUES (?, ?, ?, ?, ?, ?, ?)";
    await executeQuery(query, [
      name,
      emp_id,
      email,
      role,
      hashedPassword,
      team,
      status,
    ]);

    res.status(200).json({ message: "User Created Successfully" });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Internal Server Error", err: err });
  }
});

router.post("/logout", async (req, res) => {
  try {
    const { emp_id } = req.body;
    const { ip, location } = req.query;
    // console.log(location);
    delete activeUsers[emp_id];
    const query = "UPDATE users SET status = 0 WHERE emp_id = ?";
    const response = await executeQuery(query, [emp_id]);
    const istTime = new Date(Date.now() + 5.5 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 19)
      .replace("T", " ");
    const logquery = `INSERT INTO user_activity_log (emp_id, event_type,event_time,ip,location) VALUES (?, ?, ?,?,?)`;
    const logresponse = await executeQuery(logquery, [
      emp_id,
      "logout",
      istTime,
      ip,
      location,
    ]);

    res.status(200).json({ message: "success" });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Internal Server Error", error: err });
  }
});

export default router;
