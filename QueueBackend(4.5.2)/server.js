import express from "express";
import cors from "cors";
import { configDotenv } from "dotenv";
import mysql from "mysql2";
import bodyParser from "body-parser";
import bcrypt from "bcryptjs";
import multer from "multer";
import path from "path";
import fs from "fs";
import AUTH from "./routes/auth.js";
import USERS from "./routes/users.js";
import TASKMANAGER from "./routes/taskManager.js";
import ATTENDENCE from "./routes/attendence.js";
import ROADMAP from "./routes/roadMap.js";

import { v4 as uuidv4 } from "uuid";
import axios from "axios";
import addToQueue, {
  deleteQueue,
  resetQueue,
} from "./utilities/queueOperations.js";
import { writeJsonFile, readJsonFile } from "./utilities/jsonOperations.js";

configDotenv();

const app = express();
app.use(
  cors({
    origin: "*",
    methods: "GET,POST,PUT,DELETE",
    credentials: true,
  }),
);
app.use(express.json());
app.use(bodyParser.json({ limit: "50mb" }));
app.use(bodyParser.urlencoded({ limit: "50mb", extended: true }));
app.use("/public", express.static("public"));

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

app.use(async (req, res, next) => {
  const endpoint = req.originalUrl;
  const data = {
    query: req.query,
    body: req.body,
  };
  const dataString = JSON.stringify(data);
  const apiQuery = `INSERT INTO api_hits (hit_api,body) VALUES (?,?)`;
  await executeQuery(apiQuery, [endpoint, dataString]);
  next();
});

app.use("/auth", AUTH);
app.use("/users", USERS);
app.use("/taskmanager", TASKMANAGER);
app.use("/roadmap", ROADMAP);
app.use("/attendence", ATTENDENCE);
// app.use("/poster", GENERATE_IMAGE);
// app.use("/db", DASHBOARD );

// const db = mysql.createPool({
//   host: "localhost",
//   user: "skyraantech_queue_user1",
//   password: "^Q.danV}eW6,]{S[",
//   database: "skyraantech_queuemanagement_db"
// });

