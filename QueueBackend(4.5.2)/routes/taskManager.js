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

router.post("/addproject", async (req, res) => {
  try {
    const {
      title,
      description,
      emp_id,
      status,
      start_date,
      end_date,
      projectType,
      pending_description,
      is_admin,
      notes,
      projectId,
    } = req.body;

    const team_id = req.body.team_id ?? 2; // default to 2 if null or undefined

    // Determine user role and task status
    const isAdminRole = String(is_admin) === "1" ? "admin" : "user";
    const taskStatus = status || "assigned";

    // Format timestamps to MySQL datetime format
    const formatDate = (timestamp) =>
      timestamp ? new Date(Number(timestamp) * 1000) : null;

    const parsedStartDate = formatDate(start_date);
    const parsedEndDate = formatDate(end_date);

    // In leave or halfday will update
    if (projectType === "leave" || projectType === "halfdayleave") {
      const existingLeave = await executeQuery(
        "SELECT * FROM tasks WHERE emp_id = ? AND start_date = ? AND status = 'leave'",
        [emp_id, parsedStartDate]
      );
      if (existingLeave.length > 0) {
        await executeQuery(
          "UPDATE tasks SET projectType = ?, end_date = ?, notes = ? WHERE id = ?",
          [projectType, parsedEndDate, notes, existingLeave[0].id]
        );
        return res.status(200).json({ message: "Leave updated successfully!" });
      }
    }

    // Insert new project/task
    const insertQuery = `
      INSERT INTO tasks (
        title,
        description,
        pending_description,
        projectType,
        emp_id,
        team_id,
        is_admin,
        status,
        start_date,
        end_date,
        notes,
        project_id
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const teamId = is_admin === 1 && projectType === "notes" ? 1 : team_id;
    const values = [
      title,
      description,
      pending_description,
      projectType,
      emp_id,
      teamId,
      isAdminRole,
      taskStatus,
      parsedStartDate,
      parsedEndDate,
      notes,
      projectId,
    ];

    const insertQueryresult = await executeQuery(insertQuery, values);
    const message_id = insertQueryresult.insertId;
    // console.log("Inserted ID:", insertQueryresult.insertId);

    // Get updated task list
    const getTaskQuery = `
      SELECT 
        t.*, 
        u.name AS employer_name 
      FROM tasks t
      LEFT JOIN users u ON u.emp_id = t.emp_id
      ORDER BY t.id DESC
    `;

    const result = await executeQuery(getTaskQuery);

    //----------------Notificationss---------------//
    const notify_emp_id =
      projectType === "request" || status === "request" ? "SKY001" : emp_id;

    const notificationSql =
      "INSERT INTO notification (emp_id,req_emp_id,notification_type,message,message_id) VALUES (?, ?, ?, ?, ?)";
    const notificationValues = [notify_emp_id, emp_id, 2, title, message_id];
    await executeQuery(notificationSql, notificationValues);

    const getNotificationTaskQuery = `
    SELECT
      n.*,
      u.name AS employer_name
    FROM notification n
    LEFT JOIN users u ON u.emp_id = n.req_emp_id
    WHERE n.emp_id = ? AND n.is_read = 0
    ORDER BY n.id DESC
  `;

    const taskNotificationResult = await executeQuery(
      getNotificationTaskQuery,
      [notify_emp_id]
    );
    const tasks = taskNotificationResult.filter(
      (item) => item.notification_type === 2
    );
    const tickets = taskNotificationResult.filter(
      (item) => item.notification_type === 3
    );
    const notifications = { tasks: tasks, tickets: tickets };
    // taskNotificationResult will be an array (rows)
    // console.log("notifications:", notifications);

    // Broadcast updated task list to all connected users
    const queueData = await getData();
    // updateAllUsers(queueData);

    let adminMessage = null;
    let userMessage = null;

    // Set admin message only if admin or task is a request
    if (taskStatus === "request") {
      adminMessage = "req_task";
      userMessage = "req_task";
    } else if (isAdminRole === "admin") {
      adminMessage = "new_task_admin";
      userMessage = "new_task_admin";
    }

    // Set user message
    if (isAdminRole === "user") {
      userMessage = "new_task";
    }

    //  const flag = "employee";
    // const in_time = null;
    // const out_time = null;
    // const entry_flag = null;

    // const data = {
    //   id: uuidv4(),
    //   token: "",
    //   description: `${description}`,
    //   notification: 0,
    //   flag: flag ? flag : "employee",
    //   //   time: new Date(),
    //   status: "task",
    //   request_type: "task",
    //   in_time: in_time,
    //   out_time: out_time,
    //   entry_flag: entry_flag,
    //   ticketType: '',
    //   queuedEmpId: 'SKY001'
    // };

    // await addToQueue([emp_id], data);

    // Notify admin (only if adminSocket exists AND condition matches)
    const adminSocket = activeUsers["SKY001"];
    if (
      adminSocket &&
      adminMessage &&
      (isAdminRole === "admin" || taskStatus === "request")
    ) {
      adminSocket.write(
        `data: ${JSON.stringify({
          queueData: queueData,
          message: adminMessage,
          tasklist: result,
          taskStatus,
          title,
          notifications,
        })}\n\n`
      );
    }

    // Notify assigned user (only if userSocket exists)
    const userSocket = activeUsers[emp_id];
    if (userSocket && userMessage) {
      userSocket.write(
        `data: ${JSON.stringify({
          message: userMessage,
          tasklist: result,
          taskStatus,
          title,
        })}\n\n`
      );
    }

    res.status(200).json({ message: "Project added successfully!" });
  } catch (err) {
    console.error("Error in /addproject:", err.stack || err);
    res.status(500).json({
      message: "Internal Server Error",
      err: err.message,
    });
  } finally {
  }
});

router.post("/updateproject", async (req, res) => {
  try {
    const {
      id,
      title,
      projectType,
      description,
      pending_description,
      emp_id,
      status,
      start_date,
      end_date,
      team_id,
      is_admin,
      notes,
    } = req.body;

    if (!id) {
      return res
        .status(400)
        .json({ message: "Task ID is required for updating a project." });
    }

    const isAdminRole = String(is_admin) === "1" ? "admin" : "user";
    const taskStatus = status || "assigned";

    const formatDate = (timestamp) =>
      timestamp ? new Date(Number(timestamp) * 1000) : null;

    const parsedStartDate = formatDate(start_date);
    const parsedEndDate = formatDate(end_date);

    // Step 1: Get the previous emp_id
    const [previousTask] = await executeQuery(
      `SELECT emp_id FROM tasks WHERE id = ?`,
      [id]
    );
    const previousEmpId = previousTask?.emp_id;

    // Step 2: Update the project
    const query = `
      UPDATE tasks 
      SET 
        title = ?, 
        projectType = ?,
        description = ?,
        pending_description = ?,
        emp_id = ?, 
        status = ?, 
        start_date = ?, 
        end_date = ?,
        team_id = ?,
        is_admin = ?,
        notes= ?
      WHERE id = ?
    `;

    const values = [
      title,
      projectType,
      description,
      pending_description,
      emp_id,
      taskStatus,
      parsedStartDate,
      parsedEndDate,
      team_id,
      isAdminRole,
      notes,
      id,
    ];

    await executeQuery(query, values);

    // Step 3: Get updated task list
    const getTaskQuery = `
      SELECT 
        t.*, 
        u.name AS employer_name 
      FROM tasks t
      LEFT JOIN users u ON u.emp_id = t.emp_id
      ORDER BY t.id DESC
    `;
    const result = await executeQuery(getTaskQuery);

    // Step 4: Socket logic
    const adminSocket = activeUsers["SKY001"];
    const userSocket = activeUsers[emp_id];
    let adminMessage = null;
    let userMessage = null;

    if (taskStatus === "request") {
      adminMessage = "req_task_update";
      userMessage = "req_task_update";
    } else if (isAdminRole === "admin") {
      adminMessage = "updated_task_admin";
      userMessage = "updated_task_admin";
    } else if (isAdminRole === "user") {
      userMessage = "updated_task";
    }

    // Notify admin (if needed)
    if (
      adminSocket &&
      adminMessage &&
      (isAdminRole === "admin" || taskStatus === "request")
    ) {
      adminSocket.write(
        `data: ${JSON.stringify({
          message: adminMessage,
          tasklist: result,
          taskStatus,
          task: {
            id,
            title,
            description,
            status: taskStatus,
            projectType,
            pending_description,
            team_id,
            start_date,
            end_date,
            notes,
          },
        })}\n\n`
      );
    }

    // Notify the newly assigned user
    if (userSocket && userMessage) {
      userSocket.write(
        `data: ${JSON.stringify({
          message: userMessage,
          tasklist: result,
          taskStatus,
          task: {
            id,
            title,
            description,
            status: taskStatus,
            projectType,
            pending_description,
            team_id,
            start_date,
            end_date,
            notes,
          },
        })}\n\n`
      );
    }

    // Step 5: Notify the previously assigned user (if reassigned)
    if (previousEmpId && previousEmpId !== emp_id) {
      const previousUserSocket = activeUsers[previousEmpId];
      if (previousUserSocket) {
        previousUserSocket.write(
          `data: ${JSON.stringify({
            message: userMessage,
            tasklist: result,
            title,
          })}\n\n`
        );
      }
    }

    res.status(200).json({ message: "Project updated successfully!" });
  } catch (err) {
    console.error("Error in /updateproject:", err.stack || err);
    res.status(500);
  }
});

router.get("/gettasklist", async (req, res) => {
  try {
    const { start, end, selectedTeam } = req.query;
    // Base query
    let query = `
      SELECT 
        t.*, 
        u.name AS employer_name 
      FROM tasks t
      LEFT JOIN users u ON u.emp_id = t.emp_id
      WHERE 1=1
    `;

    const params = [];

    // Filter by team if provided
    if (selectedTeam) {
      query += ` AND t.team_id = ?`;
      params.push(selectedTeam);
    }

    // Optional: Filter by date range if provided
    if (start && end) {
      query += ` AND (
        (t.start_date IS NOT NULL AND t.end_date IS NOT NULL AND (
          t.start_date <= ? AND t.end_date >= ?
        ))
        OR
        (t.created_at >= ? AND t.created_at <= ?)
      )`;
      params.push(end, start, start, end);
    }

    query += ` ORDER BY t.id DESC`;
    const result = await executeQuery(query, params);

    res.status(200).json({ result: 1, data: result, message: "Task List" });
  } catch (err) {
    console.log(err);
    res
      .status(500)
      .json({ message: "Internal Server Error", err: err.message });
  }
});

router.get("/gettasklistuser", async (req, res) => {
  const emp_id = req.query.emp_id;
  try {
    const query = `
      SELECT 
        t.*, 
        u.name AS employer_name 
      FROM tasks t
      LEFT JOIN users u ON u.emp_id = t.emp_id
      WHERE t.emp_id = ?
      ORDER BY t.id DESC
    `;

    const result = await executeQuery(query, [emp_id]);

    res.status(200).json({ result: 1, data: result, message: "Task List" });
  } catch (err) {
    console.log(err);
    res
      .status(500)
      .json({ message: "Internal Server Error", err: err.message });
  }
});

router.delete("/deletetask/:id", async (req, res) => {
  const { id } = req.params;

  try {
    // Fetch all tasks with employer names
    const getTaskQuery = `
      SELECT 
        t.*, 
        u.name AS employer_name 
      FROM tasks t
      LEFT JOIN users u ON u.emp_id = t.emp_id
      ORDER BY t.id DESC
    `;
    const taskList = await executeQuery(getTaskQuery);

    // Find the task to be deleted
    const deletedTask = taskList.find((task) => task.id === parseInt(id));
    if (!deletedTask) {
      return res.status(404).json({ result: 0, message: "Task not found." });
    }

    const emp_id = deletedTask.emp_id;

    // Delete task from DB
    const deleteQuery = `DELETE FROM tasks WHERE id = ?`;
    const result = await executeQuery(deleteQuery, [id]);

    if (result.affectedRows > 0) {
      // Updated list without the deleted task
      const updatedTaskList = taskList.filter(
        (task) => task.id !== parseInt(id)
      );

      const deletedPayload = {
        title: deletedTask.title,
        description: deletedTask.description,
        pending_description: deletedTask.pending_description,
        status: deletedTask.status,
        start_date: deletedTask.start_date,
        end_date: deletedTask.end_date,
        team_id: deletedTask.team_id,
        projectType: deletedTask.projectType,
      };

      // Notify admin if task was a request
      const adminSocket = activeUsers["SKY001"];
      const userSocket = activeUsers[emp_id];

      let adminMessage = null;
      let userMessage = null;

      // Determine messages based on task status and role
      if (deletedTask.status === "request") {
        adminMessage = "req_task_deleted";
        userMessage = "req_task_deleted"; // Optional: same message for both
      } else if (deletedTask.is_admin === "admin") {
        adminMessage = "delete_task_admin";
        userMessage = "delete_task_admin";
      } else if (deletedTask.is_admin === "user") {
        userMessage = "task_deleted";
      }

      // Notify admin only if needed
      if (
        adminSocket &&
        adminMessage &&
        (deletedTask.is_admin === "admin" || deletedTask.status === "request")
      ) {
        adminSocket.write(
          `data: ${JSON.stringify({
            message: adminMessage,
            tasklist: updatedTaskList,
            task: deletedPayload,
          })}\n\n`
        );
      }

      // Notify user if connected
      if (userSocket && userMessage) {
        userSocket.write(
          `data: ${JSON.stringify({
            message: userMessage,
            tasklist: updatedTaskList,
            task: deletedPayload,
          })}\n\n`
        );
      }

      // Broadcast updated queue data
      // const queueData = await getData();
      // updateAllUsers(queueData);

      return res
        .status(200)
        .json({ result: 1, message: "Task deleted successfully." });
    } else {
      return res.status(404).json({ result: 0, message: "Task not found." });
    }
  } catch (err) {
    console.error("Error in /deletetask:", err);
    return res
      .status(500)
      .json({ message: "Internal Server Error", err: err.message });
  }
});

router.get("/getnotificationlist/:emp_id", async (req, res) => {
  
  const emp_id = req.params.emp_id;
  console.log("sertdfgyh", emp_id);
  try {
    const getNotificationTaskQuery = `
      SELECT
        n.*,
        u.name AS employer_name
      FROM notification n
      LEFT JOIN users u ON u.emp_id = n.emp_id
      WHERE n.req_emp_id = ? AND n.is_read = 0
      ORDER BY n.id DESC
    `;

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

    const taskNotificationResult = await executeQuery(
      getNotificationTaskQuery,
      [emp_id]
    );
    const NotificationResult = await executeQuery(getNotificationQuery, [
      emp_id,
      emp_id,
      emp_id,
      emp_id,
    ]);
    console.log(NotificationResult, "gggg");
    const tasks = taskNotificationResult.filter(
      (item) => item.notification_type === 2
    );
    const tickets = taskNotificationResult.filter(
      (item) => item.notification_type === 3
    );

    const notification = NotificationResult.filter(
      (item) => item.notification_type === 4
    );
    console.log(notification.length, tasks.length, tickets.length, "lll");
    // console.log("taskNotificationResult", taskNotificationResult);
    res.json({ notifications: { tasks, tickets, notification } });
  } catch (err) {
    console.error("Error fetching notifications:", err);
    res
      .status(500)
      .json({ message: "Error fetching notifications", error: err.message });
  }
});

//-----------------Tickets-------------------------//
router.get("/getticketlist", async (req, res) => {
  try {
    const query = `
      SELECT 
        t.*, 
        u1.name AS employer_name,
        u2.name AS assigned_employee_name
      FROM tickets t
      LEFT JOIN users u1 ON u1.emp_id = t.emp_id
      LEFT JOIN users u2 ON u2.emp_id = t.assigned_emp_id
      ORDER BY t.id DESC
    `;
    const result = await executeQuery(query);

    res.status(200).json({ result: 1, data: result, message: "Ticket List" });
  } catch (err) {
    console.log(err);
    res.status(500).json({
      message: "Internal Server Error",
      err: err.message,
    });
  }
});

router.post("/tickets", async (req, res) => {
  const { emp_id, ticket_description, team_id, ticketType } = req.body;

  if (!emp_id || !ticket_description || !ticketType) {
    return res.status(400).json({
      result: 0,
      message: "Missing required fields",
    });
  }

  try {
    const query = `
      INSERT INTO tickets (emp_id, ticket_description,team_id,ticketType)
      VALUES (?, ?, ? , ?)
    `;

    const values = [emp_id, ticket_description, team_id, ticketType];

    const insertQueryresult = await executeQuery(query, values);
    const message_id = insertQueryresult.insertId;

    const ticketlistquery = `
      SELECT 
        t.*, 
        u1.name AS employer_name,
        u2.name AS assigned_employee_name
      FROM tickets t
      LEFT JOIN users u1 ON u1.emp_id = t.emp_id
      LEFT JOIN users u2 ON u2.emp_id = t.assigned_emp_id
      ORDER BY t.id DESC
    `;
    const result = await executeQuery(ticketlistquery);

    const notify_emp_id = "SKY001";

    const notificationSql =
      "INSERT INTO notification (emp_id,req_emp_id,notification_type,message,message_id) VALUES ( ?, ?, ? ,?,?)";
    const notificationValues = [
      emp_id,
      notify_emp_id, 
      3,
      ticket_description,
      message_id,
    ];
    await executeQuery(notificationSql, notificationValues);

    const getNotificationTaskQuery = `
    SELECT
      n.*,
      u.name AS employer_name
    FROM notification n
    LEFT JOIN users u ON u.emp_id = n.emp_id
    WHERE n.req_emp_id = ? AND n.is_read = 0
    ORDER BY n.id DESC
  `;

    const taskNotificationResult = await executeQuery(
      getNotificationTaskQuery,
      [notify_emp_id]
    );
    const tasks = taskNotificationResult.filter(
      (item) => item.notification_type === 2
    );
    const tickets = taskNotificationResult.filter(
      (item) => item.notification_type === 3
    );

    const queues = taskNotificationResult.filter(
      (item)=> item.notification_type===4
    )
    const notifications = { tasks: tasks, tickets: tickets, notification: queues };
    // taskNotificationResult will be an array (rows)
    // console.log("notifications:", notifications);

    const flag = "employee";
    const in_time = null;
    const out_time = null;
    const entry_flag = null;

    const data = {
      id: uuidv4(),
      token: "",
      description: `${ticket_description}`,
      notification: 0,
      flag: flag ? flag : "employee",
      //   time: new Date(),
      status: "ticket",
      request_type: "ticket",
      in_time: in_time,
      out_time: out_time,
      entry_flag: entry_flag,
      ticketType: ticketType,
      queuedEmpId: "SKY001",
    };

    await addToQueue([emp_id], data);

    const adminSocket = activeUsers["SKY001"];
    if (adminSocket) {
      adminSocket.write(
        `data: ${JSON.stringify({
          message: "ticket_raised",
          ticketlist: result,
          notifications: notifications,
        })}\n\n`
      );
    }
    const userSocket = activeUsers[emp_id];
    if (userSocket) {
      userSocket.write(
        `data: ${JSON.stringify({
          message: "ticket_raised",
          ticketlist: result,
        })}\n\n`
      );
    }
    res.status(200).json({
      result: 1,
      message: "Ticket submitted successfully",
    });
  } catch (err) {
    console.error("Error submitting ticket:", err);
    res.status(500).json({
      result: 0,
      message: "Internal Server Error",
      error: err.message,
    });
  }
});

router.put("/ticket_moving", async (req, res) => {
  const { id, emp_id, assigned_emp_id, previous_emp_id } = req.body;
  if (!id || !emp_id || !assigned_emp_id) {
    return res.status(400).json({
      result: 0,
      message: "Missing required fields",
    });
  }

  try {
    const query = `
      UPDATE tickets
      SET assigned_emp_id = ?, status = 'moved'
      WHERE id = ?
    `;
    const values = [assigned_emp_id, id];

    const result = await executeQuery(query, values);

    const ticketlistquery = `
      SELECT 
        t.*, 
        u1.name AS employer_name,
        u2.name AS assigned_employee_name
      FROM tickets t
      LEFT JOIN users u1 ON u1.emp_id = t.emp_id
      LEFT JOIN users u2 ON u2.emp_id = t.assigned_emp_id
      ORDER BY t.id DESC
    `;
    const ticketresult = await executeQuery(ticketlistquery);

    const userSocket = activeUsers[assigned_emp_id];
    // Notify user if connected
    if (userSocket) {
      userSocket.write(
        `data: ${JSON.stringify({
          message: "ticket_moved",
          ticketlist: ticketresult,
        })}\n\n`
      );
    }

    if (previous_emp_id !== "" && previous_emp_id !== null) {
      const previousAssigneeSocket = activeUsers[previous_emp_id];
      if (previousAssigneeSocket) {
        previousAssigneeSocket.write(
          `data: ${JSON.stringify({
            message: "ticket_changed",
            ticketlist: ticketresult,
          })}\n\n`
        );
      }
    }
    res.status(200).json({
      result: 1,
      message: "Ticket assigned successfully",
    });
  } catch (err) {
    console.error("Error assigning ticket:", err);
    res.status(500).json({
      result: 0,
      message: "Internal Server Error",
      error: err.message,
    });
  }
});

router.put("/ticket_status", async (req, res) => {
  const { id, emp_id } = req.body;

  if (!id) {
    return res
      .status(400)
      .json({ result: 0, message: "Ticket ID is required" });
  }

  try {
    const query = `UPDATE tickets SET status = 'solved',solved_at= NOW() WHERE id = ?`;
    await executeQuery(query, [id]);

    const ticketlistquery = `
      SELECT 
        t.*, 
        u1.name AS employer_name,
        u2.name AS assigned_employee_name
      FROM tickets t
      LEFT JOIN users u1 ON u1.emp_id = t.emp_id
      LEFT JOIN users u2 ON u2.emp_id = t.assigned_emp_id
      ORDER BY t.id DESC
    `;
    const ticketresult = await executeQuery(ticketlistquery);
    const adminSocket = activeUsers["SKY001"];
    const queueData = await getData();
    if (adminSocket) {
      adminSocket.write(
        `data: ${JSON.stringify({
          queueData: queueData,
          message: "user_ticket_solved",
          ticketlist: ticketresult,
        })}\n\n`
      );
    }
    const userSocket1 = activeUsers[emp_id];
    if (userSocket1) {
      userSocket1.write(
        `data: ${JSON.stringify({
          queueData: queueData,
          message: "user_ticket_solved",
          ticketlist: ticketresult,
        })}\n\n`
      );
    }
    res.status(200).json({
      result: 1,
      message: "Ticket marked as solved",
    });
  } catch (err) {
    console.error("Error updating status:", err);
    res.status(500).json({
      result: 0,
      message: "Internal Server Error",
      error: err.message,
    });
  }
});

// ------------------Upcoming Projects----------------//

router.get("/getprojectlist", async (req, res) => {
  try {
    const { status, emp_id, start, end } = req.query;

    let query = `
      SELECT 
        p.*, 
        GROUP_CONCAT(u.name) AS employee_names
      FROM projects p
      LEFT JOIN users u ON FIND_IN_SET(u.emp_id, p.project_members)
      WHERE 1=1
    `;

    const params = [];

    // 🔹 Filter by status
    if (status === "notes") {
      query += ` AND p.status = 'notes' `;
    } else if (status) {
      query += ` AND p.status <> 'notes' `;
    }

    // 🔹 Filter by employee (if provided)
    if (emp_id) {
      query += ` AND FIND_IN_SET(?, p.project_members) `;
      params.push(emp_id);
    }

    // 🔹 Filter by date range (if provided)
    if (start && end) {
      query += ` AND (
        (p.start_date IS NOT NULL AND p.end_date IS NOT NULL AND (
          p.start_date <= ? AND p.end_date >= ?
        ))
        OR
        (p.created_at >= ? AND p.created_at <= ?)
      )`;
      params.push(end, start, start, end);
    }

    // 🔹 Group & order
    query += `
      GROUP BY p.id
      ORDER BY p.end_date ASC
    `;

    const result = await executeQuery(query, params);
    // console.log(result);
    res.status(200).json({ result: 1, data: result, message: "Project List" });
  } catch (err) {
    console.error(err);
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
      FROM projects p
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
      INSERT INTO projects (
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
      UPDATE projects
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
    const deleteQuery = `DELETE FROM projects WHERE id = ?`;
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

//----------------Meetings or Discussions ----------------//
router.post("/createmeeting", async (req, res) => {
  try {
    const { project_id, date, start_time, end_time, completed, description } =
      req.body;

    // Validate required fields
    if (!project_id || !date || !start_time) {
      return res.status(400).json({
        success: false,
        message: "Project ID, date, and start time are required",
      });
    }

    const projectQuery = "select project_members,title from projects where id = ?";

    const [project] = await executeQuery(projectQuery, [project_id]);
    const projectMembers = project.project_members.split(",");

    const notificationInsertQuery = `INSERT INTO notification (emp_id,req_emp_id,notification_type,message,message_id) VALUES (?,?,?,?,?)`;
    await executeQuery(notificationInsertQuery, [
      "SKY001",
      JSON.stringify(projectMembers),
      4,
      "Your Project Meeting Will Scheduled",
      project_id,
    ]);

    projectMembers.forEach(async (id) => {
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
        (item) => item.notification_type === 4
      );
      const notifications = {
        tasks: [],
        tickets: [],
        notification: notification,
      };
      if (activeUsers[id]) {
        activeUsers[id].write(
          `data: ${JSON.stringify({
            message: "project_meeting",
            notifications: notifications,
            title : project.title
          })}\n\n`
        );
      }
    });

    // Validate date format (YYYY-MM-DD)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({
        success: false,
        message: "Invalid date format. Use YYYY-MM-DD",
      });
    }

    // Validate time format (HH:mm:ss)
    const timeRegex = /^([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/;
    if (
      !timeRegex.test(start_time) ||
      (end_time && !timeRegex.test(end_time))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid time format. Use HH:mm:ss",
      });
    }

    const conflictCheckQuery = `
      SELECT id, start_time, end_time 
      FROM discussions 
      WHERE date = ?
      AND (
        (start_time <= ? AND (end_time IS NULL OR end_time > ?))
        OR
        (? < end_time AND ? > start_time)
        OR
        (? <= start_time AND (end_time IS NULL OR ? >= end_time)) 
        OR
        (end_time IS NULL AND start_time <= ?)
      )
    `;

    const conflictParams = [
      date,
      start_time,
      start_time, // Case 1
      end_time || start_time,
      end_time || start_time, // Case 2
      start_time,
      end_time || start_time, // Case 3
      end_time || start_time, // Case 4
    ];

    const conflictingMeetings = await executeQuery(
      conflictCheckQuery,
      conflictParams
    );
    if (conflictingMeetings.length > 0) {
      const conflictDetails = conflictingMeetings.map((m) => ({
        id: m.id,
        title: m.title,
        time: `${m.start_time}${
          m.end_time ? ` - ${m.end_time}` : " (no end time)"
        }`,
      }));

      return res.status(409).json({
        success: false,
        message: "Time conflict with existing meeting(s)",
        conflicts: conflictDetails,
        conflicting_with: conflictingMeetings,
      });
    }
    // Insert new meeting
    const insertQuery = `
      INSERT INTO discussions (
        project_id,
        date,
        start_time,
        end_time,
        completed,
        description,
        created_at,
        updated_at
      ) VALUES (?, ?, ?, ? ,?, ?, NOW(), NOW())
    `;

    const result = await executeQuery(insertQuery, [
      project_id,
      date,
      start_time,
      end_time || null,
      completed === "scheduled" ? 0 : 1,
      description,
    ]);

    return res.status(201).json({
      success: true,
      message: "Meeting created successfully",
      meeting_id: result.insertId,
    });
  } catch (err) {
    console.error("Error in /createmeeting:", err);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: err.message,
    });
  }
});

router.post("/updatemeeting", async (req, res) => {
  try {
    const {
      id,
      project_id,
      date,
      start_time,
      end_time,
      completed,
      description,
    } = req.body;

    // Validate required fields
    if (!id || !project_id || !date || !start_time) {
      return res.status(400).json({
        success: false,
        message: "Meeting ID, project ID, date, and start time are required",
      });
    }

    // Validate date format (YYYY-MM-DD)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({
        success: false,
        message: "Invalid date format. Use YYYY-MM-DD",
      });
    }

    // Validate time format (HH:mm:ss)
    const timeRegex = /^([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/;
    if (
      !timeRegex.test(start_time) ||
      (end_time && !timeRegex.test(end_time))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid time format. Use HH:mm:ss",
      });
    }

    // Check for conflicts with other meetings (excluding the current one)
    const conflictCheckQuery = `
      SELECT id, start_time, end_time FROM discussions 
      WHERE date = ? 
      AND id != ? 
      AND completed = 0
      AND (
        (start_time < ? AND (end_time IS NULL OR end_time > ?))
        OR
        (? < end_time AND ? > start_time)
        OR
        (? <= start_time AND (end_time IS NULL OR ? >= end_time))
        OR
        (end_time IS NULL AND start_time < ?)
      )
    `;

    const conflictParams = [
      date,
      id,
      start_time,
      start_time, // Case 1
      end_time || start_time,
      end_time || start_time, // Case 2
      start_time,
      end_time || start_time, // Case 3
      end_time || start_time, // Case 4
    ];

    const conflictingMeetings = await executeQuery(
      conflictCheckQuery,
      conflictParams
    );

    if (conflictingMeetings.length > 0) {
      const conflictDetails = conflictingMeetings.map((m) => ({
        id: m.id,
        title: m.title,
        time: `${m.start_time}${
          m.end_time ? ` - ${m.end_time}` : " (no end time)"
        }`,
      }));

      return res.status(409).json({
        success: false,
        message: "Time conflict with existing meeting(s)",
        conflicts: conflictDetails,
        conflicting_with: conflictingMeetings,
      });
    }
    // Perform the update
    const updateQuery = `
      UPDATE discussions
      SET 
        project_id = ?, 
        date = ?, 
        start_time = ?, 
        end_time = ?, 
        completed = ?, 
        description = ?,
        updated_at = NOW()
      WHERE id = ?
    `;

    const result = await executeQuery(updateQuery, [
      project_id,
      date,
      start_time,
      end_time || null,
      completed === "scheduled" ? 0 : 1,
      description,
      id,
    ]);

    return res.status(200).json({
      success: true,
      message: "Meeting updated successfully",
    });
  } catch (err) {
    console.error("Error in /updatemeeting:", err);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: err.message,
    });
  }
});

router.get("/getdiscussions", async (req, res) => {
  try {
    // Optional query parameters for filtering
    const { project_id, date, start_date, end_date } = req.query;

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
    `;

    const whereClauses = [];
    const queryParams = [];

    // Add filters if provided
    if (project_id) {
      whereClauses.push("d.project_id = ?");
      queryParams.push(project_id);
    }

    if (date) {
      whereClauses.push("d.date = ?");
      queryParams.push(date);
    }

    if (start_date && end_date) {
      whereClauses.push("d.date BETWEEN ? AND ?");
      queryParams.push(start_date, end_date);
    }

    // Combine where clauses
    if (whereClauses.length > 0) {
      baseQuery += " WHERE " + whereClauses.join(" AND ");
    }

    // Add sorting (newest first)
    baseQuery += " ORDER BY d.date DESC, d.start_time ASC";

    const discussions = await executeQuery(baseQuery, queryParams);

    // Format the response to match your frontend expectation
    const formattedDiscussions = discussions.map((discussion) => ({
      id: discussion.id,
      project_id: discussion.project_id,
      title: discussion.title,
      date: discussion.date,
      start_time: discussion.start_time,
      end_time: discussion.end_time || null,
      completed: discussion.completed,
      description: discussion.description,
    }));
    res.status(200).json({
      success: true,
      discussions: formattedDiscussions,
    });
  } catch (err) {
    console.error("Error in /getdiscussions:", err.stack || err);
    res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: err.message,
    });
  }
});

