import {
  executeQuery,
  updateAllUsers,
  activeUsers,
  getData,
  updateToAdmin,
  updateSpecificUsers,
  updateToSpecificuser,
} from "../server.js";
import { readJsonFile, writeJsonFile } from "./jsonOperations.js";

// export const addToQueue = async (emp_ids, data) => {
//   try {
//     const queryData = await executeQuery(`SELECT u.id, emp_id, u.name, team, t.name as team_name FROM users as u LEFT JOIN teams as t ON u.team = t.id WHERE emp_id IN (?) AND role <> 'admin'`, [emp_ids]);
//     const admin = await executeQuery("SELECT emp_id from users WHERE role = 'admin'", []);
//     const [count_res] = await executeQuery("SELECT count(*) as count from users WHERE role != 'admin'", []);
//     data.all = count_res.count === emp_ids.length ? true: false;

//     if(data.flag === "employee")
//         admin.map(val => val.emp_id).forEach(id => {
//             if(activeUsers[id]) {
//                 activeUsers[id].write(`data: ${JSON.stringify({ message: "new" })}\n\n`);
//             }
//           }
//         )

//     const queueData = await readJsonFile(process.env.QUEUE_PATH);
//     data.employeeDetails = queryData;

//     let inserted = false;

//   for (let i = 0; i < queueData.length; i++) {
//     if (comparePriority(data, queueData[i]) < 0) {
//       queueData.splice(i, 0, data);
//       inserted = true;
//       break;
//     }
//   }

//   if (!inserted) {
//     // If not inserted yet, push to the end
//     queueData.push(data);
//   }

// //   Write updated queue to file
//   await writeJsonFile(process.env.QUEUE_PATH, queueData);

//   // Notify all users with the updated queue
//   updateAllUsers(queueData);

//   } catch (err) {
//     console.log(err);
//     throw err;
//   }
// };

export const addToQueue = async (emp_ids, data) => {
  try {
    const queryData = await executeQuery(
      `SELECT u.id,u.gender, emp_id, u.name, team, t.name as team_name FROM users as u LEFT JOIN teams as t ON u.team = t.id WHERE emp_id IN (?)`,
      [emp_ids],
    );
    const admin = await executeQuery(
      "SELECT emp_id from users WHERE role = 'admin'",
      [],
    );
    const [count_res] = await executeQuery(
      "SELECT count(*) as count from users WHERE role != 'admin'",
      [],
    );
    data.all = count_res.count === emp_ids.length ? true : false;

    // if (data.flag === "employee" || data.flag === "tlpriority")
    //   admin
    //     .map((val) => val.emp_id)
    //     .forEach((id) => {
    //       if (activeUsers[id]) {
    //         activeUsers[id].write(
    //           `data: ${JSON.stringify({ message: "new" })}\n\n`
    //         );
    //       }
    //     });

    if (data.status === "meeting_remainder") {
      data.employeeDetails = [
        {
          id: 1,
          emp_id: "SKY001",
          name: "Ravindhran",
          team: 1,
          team_name: "Manager ",
        },
      ];
    } else {
      data.employeeDetails = queryData;
    }
    // const insertQuery = `INSERT INTO meetings (
    //                       meeting_id,
    //                       queuedEmpId,
    //                       token,
    //                       notification_count,
    //                       employeeDetails,
    //                       starttime,
    //                       status,
    //                       flag,
    //                       description,
    //                       requestTo,
    //                       request_type,
    //                       discussion_id,
    //                       in_time,
    //                       out_time,
    //                       ticketType,
    //                       entry_flag,
    //                       all_members,

    //                     ) VALUES (?, ?, ?, ?, ?, NOW(), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? )`;

    const insertQuery = `INSERT INTO meetings (
                          meeting_id, 
                          queuedEmpId,
                          token,
                          notification_count,
                          employeeDetails,
                          starttime,
                          status,
                          flag,
                          description,
                          requestTo,
                          request_type,
                          discussion_id,
                          in_time,
                          out_time,
                          ticketType,
                          entry_flag,
                          all_members
                        ) VALUES (?, ?, ?, ?, ?, NOW(), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

    // const insertData = [
    //   data.id,
    //   data.queuedEmpId,
    //   data.token,
    //   data.notification,
    //   JSON.stringify(data.employeeDetails),
    //   data.status, // ✅ matches "status"
    //   data.flag, // ✅ matches "flag"
    //   data.description, // ✅ matches "description"
    //   data.requestTo || 'manager',
    //   data.request_type , // ✅ matches "request_type"
    //   data.discussion_id || null,
    //   data.in_time,
    //   data.out_time,
    //   data.ticketType,
    //   data.entry_flag,
    //   data.all,
    //   // data.log_time
    // ];

    const insertData = [
      data.id,
      data.queuedEmpId,
      data.token,
      data.notification,
      JSON.stringify(data.employeeDetails),
      data.status, // ✅ matches "status"
      data.flag, // ✅ matches "flag"
      data.description, // ✅ matches "description"
      data.requestTo || "manager",
      data.request_type, // ✅ matches "request_type"
      data.discussion_id || null,
      data.in_time,
      data.out_time,
      data.ticketType,
      data.entry_flag,
      data.all,
    ];
    console.log(insertData);
    await executeQuery(insertQuery, insertData);

    const queueData = await getData();
    updateSpecificUsers(queueData, emp_ids, data.flag, "add");
    if (data.requestTo === "tl") {
      // updateAllUsers(queueData)
      updateToSpecificuser(queueData, data.queuedEmpId, data.requestTo);
    } else {
      updateAllUsers(queueData);
      updateToAdmin(queueData, "add");
    }
  } catch (err) {
    console.log(err);
    throw err;
  }
};
export const resetQueue = async () => {
  try {
    await writeJsonFile(process.env.QUEUE_PATH, []);
  } catch (err) {
    console.log(err);
    throw err;
  }
};

export const deleteQueue = async (id) => {
  try {
    const queueData = await readJsonFile(process.env.QUEUE_PATH);
    const [data] = queueData.filter((data) => data.id === id);

    const token = data.token;

    const updatedData = token
      ? queueData.map((data) =>
          data.id === id
            ? data
            : data.token > token
              ? { ...data, token: data.token - 1 }
              : data,
        )
      : queueData;
    const filteredData = updatedData.filter((data) => data.id !== id);
    await writeJsonFile(process.env.QUEUE_PATH, filteredData);
    updateAllUsers(filteredData);
  } catch (err) {
    console.log(err);
    throw err;
  }
};

export default addToQueue;