const db = mysql.createPool({
  host: "localhost",
  user: process.env.USER,
  password: process.env.PASSWORD,
  database: process.env.DATABASE,
  multipleStatements: true,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

db.getConnection((err, connection) => {
  if (err) throw err;
  console.log("DB Connected");
  connection.release(); // Always release back to the pool
});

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
  const ip = req.ip;
  console.log(ip, "ippppp");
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
    console.log(req.ip, "ipppp");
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
  const {
    emp_id,
    name,
    email,
    password,
    role,
    gender,
    team,
    is_team_lead,
    dob,
    doj,
  } = req.body;
  console.log("req.body", req.body);

  try {
    // Check if required fields are provided
    if (
      !emp_id ||
      !name ||
      !email ||
      !password ||
      !role ||
      !dob ||
      !doj ||
      !gender
    ) {
      return res
        .status(400)
        .json({ message: "All required fields must be filled" });
    }

    // Hash the password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Prepare the SQL query for insertion
    const sql = `
  INSERT INTO users (emp_id, name, email, password, role, gender, team, profile_pic, is_team_lead, dob, doj)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
      gender,
      team || null, // Use null if team is not provided
      imagePath,
      is_team_lead,
      dob || null,
      doj || null,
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
    const {
      emp_id,
      name,
      email,
      password,
      role,
      gender,
      team,
      is_team_lead,
      dob,
      doj,
    } = req.body;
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
      let sql = `UPDATE users SET emp_id = ?, name = ?, email = ?, role = ?, gender = ?, team = ? , is_team_lead=? , dob = ?, doj = ?`;
      let queryParams = [
        emp_id,
        name,
        email,
        role,
        gender,
        team,
        is_team_lead,
        dob,
        doj,
      ];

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

// --------------Admin---------------//
//Admin post
app.post("/addadmin", uploadadminimg.single("admin_img"), (req, res) => {
  try {
    const {
      admin_name,
      admin_email,

      created_at,
      img_type,
      role,
      modules,
      privileges,
    } = req.body;

    const admin_image = req.file ? req.file.filename : req.body.admin_image;
    const password = req.body.password;

    const checkSql = "SELECT * FROM admins WHERE admin_email = ?";

    db.query(checkSql, [admin_email], (checkErr, checkResult) => {
      if (checkErr) {
        console.error("Error checking if app_name exists:", checkErr);
        res.status(500).json({ message: "Error occurred" });
      } else if (checkResult.length > 0) {
        // If a record with the same app_name exists, send a response to the front end
        res.status(400).json({ message: "Admin email already exists" });
      } else {
        // If the app_name doesn't exist, proceed with the INSERT query
        bcrypt.hash(password, salt, (err, hash) => {
          if (err) {
            console.log("Error");
          }
          const sql =
            "INSERT INTO admins (`admin_name`, `admin_email`, `password`, `admin_image`, `created_at`, `img_type`, `role`, `modules`, `privileges`) VALUES (?,?,?,?,?,?,?,?,?)";

          const values = [
            admin_name,
            admin_email,
            hash,
            admin_image,
            created_at,
            img_type,
            role,
            modules, // Modules
            privileges, // Add the missing created_at value here
          ];

          console.log("Received values:", values);

          db.query(sql, values, (insertErr, insertResult) => {
            if (insertErr) {
              console.error("Error executing SQL query:", insertErr);
              res.status(500).json({ message: "Error occurred" });
            } else {
              console.log("Insertion result:", insertResult);
              res.json(insertResult);
            }
          });
        });
      }
    });
  } catch (error) {
    console.error("Error handling the request:", error);
    res.status(500).json({ message: "Error occurred" });
  }
});

//Admin get
app.get("/adminlist", (req, res) => {
  const sql = `SELECT * FROM admins `;
  db.query(sql, (err, result) => {
    if (err) {
      console.error("Error executing SQL query:", err);
      res.status(500).json({ Message: "Error occurred" });
    } else {
      res.json(result);
    }
  });
});

app.get("/admin/view/:userId", (req, res) => {
  const id = req.params.userId;
  const sql = `SELECT * FROM admins WHERE id=? `;
  db.query(sql, [id], (err, result) => {
    if (err) {
      console.error("Error executing SQL query:", err);
      res.status(500).json({ Message: "Error occurred" });
    } else {
      res.json(result);
      console.log(result);
    }
  });
});

app.get("/superadmin/view/:userId", (req, res) => {
  const id = req.params.userId;
  console.log(id);
  const sql = `SELECT * FROM admins WHERE id=?`;
  db.query(sql, [id], (err, result) => {
    if (err) {
      console.error("Error executing SQL query:", err);
      res.status(500).json({ Message: "Error occurred" });
    } else {
      res.json(result);
      console.log(result);
    }
  });
});
//edit admin
app.put("/admin/edit/:id", uploadadminimg.single("admin_image"), (req, res) => {
  const id = req.params.id;
  try {
    const {
      admin_name,
      admin_email,
      password,
      img_type,
      role,
      modules,
      privileges,
    } = req.body;

    const admin_image = req.file ? req.file.filename : req.body.admin_image;

    const checkSql = "SELECT * FROM admins WHERE admin_name = ? AND id != ?";

    db.query(checkSql, [admin_name, id], (checkErr, checkResult) => {
      if (checkErr) {
        console.error("Error checking if admin_name exists:", checkErr);
        res.status(500).json({ message: "Error occurred" });
      } else if (checkResult.length > 0) {
        // If a record with the same admin_name exists, send a response to the front end
        res.status(400).json({ message: "Admin name already exists" });
      } else {
        // If the admin_name doesn't exist, proceed with the UPDATE query

        const salt = 10;
        if (password) {
          // If password is not null, update the password
          bcrypt.hash(password, salt, (err, hash) => {
            if (err) {
              console.log("Error");
            }
            const sql =
              "UPDATE admins SET `admin_name` = ?, `admin_email` = ?, `password` = ?, `admin_image` = ?, `img_type` = ?, `role` = ?, `modules` = ?, `privileges` = ? WHERE `id` = ?";
            const values = [
              admin_name,
              admin_email,
              hash,
              admin_image,
              img_type,
              role,
              modules,
              privileges,
              id,
            ];
            // console.log(hash);
            db.query(sql, values, (updateErr, updateResult) => {
              if (updateErr) {
                console.error("Error executing SQL query:", updateErr);
                res.status(500).json({ message: "Error occurred" });
              } else {
                console.log("Update result:", updateResult);
                res.json(updateResult);
              }
            });
          });
        } else {
          // If password is null, update without the password field
          const sql =
            "UPDATE admins SET `admin_name` = ?, `admin_email` = ?, `admin_image` = ?, `img_type` = ?, `role` = ?, `modules` = ?, `privileges` = ? WHERE `id` = ?";
          const values = [
            admin_name,
            admin_email,
            admin_image,
            img_type,
            role,
            modules,
            privileges,
            id,
          ];
          db.query(sql, values, (updateErr, updateResult) => {
            if (updateErr) {
              console.error("Error executing SQL query:", updateErr);
              res.status(500).json({ message: "Error occurred" });
            } else {
              console.log("Update result:", updateResult);
              res.json(updateResult);
            }
          });
        }
      }
    });
  } catch (error) {
    console.error("Error handling the request:", error);
    res.status(500).json({ message: "Error occurred" });
  }
});

app.put(
  "/superadmin/edit/:id",
  uploadadminimg.single("admin_image"),
  (req, res) => {
    const id = req.params.id;
    try {
      const { admin_name, admin_email, password, img_type, role } = req.body;

      // Get current admin image filename from the database before update
      const getCurrentAdminImageSql =
        "SELECT admin_image FROM admins WHERE id = ?";
      db.query(getCurrentAdminImageSql, [id], (selectErr, selectResult) => {
        if (selectErr) {
          console.error("Error selecting current admin image:", selectErr);
          res.status(500).json({ message: "Error occurred" });
          return;
        }

        // Extract the current admin image filename
        const currentAdminImage = selectResult[0].admin_image;

        // Determine admin_image to use based on whether a new file was uploaded
        const admin_image = req.file ? req.file.filename : currentAdminImage;

        console.log("Received values:", {
          admin_name,
          admin_email,
          password: password ? "Hashed Password" : "Not Provided",
          admin_image,
          img_type,
          role,
        });

        const checkSql =
          "SELECT * FROM admins WHERE admin_name = ? AND id != ?";
        db.query(checkSql, [admin_name, id], (checkErr, checkResult) => {
          if (checkErr) {
            console.error("Error checking if admin_name exists:", checkErr);
            res.status(500).json({ message: "Error occurred" });
          } else if (checkResult.length > 0) {
            res.status(400).json({ message: "Admin name already exists" });
          } else {
            // Function to delete old image file if a new one is uploaded
            const deleteOldImage = (oldFileName) => {
              const filePath = path.join(
                __dirname,
                "./public/adminimg",
                oldFileName,
              );
              fs.unlink(filePath, (err) => {
                if (err) {
                  console.error("Error deleting old image file:", err);
                } else {
                  console.log("Old image file deleted successfully");
                }
              });
            };

            // Update SQL query based on whether password is provided
            const salt = 10;
            if (password) {
              bcrypt.hash(password, salt, (err, hash) => {
                if (err) {
                  console.error("Error hashing the password:", err);
                  res.status(500).json({ message: "Error occurred" });
                  return;
                }
                const sql =
                  "UPDATE admins SET `admin_name` = ?, `admin_email` = ?, `password` = ?, `admin_image` = ?, `img_type` = ?, `role` = ? WHERE `id` = ?";
                const values = [
                  admin_name,
                  admin_email,
                  hash,
                  admin_image,
                  img_type,
                  role,
                  id,
                ];

                // Query execution and response handling
                db.query(sql, values, (updateErr, updateResult) => {
                  if (updateErr) {
                    console.error("Error executing SQL query:", updateErr);
                    res.status(500).json({ message: "Error occurred" });
                  } else {
                    console.log("Update result:", updateResult);
                    // Delete old image if it exists and a new one was uploaded
                    if (req.file && currentAdminImage) {
                      deleteOldImage(currentAdminImage);
                    }
                    res.json(updateResult);
                  }
                });
              });
            } else {
              const sql =
                "UPDATE admins SET `admin_name` = ?, `admin_email` = ?, `admin_image` = ?,`img_type` = ?, `role` = ? WHERE `id` = ?";
              const values = [
                admin_name,
                admin_email,
                admin_image,
                img_type,
                role,
                id,
              ];

              // Query execution and response handling
              db.query(sql, values, (updateErr, updateResult) => {
                if (updateErr) {
                  console.error("Error executing SQL query:", updateErr);
                  res.status(500).json({ message: "Error occurred" });
                } else {
                  // console.log("Update result:", updateResult);
                  // Delete old image if it exists and a new one was uploaded
                  if (req.file && currentAdminImage) {
                    deleteOldImage(currentAdminImage);
                  }
                  res.json(updateResult);
                }
              });
            }
          }
        });
      });
    } catch (error) {
      console.error("Error handling the request:", error);
      res.status(500).json({ message: "Error occurred" });
    }
  },
);

// Delete admin
app.put("/admin/delete/:id", (req, res) => {
  const id = req.params.id;

  // Instead of deleting the record, update the 'is_deleted' column
  const sql = "UPDATE admins SET is_deleted = TRUE WHERE id = ?";

  db.query(sql, [id], (err, result) => {
    if (err) {
      console.error("Error executing SQL query:", err);
      res.status(500).json({ Message: "Error occurred" });
    } else {
      res.json(result);
    }
  });
});

// status admin

app.post("/admin/toggle/:id", (req, res) => {
  const id = req.params.id;
  const toggleSql = "UPDATE admins SET enabled = NOT enabled WHERE id = ?";

  db.query(toggleSql, [id], (toggleErr, toggleResult) => {
    if (toggleErr) {
      console.error("Error toggling row status:", toggleErr);
      res.status(500).json({ Message: "Error occurred" });
    } else {
      res.json({ Message: "Row status toggled successfully" });
    }
  });
});

// update admin page

app.get("/admin/update/:id", (req, res) => {
  const sql = "SELECT * FROM admins WHERE id=?";
  const id = req.params.id;
  db.query(sql, [id], (err, result) => {
    if (err) {
      console.error("Error executing SQL query:", err);
      res.status(500).json({ Message: "Error occurred" });
    } else {
      res.json(result);
    }
  });
});

// ----------------------Dashboard End -----------//

// cron.schedule("0 0 * * *", async () => {
//   console.log("Resetting Queue");
//   await resetQueue();
// });

const PRIORITY = {
  status: {
    meeting_remainder: 1,
    ended: 2,
    inmeeting: 3,
    paused: 4,
    accepted: 9,
    requested: 11,
    remaining: 12,
    postpone: 14,
  },
  flag: {
    priority: 5,
    client: 6,
    admin: 7,
    tlpriority: 10,
    employee: 11,
    interviewer: 8,
    none: 13,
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

    // if (parseInt(recordA.token) && parseInt(recordB.token)) {
    //   return recordA.token - recordB.token;
    // }

    return aStatus - bStatus;
  }

  //   if (aStatus !== bStatus) {
  //     return aStatus - bStatus;
  //   }

  return aStatus - bStatus;
}

function reorderQueue(queueData) {
  queueData.sort((a, b) => comparePriority(a, b));
  return queueData;
}

export const getData = async () => {
  const dataQuery = `SELECT * FROM meetings WHERE status NOT IN ('ended', 'revoked')`;
  const queueData = await executeQuery(dataQuery, []);
  const updatedData = queueData.map((data) => ({
    ...data,
    o_id: data.id,
    id: data.meeting_id,
    time: data.startTime,
    team: data.team ? JSON.parse(data.team) : [],
    notification: data.notification_count,
    employeeDetails: JSON.parse(data.employeeDetails),
  }));
    const sortedData = reorderQueue(updatedData);
    // console.log();
    const queuedData = sortedData.filter((data) => data.postpone === 0 && data.status!== 'meeting_remainder');
    const postponedData = sortedData.filter((data) => data.postpone === 1 && data.status!== 'meeting_remainder');
    const meetingRemainderData = sortedData.filter((data) => data.status == 'meeting_remainder');
    console.log([...meetingRemainderData,...queuedData, ...postponedData],"asdfvgb")
  return [...meetingRemainderData,...queuedData, ...postponedData];
};

export const activeUsers = {};

export const updateAllUsers = async (data) => {
  const timerData = await readJsonFile(process.env.TIMER_PATH);
  try {
    const updatedData = data.map((record) => {
      const updatedDate = new Date(record.created_at);

      return {
        ...record,
        time: updatedDate,
      };
    });
    const sortedData = reorderQueue(updatedData);
    // console.log();
    const queueData = sortedData.filter((data) => data.postpone === 0 && data.status!== 'meeting_remainder');
    const postponedData = sortedData.filter((data) => data.postpone === 1 && data.status!== 'meeting_remainder');
    const meetingRemainderData = sortedData.filter((data) => data.status == 'meeting_remainder');
    // console.log(meetingRemainderData,'meetingRemainderData');
    
    Object.keys(activeUsers).forEach((id) => {
      activeUsers[id].write(
        `data: ${JSON.stringify({
          queueData: [...meetingRemainderData,...queueData, ...postponedData],
          text: timerData.text,
          starttime: timerData.starttime,
          timer: timerData.timer,
          started: timerData.started,
        })}\n\n`,
      );
    });
  } catch (err) {
    console.log(err);
  }
};

export const updateSpecificUsers = async (
  data,
  emp_ids = [],
  flag = 0,
  apitype = "",
) => {
  const timerData = await readJsonFile(process.env.TIMER_PATH);
  // console.log("1 flag", flag);

  try {
    const updatedData = data.map((record) => {
      const updatedDate = new Date(record.created_at);

      return {
        ...record,
        time: updatedDate,
      };
    });

    const sortedData = reorderQueue(updatedData);
     const queueData = sortedData.filter((data) => data.postpone === 0 && data.status!== 'meeting_remainder');
    const postponedData = sortedData.filter((data) => data.postpone === 1 && data.status!== 'meeting_remainder');
    const meetingRemainderData = sortedData.filter((data) => data.status == 'meeting_remainder');
    // 🔁 Only send to specific emp_ids if provided, otherwise fallback to all
    const targetEmpIds =
      emp_ids.length > 0 ? emp_ids : Object.keys(activeUsers);
    // console.log("targetEmpIds", targetEmpIds);

    targetEmpIds.forEach(async (id) => {
      const getNotificationQuery = `
        SELECT
  n.*,
  u.name AS employer_name
FROM notification n
LEFT JOIN users u
  ON n.emp_id = u.emp_id
WHERE
  (
    (JSON_VALID(n.req_emp_id) AND JSON_CONTAINS(n.req_emp_id, JSON_QUOTE(?)))
    OR n.req_emp_id = ?
  )
  AND (
    JSON_EXTRACT(n.read_status, CONCAT('$.', ?)) IS NULL
    OR JSON_EXTRACT(n.read_status, CONCAT('$.', ?)) = false
  )
ORDER BY n.id DESC
    `;

      const NotificationResult = await executeQuery(getNotificationQuery, [
        id,
        id,
        id,
        id,
      ]);

      const notification = NotificationResult.filter(
        (item) => item.notification_type === 4,
      );
      const notifications = {
        tasks: [],
        tickets: [],
        notification: notification,
      };
      if (activeUsers[id]) {
        activeUsers[id].write(
          `data: ${JSON.stringify({
            queueData: [...meetingRemainderData,...queueData, ...postponedData],
            text: timerData.text,
            starttime: timerData.starttime,
            timer: timerData.timer,
            started: timerData.started,
            person: flag !== "employee" ? "admin" : "employee",
            notifications: notifications,
          })}\n\n`,
        );
      }
    });
  } catch (err) {
    console.log(err);
  }
};

export const updateToAdmin = async (data, apitype) => {
  const timerData = await readJsonFile(process.env.TIMER_PATH);
  try {
    const updatedData = data.map((record) => {
      const updatedDate = new Date(record.created_at);

      return {
        ...record,
        time: updatedDate,
      };
    });
    // console.log("apitype", apitype);

    const sortedData = reorderQueue(updatedData);
    const queueData = sortedData.filter((data) => data.postpone === 0 && data.status!== 'meeting_remainder');
    const postponedData = sortedData.filter((data) => data.postpone === 1 && data.status!== 'meeting_remainder');
    const meetingRemainderData = sortedData.filter((data) => data.status == 'meeting_remainder');
    if (activeUsers["SKY001"]) {
      activeUsers["SKY001"].write(
        `data: ${JSON.stringify({
          queueData: [...meetingRemainderData,...queueData, ...postponedData],
          text: timerData.text,
          starttime: timerData.starttime,
          timer: timerData.timer,
          started: timerData.started,
          message: apitype === "add" ? "new" : "",
        })}\n\n`,
      );
    }
  } catch (err) {
    console.log(err);
  }
};

export const updateToSpecificuser = async (data, emp_id, requestTo) => {
  const timerData = await readJsonFile(process.env.TIMER_PATH);
  // console.log("emp_id", emp_id);

  try {
    const updatedData = data.map((record) => {
      const updatedDate = new Date(record.created_at);

      return {
        ...record,
        time: updatedDate,
      };
    });
    const sortedData = reorderQueue(updatedData);
 const queueData = sortedData.filter((data) => data.postpone === 0 && data.status!== 'meeting_remainder');
    const postponedData = sortedData.filter((data) => data.postpone === 1 && data.status!== 'meeting_remainder');
    const meetingRemainderData = sortedData.filter((data) => data.status == 'meeting_remainder');
    activeUsers[emp_id].write(
      `data: ${JSON.stringify({
        queueData: [...meetingRemainderData,...queueData, ...postponedData],
        text: timerData.text,
        starttime: timerData.starttime,
        timer: timerData.timer,
        started: timerData.started,
        message: requestTo === "tl" ? "new" : "",
      })}\n\n`,
    );
  } catch (err) {
    console.log(err);
  }
};

app.get("/getQueueData", async (req, res) => {
  const queueData = await getData();
  res.json({ queueData: queueData });
});

app.get("/active-users/:emp_id", async (req, res) => {
  const { emp_id } = req.params;
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  activeUsers[emp_id] = res;
  console.log("activeUser", emp_id);
  const queueData = await getData();

  const query = "UPDATE users SET status = 1 WHERE emp_id = ?";
  await executeQuery(query, [emp_id]);

  updateAllUsers(queueData);
});

app.get("/logactive-users/:emp_id", async (req, res) => {
  const { emp_id } = req.params;
  const { ip, version, location } = req.query;
  // console.log(" /logactive-users req.query and emp_id", emp_id, req.query);
  console.log(location, "lo", emp_id);
  let lo = location ? location : 0;
  try {
    activeUsers[emp_id] = res;

    // 1) Get last event
    const getEventSql = `
      SELECT event_type
      FROM user_activity_log
      WHERE emp_id = ?
      ORDER BY id DESC
      LIMIT 1
    `;
    const [lastLog] = await executeQuery(getEventSql, [emp_id]);

    // 2) Insert login + mark user active if not already logged in
    if (!lastLog || lastLog.event_type !== "login") {
      await executeQuery(`UPDATE users SET status = 1 WHERE emp_id = ?`, [
        emp_id,
      ]);

      const istTime = new Date(Date.now() + 5.5 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 19)
        .replace("T", " ");

      await executeQuery(
        `INSERT INTO user_activity_log (emp_id, event_type, event_time, ip,location)
         VALUES (?, ?, ?, ?,?)`,
        [emp_id, "login", istTime, ip, lo],
      );
    }

    // 3) Separate query: update version only if provided
    if (version) {
      await executeQuery(`UPDATE users SET version = ? WHERE emp_id = ?`, [
        version,
        emp_id,
      ]);
    }

    return res.json({ success: true });
  } catch (error) {
    console.error("Error in /logactive-users:", error);
    return res.status(500).json({ error: "Server error" });
  }
});

app.post("/end-connection/:emp_id", async (req, res) => {
  try {
    const { emp_id } = req.params;
    // console.log("req.query", req.query);
    const event_type = "logout";
    delete activeUsers[emp_id];

    const query = "UPDATE users SET status = 0 WHERE emp_id = ?";
    await executeQuery(query, [emp_id]);

    res.status(200).json("success");
  } catch (err) {
    console.log(err);
    res.status(500).json("Error");
  }
});

app.post("/logend-connection/:emp_id", async (req, res) => {
  try {
    const { emp_id } = req.params;
    const { ip, location } = req.query;
    const event_type = "logout";
    const getEventSql = `SELECT event_type
         FROM user_activity_log
        WHERE emp_id = ?
        ORDER BY id DESC
        LIMIT 1`;
    const [lastLog] = await executeQuery(getEventSql, [emp_id]);
    if (!lastLog || lastLog.event_type !== "logout") {
      const istTime = new Date(Date.now() + 5.5 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 19)
        .replace("T", " ");
      const logquery = `INSERT INTO user_activity_log (emp_id, event_type,event_time,ip,location) VALUES (?, ?,? ,?,?)`;
      const response = await executeQuery(logquery, [
        emp_id,
        event_type,
        istTime,
        ip,
        location,
      ]);
      res.status(200).json({ message: "Sucess" });
    }
  } catch (err) {
    console.log(err);
    res.status(500).json("Error");
  }
});
app.get("/history/:date", async (req, res) => {
  try {
    const date = req.params.date;

    const startOfToday = date;
    const startOfTomorrow = new Date(startOfToday);

    startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);

    const query = `SELECT * FROM meetings WHERE created_at >= ? AND created_at < ? and status IN ('ended', 'revoked' )`;
    const response = await executeQuery(query, [startOfToday, startOfTomorrow]);

    res.status(200).json(response);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Internal Server Error", err: err });
  }
});

app.post("/meeting-request", async (req, res) => {
  try {
    const {
      emp_ids,
      flag,
      message = "Meet me Immediately",
      team,
      meeting_time,
    } = req.body;

    const notificationInsertQuery = `INSERT INTO notification (emp_id,req_emp_id,notification_type,message) VALUES (?,?,?,?)`;
    const result = await executeQuery(notificationInsertQuery, [
      "SKY001",
      JSON.stringify(emp_ids),
      4,
      "Meet me immediately",
    ]);
    const insertId = result.insertId;

    console.log("flag", insertId);
    emp_ids.forEach(async (id) => {
      const getNotificationQuery = `
        SELECT
  n.*,
  u.name AS employer_name
FROM notification n
LEFT JOIN users u
  ON n.emp_id = u.emp_id
WHERE
  (
    (JSON_VALID(n.req_emp_id) AND JSON_CONTAINS(n.req_emp_id, JSON_QUOTE(?)))
    OR n.req_emp_id = ?
  )
  AND (
    JSON_EXTRACT(n.read_status, CONCAT('$.', ?)) IS NULL
    OR JSON_EXTRACT(n.read_status, CONCAT('$.', ?)) = false
  )
ORDER BY n.id DESC
    `;

      const NotificationResult = await executeQuery(getNotificationQuery, [
        id,
        id,
        id,
        id,
      ]);

      const notification = NotificationResult.filter(
        (item) => item.notification_type === 4,
      );
      const notifications = {
        tasks: [],
        tickets: [],
        notification: notification,
      };
      // console.log(notification, "lkjh");
      if (activeUsers[id]) {
        activeUsers[id].write(
          `data: ${JSON.stringify({
            message: "Meet me immediately",
            person: flag !== "employee" ? "admin" : "tl",
            notifications: notifications,
            notification_id: insertId,
          })}\n\n`,
        );
      }
    });

    let requestTo = "manager";
    let queuedEmpId = emp_ids.join(",");
    // emp_ids.forEach((id) => {
    //   if (activeUsers[id]) {
    //     activeUsers[id].write(
    //       `data: ${JSON.stringify({ message })}\n\n`
    //     );
    //   }
    // });

    const requestType = "work";
    const inTime = null;
    const outTime = null;
    const entryFlag = null;
    const data = {
      id: uuidv4(),
      token: "",
      description: message,
      notification: 1,
      team: team ? team : [],
      flag: flag ? flag : "admin",
      //   time: new Date(),
      status: "accepted",
      request_type: requestType,
      in_time: inTime,
      out_time: outTime,
      entry_flag: entryFlag,
      meeting_time: meeting_time || null,
      queuedEmpId: queuedEmpId,
      requestTo: requestTo,
      queuedEmpId: "SKY001",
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
    const updateQuery =
      "UPDATE meetings set status = 'inmeeting', paused = ?, startTime = ? WHERE meeting_id = ?";
    await executeQuery(updateQuery, [false, starttime, id]);
    const queueData = await getData();
    updateAllUsers(queueData);

    res.status(200).json({ message: "success" });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Internal Server Error", err: err });
  }
});

app.post("/pause-meeting", async (req, res) => {
  try {
    const { id, intervals } = req.body;
    const query = `UPDATE meetings SET paused = ?, intervals = ?, status = 'paused' WHERE meeting_id = ?`;
    await executeQuery(query, [true, intervals, id]);
    const queueData = await getData();
    updateAllUsers(queueData);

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
    const { id, team, starttime, intervals } = req.body;
    const initialData = await getData();

    if (initialData.filter((data) => data.status === "inmeeting").length > 0) {
      res.status(200).json({ message: "exist" });
      return;
    }

    const updateQuery = `UPDATE meetings SET status = 'inmeeting', startTime = ?, intervals = ? WHERE meeting_id = ?`;
    await executeQuery(updateQuery, [starttime, JSON.stringify(intervals), id]);
    const queueData = await getData();

    const [current] = queueData?.filter((data) => data.id === id);

    const emp_ids = current?.employeeDetails.map((val) => val.emp_id);

    // ✅ Send socket message only to employees in the meeting
    emp_ids.forEach((empId) => {
      if (activeUsers[empId]) {
        activeUsers[empId].write(
          `data: ${JSON.stringify({ message: "started" })}\n\n`,
        );
      }
    });
    updateSpecificUsers(queueData, emp_ids);
    updateToAdmin(queueData);

    res.status(200).json({ queueData: queueData, message: "success" });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Internal Server Error", err: err });
  }
});

app.post("/end-meeting", async (req, res) => {
  try {
    const { id, duration } = req.body;

    // 1. Update meeting status to 'ended'
    const query = `
      UPDATE meetings 
      SET status = 'ended', duration = ?, intervals = ?, paused = ?, startTime = ? 
      WHERE meeting_id = ?
    `;
    await executeQuery(query, [duration, "", false, "", id]);

    // 2. Fetch full updated data
    const fullData = await getData();

    // 3. Add time field to each record
    const updatedData = fullData.map((record) => ({
      ...record,
      time: new Date(record.created_at),
    }));

    // 4. Reorder queue and split
    const sortedData = reorderQueue(updatedData);
    // console.log();
    const queueData = sortedData.filter((data) => data.postpone === 0 && data.status!== 'meeting_remainder');
    const postponedData = sortedData.filter((data) => data.postpone === 1 && data.status!== 'meeting_remainder');
    const meetingRemainderData = sortedData.filter((data) => data.status == 'meeting_remainder');

    // 5. Notify participants
    const [current] = fullData?.filter((data) => data.id === id);
    const emp_ids = current?.employeeDetails.map((val) => val.emp_id);

    updateSpecificUsers(fullData, emp_ids);
    // updateToAdmin(fullData);

    // 6. Return unified queue structure
    res.status(200).json({
      queueData: [...meetingRemainderData,...queueData, ...postponedData],
      message: "success",
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({
      message: "Internal Server Error",
      error: err.message,
    });
  }
});

app.post("/revoke-request", async (req, res) => {
  try {
    const { id, flag } = req.body;
    // console.log("RevokePage");
    // 1. Either delete or reset the request based on flag
    if (flag === "admin" || flag === "priority") {
      const deleteQuery = `DELETE FROM meetings WHERE meeting_id = ?`;
      await executeQuery(deleteQuery, [id]);
    } else {
      const updateQuery = `UPDATE meetings SET token = '', status = 'requested' WHERE meeting_id = ?`;
      await executeQuery(updateQuery, [id]);
    }

    // 2. Fetch updated meeting data
    const fullData = await getData();

    // 3. Format each item to include `time`
    const updatedData = fullData.map((record) => ({
      ...record,
      time: new Date(record.created_at),
    }));

    // 4. Reorder and split
    const sortedData = reorderQueue(updatedData);
    // console.log();
    const queueData = sortedData.filter((data) => data.postpone === 0 && data.status!== 'meeting_remainder');
    const postponedData = sortedData.filter((data) => data.postpone === 1 && data.status!== 'meeting_remainder');
    const meetingRemainderData = sortedData.filter((data) => data.status == 'meeting_remainder');

    // 5. Notify admin and return queue
    const apiType = "revoke";
    updateToAdmin(fullData, apiType);

    res.status(200).json({
      queueData: [...meetingRemainderData,...queueData, ...postponedData],
      message: "success",
    });
  } catch (err) {
    console.log(err);
    res
      .status(500)
      .json({ message: "Internal Server Error", error: err.message });
  }
});

app.post("/delete-meeting", async (req, res) => {
  try {
    const { id } = req.body;
    const deleteQuery = `UPDATE meetings SET status = 'ended' WHERE meeting_id = ?`;
    await executeQuery(deleteQuery, [id]);
    const queueData = await getData();
    const [current] = queueData?.filter((data) => data.id === id);

    const emp_ids = current?.employeeDetails.map((val) => val.emp_id);

    // ✅ Send socket message only to employees in the meeting
    updateSpecificUsers(queueData, emp_ids, "delete");
    updateToAdmin(queueData, "delete");

    res.status(200).json({ queueData: queueData, meesage: "success" });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

app.put("/postpone-meeting", async (req, res) => {
  try {
    const { id, emp_id, reason } = req.body;
    const updateQuery = `UPDATE meetings SET postpone = true , postpone_reason= ? WHERE meeting_id = ?`;
    await executeQuery(updateQuery, [reason, id]);
    const queueData = await getData();
    const updatedData = queueData.map((record) => {
      const updatedDate = new Date(record.created_at);
      return {
        ...record,
        time: updatedDate,
      };
    });

    // 4. Reorder & separate queue/postponed
    const sortedData = reorderQueue(updatedData);
    // console.log();
    const queuedData = sortedData.filter((data) => data.postpone === 0 && data.status!== 'meeting_remainder');
    const postponedData = sortedData.filter((data) => data.postpone === 1 && data.status!== 'meeting_remainder');
    const meetingRemainderData = sortedData.filter((data) => data.status == 'meeting_remainder');

    const [current] = queueData?.filter((data) => data.id === id);
    const queuedEmpId = current?.queuedEmpId;
    const emp_ids = current?.employeeDetails.map((val) => val.emp_id);
    const notificationInsertQuery = `INSERT INTO notification (emp_id,req_emp_id,notification_type,message,message_id) VALUES (?,?,?,?,?)`;
    const result = await executeQuery(notificationInsertQuery, [
      queuedEmpId,
      JSON.stringify(emp_ids),
      4,
      "Your meeting has been postponed.",
      current?.o_id,
    ]);
    const insertId = result.insertId;
    emp_ids?.forEach(async (id) => {
      const getNotificationQuery = `
        SELECT
  n.*,
  u.name AS employer_name
FROM notification n
LEFT JOIN users u
  ON n.emp_id = u.emp_id
WHERE
  (
    (JSON_VALID(n.req_emp_id) AND JSON_CONTAINS(n.req_emp_id, JSON_QUOTE(?)))
    OR n.req_emp_id = ?
  )
  AND (
    JSON_EXTRACT(n.read_status, CONCAT('$.', ?)) IS NULL
    OR JSON_EXTRACT(n.read_status, CONCAT('$.', ?)) = false
  )
ORDER BY n.id DESC
    `;

      const NotificationResult = await executeQuery(getNotificationQuery, [
        id,
        id,
        id,
        id,
      ]);

      const notification = NotificationResult.filter(
        (item) => item.notification_type === 4,
      );
      const notifications = {
        tasks: [],
        tickets: [],
        notification: notification,
      };
      // console.log(notification, "lkjh");
      if (activeUsers[id]) {
        activeUsers[id].write(
          `data: ${JSON.stringify({
            message: "postpone",
            queueData: queueData,
            notifications: notifications,
            notification_id: insertId,
          })}\n\n`,
        );
      }
    });
    updateSpecificUsers(queueData, emp_ids);
    // updateToAdmin(queueData);

    res
      .status(200)
      .json({ queueData: [...meetingRemainderData,...queuedData, ...postponedData], message: "success" });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

app.put("/returnpostpone-meeting", async (req, res) => {
  try {
    const { id, emp_id } = req.body;

    // 1. Update meeting to remove postpone flag
    const updateQuery = `UPDATE meetings SET postpone = false WHERE meeting_id = ?`;
    await executeQuery(updateQuery, [id]);

    // 2. Get fresh queue data
    const queueData = await getData();

    // 3. Format with "time"
    const updatedData = queueData.map((record) => {
      const updatedDate = new Date(record.created_at);
      return {
        ...record,
        time: updatedDate,
      };
    });

    // 4. Reorder & split queue/postponed
const sortedData = reorderQueue(updatedData);
    // console.log();
    const queuedData = sortedData.filter((data) => data.postpone === 0 && data.status!== 'meeting_remainder');
    const postponedData = sortedData.filter((data) => data.postpone === 1 && data.status!== 'meeting_remainder');
    const meetingRemainderData = sortedData.filter((data) => data.status == 'meeting_remainder');

    // 5. Notify all affected users
    const [current] = queueData?.filter((data) => data.id === id);
    const emp_ids = current?.employeeDetails.map((val) => val.emp_id);
    const queuedEmpId = current?.queuedEmpId;
    const notificationInsertQuery = `INSERT INTO notification (emp_id,req_emp_id,notification_type,message,message_id) VALUES (?,?,?,?,?)`;
    const result = await executeQuery(notificationInsertQuery, [
      queuedEmpId,
      JSON.stringify(emp_ids),
      4,
      "Your meeting is back in the queue. Please be ready.",
      current?.o_id,
    ]);
    const insertId = result.insertId;
    emp_ids?.forEach(async (id) => {
      const getNotificationQuery = `
        SELECT
  n.*,
  u.name AS employer_name
FROM notification n
LEFT JOIN users u
  ON n.emp_id = u.emp_id
WHERE
  (
    (JSON_VALID(n.req_emp_id) AND JSON_CONTAINS(n.req_emp_id, JSON_QUOTE(?)))
    OR n.req_emp_id = ?
  )
  AND (
    JSON_EXTRACT(n.read_status, CONCAT('$.', ?)) IS NULL
    OR JSON_EXTRACT(n.read_status, CONCAT('$.', ?)) = false
  )
ORDER BY n.id DESC
    `;

      const NotificationResult = await executeQuery(getNotificationQuery, [
        id,
        id,
        id,
        id,
      ]);

      const notification = NotificationResult.filter(
        (item) => item.notification_type === 4,
      );
      const notifications = {
        tasks: [],
        tickets: [],
        notification: notification,
      };
      // console.log(notification, "lkjh");
      if (activeUsers[id]) {
        activeUsers[id].write(
          `data: ${JSON.stringify({
            message: "returnpostpone",
            queueData: queueData,
            notifications: notifications,
            notification_id: insertId,
          })}\n\n`,
        );
      }
    });

    // 6. Push updates to users and admin
    updateSpecificUsers(queueData, emp_ids);
    // updateToAdmin(queueData);

    // ✅ 7. Respond with unified queue structure (queueData)
    res.status(200).json({
      queueData: [...meetingRemainderData,...queuedData, ...postponedData],
      message: "success",
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

app.post("/join-meeting", async (req, res) => {
  try {
    const { id } = req.body;
    const oldData = await getData();
    const [current] = oldData?.filter((data) => data.id === id);
    const [newData] = oldData?.filter((data) => data.status === "inmeeting");

    if (
      newData.employeeDetails?.filter(
        (data) => data.emp_id === current.employeeDetails[0]?.emp_id,
      ).length === 0
    )
      newData.employeeDetails.push(...current.employeeDetails);

    const updateQuery = `UPDATE meetings SET employeeDetails = ? WHERE meeting_id = ?`;
    await executeQuery(updateQuery, [
      JSON.stringify(newData.employeeDetails),
      newData.id,
    ]);
    const deleteQuery = "DELETE FROM meetings WHERE meeting_id = ?";
    await executeQuery(deleteQuery, [id]);

    const emp_ids = newData.employeeDetails.map((data) => data.emp_id);
    const notificationInsertQuery = `INSERT INTO notification (emp_id,req_emp_id,notification_type,message) VALUES (?,?,?,?)`;
    await executeQuery(notificationInsertQuery, [
      "SKY001",
      JSON.stringify(emp_ids),
      4,
      "You are added to the current meeting! Join now.",
    ]);
    // console.log(emp_ids, "ggg");
    emp_ids.forEach(async (id) => {
      const getNotificationQuery = `
        SELECT
  n.*,
  u.name AS employer_name
FROM notification n
LEFT JOIN users u
  ON n.emp_id = u.emp_id
WHERE
  (
    (JSON_VALID(n.req_emp_id) AND JSON_CONTAINS(n.req_emp_id, JSON_QUOTE(?)))
    OR n.req_emp_id = ?
  )
  AND (
    JSON_EXTRACT(n.read_status, CONCAT('$.', ?)) IS NULL
    OR JSON_EXTRACT(n.read_status, CONCAT('$.', ?)) = false
  )
ORDER BY n.id DESC
    `;

      const NotificationResult = await executeQuery(getNotificationQuery, [
        id,
        id,
        id,
        id,
      ]);

      const notification = NotificationResult.filter(
        (item) => item.notification_type === 4,
      );
      const notifications = {
        tasks: [],
        tickets: [],
        notification: notification,
      };
      if (activeUsers[id]) {
        // console.log("odssss", id);
        activeUsers[id].write(
          `data: ${JSON.stringify({
            message: "You are added to the current meeting! Join now.",
            person: "admin",
            notifications: notifications,
          })}\n\n`,
        );
      }
    });
    const queueData = await getData();
    updateSpecificUsers(queueData, emp_ids);
    updateToAdmin(queueData);
    res.status(200).json({ queueData: queueData, message: "success" });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Internal Server Error", err: err });
  }
});

app.post("/user-request", async (req, res) => {
  try {
    const {
      emp_id,
      message,
      flag,
      request_type,
      in_time,
      out_time,
      entry_flag,
      requestTo,
      team,
      log_time = null,
    } = req.body;
    if (request_type === "report") {
      const checkSql = `
      SELECT * 
      FROM meetings 
      WHERE employeeDetails LIKE ?
        AND DATE(created_at) = ? AND request_type = 'report' AND status !='ended'
    `;

      // Usage:
      const searchPattern = `%"emp_id":"${emp_id}"%`;
      const logDate = log_time
        ? log_time.split(" ")[0]
        : new Date().toISOString().split("T")[0];
      const existing = await executeQuery(checkSql, [searchPattern, logDate]);
      // console.log("logDate,existing", logDate, existing);

      if (existing.length > 0) {
        return res.status(201).json({
          success: false,
          message: "Report Queue is already raised for this day",
        });
      }
    }

    // console.log("req.body", req.body);

    // Determine queued employee
    let queuedEmpId = "SKY001";
    if (requestTo === "tl") {
      const getTlSql =
        "SELECT emp_id FROM users WHERE is_team_lead = 1 AND team = ?";
      const getTlSqlResult = await executeQuery(getTlSql, [team]);
      queuedEmpId = getTlSqlResult[0].emp_id;
    }

    // Prepare data to add to queue
    const data = {
      id: uuidv4(),
      token: "",
      description: message,
      notification: 0,
      flag: flag || "employee",
      status: "requested",
      request_type,
      in_time,
      out_time,
      entry_flag,
      queuedEmpId,
      requestTo,
      log_time, // automatically fetched if report
    };

    await addToQueue([emp_id], data);
    res.status(200).send({ message: "Request sent!" });
  } catch (err) {
    console.error(err);
    res.status(500).send({ message: "Internal Server Error", err });
  }
});

app.post("/meeting-remainder", async (req, res) => {
  try {
    let baseQuery = `
      SELECT 
        d.id,
        d.project_id,
        p.title,
        d.description,
        d.date,
        d.start_time,
        d.end_time,
        d.completed
      FROM discussions d
      JOIN projects p ON d.project_id = p.id 
      WHERE d.date = ? AND d.meeting_raised = 0
    `;

    const date = req.body.date;
    const discussions = await executeQuery(baseQuery, date);

    const formattedDiscussions = discussions.map((discussion) => ({
      id: discussion.id,
      project_id: discussion.project_id,
      title: discussion.title,
      description: `${discussion.title} : ${discussion.description}`,
      date: discussion.date,
      start_time: discussion.start_time,
      end_time: discussion.end_time || null,
      completed: discussion.completed,
    }));

    const emp_id = "SKY001";
    const flag = "admin";
    const request_type = "meeting";
    const in_time = null;
    const out_time = null;
    const entry_flag = null;

    for (const discussion of formattedDiscussions) {
      const data = {
        id: uuidv4(),
        queuedEmpId: "SKY001",
        token: "",
        description: `Meeting Remainder : ${discussion.title}`,
        notification: 0,
        flag: flag,
        status: "meeting_remainder",
        request_type: request_type,
        discussion_id: discussion.id,
        in_time: in_time,
        out_time: out_time,
        entry_flag: entry_flag,
      };

      await addToQueue([emp_id], data);
      await executeQuery(
        `UPDATE discussions SET meeting_raised = 1 WHERE id = ?`,
        [discussion.id],
      );
    }

    res.status(200).send({ message: "Meetings queued and marked as raised!" });
  } catch (err) {
    console.error(err);
    res.status(500).send({ message: "Internal Server Error", err: err });
  }
});

app.post("/update-break", async (req, res) => {
  try {
    const { starttime, timer, text, started, updateall } = req.body;
    const queueData = await getData();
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
              `data: ${JSON.stringify({
                queueData: queueData,
                text: text,
                starttime: starttime,
                timer: timer,
                started: started,
                updateall: updateall,
              })}\n\n`,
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
        `data: ${JSON.stringify({
          queueData: queueData,
          text: text,
          starttime: starttime,
          timer: timer,
          started: started,
          updateall: updateall,
        })}\n\n`,
      );
    });

    await writeJsonFile(process.env.TIMER_PATH, timerData);

    updateAllUsers(queueData);
    res.status(200).json({ message: "success" });
  } catch (err) {
    console.error("Error toggling row status:", err);
    res.status(500).json({ message: "Error occurred", error: err.message });
  }
});

app.post("/accept-request", async (req, res) => {
  try {
    const { id } = req.body;

    // 1. Get current max token
    const queueData = await executeQuery(
      `SELECT * FROM meetings WHERE status = 'accepted' AND flag = 'employee'`,
      [],
    );

    const token = queueData.reduce((token, current) => {
      const currentToken = parseInt(current.token, 10) || 0;
      return currentToken > token ? currentToken : token;
    }, 0);

    // 2. Update token and mark as accepted
    const updateQuery = `UPDATE meetings SET token = ?, status = 'accepted' WHERE meeting_id = ?`;
    await executeQuery(updateQuery, [token + 1, id]);

    // 3. Get updated queue
    const fullData = await getData();

    // 4. Format with `time` field
    const updatedData = fullData.map((record) => ({
      ...record,
      time: new Date(record.created_at),
    }));

    // 5. Reorder and split
    const sortedData = reorderQueue(updatedData);
    // console.log();
    const queuedData = sortedData.filter((data) => data.postpone === 0 && data.status!== 'meeting_remainder');
    const postponedData = sortedData.filter((data) => data.postpone === 1 && data.status!== 'meeting_remainder');
    const meetingRemainderData = sortedData.filter((data) => data.status == 'meeting_remainder');

    // 6. Notify affected employees
    const [current] = fullData?.filter((data) => data.id === id);
    const emp_ids = current?.employeeDetails.map((val) => val.emp_id);
    updateSpecificUsers(fullData, emp_ids);
    // updateToAdmin(fullData);

    // ✅ 7. Send formatted queue data
    res.status(200).json({
      queueData: [...meetingRemainderData,...queuedData, ...postponedData],
      message: "success",
    });
  } catch (err) {
    console.log(err);
    res
      .status(500)
      .json({ message: "Internal Server Error", err: err.message });
  }
});

app.post("/revoke-meeting", async (req, res) => {
  try {
    const { id } = req.body;
    const oldData = await getData();
    const deleteQuery = `UPDATE meetings SET status = 'revoked' WHERE meeting_id = ?`;
    await executeQuery(deleteQuery, [id]);
    const updatedData = await getData();
    const [current] = updatedData?.filter((data) => data.id === id);

    const emp_ids = current?.employeeDetails.map((val) => val.emp_id);
    updateToAdmin(updatedData);
    updateSpecificUsers(updatedData, emp_ids);
    res.status(200).json({ message: "success" });
  } catch (err) {
    console.log("revoke", err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

app.post("/notify-employee", async (req, res) => {
  try {
    const { id, role } = req.body;
    const updateQuery = `UPDATE meetings SET notification_count = notification_count + 1 WHERE meeting_id = ?`;
    await executeQuery(updateQuery, [id]);
    const queueData = await getData();
    const person = role === "admin" ? "admin" : "tl";
    // console.log("person", person);

    const [current] = queueData.filter((data) => data.id === id);
    // console.log(current);
    const queuedEmpId = current?.queuedEmpId;
    const emp_ids = current?.employeeDetails?.map((val) => val.emp_id);
    const notificationInsertQuery = `INSERT INTO notification (emp_id,req_emp_id,notification_type,message,message_id) VALUES (?,?,?,?,?)`;
    const result = await executeQuery(notificationInsertQuery, [
      queuedEmpId,
      JSON.stringify(emp_ids),
      4,
      "Meet me immediately",
      current?.o_id,
    ]);
    const insertId = result.insertId;
    emp_ids.forEach(async (id) => {
      const getNotificationQuery = `
        SELECT
  n.*,
  u.name AS employer_name
FROM notification n
LEFT JOIN users u
  ON n.emp_id = u.emp_id
WHERE
  (
    (JSON_VALID(n.req_emp_id) AND JSON_CONTAINS(n.req_emp_id, JSON_QUOTE(?)))
    OR n.req_emp_id = ?
  )
  AND (
    JSON_EXTRACT(n.read_status, CONCAT('$.', ?)) IS NULL
    OR JSON_EXTRACT(n.read_status, CONCAT('$.', ?)) = false
  )
ORDER BY n.id DESC
    `;

      const NotificationResult = await executeQuery(getNotificationQuery, [
        id,
        id,
        id,
        id,
      ]);

      const notification = NotificationResult.filter(
        (item) => item.notification_type === 4,
      );
      const notifications = {
        tasks: [],
        tickets: [],
        notification: notification,
      };
      // console.log(notification, "lkjh");

      if (activeUsers[id]) {
        activeUsers[id].write(
          `data: ${JSON.stringify({
            message: "Meet me immediately",
            person: person,
            notifications: notifications,
            queueData: queueData,
            notification_id: insertId,
          })}\n\n`,
        );
      }
    });
    updateSpecificUsers(queueData, emp_ids);
    updateToAdmin(queueData);
    res.status(200).json({ message: "success" });
  } catch (err) {
    console.log("notify call", err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

app.post("/resolve-queue", async (req, res) => {
  try {
    const { id, resolvedDescription } = req.body;
    // console.log(req.body);
    const queueData = await getData();

    const [oldData] = queueData.filter((data) => data.id === id);

    const emp_ids = oldData?.employeeDetails?.map((val) => val.emp_id);
    const queuedEmpId = oldData?.queuedEmpId;
    const deleteQuery = `UPDATE meetings SET status = 'ended' WHERE meeting_id = ?`;
    await executeQuery(deleteQuery, [id]);

    const notificationInsertQuery = `INSERT INTO notification (emp_id,req_emp_id,notification_type,message,message_id) VALUES (?,?,?,?,?)`;
    const result = await executeQuery(notificationInsertQuery, [
      queuedEmpId,
      JSON.stringify(emp_ids),
      4,
      "Your Query has been resolved",
      oldData?.o_id,
    ]);
    const insertId = result.insertId;
    console.log("insertId from resolve", insertId);
    emp_ids.forEach(async (id) => {
      const getNotificationQuery = `
        SELECT
  n.*,
  u.name AS employer_name
FROM notification n
LEFT JOIN users u
  ON n.emp_id = u.emp_id
WHERE
  (
    (JSON_VALID(n.req_emp_id) AND JSON_CONTAINS(n.req_emp_id, JSON_QUOTE(?)))
    OR n.req_emp_id = ?
  )
  AND (
    JSON_EXTRACT(n.read_status, CONCAT('$.', ?)) IS NULL
    OR JSON_EXTRACT(n.read_status, CONCAT('$.', ?)) = false
  )
ORDER BY n.id DESC
    `;

      const NotificationResult = await executeQuery(getNotificationQuery, [
        id,
        id,
        id,
        id,
      ]);

      const notification = NotificationResult.filter(
        (item) => item.notification_type === 4,
      );
      const notifications = {
        tasks: [],
        tickets: [],
        notification: notification,
      };
      // console.log(notification, "lkjh");
      if (activeUsers[id]) {
        activeUsers[id].write(
          `data: ${JSON.stringify({
            queueData: queueData,
            message: "resolved",
            description: resolvedDescription,
            notifications: notifications,
            notification_id: insertId,
          })}\n\n`,
        );
      }
    });
    const updatedData = await getData();
    updateSpecificUsers(updatedData, emp_ids);
    updateToAdmin(updatedData);
    res.status(200).json({ message: "success" });
  } catch (err) {
    console.log("notify call", err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

app.post("/add-employee", async (req, res) => {
  try {
    const {
      id,
      meeting_id,
      emp_id,
      name,
      team,
      team_name,
      status,
      role,
      req_emp_id,
    } = req.body;
    const newEmployee = {
      id,
      emp_id,
      name,
      team,
      team_name,
      req_emp_id,
    };
    // console.log("req body", req.body);
    const oldData = await getData();
    const [current] = oldData?.filter((data) => data.id === meeting_id);
    if (current.employeeDetails) current.employeeDetails.push(newEmployee);
    const updateQuery =
      "UPDATE meetings SET employeeDetails = ?, notification_count = notification_count + 1 WHERE meeting_id = ?";
    await executeQuery(updateQuery, [
      JSON.stringify(current.employeeDetails),
      meeting_id,
    ]);

    const notificationInsertQuery = `INSERT INTO notification (emp_id,req_emp_id,notification_type,message) VALUES (?,?,?,?)`;
    const result = await executeQuery(notificationInsertQuery, [
      req_emp_id,
      JSON.stringify(emp_id),
      4,
      "You are added to the current meeting! Join now.",
    ]);
    const insertId = result.insertId;
    const getNotificationQuery = `
        SELECT
  n.*,
  u.name AS employer_name
FROM notification n
LEFT JOIN users u
  ON n.emp_id = u.emp_id
WHERE
  (
    (JSON_VALID(n.req_emp_id) AND JSON_CONTAINS(n.req_emp_id, JSON_QUOTE(?)))
    OR n.req_emp_id = ?
  )
  AND (
    JSON_EXTRACT(n.read_status, CONCAT('$.', ?)) IS NULL
    OR JSON_EXTRACT(n.read_status, CONCAT('$.', ?)) = false
  )
ORDER BY n.id DESC
    `;

    const NotificationResult = await executeQuery(getNotificationQuery, [
      emp_id,
      emp_id,
      emp_id,
      emp_id,
    ]);

    const notification = NotificationResult.filter(
      (item) => item.notification_type === 4,
    );
    const notifications = {
      tasks: [],
      tickets: [],
      notification: notification,
    };

    const queueData = await getData();
    // console.log("status", status);
    if (status === "inmeeting") {
      // console.log(emp_id, "lllllllllll");
      if (activeUsers[emp_id])
        activeUsers[emp_id].write(
          `data: ${JSON.stringify({
            message: "You are added to the current meeting! Join now.",
            person: "admin",
            notifications: notifications,
            notification_id: insertId,
          })}\n\n`,
        );
    }
    if (role === "tl") {
      if (activeUsers[emp_id])
        activeUsers[emp_id].write(
          `data: ${JSON.stringify({
            message: "You are added to current meeting! Join now",
            person: "tl",
            notifications: notifications,
            notification_id: insertId,
          })}\n\n`,
        );
    }
    const [currentqueue] = queueData
      .filter((data) => data.id === id)
      .map((val) => val.employeeDetails);
    const emp_ids = currentqueue?.map((val) => val.emp_id);
    // console.log("employees ids", emp_ids);

    updateToAdmin(queueData);
    updateSpecificUsers(queueData, emp_ids, 0, "add-employee");
    res.status(200).json({ message: "success" });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Internal Server Error", err: err });
  }
});

app.post("/remove-employee", async (req, res) => {
  try {
    const { meeting_id, emp_id } = req.body;
    const id = meeting_id;
    const oldData = await getData();
    const [current] = oldData?.filter((data) => data.id === meeting_id);
    const members = current.employeeDetails;
    const updatedMembers = members.filter(
      (employee) => employee.emp_id !== emp_id,
    );
    const updateQuery =
      "UPDATE meetings SET employeeDetails = ? WHERE meeting_id = ?";
    await executeQuery(updateQuery, [
      JSON.stringify(updatedMembers),
      meeting_id,
    ]);
    const queueData = await getData();

    // if (activeUsers[emp_id])
    //   activeUsers[emp_id].write(
    //     `data: ${JSON.stringify({ message: "revoked" })}\n\n`
    //   );

    const [currentqueue] = queueData
      .filter((data) => data.id === id)
      .map((val) => val.employeeDetails);
    const emp_ids = currentqueue?.map((val) => val.emp_id);
    // console.log("employees ids remove", emp_ids);

    updateToAdmin(queueData);
    // updateSpecificUsers(queueData, [emp_id],0,'remove-employee');
    updateAllUsers(queueData);
    res.status(200).json({ queueData: queueData, message: "success" });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Internal Server Error", err: err });
  }
});

app.put("/update-description", async (req, res) => {
  try {
    const { meeting_id, description } = req.body;
    const id = meeting_id;
    const query = "UPDATE meetings SET description =  ? WHERE meeting_id  = ?";
    await executeQuery(query, [description, meeting_id]);
    const queueData = await getData();

    const [currentqueue] = queueData
      .filter((data) => data.id === id)
      .map((val) => val.employeeDetails);
    const emp_ids = currentqueue?.map((val) => val.emp_id);
    updateToAdmin(queueData);
    updateSpecificUsers(queueData, emp_ids);
    res.status(200).json({ message: "Updated successfully" });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Internal Server Error", err: err });
  }
});

app.post("/buffer-time", async (req, res) => {
  const { emp_id, time } = req.body;

  if (!emp_id || !time) {
    return res.status(400).json({ message: "emp_id and time are required" });
  }

  try {
    // Check if the emp_id already exists
    const existing = await executeQuery(
      `SELECT 1 FROM buffer_time WHERE emp_id = ? LIMIT 1`,
      [emp_id],
    );

    if (existing.length > 0) {
      // Update existing record
      // console.log("time", time);
      await executeQuery(`UPDATE buffer_time SET time = ? WHERE emp_id = ?`, [
        time,
        emp_id,
      ]);
    } else {
      // Insert new record
      await executeQuery(
        `INSERT INTO buffer_time (emp_id, time) VALUES (?, ?)`,
        [emp_id, time],
      );
    }

    res.status(200).json({ message: "Buffer time saved or updated" });
  } catch (err) {
    console.error("Error saving buffer time:", err);
    res.status(500).json({ message: "Server error" });
  }
});

app.get("/buffer-time/:emp_id", async (req, res) => {
  const { emp_id } = req.params;

  try {
    const result = await executeQuery(
      "SELECT time FROM buffer_time WHERE emp_id = ?",
      [emp_id],
    );

    if (result.length > 0) {
      // console.log("result[0].time", result[0].time);
      res.status(200).json({ time: result[0].time });
    } else {
      res.status(404).json({ message: "No buffer time found" });
    }
  } catch (err) {
    console.error("Error fetching buffer time:", err);
    res.status(500).json({ message: "Server error" });
  }
});

app.get("/api/user/total-login-seconds", async (req, res) => {
  const emp_id = req.query.emp_id;
  if (!emp_id)
    return res.status(400).json({ result: 0, err: "emp_id is required" });

  try {
    // 1. Calculate total duration between logins & logouts
    const sql = `
      WITH seq AS (
        SELECT
          event_type,
          event_time,
          LEAD(event_type) OVER (PARTITION BY emp_id ORDER BY event_time) AS next_event,
          LEAD(event_time) OVER (PARTITION BY emp_id ORDER BY event_time) AS next_time
        FROM user_activity_log
        WHERE emp_id = ? AND DATE(event_time) = CURDATE()
      )
      SELECT COALESCE(SUM(
        CASE
          WHEN next_time IS NOT NULL THEN TIMESTAMPDIFF(SECOND, event_time, next_time)
          ELSE 0
        END
      ), 0) AS total_seconds
      FROM seq
      WHERE event_type = 'login';
    `;
    const rows = await executeQuery(sql, [emp_id]);
    let totalSeconds =
      rows && rows[0] && rows[0].total_seconds
        ? Number(rows[0].total_seconds)
        : 0;

    // 2. Fetch last login time
    const lastLoginSql = `
      SELECT event_time
      FROM user_activity_log
      WHERE emp_id = ? AND event_type = 'login' AND DATE(event_time) = CURDATE()
      ORDER BY event_time DESC
      LIMIT 1
    `;
    const [lastLogin] = await executeQuery(lastLoginSql, [emp_id]);

    if (lastLogin) {
      const lastLoginTime = new Date(lastLogin.event_time);
      const now = new Date();
      const diffSeconds = Math.floor((now - lastLoginTime) / 1000);

      // 3. Add from last login → now
      totalSeconds += diffSeconds;
    }

    console.log("totalSeconds including last login → now:", totalSeconds);
    return res.json({ result: 1, total_seconds: totalSeconds });
  } catch (err) {
    console.error("Error calculating total login time:", err);
    return res.status(500).json({ result: 0, err: "Internal server error" });
  }
});

app.listen(process.env.PORT, (err) => {
  if (err) {
    console.log(err);
  } else {
    console.log("Server running at", process.env.PORT);
  }
});
