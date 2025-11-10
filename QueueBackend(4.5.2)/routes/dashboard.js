import bcrypt from "bcryptjs";
import multer from "multer";
import path from "path";
import express from "express";
import cors from "cors";
import fs from "fs";
import { executeQuery } from "../server.js";
import bodyParser from "body-parser";
const router = express.Router();

router.use(cors());
router.use(bodyParser.json({ limit: "50mb" }));
router.use(bodyParser.urlencoded({ limit: "50mb", extended: true }));
router.use(express.static("../public"));

function generateRandomLetters(length) {
  let result = "";
  const characters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

  for (let i = 0; i < length; i++) {
    const randomIndex = Math.floor(Math.random() * characters.length);
    result += characters.charAt(randomIndex);
  }

  return result;
}
const __dirname = path.dirname(new URL(import.meta.url).pathname);

const storeadminimg = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(__dirname, "../public/usersimage"); // Absolute path
    cb(null, "../public/adminimg");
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
    const uploadPath = path.join(__dirname, "../public/usersimage"); // Absolute path
    cb(null, uploadPath);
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
router.get("/superadmin/view/:userId", async (req, res) => {
  const id = req.params.userId;
  console.log(id);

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
      console.log(result);
    }
  } catch (err) {
    console.error("Error executing SQL query:", err);
    res.status(500).json({ Message: "Error occurred" });
  }
});

// Helper function to delete a file
const deleteFile = (fileName) => {
  if (fileName) {
    const filePath = path.join(__dirname, "../public/adminimg", fileName);
    fs.unlink(filePath, (err) => {
      if (err) {
        console.error(`Error deleting file ${fileName}:`, err);
      } else {
        console.log(`File ${fileName} deleted successfully.`);
      }
    });
  }
};

router.put(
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

      console.log("Received values:", {
        admin_name,
        admin_email,
        password: password ? "Hashed Password" : "Not Provided",
        admin_image,
        img_type,
        role,
      });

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
      console.log("Update result:", updateResult);
    } catch (error) {
      console.error("Error handling the request:", error);
      if (req.file) deleteFile(req.file.filename); // Delete the uploaded file in case of error
      res.status(500).json({ message: "Error occurred" });
    }
  },
);

router.post("/loginform", (req, res) => {
  const sql = "SELECT * FROM admins WHERE admin_email=? ";

  db.query(sql, [req.body.email], (err, data) => {
    if (err) {
      return res.json("Login failed");
    }

    if (data.length > 0) {
      console.log("Login successful. Received data:");
      console.log("Role:", data[0].role);
      console.log("Modules:", data[0].modules);
      console.log("Email:", data[0].admin_email);
      console.log("UserID:", data[0].id);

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
router.post("/login", async (req, res) => {
  try {
    const sql = "SELECT * FROM admins WHERE admin_email=?";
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
//Board of studies
router.post("/team", async (req, res) => {
  try {
    const { name } = req.body;

    // Validate input data
    if (!name) {
      return res.status(400).json({ message: "Team name is required" });
    }

    // SQL query for inserting the team
    const sql = "INSERT INTO teams (`name`) VALUES (?)";
    const values = [name];

    // Execute the query
    const insertResult = await executeQuery(sql, values);

    console.log("Insertion result:", insertResult);
    res.json(insertResult);
  } catch (error) {
    console.error("Error handling the request:", error);
    res.status(500).json({
      message: "Error occurred during team insertion",
      error: error.message,
    });
  }
});

router.get("/team", async (req, res) => {
  try {
    const sql = "SELECT * FROM teams";

    // Execute the query
    const teams = await executeQuery(sql);

    console.log("Teams fetched:", teams);
    res.json(teams);
  } catch (err) {
    console.error("Error executing SQL query:", err);
    res.status(500).json({ message: "Error occurred", error: err.message });
  }
});

router.get("/team/view/:id", async (req, res) => {
  const sql = "SELECT * FROM teams WHERE id=?";
  const id = req.params.id;
  console.log(id);

  try {
    // Use executeQuery to handle the query
    const result = await executeQuery(sql, [id]);
    res.json(result);
  } catch (err) {
    console.error("Error executing SQL query:", err);
    res.status(500).json({ message: "Error occurred", error: err.message });
  }
});

router.put("/team/edit/:id", async (req, res) => {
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

router.put("/team/delete/:id", async (req, res) => {
  const id = req.params.id;

  // Instead of deleting the record, update the 'is_deleted' column
  const updateCategorySQL = "UPDATE teams SET is_deleted = TRUE WHERE id = ?";

  try {
    // Use executeQuery to handle the query
    const result = await executeQuery(updateCategorySQL, [id]);
    res.json({ Message: "Mroutered status added successfully" });
  } catch (err) {
    console.error("Error toggling row status:", err);
    res.status(500).json({ message: "Error occurred", error: err.message });
  }
});

router.put("/team/toggle/:id", async (req, res) => {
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
router.get("/employee/view/:id", async (req, res) => {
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
router.get("/employees/:id", async (req, res) => {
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
router.get("/api/employees", async (req, res) => {
  const sql = "SELECT * FROM users";

  try {
    // Use executeQuery to handle the query
    const result = await executeQuery(sql, []);

    res.json(result); // Send the result as JSON
  } catch (err) {
    console.error("Error executing SQL query:", err);
    res.status(500).json({ Message: "Error occurred", error: err.message });
  }
});

router.post(
  "/addemployee",
  uploadusersimage.single("image"),
  async (req, res) => {
    const { emp_id, name, email, password, role, team } = req.body;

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
      INSERT INTO users (emp_id, name, email, password, role, team, profile_pic)
      VALUES (?, ?, ?, ?, ?, ?, ?)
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
  },
);

router.put(
  "/employees/:id",
  uploadusersimage.single("image"),
  async (req, res) => {
    const { id } = req.params;
    const { emp_id, name, email, password, role, team } = req.body;
    console.log("Updating employee with ID:", id);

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
      let sql = `UPDATE users SET emp_id = ?, name = ?, email = ?, role = ?, team = ?`;
      let queryParams = [emp_id, name, email, role, team];

      // If password is provided, hash it and add it to the query
      if (password) {
        const hashedPassword = await bcrypt.hash(password, 10);
        sql += `, password = ?`;
        queryParams.push(hashedPassword);
      }

      // Handle image replacement if a new image is uploaded
      if (req.file) {
        const newImagePath = req.file.filename;
        console.log("New image uploaded:", newImagePath);

        // Add the new image to the query
        sql += `, profile_pic = ?`;
        queryParams.push(newImagePath);

        // Unlink the previous image
        const oldImage = employeeResult[0].profile_pic;
        if (oldImage) {
          console.log("oldimage");
          const previousImagePath = path.join(
            __dirname,
            "../public/usersimage",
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

router.put("/employee/toggle/:id", async (req, res) => {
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
router.put("/employee/delete/:id", async (req, res) => {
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

export default router;
