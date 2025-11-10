import express from "express";
import cors from "cors";
import { configDotenv } from "dotenv";
import mysql from "mysql2";
import cron from "node-cron";
import bodyParser from "body-parser";
import bcrypt from "bcryptjs";
import multer from "multer";
import path from "path";
import fs from "fs";
import AUTH from "./routes/auth.js";
import USERS from "./routes/users.js";
import TASKMANAGER from "./routes/taskManager.js";
import { v4 as uuidv4 } from "uuid";
import addToQueue, {
  deleteQueue,
  resetQueue,
} from "./utilities/queueOperations.js";
import { writeJsonFile, readJsonFile } from "./utilities/jsonOperations.js";
import { log } from "console";

configDotenv();

const app = express();
app.use(express.json());
app.use(cors());
app.use(bodyParser.json({ limit: "50mb" }));
app.use(bodyParser.urlencoded({ limit: "50mb", extended: true }));
app.use(express.static("public"));

app.use("/auth", AUTH);
app.use("/users", USERS);
app.use("/taskmanager", TASKMANAGER);
// app.use("/db", DASHBOARD );

const db = mysql.createPool({
  host: "localhost",
  user: "eazyresumebuilde_queue_user",
  password: "=e&M!6XS7y{_",
  database: "eazyresumebuilde_queuemanagement_db_dev",
});

export const executeQuery = (sql, params) => {
  return new Promise((resolve, reject) => {
    db.query(sql, params, (error, results) => {
      if (error) {
        reject(error);
      } else {
        resolve(results);
      }
    });
  });
};

// ---------------Dahsboar API Starting -----------------//
function generateRandomLetters(length) {
  let result = "";
  const characters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"; // You can also include lowercase letters if needed

  for (let i = 0; i < length; i++) {
    const randomIndex = Math.floor(Math.random() * characters.length);
    result += characters.charAt(randomIndex);
  }

  return result;
}

const storeadminimg = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "public/adminimg");
  },
  filename: (req, file, cb) => {
    const timestamp = Date.now(); // Get the current timestamp
    const randomLetters = generateRandomLetters(3); // Generate a random 3-letter string
    const originalname = file.originalname;
    const fileFormat = originalname.split(".").pop(); // Extract the file format

    const sanitizedFilename = `${timestamp}${randomLetters}.${fileFormat}`;

    cb(null, sanitizedFilename);
  },
});

const uploadadminimg = multer({
  storage: storeadminimg, // Change this line
});

const storeuserimg = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "public/usersimage");
  },
  filename: (req, file, cb) => {
    const timestamp = Date.now(); // Get the current timestamp
    const randomLetters = generateRandomLetters(3); // Generate a random 3-letter string
    const originalname = file.originalname;
    const fileFormat = originalname.split(".").pop(); // Extract the file format

    const sanitizedFilename = `${timestamp}${randomLetters}.${fileFormat}`;

    cb(null, sanitizedFilename);
  },
});

const uploadusersimage = multer({
  storage: storeuserimg, // Change this line
});

// ------------- Super Admin ----------//
app.get("/superadmin/view/:userId", async (req, res) => {
  const id = req.params.userId;

  const sql = `SELECT * FROM admins WHERE id = ?`;

  try {
    // Using executeQuery with await to fetch results
    const result = await executeQuery(sql, [id]);

    if (result.length === 0) {
      // No admin found for the given userId
      res.status(404).json({ Message: "Admin not found" });
    } else {
      // Successfully retrieved the admin details
      res.json(result);
    }
  } catch (err) {
    console.error("Error executing SQL query:", err);
    res.status(500).json({ Message: "Error occurred" });
  }
});

const deleteFile = (fileName) => {
  if (fileName) {
    const filePath = path.join(process.cwd(), "public", "adminimg", fileName);
    fs.unlink(filePath, (err) => {
      if (err) {
        console.error(`Error deleting file ${fileName}:`, err);
      } else {
        console.log(`File ${fileName} deleted successfully.`);
      }
    });
  }
};