router.get("/getdiscussionsuser", async (req, res) => {
  const emp_id = req.query.emp_id;
  try {
    const { project_id, date, start_date, end_date } = req.query;

    let baseQuery = `
      SELECT 
        d.id,
        d.project_id,
        p.title,
        d.date,
        d.start_time,
        d.end_time,
        d.completed
      FROM discussions d
      JOIN projects p ON d.project_id = p.id
      WHERE FIND_IN_SET(?, p.project_members)
    `;

    const queryParams = [emp_id];

    if (project_id) {
      baseQuery += " AND d.project_id = ?";
      queryParams.push(project_id);
    }

    if (date) {
      baseQuery += " AND d.date = ?";
      queryParams.push(date);
    }

    if (start_date && end_date) {
      baseQuery += " AND d.date BETWEEN ? AND ?";
      queryParams.push(start_date, end_date);
    }

    baseQuery += " ORDER BY d.date DESC, d.start_time ASC";

    const discussions = await executeQuery(baseQuery, queryParams);

    const formattedDiscussions = discussions.map((discussion) => ({
      id: discussion.id,
      project_id: discussion.project_id,
      title: discussion.title,
      date: discussion.date,
      start_time: discussion.start_time,
      end_time: discussion.end_time || null,
      completed: discussion.completed,
    }));

    res.status(200).json({
      success: true,
      discussions: formattedDiscussions,
    });
  } catch (err) {
    console.error("Error in /getdiscussionsuser:", err.stack || err);
    res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: err.message,
    });
  }
});

