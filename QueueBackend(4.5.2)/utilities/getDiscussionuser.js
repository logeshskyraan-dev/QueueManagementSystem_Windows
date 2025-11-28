import { executeQuery } from "../server.js";

export async function getDiscussionsUser(params) {
  const { emp_id, project_id, date, start_date, end_date } = params;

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
      WHERE FIND_IN_SET(?, p.project_members)`;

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

  return discussions.map((discussion) => ({
    id: discussion.id,
    project_id: discussion.project_id,
    title: discussion.title,
    date: discussion.date,
    start_time: discussion.start_time,
    end_time: discussion.end_time || null,
    completed: discussion.completed,
  }));
}

export async function getDiscussions(params) {
  const { project_id, date, start_date, end_date } = params;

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
  return discussions.map((discussion) => ({
    id: discussion.id,
    project_id: discussion.project_id,
    title: discussion.title,
    date: discussion.date,
    start_time: discussion.start_time,
    end_time: discussion.end_time || null,
    completed: discussion.completed,
    description: discussion.description,
  }));
}

export default getDiscussionsUser;