app.put(
  "/superadmin/edit/:id",
  uploadadminimg.single("admin_image"),
  async (req, res) => {
    const id = req.params.id;
    const { admin_name, admin_email, password, img_type, role } = req.body;

    try {
      // Get current admin image filename from the database
      const getCurrentAdminImageSql =
        "SELECT admin_image FROM admins WHERE id = ?";
      const selectResult = await executeQuery(getCurrentAdminImageSql, [id]);
      const currentAdminImage = selectResult[0]?.admin_image || null;

      // Determine the admin_image to use based on whether a new file was uploaded
      const admin_image = req.file ? req.file.filename : currentAdminImage;

      // Check if the admin name already exists
      const checkSql = "SELECT * FROM admins WHERE admin_name = ? AND id != ?";
      const checkResult = await executeQuery(checkSql, [admin_name, id]);
      if (checkResult.length > 0) {
        if (req.file) deleteFile(req.file.filename); // Delete the uploaded file if the name exists
        return res.status(400).json({ message: "Admin name already exists" });
      }

      // Handle password hashing if provided
      let hashedPassword = null;
      if (password) {
        const salt = 10;
        hashedPassword = await bcrypt.hash(password, salt);
      }

      // Prepare the update SQL and values
      const updateSql = `
      UPDATE admins 
      SET admin_name = ?, admin_email = ?, password = ?, admin_image = ?, img_type = ?, role = ? 
      WHERE id = ?
    `;
      const updateValues = [
        admin_name,
        admin_email,
        hashedPassword || currentAdminImage ? undefined : null,
        admin_image,
        img_type,
        role,
        id,
      ];

      const updateResult = await executeQuery(updateSql, updateValues);

      // Delete the old image if it's replaced by a new one
      if (req.file && currentAdminImage) {
        deleteFile(currentAdminImage);
      }

      // Send the response
      res.json(updateResult);
    } catch (error) {
      console.error("Error handling the request:", error);
      if (req.file) deleteFile(req.file.filename); // Delete the uploaded file in case of error
      res.status(500).json({ message: "Error occurred" });
    }
  },
);
// ------------Login Dashbboard------//
app.post("/loginform", (req, res) => {
  const sql = "SELECT * FROM admins WHERE admin_email=? ";

  db.query(sql, [req.body.email], (err, data) => {
    if (err) {
      return res.json("Login failed");
    }

    if (data.length > 0) {
      bcrypt.compare(
        req.body.password,
        data[0].password,
        (bcryptErr, passwordMatch) => {
          if (bcryptErr) {
            console.log("Error comparing passwords");
            return res.json("Login failed");
          }

          if (passwordMatch) {
            return res.json({
              message: "Login successfully",
              role: data[0].role,
              modules: data[0].modules,
              email: data[0].admin_email,
              userid: data[0].id,
              privileges: data[0].privileges,
              admin_image: data[0].admin_image,
            });
          } else {
            return res.json("Password not matching");
          }
        },
      );
    } else {
      return res.json("No record found");
    }
  });
});

// -------------Login--------------//
app.post("/login", async (req, res) => {
  try {
    const sql = "SELECT * FROM employees WHERE name=?";
    const data = await executeQuery(sql, [req.body.email]);

    if (data.length > 0) {
      const passwordMatch = await bcrypt.compare(
        req.body.password,
        data[0].password,
      );

      if (passwordMatch) {
        return res.json({
          message: "Login successfully",
          is_admin: data[0].is_admin,
          userId: data[0].id, // Send userId
          name: data[0].name,
        });
      } else {
        return res.status(400).json({ message: "Password not matching" });
      }
    } else {
      return res.status(404).json({ message: "No record found" });
    }
  } catch (error) {
    console.error("Error during login:", error);
    return res.status(500).json({ message: "Login failed" });
  }
});

// ---------------Teams------------//
app.post("/team", async (req, res) => {
  try {
    const { name } = req.body;
    if (!name) {
      return res.status(400).json({ message: "Team name is required" });
    }

    const sql = "INSERT INTO teams (`name`) VALUES (?)";
    const values = [name];

    const insertResult = await executeQuery(sql, values);

    res.json(insertResult);
  } catch (error) {
    console.error("Error handling the request:", error);
    res.status(500).json({
      message: "Error occurred during team insertion",
      error: error.message,
    });
  }
});

app.get("/team", async (req, res) => {
  try {
    const sql = "SELECT * FROM teams WHERE id != 1";
    const teams = await executeQuery(sql);

    res.json(teams);
  } catch (err) {
    console.error("Error executing SQL query:", err);
    res.status(500).json({ message: "Error occurred", error: err.message });
  }
});