router.post("/deletemeeting", async (req, res) => {
  try {
    const { id } = req.body;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Meeting ID is required",
      });
    }

    const sql = "DELETE FROM discussions WHERE id = ?";
    const result = await executeQuery(sql, [id]);
    const meetingDeletesql = "DELETE FROM meetings WHERE discussion_id = ?";
    const meetingresult = await executeQuery(meetingDeletesql, [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "No meeting found with the provided ID",
      });
    }

    res.status(200).json({
      success: true,
      data: { id },
      message: "Meeting deleted successfully",
    });
  } catch (error) {
    console.error("Error in /deletemeeting:", error.stack || error);
    res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
});

router.put("/staus_update", async (req, res) => {
  const { discussion_id } = req.body;

  if (!discussion_id) {
    return res
      .status(400)
      .json({ result: 0, message: "Discussion Id is required" });
  }

  try {
    const query = `UPDATE discussions SET completed = 1 WHERE id = ?`;
    await executeQuery(query, [discussion_id]);

    res.status(200).json({
      result: 1,
      message: "Metting Completed",
    });
  } catch (err) {
    console.error("Error updating status:", err);
    res.status(500).json({
      result: 0,
      message: "Internal Server Error",
      error: err.message,
    });
  }
});

// --------------Project Teams -------------------//
router.get("/project-team-assignments", async (req, res) => {
  try {
    const query = "SELECT * FROM project_teams";
    const results = await executeQuery(query);
    const assignments = {};
    results.forEach((row) => {
      if (!assignments[row.project_id]) {
        assignments[row.project_id] = {};
      }

      assignments[row.project_id][row.team_id] = {
        is_checked: row.is_checked === 1,
        completed_at: row.completed_at, // include completed_at
      };
    });

    res.status(200).json(assignments);
  } catch (err) {
    console.error("Error fetching assignments:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.post("/update-project-team", async (req, res) => {
  const { project_id, team_id, assigned } = req.body;

  if (!project_id || !team_id || typeof assigned !== "boolean") {
    return res.status(400).json({ error: "Missing or invalid parameters." });
  }

  try {
    const rows = await executeQuery(
      `SELECT id FROM project_teams WHERE project_id = ? AND team_id = ?`,
      [project_id, team_id]
    );

    const completedAt = assigned ? new Date() : null;

    if (rows.length > 0) {
      // Update existing record
      await executeQuery(
        `UPDATE project_teams SET is_checked = ?, completed_at = ? WHERE id = ?`,
        [assigned, completedAt, rows[0].id]
      );
    } else {
      // Insert new record
      await executeQuery(
        `INSERT INTO project_teams (project_id, team_id, is_checked, completed_at)
         VALUES (?, ?, ?, ?)`,
        [project_id, team_id, assigned, completedAt]
      );
    }

    res.json({
      success: true,
      message: "Project team assignment updated successfully.",
    });
  } catch (error) {
    console.error("Database error:", error);
    res.status(500).json({ success: false, error: "Internal server error" });
  }
});

//---------------Notification--------------//
router.post("/mark-read", async (req, res) => {
  const { emp_id, notification_type, id } = req.body;
  console.log(req.body, "HHHH");
  if (!emp_id || !notification_type) {
    return res.status(400).json({
      success: false,
      message: "emp_id and a list of notification IDs are required",
    });
  }
  try {
    const query = `
      UPDATE notification 
      SET is_read = 1
      WHERE emp_id = ? AND notification_type = ? AND is_read = 0
    `;

    const query2 = `
      UPDATE notification
      SET read_status = JSON_SET(
        COALESCE(read_status, JSON_OBJECT()),
        CONCAT('$.', ?),
        true
      )
      WHERE message_id = ?
    `;

    await executeQuery(
      notification_type === 4 ? query2 : query,
      notification_type === 4 ? [emp_id, id] : [emp_id, notification_type]
    );
    console.log("mark-read");

    res.json({ success: true, message: "Notifications marked as read" });
  } catch (err) {
    console.error("Error marking notifications:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post("/mark-read-all", async (req, res) => {
  const { emp_id, ids } = req.body;
  // console.log(ids);
  if (!emp_id || !Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({
      success: false,
      message: "emp_id and a list of notification IDs are required",
    });
  }

  try {
    let totalUpdated = 0;

    for (const id of ids) {
      const query = `
        UPDATE notification
        SET read_status = JSON_SET(
          COALESCE(read_status, JSON_OBJECT()),
          CONCAT('$.', ?),
          true
        )
        WHERE id = ?
      `;

      const result = await executeQuery(query, [emp_id, id]);

      if (result?.affectedRows > 0) totalUpdated += result.affectedRows;
    }

    res.json({
      success: true,
      message: `${totalUpdated} notifications marked as read`,
    });
  } catch (err) {
    console.error("❌ Error marking notifications as read:", err);
    res.status(500).json({
      success: false,
      error: err.message,
    });
  }
});

export default router;
