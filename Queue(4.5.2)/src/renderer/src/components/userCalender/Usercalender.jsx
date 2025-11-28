import React, { useEffect, useState, useMemo, useContext } from 'react'
import { useAuth } from '../../context/AuthContext'
import { useMeeting } from '../../context/MeetingContext'
import axios from '../../config/Axiosconfig'
import { Badge, Popover, Typography, message, Spin } from 'antd'
import { ThemeContext } from '../../App'
import './userCalender.css'

const { Text, Paragraph } = Typography

const UserCalendar = () => {
  const { theme } = useContext(ThemeContext)
  const { auth } = useAuth()
  const { meeting } = useMeeting()

  const [employees, setEmployees] = useState([])
  const [tasks, setTasks] = useState([])
  const [currentDate, setCurrentDate] = useState(new Date())
  const [loading, setLoading] = useState(false)
  const [meetings, setMeetings] = useState(meeting)
  const [projects, setProjects] = useState([])

  // 👇 Generates full month view grid including prev/next month days
  const generateMonthDays = (date) => {
    const year = date.getFullYear()
    const month = date.getMonth()
    const firstDay = new Date(year, month, 1)
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const startingDay = firstDay.getDay()
    const days = []

    const prevMonthDays = new Date(year, month, 0).getDate()
    for (let i = startingDay - 1; i >= 0; i--) {
      days.push({
        date: new Date(year, month - 1, prevMonthDays - i),
        isCurrentMonth: false
      })
    }

    for (let i = 1; i <= daysInMonth; i++) {
      days.push({
        date: new Date(year, month, i),
        isCurrentMonth: true
      })
    }

    const totalCells = Math.ceil(days.length / 7) * 7
    const nextMonthDays = totalCells - days.length
    for (let i = 1; i <= nextMonthDays; i++) {
      days.push({
        date: new Date(year, month + 1, i),
        isCurrentMonth: false
      })
    }

    return days
  }

  const days = useMemo(() => generateMonthDays(currentDate), [currentDate])

  // 👇 Fetch tasks for logged-in user
  const fetchTasks = async () => {
    try {
      setLoading(true)
      const res = await axios.get(`/taskmanager/gettasklistuser?emp_id=${auth.emp_id}`)
      if (res.data.result === 1) {
        setTasks(res.data.data)
      } else {
        message.error('Failed to fetch task data')
      }
    } catch (error) {
      message.error('Error fetching tasks')
    } finally {
      setLoading(false)
    }
  }

  // 👇 Auto load on first render
  useEffect(() => {
    fetchTasks()
  }, [auth.emp_id])

  // 👇 Set current user as "employee"
  useEffect(() => {
    if (auth?.emp_id && auth?.name) {
      setEmployees([{ emp_id: auth.emp_id, name: auth.name }])
    }
  }, [auth])

  // 👇 Get tasks for a date (range match)
  const getTasksForDate = (employeeId, date) => {
    if (!employeeId || !date) return []

    const dayStart = new Date(date)
    dayStart.setHours(0, 0, 0, 0)
    const dayEnd = new Date(date)
    dayEnd.setHours(23, 59, 59, 999)

    return tasks.filter((task) => {
      if (task.emp_id !== employeeId) return false
      if (task.projectType === 'leave') return false
      if (task.projectType === 'halfdayleave') return false
      const taskStart = new Date(task.start_date)
      const taskEnd = new Date(task.end_date)

      return taskStart <= dayEnd && taskEnd >= dayStart
    })
  }

  const getLeavesForDate = (employeeId, date) => {
    const checkDate = new Date(date)
    checkDate.setHours(0, 0, 0, 0)

    return tasks
      .filter((task) => {
        const isLeaveType = task.projectType === 'leave' || task.projectType === 'halfdayleave'
        const isSameEmployee = task.emp_id?.toString() === employeeId?.toString()
        if (!isLeaveType || !isSameEmployee) return false

        const start = task.start_date ? new Date(task.start_date) : null
        const end = task.end_date ? new Date(task.end_date) : null

        if (!start && !end) {
          const createdAt = new Date(task.created_at)
          createdAt.setHours(0, 0, 0, 0)
          return checkDate.getTime() === createdAt.getTime()
        }

        if (start && end) {
          start.setHours(0, 0, 0, 0)
          end.setHours(0, 0, 0, 0)
          return checkDate >= start && checkDate <= end
        }

        if (start && !end) {
          start.setHours(0, 0, 0, 0)
          return checkDate.getTime() === start.getTime()
        }

        if (!start && end) {
          end.setHours(0, 0, 0, 0)
          return checkDate.getTime() === end.getTime()
        }

        return false
      })
      .map((task) => ({
        empId: task.emp_id,
        type: task.projectType, // 'leave' or 'halfdayleave'
        name: task.employee_name || '' // optional, for tooltip
      }))
  }

  // 👇 Get color for task status
  const getBadgeColor = (status) => {
    switch (status?.toLowerCase()) {
      case 'pending':
        return 'orange'
      case 'completed':
        return 'green'
      case 'assigned':
        return 'blue'
      case 'overdue':
        return 'red'
      default:
        return 'gray'
    }
  }

  const formatMonthYear = (date) =>
    date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

  const handleRefresh = () => {
    fetchTasks()
    fetchData()
  }

  useEffect(() => {
    fetchData()
  }, [meeting])
  const fetchData = async () => {
    setLoading(true)
    try {
      const projectsRes = await axios.get(`/taskmanager/getprojectlistuser?emp_id=${auth.emp_id}`)
      setProjects(projectsRes.data.data || [])

      const meetingsRes = await axios.get(`/taskmanager/getdiscussionsuser?emp_id=${auth.emp_id}`)
      setMeetings(meetingsRes.data.discussions || [])
    } catch (err) {
      message.error('Failed to load meetings/projects')
    } finally {
      setLoading(false)
    }
  }
  const getMeetingsForDate = (date) => {
    const dayStr = date.toISOString().split('T')[0]

    return meetings.filter((meeting) => {
      const meetingDate = new Date(meeting.date).toISOString().split('T')[0]
      return meetingDate === dayStr
    })
  }

  // Theme-based styles
  const calendarStyle = {
    backgroundColor: theme.current === 'dark' ? 'transparent' : '#f2f2f2',
    padding: '10px',
    borderRadius: '12px',
    // boxShadow:
    //   theme.current === 'dark'
    //     ? '0 0 10px rgba(255, 255, 255, 0.05)'
    //     : '0 0 10px rgba(0, 0, 0, 0.1)',
    color: theme.current === 'dark' ? '#eee' : '#333'
  }

  const headerStyle = {
    color: theme.current === 'dark' ? '#cfcfcf' : '#0D47A1',
    marginBottom: 12
  }
  const infoContent = () => (
    <div className="info-container">
      <div className="info-row">
        <div className="userCalendarbox userCalendarbox-1"></div>
        <div className="info-label" style={{ color: theme.color }}>
          With Task
        </div>
      </div>

      <div className="separator"></div>

      <div className="info-row">
        <div className="userCalendarbox userCalendarbox-2"></div>
        <div className="info-label" style={{ color: theme.color }}>
          Without Task
        </div>
      </div>

      <div className="separator"></div>

      <div className="info-row">
        <div
          className={`userCalendarbox userCalendarbox-3 ${theme.current !== 'light' ? theme.current : ''}`}
        ></div>
        <div className="info-label" style={{ color: theme.color }}>
          Saturday
        </div>
      </div>
      <div className="separator"></div>

      <div className="info-row">
        <div
          className={`userCalendarbox userCalendarbox-4 ${theme.current !== 'light' ? theme.current : ''}`}
        ></div>
        <div className="info-label" style={{ color: theme.color }}>
          Sunday
        </div>
      </div>
    </div>
  )
  return (
    <div className="container mt-4">
      <div className="calendar-container" style={calendarStyle}>
        {/* Header Controls */}
        <div className="controls d-flex justify-content-between align-items-center mb-3">
          <h3 style={headerStyle}>📅 Project Calendar</h3>
          <div className="view-controls btn-group d-flex align-items-center gap-2">
            <button
              className="btn btn-outline-primary btn-sm arrow-button"
              onClick={() =>
                setCurrentDate((prev) => {
                  const newDate = new Date(prev)
                  newDate.setMonth(newDate.getMonth() - 1)
                  return newDate
                })
              }
            >
              ←
            </button>

            <span
              className="btn btn-sm fw-bold month-display"
              style={{
                backgroundColor: theme.current === 'dark' ? '#2c3e50' : '#f8f9fa',
                color: theme.current === 'dark' ? 'white' : 'black'
              }}
            >
              {formatMonthYear(currentDate)}
            </span>

            <button
              className="btn btn-outline-primary btn-sm arrow-button"
              style={{ backgroundColor: '#3a86ff', color: 'white' }}
              onClick={() =>
                setCurrentDate((prev) => {
                  const newDate = new Date(prev)
                  newDate.setMonth(newDate.getMonth() + 1)
                  return newDate
                })
              }
            >
              →
            </button>

            <button
              className="btn btn-outline-success btn-sm today-button"
              onClick={() => setCurrentDate(new Date())}
            >
              Today
            </button>

            <button className="btn btn-outline-secondary btn-sm " onClick={handleRefresh}>
              🔄 Refresh
            </button>
          </div>
        </div>

        {/* Calendar Grid */}
        {loading ? (
          <div className="text-center mt-4">
            <Spin tip="Loading tasks..." />
          </div>
        ) : (
          <div
            className="calendar-grid calendar-scroll-container"
            style={{ maxHeight: '72vh', overflow: 'auto' }}
          >
            <div
              className="calendar-header"
              style={{
                color: 'white',
                backgroundColor:
                  theme.current === 'dark'
                    ? 'rgb(162, 116, 255)'
                    : theme.current === 'nature'
                      ? 'rgb(85, 173, 155)'
                      : 'rgb(66, 133, 244)'
              }}
            >
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                <div key={day} className="calendar-day-header">
                  {day}
                </div>
              ))}
            </div>
            <div className="calendar-days">
              {days.map((day, index) => {
                const isSunday = day.date.getDay() === 0
                const dayNumber = day.date.getDate()

                // Calculate totals for the day
                const totalTasks = employees.reduce(
                  (sum, employee) => sum + getTasksForDate(employee.emp_id, day.date).length,
                  0
                )

                const totalMeetings = getMeetingsForDate(day.date).length
                const leaveEntries = employees.flatMap((employee) =>
                  getLeavesForDate(employee.emp_id, day.date)
                )

                // Separate entries by type
                const fullDayLeaves = leaveEntries.filter((entry) => entry.type === 'leave')
                const halfDayLeaves = leaveEntries.filter((entry) => entry.type === 'halfdayleave')

                const totalLeaves = leaveEntries.reduce((sum, entry) => {
                  return sum + (entry.type === 'halfdayleave' ? 0.5 : 1)
                }, 0)

                const allDayTasks = employees.flatMap((employee) => {
                  const tasks = getTasksForDate(employee.emp_id, day.date)
                  return tasks.map((task) => ({
                    ...task,
                    employeeName: employee.name,
                    emp_id: employee.emp_id
                  }))
                })
                const dayMeetings = getMeetingsForDate(day.date)
                const leaves = employees.flatMap((emp) => getLeavesForDate(emp.emp_id, day.date))
                const today = new Date()
                today.setHours(0, 0, 0, 0) // Normalize time to midnight

                const currentDate = new Date(day.date)
                currentDate.setHours(0, 0, 0, 0) // Normalize too

                const isToday = currentDate.getTime() === today.getTime()
                const isPast = currentDate.getTime() < today.getTime()

                return (
                  <div
                    key={index}
                    className={`calendar-day ${
                      day.isCurrentMonth ? '' : 'other-month'
                    } ${day.date.getDay() === 6 && day.isCurrentMonth ? 'weekendsat' : ''} ${isSunday && day.isCurrentMonth ? 'weekendsunday' : ''}`}
                    style={{
                      backgroundColor: totalTasks > 0 ? '#F0FFF7' : '#fff',
                      position: 'relative',
                      border: isToday ? '1px solid black' : 'none'
                    }}
                  >
                    {/* Day Number */}
                    <div
                      className="day-number"
                      style={{
                        borderRadius: '50%',
                        padding: '4px 8px',
                        color: isPast ? '#808080' : '#000',
                        fontWeight: isToday ? 'bold' : 'normal'
                      }}
                    >
                      {String(dayNumber).padStart(2, '0')}
                    </div>

                    {/* Leave Badge */}
                    <>
                      {fullDayLeaves.length > 0 && (
                        <div
                          className="leave-badge full"
                          title={fullDayLeaves
                            .map((entry) => `${entry.name || 'Employee'}: Full Day`)
                            .join('\n')}
                        >
                          Leave - Full Day
                        </div>
                      )}

                      {halfDayLeaves.length > 0 && (
                        <div
                          className="leave-badge half"
                          title={halfDayLeaves
                            .map((entry) => `${entry.name || 'Employee'}: Half Day`)
                            .join('\n')}
                        >
                          Leave - Half Day
                        </div>
                      )}
                    </>

                    {/* Tasks Summary */}
                    <div className="day-summary">
                      <Popover
                        placement="topLeft"
                        trigger="hover"
                        overlayStyle={{ maxWidth: 300 }}
                        content={
                          <div>
                            {allDayTasks.length === 0 ? (
                              <Paragraph type="secondary">No tasks for the day</Paragraph>
                            ) : (
                              allDayTasks.map((task, index) => (
                                <div key={`${task.id}_${index}`} style={{ marginBottom: 10 }}>
                                  {/* <strong>{task.employeeName}</strong> */}
                                  <div>
                                    <Text strong>{task.title}</Text>
                                    <Paragraph type="secondary" style={{ marginBottom: 4 }}>
                                      {task.description}
                                    </Paragraph>
                                    <Badge color={getBadgeColor(task.status)} text={task.status} />
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        }
                      >
                        <div className="summary-item">
                          <span>
                            <svg
                              width="16"
                              height="16"
                              viewBox="0 0 50 50"
                              fill="none"
                              xmlns="http://www.w3.org/2000/svg"
                            >
                              <path
                                d="M24.4683 33.6327L11.6349 46.466C11.2914 46.8075 10.8267 46.9992 10.3424 46.9992C9.85806 46.9992 9.39342 46.8075 9.04992 46.466L3.54992 40.966C3.2047 40.6208 3.01074 40.1526 3.01074 39.6644C3.01074 39.1762 3.2047 38.7079 3.54992 38.3627C3.89515 38.0175 4.36335 37.8236 4.85157 37.8236C5.33979 37.8236 5.80806 38.0175 6.15328 38.3627L10.3516 42.5793L21.8833 31.0294C22.2285 30.6841 22.6967 30.4902 23.1849 30.4902C23.6731 30.4902 24.1414 30.6841 24.4866 31.0294C24.8318 31.3746 25.0257 31.8428 25.0257 32.3311C25.0257 32.8193 24.8318 33.2874 24.4866 33.6327H24.4683Z"
                                fill="#1DC46A"
                              />
                              <path
                                d="M47 6.66667V43.3333C47 44.3058 46.6137 45.2384 45.9261 45.926C45.2384 46.6136 44.3058 47 43.3333 47H26.8333C26.3471 47 25.8808 46.8068 25.5369 46.463C25.1931 46.1192 25 45.6529 25 45.1667C25 44.6804 25.1931 44.2141 25.5369 43.8703C25.8808 43.5265 26.3471 43.3333 26.8333 43.3333H43.3333V6.66667H6.66667V28.6667C6.66667 29.1529 6.47349 29.6192 6.12967 29.963C5.78585 30.3068 5.31956 30.5 4.83333 30.5C4.3471 30.5 3.88076 30.3068 3.53694 29.963C3.19312 29.6192 3 29.1529 3 28.6667V6.66667C3 5.69421 3.38631 4.76152 4.07394 4.07388C4.76157 3.38625 5.69421 3 6.66667 3H43.3333C44.3058 3 45.2384 3.38625 45.9261 4.07388C46.6137 4.76152 47 5.69421 47 6.66667Z"
                                fill="black"
                              />
                            </svg>
                          </span>
                          <span>
                            {' '}
                            {allDayTasks.length === 1
                              ? 'Task Assigned'
                              : allDayTasks.length > 1
                                ? 'Tasks Assigned'
                                : 'No Tasks'}
                          </span>
                          <span style={{ marginLeft: 'auto' }}>{totalTasks}</span>
                        </div>
                      </Popover>

                      <Popover
                        placement="topLeft"
                        trigger="hover"
                        overlayStyle={{ maxWidth: 300 }}
                        content={
                          <div>
                            {dayMeetings.length === 0 ? (
                              <Paragraph type="secondary">No meetings for the day</Paragraph>
                            ) : (
                              dayMeetings.map((meeting) => {
                                const project = projects.find((p) => p.id === meeting.project_id)
                                return (
                                  <div key={`meeting_${meeting.id}`} style={{ marginBottom: 8 }}>
                                    <Text strong>{meeting.title}</Text>
                                    <Paragraph type="secondary">
                                      Time:{' '}
                                      {meeting.start_time && meeting.end_time
                                        ? `${meeting.start_time?.slice(0, 5)} - ${meeting.end_time?.slice(0, 5)}`
                                        : `${meeting.start_time?.slice(0, 5)}`}
                                    </Paragraph>
                                  </div>
                                )
                              })
                            )}
                          </div>
                        }
                      >
                        <div
                          className="summary-item"
                          style={{ opacity: totalMeetings === 0 ? 0.3 : 1 }}
                        >
                          <span>
                            {totalMeetings ? (
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="#1976D2">
                                <path d="M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V9h14v11z" />
                              </svg>
                            ) : (
                              <svg
                                width="16"
                                height="16"
                                viewBox="0 0 50 50"
                                fill="none"
                                xmlns="http://www.w3.org/2000/svg"
                              >
                                <path
                                  d="M39.5714 7.19048H34.3333V4.04762C34.3333 3.76977 34.223 3.50326 34.0265 3.30679C33.8301 3.11033 33.5636 3 33.2857 3C33.0096 3.00536 32.7462 3.11749 32.5509 3.3128C32.3556 3.50812 32.2435 3.77145 32.2381 4.04762V7.19048H17.5714V4.04762C17.5714 3.76977 17.4611 3.50326 17.2646 3.30679C17.0682 3.11033 16.8017 3 16.5238 3C16.2476 3.00536 15.9843 3.11749 15.789 3.3128C15.5937 3.50812 15.4816 3.77145 15.4762 4.04762V7.19048H10.2381C8.85057 7.19599 7.52149 7.74969 6.54035 8.73083C5.55921 9.71197 5.00552 11.041 5 12.4286V41.7619C5.00552 43.1494 5.55921 44.4785 6.54035 45.4596C7.52149 46.4408 8.85057 46.9945 10.2381 47H39.5714C40.9607 47 42.293 46.4481 43.2753 45.4658C44.2576 44.4835 44.8095 43.1511 44.8095 41.7619V12.4286C44.8095 11.0393 44.2576 9.70702 43.2753 8.72469C42.293 7.74236 40.9607 7.19048 39.5714 7.19048ZM10.2381 9.28571H15.4762V12.4286C15.4762 12.7064 15.5866 12.9729 15.7831 13.1694C15.9796 13.3659 16.246 13.4762 16.5238 13.4762C16.8017 13.4762 17.0682 13.3659 17.2646 13.1694C17.4611 12.9729 17.5714 12.7064 17.5714 12.4286V9.28571H32.2381V12.4286C32.2381 12.7064 32.3486 12.9729 32.545 13.1694C32.7415 13.3659 33.0079 13.4762 33.2857 13.4762C33.5636 13.4762 33.8301 13.3659 34.0265 13.1694C34.223 12.9729 34.3333 12.7064 34.3333 12.4286V9.28571H39.5714C40.405 9.28571 41.2044 9.61682 41.7938 10.2062C42.3832 10.7956 42.7143 11.595 42.7143 12.4286V19.7619H7.09524V12.4286C7.09524 11.595 7.42634 10.7956 8.01574 10.2062C8.60514 9.61682 9.40456 9.28571 10.2381 9.28571Z"
                                  fill="#BEBEBE"
                                />
                                <path
                                  d="M31.4525 26.6323L22.2723 35.1778L18.1476 31.3276C18.0307 31.2176 17.8916 31.1303 17.7384 31.0707C17.5851 31.0111 17.4207 30.9804 17.2546 30.9804C17.0886 30.9804 16.9243 31.0111 16.7711 31.0707C16.6178 31.1303 16.4787 31.2176 16.3618 31.3276C16.1298 31.551 16 31.8499 16 32.161C16 32.4721 16.1298 32.7711 16.3618 32.9945L21.3921 37.6898C21.6337 37.8945 21.9461 38.0112 22.2723 38.0185C22.6072 38.0169 22.9298 37.8998 23.1779 37.6898L33.2383 28.2992C33.4703 28.0758 33.6 27.7768 33.6 27.4657C33.6 27.1546 33.4703 26.8557 33.2383 26.6323C33.1214 26.5223 32.9823 26.435 32.8291 26.3754C32.6758 26.3158 32.5114 26.2852 32.3454 26.2852C32.1793 26.2852 32.015 26.3158 31.8618 26.3754C31.7086 26.435 31.5694 26.5223 31.4525 26.6323Z"
                                  fill="white"
                                />
                              </svg>
                            )}
                          </span>
                          <span>Meetings</span>
                          <span style={{ marginLeft: 'auto' }}>{totalMeetings}</span>
                        </div>
                      </Popover>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default UserCalendar