app.get("/team/view/:id", async (req, res) => {
  const sql = "SELECT * FROM teams WHERE id=?";
  const id = req.params.id;

  try {
    // Use executeQuery to handle the query
    const result = await executeQuery(sql, [id]);
    res.json(result);
  } catch (err) {
    console.error("Error executing SQL query:", err);
    res.status(500).json({ message: "Error occurred", error: err.message });
  }
});

app.put("/team/edit/:id", async (req, res) => {
  const sql = "UPDATE teams SET name=? WHERE id=?";
  const id = req.params.id;
  const name = req.body.name;

  try {
    // Use executeQuery to handle the query
    const result = await executeQuery(sql, [name, id]);
    res.json(result);
  } catch (err) {
    console.error("Error executing SQL query:", err);
    res.status(500).json({ message: "Error occurred", error: err.message });
  }
});

app.put("/team/delete/:id", async (req, res) => {
  const id = req.params.id;

  // Instead of deleting the record, update the 'is_deleted' column
  const updateCategorySQL = "UPDATE teams SET is_deleted = TRUE WHERE id = ?";

  try {
    // Use executeQuery to handle the query
    const result = await executeQuery(updateCategorySQL, [id]);
    res.json({ Message: "Mapped status added successfully" });
  } catch (err) {
    console.error("Error toggling row status:", err);
    res.status(500).json({ message: "Error occurred", error: err.message });
  }
});

app.put("/team/toggle/:id", async (req, res) => {
  const id = req.params.id;
  const toggleSql = "UPDATE teams SET enabled = NOT enabled WHERE id = ?";

  try {
    // Use executeQuery to handle the query
    const result = await executeQuery(toggleSql, [id]);
    res.json({ Message: "Row status toggled successfully" });
  } catch (toggleErr) {
    console.error("Error toggling row status:", toggleErr);
    res
      .status(500)
      .json({ Message: "Error occurred", error: toggleErr.message });
  }
});

//--------------Employee-------------//
app.get("/employee/view/:id", async (req, res) => {
  const id = req.params.id;
  const sql = "SELECT * FROM users WHERE id = ?";

  try {
    // Use executeQuery to handle the query
    const result = await executeQuery(sql, [id]);
    res.json(result);
  } catch (err) {
    console.error("Error executing SQL query:", err);
    res.status(500).json({ Message: "Error occurred", error: err.message });
  }
});

//---------------Employees List---------------//
app.get("/employees/:id", async (req, res) => {
  const { id } = req.params;
  const sql = "SELECT * FROM users WHERE id = ?";

  try {
    // Use executeQuery to handle the query
    const result = await executeQuery(sql, [id]);

    if (result.length === 0) {
      return res.status(404).json({ message: "Employee not found" });
    }

    res.json(result[0]); // Send the employee data as JSON
  } catch (err) {
    console.error("Error fetching employee data:", err);
    return res
      .status(500)
      .json({ message: "Error fetching employee data", error: err.message });
  }
});

//---------------Employees List---------------//
app.get("/api/employees", async (req, res) => {
  const sql = `
    SELECT u.*, t.name AS team_name
    FROM users u
    LEFT JOIN teams t ON u.team = t.id
    WHERE u.is_deleted = 0
  `;

  try {
    // Use executeQuery to handle the query
    const result = await executeQuery(sql, []);

    res.json(result); // Send the result as JSON
  } catch (err) {
    console.error("Error executing SQL query:", err);
    res.status(500).json({ Message: "Error occurred", error: err.message });
  }
});

app.post("/addemployee", uploadusersimage.single("image"), async (req, res) => {
  const { emp_id, name, email, password, role, team, is_team_lead } = req.body;

  try {
    // Check if required fields are provided
    if (!emp_id || !name || !email || !password || !role) {
      return res
        .status(400)
        .json({ message: "All required fields must be filled" });
    }

    // Hash the password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Prepare the SQL query for insertion
    const sql = `
      INSERT INTO users (emp_id, name, email, password, role, team, profile_pic,is_team_lead)
      VALUES (?, ?, ?, ?, ?, ?, ?,?)
    `;

    // Check if an image is uploaded
    const imagePath = req.file ? req.file.filename : null;

    // Execute the query
    const result = await executeQuery(sql, [
      emp_id,
      name,
      email,
      hashedPassword,
      role,
      team || null, // Use null if team is not provided
      imagePath,
      is_team_lead,
    ]);

    // Respond with success message
    res.status(201).json({
      message: "Employee added successfully",
      employeeId: result.insertId, // Return the newly created employee ID
    });
  } catch (err) {
    // Log error and send response
    console.error("Error adding employee:", err);
    res
      .status(500)
      .json({ message: "Error adding employee", error: err.message });
  }
});
app.put(
  "/employees/:id",
  uploadusersimage.single("image"),
  async (req, res) => {
    const { id } = req.params;
    const { emp_id, name, email, password, role, team, is_team_lead } =
      req.body;
    console.log(is_team_lead);
    try {
      // Fetch the existing employee record to get the current image path
      const employeeResult = await executeQuery(
        "SELECT profile_pic FROM users WHERE id = ?",
        [id],
      );

      if (!employeeResult || employeeResult.length === 0) {
        return res.status(404).json({ message: "Employee not found" });
      }

      // Initialize the SQL query and parameters
      let sql = `UPDATE users SET emp_id = ?, name = ?, email = ?, role = ?, team = ? , is_team_lead=?`;
      let queryParams = [emp_id, name, email, role, team, is_team_lead];

      // If password is provided, hash it and add it to the query
      if (password) {
        const hashedPassword = await bcrypt.hash(password, 10);
        sql += `, password = ?`;
        queryParams.push(hashedPassword);
      }

      // Handle image replacement if a new image is uploaded
      if (req.file) {
        const newImagePath = req.file.filename;

        // Add the new image to the query
        sql += `, profile_pic = ?`;
        queryParams.push(newImagePath);

        // Unlink the previous image
        const oldImage = employeeResult[0].profile_pic;
        if (oldImage) {
          const previousImagePath = path.join(
            process.cwd(),
            "public",
            "usersimage",
            oldImage,
          );
          fs.unlink(previousImagePath, (err) => {
            if (err) {
              console.error(
                `Failed to delete previous image: ${previousImagePath}`,
                err,
              );
            } else {
              console.log(
                `Previous image deleted successfully: ${previousImagePath}`,
              );
            }
          });
        }
      }

      // Complete the query by adding the condition to update the correct employee
      sql += ` WHERE id = ?`;
      queryParams.push(id);

      // Execute the update query
      const result = await executeQuery(sql, queryParams);

      // Check if any rows were affected
      if (result.affectedRows === 0) {
        return res.status(404).json({ message: "Employee not found" });
      }

      // Respond with success
      res.json({ message: "Employee updated successfully" });
    } catch (err) {
      console.error("Error updating employee data:", err);
      res
        .status(500)
        .json({ message: "Error updating employee data", error: err.message });
    }
  },
);

app.put("/employee/toggle/:id", async (req, res) => {
  const { id } = req.params;

  try {
    // Fetch the current status of the employee
    const result = await executeQuery(
      "SELECT enabled FROM users WHERE id = ?",
      [id],
    );

    if (result.length === 0) {
      return res.status(404).json({ message: "Employee not found" });
    }

    const newStatus = result[0].enabled ? false : true; // Toggle the status

    // Update the employee status in the database
    await executeQuery("UPDATE users SET enabled = ? WHERE id = ?", [
      newStatus,
      id,
    ]);

    res.json({
      message: newStatus
        ? "Employee enabled successfully"
        : "Employee disabled successfully",
    });
  } catch (err) {
    console.error("Error toggling employee status:", err);
    res.status(500).json({ message: "Error toggling employee status" });
  }
});

// Soft Delete Employee
app.put("/employee/delete/:id", async (req, res) => {
  const { id } = req.params;

  try {
    // Update the deleted flag to true (soft delete) and set the deleted_at timestamp
    const sql =
      "UPDATE users SET is_deleted = true, deleted_at = NOW() WHERE id = ?";

    const result = await executeQuery(sql, [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Employee not found" });
    }

    res.json({ message: "Employee soft deleted successfully" });
  } catch (err) {
    console.error("Error updating employee data:", err);
    res.status(500).json({ message: "Error updating employee data" });
  }
});

// ----------------------Dashboard End -----------//

// cron.schedule("0 0 * * *", async () => {
//   console.log("Resetting Queue");
//   await resetQueue();
// });

const PRIORITY = {
  status: {
    ended: 1,
    inmeeting: 2,
    paused: 3,
    accepted: 8,
    remaining: 10,
  },
  flag: {
    priority: 4,
    client: 5,
    admin: 6,
    employee: 9,
    interviewer: 7,
    none: 11,
  },
};

function getPriority(record) {
  const statusPriority =
    PRIORITY.status[record.status] || PRIORITY.status.remaining;
  const flagPriority = PRIORITY.flag[record.flag] || PRIORITY.flag.none;
  return { statusPriority, flagPriority };
}

function comparePriority(recordA, recordB) {
  const { statusPriority: aStatus, flagPriority: aFlag } = getPriority(recordA);
  const { statusPriority: bStatus, flagPriority: bFlag } = getPriority(recordB);

  if (
    recordA.status !== "inmeeting" &&
    recordB.status !== "inmeeting" &&
    recordA.status !== "paused" &&
    recordB.status !== "paused"
  ) {
    if (aFlag !== bFlag) {
      return aFlag - bFlag;
    }
    return aStatus - bStatus;
  }

  if (aStatus !== bStatus) {
    return aStatus - bStatus;
  }
}

function reorderQueue(queueData) {
  queueData.sort((a, b) => comparePriority(a, b));
  return queueData;
}

export const getData = async () => {
  const dataQuery = `SELECT * FROM meetings WHERE status <> "ended"`;
  const queueData = await executeQuery(dataQuery, []);
  const updatedData = queueData.map((data) => ({
    ...data,
    notification: data.notification_count,
    employeeDetails: JSON.parse(data.employeeDetails),
  }));
  console.log(updatedData[0].employeeDetails);
  return updatedData;
};

export const activeUsers = {};

// export const updateAllUsers = async (data) => {
//   const timerData = await readJsonFile(process.env.TIMER_PATH);
//   try{
//       const newData = data.filter(data => data.status !== 'ended');
//       const sortedData = reorderQueue(newData);
//       const queueData = reorderQueue(data);

//       await writeJsonFile(process.env.QUEUE_PATH, queueData);

//       Object.keys(activeUsers).forEach((id) => {
//         activeUsers[id].write(`data: ${JSON.stringify({"queueData": sortedData, 'text': timerData.text, "starttime": timerData.starttime, 'timer': timerData.timer, "started": timerData.started })}\n\n`);
//       });
//   } catch(err) {
//       console.log(err);
//   }
// };

export const updateAllUsers = async (data) => {
  const timerData = await readJsonFile(process.env.TIMER_PATH);
  try {
    const sortedData = reorderQueue(data);
    console.log(data);

    Object.keys(activeUsers).forEach((id) => {
      activeUsers[id].write(
        `data: ${JSON.stringify({ queueData: sortedData, text: timerData.text, starttime: timerData.starttime, timer: timerData.timer, started: timerData.started })}\n\n`,
      );
    });
  } catch (err) {
    console.log(err);
  }
};

// app.get("/active-users/:emp_id", async (req, res) => {
//   const { emp_id } = req.params;
//   res.setHeader("Content-Type", "text/event-stream");
//   res.setHeader("Cache-Control", "no-cache");
//   res.setHeader("Connection", "keep-alive");

//   activeUsers[emp_id] = res;

// //   const queueData = await readJsonFile(process.env.QUEUE_PATH);

//   const query = "UPDATE users SET status = 1 WHERE emp_id = ?";
//   const response = await executeQuery(query, [emp_id]);
//   const today = new Date().getUTCDate();
//   const updatedData = queueData.filter(data => new Date(data?.time)?.getUTCDate() === today);
//   const newData = updatedData.filter(data =>  data.status !== 'ended');
//   const timerData = await readJsonFile(process.env.TIMER_PATH);

// //   await writeJsonFile(process.env.QUEUE_PATH, updatedData);

//   res.write(`data: ${JSON.stringify({queueData: newData,  'text': timerData.text, "starttime": timerData.starttime, 'timer': timerData.timer, "started": timerData.started, message: "%connected%" })}\n\n`);
//   updateAllUsers(updatedData);
// });

app.get("/active-users/:emp_id", async (req, res) => {
  const { emp_id } = req.params;
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  activeUsers[emp_id] = res;

  const queueData = await getData();

  const query = "UPDATE users SET status = 1 WHERE emp_id = ?";
  await executeQuery(query, [emp_id]);
  updateAllUsers(queueData);
});
app.post("/end-connection/:emp_id", async (req, res) => {
  try {
    const { emp_id } = req.params;
    delete activeUsers[emp_id];

    const query = "UPDATE users SET status = 0 WHERE emp_id = ?";
    await executeQuery(query, [emp_id]);
    const queueData = await readJsonFile(process.env.QUEUE_PATH);
    updateAllUsers(queueData);
    res.status(200).json("success");
  } catch (err) {
    res.status(500).json("Error");
  }
});

app.get("/history/:date", async (req, res) => {
  try {
    const date = req.params.date;

    const startOfToday = date;
    const startOfTomorrow = new Date(startOfToday);

    startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);

    const query =
      'SELECT * FROM meetings WHERE created_at >= ? AND created_at < ? and duration <> "null"';
    const response = await executeQuery(query, [startOfToday, startOfTomorrow]);

    res.status(200).json(response);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Internal Server Error", err: err });
  }
});

app.post("/meeting-request", async (req, res) => {
  try {
    const { emp_ids, flag, message, team } = req.body;
    console.log(Object.keys(activeUsers));
    console.log(emp_ids);
    emp_ids.forEach((id) => {
      if (activeUsers[id]) {
        activeUsers[id].write(
          `data: ${JSON.stringify({ message: message })}\n\n`,
        );
      }
    });

    const data = {
      id: uuidv4(),
      token: "",
      description: message,
      notification: 1,
      team: team ? team : [],
      flag: flag ? flag : "admin",
      time: new Date(),
      status: "accepted",
    };

    await addToQueue(emp_ids, data);
    res.status(200).send("Notifications sent!");
  } catch (err) {
    console.error(err);
    res.status(500).send("Error sending Notification!");
  }
});

app.post("/resume-meeting", async (req, res) => {
  try {
    const { id, starttime } = req.body;

    const queueData = await readJsonFile(process.env.QUEUE_PATH);
    const updatedData = queueData.map((data) =>
      data.id === id ? { ...data, status: "inmeeting" } : data,
    );
    const updateDB = await executeQuery(
      "UPDATE meetings SET paused = ?, starttime = ? WHERE meeting_id = ?",
      [false, starttime, id],
    );

    await writeJsonFile(process.env.QUEUE_PATH, updatedData);
    updateAllUsers(updatedData);

    res.status(200).json({ message: "success" });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Internal Server Error", err: err });
  }
});

app.post("/pause-meeting", async (req, res) => {
  try {
    const { id, intervals } = req.body;

    const queueData = await readJsonFile(process.env.QUEUE_PATH);
    const updatedData = queueData.map((data) =>
      data.id === id ? { ...data, status: "paused" } : data,
    );
    const updateDB = await executeQuery(
      "UPDATE meetings SET paused = ?, intervals = ? WHERE meeting_id = ?",
      [true, intervals, id],
    );

    await writeJsonFile(process.env.QUEUE_PATH, updatedData);
    updateAllUsers(updatedData);

    res.status(200).json({ message: "success" });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Internal Server Error", err: err });
  }
});

app.post("/meeting-data", async (req, res) => {
  try {
    const { id } = req.body;
    const query = "SELECT * FROM meetings WHERE meeting_id = ?";
    const [data] = await executeQuery(query, [id]);
    res.status(200).json(data);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Internal Server Error", err: err });
  }
});

app.post("/start-meeting", async (req, res) => {
  try {
    const { id, token, team, starttime, intervals } = req.body;
    const queueData = await readJsonFile(process.env.QUEUE_PATH);

    if (queueData.filter((data) => data.status === "inmeeting").length > 0) {
      res.status(200).json({ message: "exist" });
      return;
    }
    const [data] = queueData.filter((data) => data.id === id);
    const members = data.employeeDetails.map((val) => val.emp_id);

    const query =
      "INSERT INTO meetings (meeting_id, token, team, notification, startTime, members, description, intervals) VALUES (?, ?, ?, ?, ?, ?, ?, ?)";
    await executeQuery(query, [
      id,
      token,
      team,
      data.notification,
      starttime,
      JSON.stringify(members),
      data.description,
      JSON.stringify(intervals),
    ]);
    const [current] = queueData
      .filter((data) => data.id === id)
      .map((val) => ({ ...val, status: "inmeeting", time: new Date() }));
    const emp_ids = current.employeeDetails.map((data) => data.emp_id);

    emp_ids.forEach((id) => {
      if (activeUsers[id]) {
        activeUsers[id].write(
          `data: ${JSON.stringify({ message: "started" })}\n\n`,
        );
      }
    });

    const updatedData = [
      current,
      ...queueData.filter((data) => data.id !== id),
    ];

    await writeJsonFile(process.env.QUEUE_PATH, updatedData);
    updateAllUsers(updatedData);

    res.status(200).json({ message: "success" });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Internal Server Error", err: err });
  }
});

app.post("/end-meeting", async (req, res) => {
  try {
    const { id, duration, emp_ids } = req.body;
    const queueData = await readJsonFile(process.env.QUEUE_PATH);
    const query =
      "UPDATE meetings SET duration = ?, members = ?, intervals = ?, paused = ?, startTime = ? WHERE meeting_id = ? ";
    await executeQuery(query, [
      duration,
      JSON.stringify(emp_ids),
      "",
      false,
      "",
      id,
    ]);

    const updatedData = queueData.map((data) =>
      data.id === id ? { ...data, status: "ended" } : data,
    );
    await writeJsonFile(process.env.QUEUE_PATH, updatedData);
    updateAllUsers(updatedData);

    res.status(200).json({ message: "success" });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Internal Server Error", err: err });
  }
});

app.post("/revoke-meeting", async (req, res) => {
  try {
    const { id } = req.body;
    await deleteQueue(id);

    res.status(200).json({ message: "success" });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

app.post("/delete-meeting", async (req, res) => {
  try {
    const { id } = req.body;
    await deleteQueue(id);

    // const queueData = await readJsonFile(process.env.QUEUE_PATH);
    // const filteredData = queueData.filter((data) => data.id !== id);

    // await writeJsonFile(process.env.QUEUE_PATH, filteredData);
    // updateAllUsers(filteredData);

    res.status(200).json({ message: "success" });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

app.post("/join-meeting", async (req, res) => {
  try {
    const { id } = req.body;
    const queueData = await readJsonFile(process.env.QUEUE_PATH);
    const [current] = queueData?.filter((data) => data.id === id);

    const [newData] = queueData.filter((data) => data.status === "inmeeting");

    if (
      newData.employeeDetails?.filter(
        (data) => data.emp_id === current.employeeDetails[0]?.emp_id,
      ).length === 0
    )
      newData.employeeDetails.push(current.employeeDetails[0]);

    const updatedData = queueData
      .filter((data) => data.id !== id)
      .map((data) => (data.status === "inmeeting" ? newData : data));

    const emp_ids = newData.employeeDetails.map((data) => data.emp_id);
    emp_ids.forEach((id) => {
      if (activeUsers[id]) {
        console.log("odssss", id);
        activeUsers[id].write(
          `data: ${JSON.stringify({ message: "You are added to current meeting! Join now..." })}\n\n`,
        );
      }
    });

    await writeJsonFile(process.env.QUEUE_PATH, updatedData);
    updateAllUsers(updatedData);
    res.status(200).json({ message: "success" });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Internal Server Error", err: err });
  }
});

app.get("/reset-queue", async (req, res) => {
  try {
    await resetQueue();
    res.status(200).json({ message: "success" });
  } catch (err) {
    res.status(500).json({ message: "Internal Server Error", err: err });
  }
});

app.post("/user-request", async (req, res) => {
  try {
    const { emp_id, message, flag } = req.body;

    const data = {
      id: uuidv4(),
      token: "",
      description: message,
      notification: 0,
      flag: flag ? flag : "employee",
      time: new Date(),
      status: "requested",
    };

    await addToQueue([emp_id], data);
    res.status(200).send({ message: "Request sent!" });
  } catch (err) {
    console.error(err);
    res.status(500).send({ message: "Internal Server Error", err: err });
  }
});

app.post("/update-break", async (req, res) => {
  try {
    const { starttime, timer, text, started, updateall } = req.body;
    const data = await readJsonFile(process.env.QUEUE_PATH);
    const queueData = data.filter((data) => data.status !== "ended");

    const timerData = {
      starttime: starttime || "",
      timer: timer || "",
      text: text || "",
      started: started,
    };

    let endTimer;
    if (text === "" && !updateall) {
      endTimer = setTimeout(
        async () => {
          const updatedTimerData = {
            starttime: "",
            timer: "",
            text: "",
            started: false,
          };

          await writeJsonFile(process.env.TIMER_PATH, updatedTimerData);
          Object.keys(activeUsers).forEach((id) => {
            activeUsers[id].write(
              `data: ${JSON.stringify({ queueData: queueData, text: text, starttime: starttime, timer: timer, started: started, updateall: updateall })}\n\n`,
            );
          });
        },
        parseInt(timer) * 60 * 1000,
      );
    } else {
      if (endTimer) clearTimeout(endTimer);
    }

    Object.keys(activeUsers).forEach((id) => {
      activeUsers[id].write(
        `data: ${JSON.stringify({ queueData: queueData, text: text, starttime: starttime, timer: timer, started: started, updateall: updateall })}\n\n`,
      );
    });

    await writeJsonFile(process.env.TIMER_PATH, timerData);
    res.status(200).json({ message: "success" });
  } catch (err) {
    console.error("Error toggling row status:", err);
    res.status(500).json({ message: "Error occurred", error: err.message });
  }
});

app.post("/accept-request", async (req, res) => {
  try {
    const { id } = req.body;

    //change this in  live server
    const queueData = await readJsonFile(process.env.QUEUE_PATH);
    const length = queueData.filter(
      (val) =>
        val.flag === "employee" &&
        (val.status === "accepted" ||
          val.status === "ended" ||
          val.status === "paused" ||
          val.status === "inmeeting"),
    ).length;
    const updatedData = queueData.map((data) =>
      data.id === id
        ? { ...data, token: length + 1, status: "accepted" }
        : data,
    );

    await writeJsonFile(process.env.QUEUE_PATH, updatedData);
    updateAllUsers(updatedData);

    res.status(200).json({ message: "success" });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Internal Server Error", err: err });
  }
});

app.post("/revoke-request", async (req, res) => {
  try {
    const { id } = req.body;

    const queueData = await readJsonFile(process.env.QUEUE_PATH);
    const [data] = queueData.filter((data) => data.id === id);

    const token = data.token;

    let updatedData;
    if (data.flag === "admin" || data.flag === "priority")
      updatedData = queueData.filter((data) => data.id !== id);
    else {
      updatedData = queueData.map((data) =>
        data.id === id
          ? { ...data, token: "", status: "requested" }
          : data.token > token
            ? { ...data, token: data.token - 1 }
            : data,
      );
    }
    const emp_ids = queueData
      .filter((data) => data.id === id)[0]
      ?.employeeDetails.map((val) => val.emp_id);

    await writeJsonFile(process.env.QUEUE_PATH, updatedData);

    if (emp_ids)
      emp_ids.forEach((id) => {
        if (activeUsers[id]) {
          activeUsers[id].write(
            `data: ${JSON.stringify({ message: "revoked" })}\n\n`,
          );
        }
      });

    updateAllUsers(updatedData);
    res.status(200).json({ message: "success" });
  } catch (err) {
    console.log("revoke", err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

app.post("/notify-employee", async (req, res) => {
  try {
    const { id } = req.body;
    const queueData = await readJsonFile(process.env.QUEUE_PATH);
    const employees = queueData.find((data) => data.id === id);
    employees.notification = employees.notification + 1;
    const newData = queueData.map((data) =>
      data.id !== id ? data : employees,
    );
    const ids = employees.employeeDetails.map((val) => val.emp_id);

    updateAllUsers(newData);

    ids.forEach((id) => {
      if (activeUsers[id]) {
        activeUsers[id].write(
          `data: ${JSON.stringify({ message: "Meet me immediately" })}\n\n`,
        );
      }
    });
    res.status(200).json({ message: "success" });
  } catch (err) {
    console.log("notify call", err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

app.post("/add-employee", async (req, res) => {
  try {
    const { id, meeting_id, emp_id, name, team, team_name } = req.body;
    const newEmployee = {
      id,
      emp_id,
      name,
      team,
      team_name,
    };

    const queueData = await readJsonFile(process.env.QUEUE_PATH);
    const [current] = queueData?.filter((data) => data.id === meeting_id);
    console.log(current);
    current.employeeDetails.push(newEmployee);
    const updatedData = queueData.map((data) =>
      data.id === meeting_id ? current : data,
    );
    if (activeUsers[emp_id])
      activeUsers[emp_id].write(
        `data: ${JSON.stringify({ message: "You are added to current meeting! Join now..." })}\n\n`,
      );
    await writeJsonFile(process.env.QUEUE_PATH, updatedData);
    updateAllUsers(updatedData);
    res.status(200).json({ message: "success" });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Internal Server Error", err: err });
  }
});

app.listen(process.env.PORT, (err) => {
  if (err) {
    console.log(err);
  } else {
    console.log("Server running at", process.env.PORT);
  }
});
