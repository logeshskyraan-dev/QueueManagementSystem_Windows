import React, { useEffect, useState, useMemo, useContext } from 'react'
import { useAuth } from '../../context/AuthContext'
import axios from '../../config/Axiosconfig'
import {
  Badge,
  Popover,
  Modal,
  Select,
  Avatar,
  Tag,
  Card,
  Space,
  Typography,
  Spin,
  Form,
  DatePicker,
  Button,
  Input,
  TimePicker,
  message,
  Tooltip,
  Radio,
  Segmented
} from 'antd'
import {
  FilterOutlined,
  DownOutlined,
  CaretRightOutlined,
  CalendarOutlined,
  DeleteOutlined,
  EditOutlined,
  LeftOutlined,
  RightOutlined,
  ClockCircleOutlined
} from '@ant-design/icons'
import moment from 'moment'
import './Calendar.css'
import { Collapse, Empty } from 'antd'
import { Link } from 'react-router-dom'
import { ThemeContext } from '../../App'
import dayjs from 'dayjs'
import { h6 } from 'framer-motion/client'
const { Panel } = Collapse
const { Option } = Select
const { Text, Paragraph } = Typography
const { RangePicker } = DatePicker

const Calendar = () => {
  const { theme } = useContext(ThemeContext)
  const { auth } = useAuth()
  const [teams, setTeams] = useState([])
  const [selectedTeam, setSelectedTeam] = useState(null)
  const [employees, setEmployees] = useState([])
  const [currentDate, setCurrentDate] = useState(new Date())
  const [calendarView, setCalendarView] = useState('week')
  const [tasks, setTasks] = useState([])
  const [project, setProject] = useState([])
  const [loading, setLoading] = useState(false)
  const [selectedStatus1, setSelectedStatus1] = useState(null)
  const [taskPresenceFilter, setTaskPresenceFilter] = useState(null)
  const [modalVisible, setModalVisible] = useState(false)

  const [selectedEmployee, setSelectedEmployee] = useState(null)
  const [modalKey, setModalKey] = useState(0) // Add this to your component state
  const [isRotating, setIsRotating] = useState(false)

  const dates = useMemo(() => generateDates(), [currentDate, calendarView])

  // --------------Project Adding Modal ----------//
  const [form] = Form.useForm()
  const [selectedStatus, setSelectedStatus] = useState('Assigned') // Default status

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isModalOpen2, setIsModalOpen2] = useState(false)

  const [charCount, setCharCount] = useState(0)
  const [pendingcharCount, setpendingCharCount] = useState(0)
  const [charCount1, setCharCount1] = useState(0)

  const maxChars = 350

  const [currentEmp, setcurrentEmp] = useState([])
  const [currenteditEmp, setcurrenteditEmp] = useState([])

  const [teamLeaders, setteamLeaders] = useState([])
  const [projectId, setProjectId] = useState()
  const [projectType, setProjectType] = useState('assigning')
  const [projectTypeedit, setProjectTypeedit] = useState('')

  const [clickedDate, setClickedDate] = useState(null)

  async function Employeelist() {
    try {
      const res = await axios.get('/api/employees')

      const filteredData = res.data.filter((item) => item.is_team_lead === 1)
      setteamLeaders(filteredData)
    } catch (err) {
      console.error('Error fetching employees:', err)
      message.error({
        content: 'Failed to load employees. Please try again later.',
        className: `${theme.current !== 'light' ? theme.current : ''}`
      })
    }
  }

  useEffect(() => {
    if (isModalOpen && clickedDate) {
      // Default to 9:30 AM - 7:00 PM on clicked date
      const defaultStart = dayjs(clickedDate).hour(9).minute(30).second(0)
      const defaultEnd = dayjs(clickedDate).hour(19).minute(0).second(0)

      form.setFieldsValue({
        timeRange: [defaultStart, defaultEnd], // For TimePicker display
        startDate: defaultStart.unix(), // Unix timestamp (seconds)
        endDate: defaultEnd.unix() // Unix timestamp (seconds)
      })
    }
  }, [isModalOpen, clickedDate, form])

  const handleInputChange = (e) => {
    const text = e.target.value
    setCharCount(text.length) // Dynamically update the character count
  }
  const handlependingInputChange = (e) => {
    const text = e.target.value
    setpendingCharCount(text.length) // Dynamically update the character count
  }

  const handleInputnotesChange = (e) => {
    const text = e.target.value
    setCharCount1(text.length) // Dynamically update the character count
  }

  const handleInputnotesChange2 = (e) => {
    const text = e.target.value
    setCharCount1(text.length) // Dynamically update the character count
  }
  const handleCancel = () => {
    setIsModalOpen(false)
    setSelectedStatus('')
    setProjectType('assigning')
    form.resetFields() // Reset all fields
    setCharCount(0) // Reset character count when canceling the modal
  }

  const handleModal2 = (employee, date, projectTitle, projectId) => {
    form.resetFields() // Reset form first
    setcurrentEmp(employee)
    setClickedDate(date)
    console.log(projectId, 'projectId')
    console.log(projectTitle, 'projectTitle')
    setProjectId(projectId)
    // Set fresh values after reset
    form.setFieldsValue({
      projectType: 'assigning',
      teamLeader: employee?.emp_id || null,
      projectTitle: projectTitle || null
    })
    setIsModalOpen(true)
  }

  const handleSubmit = async (values) => {
    if (loading) return
    // setLoading(true)

    const {
      startDate,
      endDate,
      title,
      description,
      pending_description,
      teamLeader,
      status,
      reason,
      notes
    } = values

    try {
      let team_id = null

      // For admin, find the team based on selected team leader
      if (auth.role === 'admin') {
        const matchedLeader = teamLeaders.find((item) => item.emp_id === teamLeader)
        team_id = matchedLeader?.team || null
      } else {
        // For non-admins, use currentEmp's team
        team_id = currentEmp?.team || null
      }

      const emp_id = teamLeader || currentEmp?.emp_id
      const is_admin = auth.role === 'admin' ? 1 : 2

      // Optional check to make sure start/end date exists
      if (projectType !== 'leave') {
        if (!startDate || !endDate) {
          throw new Error('Start and end time are required.')
        }
      }
      console.log(projectType)

      if (projectType !== 'leave' && projectType !== 'halfdayleave') {
        if (!title.trim() || !description.trim()) {
          setLoading(false)
          return message.warning('Enter a valid title and description')
        }
      }

      const response = await axios.post('/taskmanager/addproject', {
        title: projectType === 'leave' || projectType === 'halfdayleave' ? 'Leave' : title,
        description,
        emp_id,
        status:
          projectType === 'leave' || projectType === 'halfdayleave'
            ? 'leave'
            : status || 'Assigned',
        projectType: projectType,
        start_date: startDate,
        end_date: endDate,
        team_id:
          projectType === 'leave' || projectType === 'halfdayleave'
            ? selectedTeam !== ''
              ? selectedTeam
              : team_id
            : team_id,
        is_admin,
        pending_description: pending_description || '',
        reason: reason || '',
        notes: notes || '',
        projectId: projectId
      })

      if (response.status === 200) {
        message.success({
          content: `${projectType !== 'leave' && projectType !== 'halfdayleave' ? 'Project assigned successfully' : 'Leave assigned successfully'}!`,
          className: `${theme.current !== 'light' ? theme.current : ''}`
        })
        setIsModalOpen(false)
        form.resetFields()
        setProjectId()
        setCharCount(0)
        setSelectedStatus('Assigned')
        setProjectType('assigning')
        fetchData(selectedTeam, dates, setEmployees, setTasks, setProject, setLoading)
      }
    } catch (error) {
      console.error('Submission Error:', error)
      message.error({
        content: error?.message || 'Failed to assign the project. Please try again.',
        className: `${theme.current !== 'light' ? theme.current : ''}`
      })
    } finally {
      setLoading(false)
    }
  }

  const [form2] = Form.useForm()
  const [data, setData] = useState({ description: '' })

  const handleCancel2 = () => {
    form2.resetFields() // Reset all fields
    setIsModalOpen2(false)
    setCharCount(0) // Reset character count when canceling the modal
    setData('')
  }

  const handleEditTask = (taskData) => {
    form2.resetFields()
    setSelectedStatus(taskData.status)

    const startUnix = dayjs(taskData.start_date).unix()
    const endUnix = dayjs(taskData.end_date).unix()
    setProjectTypeedit(taskData.projectType)

    // 💡 Set clickedDate here if you're using it in onChange
    setClickedDate(taskData.start_date)

    form2.setFieldsValue({
      title: taskData.title,
      description: taskData.description,
      pending_description: taskData.pending_description,
      notes: taskData.notes,
      projectType: taskData.projectType,
      status: taskData.status,
      duration: [dayjs(taskData.start_date), dayjs(taskData.end_date)],
      startDate: startUnix,
      endDate: endUnix,
      teamLeader: taskData?.emp_id || null
    })
    setcurrentEmp(taskData)
    setData(taskData)
    setIsModalOpen2(true)
  }
  const handleSubmit2 = async (values) => {
    if (loading) return

    // setLoading(true)

    const {
      startDate,
      endDate,
      title,
      description,
      pending_description,
      status,
      teamLeader,
      notes
    } = values

    let team_id = null
    let emp_id = null // default fallback
    console.log('emp id 1 ', emp_id)
    // For admin, use selected team leader's info
    if (auth.role === 'admin') {
      const matchedLeader = teamLeaders.find((item) => item.emp_id === teamLeader)
      team_id = matchedLeader?.team || null
      emp_id = matchedLeader?.emp_id || data.emp_id
    } else {
      // For non-admins, fallback to currentEmp
      team_id = currentEmp?.team_id || null
      emp_id = currentEmp?.emp_id || data.emp_id
    }

    const is_admin = auth.role === 'admin' ? 1 : 2
    try {
      const response = await axios.post('/taskmanager/updateproject', {
        id: data.id,
        title,
        description,
        emp_id,
        status: status || 'Assigned',
        projectType: projectTypeedit,
        start_date: startDate,
        end_date: endDate,
        team_id: currentEmp.team_id,
        is_admin,
        pending_description: pending_description || '',
        notes: notes || ''
      })

      if (response.status === 200) {
        message.success({
          content: 'Project updated successfully!',
          className: `${theme.current !== 'light' ? theme.current : ''}`
        })

        setIsModalOpen2(false)
        form2.resetFields()
        setCharCount(0)
        setSelectedStatus('Assigned')
        fetchData(selectedTeam, dates, setEmployees, setTasks, setProject, setLoading)
      }
    } catch (error) {
      console.error('Error updating project:', error)
      message.error({
        content: 'Failed to update the project. Please try again.',
        className: `${theme.current !== 'light' ? theme.current : ''}`
      })
    } finally {
      setLoading(false)
    }
  }

  const [visiblePopoverId, setVisiblePopoverId] = useState(null)

  const handleInputChange2 = (e) => {
    const { value } = e.target
    setCharCount(value.length) // Update character count if applicable
  }

  const handlependingInputChange2 = (e) => {
    const { name, value } = e.target

    setData((prevData) => ({
      ...prevData,
      [name]: value
    }))
    setpendingCharCount(value.length) // Update character count if applicable
  }
  const handleSubmit3 = async (id) => {
    if (loading) return // Prevent duplicate submissions
    console.log('id', id)
    // setLoading(true) // Set loading to true to disable further submissions
    const task = tasks.find((t) => t.id === id)
    const emp_id = task.emp_id // Step 2: Extract emp_id

    try {
      const response = await axios.delete(`/taskmanager/deletetask/${id}`, { emp_id: emp_id })

      if (response.status === 200) {
        message.success({
          content: 'Project Deleted successfully!',
          className: `${theme.current !== 'light' ? theme.current : ''}`
        })
        // fetchData(task.team_id, dates, setEmployees, setTasks, setLoading)
        fetchData(selectedTeam, dates, setEmployees, setTasks, setProject, setLoading)
      }
    } catch (error) {
      console.error('Error:', error)
      message.error({
        content: 'Failed to delete the project. Please try again.',
        className: `${theme.current !== 'light' ? theme.current : ''}`
      })
    } finally {
      setLoading(false) // Re-enable submission
    }
  }
  // --------------------//

  useEffect(() => {
    const fetchTeams = async () => {
      try {
        const response = await axios.get('/taskmanager/teamlist')
        const updatedTeams = response.data.data.filter(
          (team) => team.name.toLowerCase() !== 'manager'
        )
        setTeams(updatedTeams)
      } catch (error) {
        console.error('Error fetching teams:', error)
      }
    }
    Employeelist()
    fetchTeams()
  }, [])

  const fetchData = async (selectedTeam, dates, setEmployees, setTasks, setProject, setLoading) => {
    console.log(selectedTeam)
    if (!selectedTeam) return
    setLoading(false)

    try {
      const startDate = new Date(dates[0])
      const endDate = new Date(dates[dates.length - 1])
      startDate.setHours(0, 0, 0, 0)
      endDate.setHours(23, 59, 59, 999)

      const [employeesRes, tasksRes, projectRes] = await Promise.all([
        axios.get('/users'),
        axios.get('/taskmanager/gettasklist', {
          params: {
            start: startDate.toISOString(),
            end: endDate.toISOString(),
            selectedTeam: selectedTeam
          }
        }),
        axios.get('/taskmanager/getprojectlist', {
          params: {
            start: startDate.toISOString(),
            end: endDate.toISOString(),
            selectedTeam: selectedTeam
          }
        })
      ])
      console.log(projectRes, 'qwsedrf')
      const filteredEmployees = employeesRes.data.filter((emp) => emp.team == selectedTeam)
      const filteredTasks = tasksRes.data.data.filter((task) => task.team_id == selectedTeam)
      const filteredProject = projectRes.data.data.map((project) => project)
      setEmployees(filteredEmployees)
      setTasks(filteredTasks)
      setProject(filteredProject)
    } catch (error) {
      console.error('Error fetching data:', error)
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    fetchData(
      selectedTeam || (auth.is_team_lead == 1 && auth.team),
      dates,
      setEmployees,
      setTasks,
      setProject,
      setLoading
    )
    console.log(auth.team)
  }, [selectedTeam, dates])

  useEffect(() => {
    if (auth.is_team_lead == 1) {
      fetchData(auth.team, dates, setEmployees, setTasks, setLoading)
    }
  }, [])
  const handleRefresh = () => {
    setIsRotating(true)
    setTimeout(() => setIsRotating(false), 1000)

    fetchData(selectedTeam || auth.team, dates, setEmployees, setTasks, setProject, setLoading)
  }

  function generateDates() {
    const dates = []
    const start = new Date(currentDate)

    if (calendarView === 'week') {
      start.setDate(start.getDate() - start.getDay())
      for (let i = 0; i < 7; i++) {
        const date = new Date(start)
        date.setDate(start.getDate() + i)
        dates.push(new Date(date))
      }
    } else {
      const year = start.getFullYear()
      const month = start.getMonth()
      const daysInMonth = new Date(year, month + 1, 0).getDate()
      for (let i = 1; i <= daysInMonth; i++) {
        dates.push(new Date(year, month, i))
      }
    }

    return dates
  }

  const checkAvailabilityAll = (employeeId, date) => {
    const currentDate = new Date(date)
    currentDate.setHours(0, 0, 0, 0)

    // --- Check Tasks ---
    const hasTask = tasks
      .filter((t) => !t.project_id)
      .some((task) => {
        if (!task.emp_id) return false
        if (task.emp_id.toString() !== employeeId.toString()) return false

        const startDate = new Date(task.start_date)
        const endDate = new Date(task.end_date)
        startDate.setHours(0, 0, 0, 0)
        endDate.setHours(0, 0, 0, 0)

        return currentDate >= startDate && currentDate <= endDate
      })

    // --- Check Projects ---
    const hasProject = project.some((project) => {
      if (!project.project_members) return false

      const members = project.project_members.split(',').map((m) => m.trim().toString())

      if (!members.includes(employeeId.toString())) return false

      const startDate = new Date(project.start_date)
      const endDate = new Date(project.end_date)
      startDate.setHours(0, 0, 0, 0)
      endDate.setHours(0, 0, 0, 0)

      return currentDate >= startDate && currentDate <= endDate
    })

    // return false if any is active
    return !(hasTask || hasProject)
  }

  const getTasksForDay = (employeeId, date) => {
    if (!employeeId || !date) return []

    try {
      const dayStart = new Date(date)
      dayStart.setHours(0, 0, 0, 0)
      const dayEnd = new Date(date)
      dayEnd.setHours(23, 59, 59, 999)

      return tasks.filter((task) => {
        // Skip if task is invalid or missing emp_id
        if (!task || !task.emp_id) return false

        // ❌ Skip leave tasks
        if (task.projectType === 'leave' || task.projectType === 'halfdayleave') return false

        const taskEmpId = task.emp_id?.toString() || ''
        const searchEmpId = employeeId?.toString() || ''
        if (taskEmpId !== searchEmpId) return false

        if (!task.start_date || !task.end_date) return false

        const taskStart = new Date(task.start_date)
        const taskEnd = new Date(task.end_date)

        return taskStart <= dayEnd && taskEnd >= dayStart
      })
    } catch (error) {
      console.error('Error in getTasksForDay:', error)
      return []
    }
  }

  function getProjectsForDay(employeeId, date, tasks = []) {
    if (!employeeId || !date || !Array.isArray(tasks)) return []

    const targetDate = new Date(date)
    const dayStart = new Date(targetDate.setHours(0, 0, 0, 0))
    const dayEnd = new Date(targetDate.setHours(23, 59, 59, 999))

    return tasks.filter((task) => {
      if (!task || !task.project_members || !task.start_date || !task.end_date) return false

      const members = task.project_members
        .split(',')
        .map((m) => m.trim())
        .filter(Boolean)

      if (!members.includes(employeeId)) return false

      const start = new Date(task.start_date)
      const end = new Date(task.end_date)

      return start <= dayEnd && end >= dayStart
    })
  }

  const checkIsLeave = (employeeId, date) => {
    const checkDate = new Date(date)
    checkDate.setHours(0, 0, 0, 0)

    return tasks.find((task) => {
      if (
        (task.projectType !== 'leave' && task.projectType !== 'halfdayleave') ||
        task.emp_id?.toString() !== employeeId?.toString()
      )
        return false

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
  }

  const formatDateTooltip = (date) => {
    const d = new Date(date)
    return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1)
      .toString()
      .padStart(2, '0')}/${d.getFullYear()}`
  }

  const changeDate = (direction) => {
    const newDate = new Date(currentDate)
    if (calendarView === 'week') {
      newDate.setDate(newDate.getDate() + (direction === 'next' ? 7 : -7))
    } else {
      newDate.setMonth(newDate.getMonth() + (direction === 'next' ? 1 : -1))
    }
    setCurrentDate(newDate)
  }

  const getBadgeColor = (status) => {
    switch (status) {
      case 'assigned':
        return '#1890ff'
      case 'ongoing':
        return '#faad14'
      case 'onhold':
        return '#8c8c8c'
      case 'completed':
        return '#52c41a'
      case 'pending':
        return '#ff4d4f'
      case 'cancelled':
        return '#f5222d'
      default:
        return '#ccc'
    }
  }

  const handleModal = (employee) => {
    setSelectedEmployee(employee)
    setModalVisible(true)
  }

  useEffect(() => {
    if (modalVisible && selectedEmployee) {
      setSelectedStatus1(null)
      setTaskPresenceFilter(null)
    }
  }, [selectedEmployee, modalVisible])

  const calendarStyle = {
    backgroundColor:
      theme.current === 'light' ? '#fff' : theme.current === 'dark' ? '#1a1a1a' : '#f0f7f0',
    padding: '20px',
    borderRadius: '12px',
    boxShadow:
      theme.current === 'light'
        ? '0 0 8px rgba(0, 0, 0, 0.05)'
        : theme.current === 'dark'
          ? '0 0 8px rgba(0, 0, 0, 0.3)'
          : '0 0 8px rgba(100, 150, 100, 0.1)'
  }
  const headerStyle = {
    backgroundColor: theme.current === 'dark' ? '#a274ff' : '#08347C',
    color: 'white'
  }
  const formatMonthYear = (date) =>
    date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  // console.log(employees, 'swdefghnm')
  return (
    <div className={`container mt-4 `}>
      <div className="calendar-container" style={calendarStyle}>
        <div className="controls">
          <h3 style={{ color: '#0D47A1' }}>Project Calender</h3>
          {auth.role === 'admin' && (
            <div className="view-select">
              <select
                className="select"
                value={selectedTeam}
                onChange={(e) => setSelectedTeam(e.target.value)}
                disabled={loading}
              >
                <option value="">Select Team</option>
                {teams.map((team) => (
                  <option key={team.id} value={team.id}>
                    {team.name}
                  </option>
                ))}
              </select>
            </div>
          )}{' '}
          <div className="d-flex align-items-center view">
            <Link
              className="me-2"
              style={{ textDecoration: 'none', color: 'white' }}
              onClick={handleRefresh}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 40 40"
                // style={{transform: 'scaleX(-1)'}}
                className={isRotating ? 'rotate-svg' : ''}
                width="20"
                height="20"
              >
                <path
                  fill="#8bb7f0"
                  d="M4.207,35.5l2.573-2.574l-0.328-0.353C3.259,29.143,1.5,24.677,1.5,20C1.5,9.799,9.799,1.5,20,1.5 c0.776,0,1.598,0.062,2.5,0.19v4.032C21.661,5.575,20.823,5.5,20,5.5C12.005,5.5,5.5,12.005,5.5,20 c0,3.578,1.337,7.023,3.765,9.701l0.353,0.389l2.883-2.883V35.5H4.207z"
                />
                <path
                  fill="#4e7ab5"
                  d="M20,2c0.627,0,1.287,0.042,2,0.129v3.009C21.33,5.046,20.661,5,20,5C11.729,5,5,11.729,5,20 c0,3.702,1.383,7.267,3.894,10.037l0.705,0.778l0.743-0.743L12,28.414V35H5.414l1.379-1.379l0.682-0.682l-0.657-0.706 C3.711,28.895,2,24.551,2,20C2,10.075,10.075,2,20,2 M20,1C9.507,1,1,9.507,1,20c0,4.994,1.934,9.527,5.086,12.914L3,36h10V26 l-3.365,3.365C7.387,26.885,6,23.612,6,20c0-7.732,6.268-14,14-14c1.031,0,2.033,0.119,3,0.33V1.259C22.02,1.104,21.023,1,20,1 L20,1z"
                />
                <g>
                  <path
                    fill="#8bb7f0"
                    d="M20,38.5c-0.776,0-1.598-0.062-2.5-0.19v-4.032c0.839,0.147,1.677,0.222,2.5,0.222 c7.995,0,14.5-6.505,14.5-14.5c0-3.583-1.336-7.03-3.761-9.706l-0.353-0.389L27.5,12.793V4.5h8.293l-2.581,2.582l0.328,0.354 C36.738,10.872,38.5,15.334,38.5,20C38.5,30.201,30.201,38.5,20,38.5z"
                  />
                  <path
                    fill="#4e7ab5"
                    d="M34.586,5l-1.387,1.387l-0.682,0.682l0.657,0.706C36.286,11.119,38,15.461,38,20 c0,9.925-8.075,18-18,18c-0.627,0-1.287-0.042-2-0.129v-3.009C18.67,34.954,19.339,35,20,35c8.271,0,15-6.729,15-15 c0-3.708-1.381-7.274-3.89-10.041l-0.705-0.778l-0.743,0.743L28,11.586V5H34.586 M37,4H27v10l3.369-3.369 C32.618,13.111,34,16.388,34,20c0,7.732-6.268,14-14,14c-1.031,0-2.033-0.119-3-0.33v5.071C17.98,38.896,18.977,39,20,39 c10.493,0,19-8.507,19-19c0-4.993-1.942-9.519-5.094-12.906L37,4L37,4z"
                  />
                </g>
              </svg>
            </Link>
            <div className="view-control btn-group ms-2" style={{ gap: '20px' }}>
              <Spin spinning={loading}>
                <Segmented
                  className="calendar-toggle"
                  options={[
                    { label: 'Week View', value: 'week' },
                    { label: 'Month View', value: 'month' }
                  ]}
                  value={calendarView}
                  onChange={(val) => setCalendarView(val)}
                  style={{ maxWidth: 240, color: theme.current === 'dark' ? 'white' : '#08347C' }}
                />
              </Spin>
              <div className="d-flex align-items-center gap-1 view-change">
                <button
                  className="btn btn-sm date-nav-btn"
                  onClick={() => changeDate('prev')}
                  disabled={loading}
                  aria-label="Previous date"
                  style={{ padding: '5px 10px' }}
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="12"
                    height="12"
                    fill="currentColor"
                    viewBox="0 0 16 16"
                  >
                    <path d="M11.354 1.646a.5.5 0 0 1 0 .708L5.707 8l5.647 5.646a.5.5 0 0 1-.708.708l-6-6a.5.5 0 0 1 0-.708l6-6a.5.5 0 0 1 .708 0z" />
                  </svg>
                </button>

                <span
                  className="btn btn-sm fw-bold"
                  style={{ color: theme.current === 'dark' ? 'white' : 'black' }}
                >
                  {formatMonthYear(currentDate)}
                </span>

                <button
                  className="btn btn-sm date-nav-btn"
                  onClick={() => changeDate('next')}
                  disabled={loading}
                  aria-label="Next date"
                  style={{
                    padding: '5px 10px',
                    backgroundColor: 'var(--bs-primary)', // or your specific primary color
                    color: 'white',
                    border: 'none'
                  }}
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="12"
                    height="12"
                    fill="currentColor"
                    viewBox="0 0 16 16"
                  >
                    <path d="M4.646 1.646a.5.5 0 0 1 .708 0l6 6a.5.5 0 0 1 0 .708l-6 6a.5.5 0 0 1-.708-.708L10.293 8 4.646 2.354a.5.5 0 0 1 0-.708z" />
                  </svg>
                </button>
              </div>
              <button
                className="btn btn-sm date-today-btn btn-primary today"
                onClick={() => setCurrentDate(new Date())}
                disabled={loading}
                style={{
                  padding: '5px 10px',
                  backgroundColor: 'transparent',
                  borderRadius: '5px',
                  // color: '#08347C',
                  border: '0.1mm solid #08347C ',
                  color: theme.current === 'dark' ? 'white' : '#08347C'
                }}
              >
                Today
              </button>{' '}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="loading">Loading...</div>
        ) : (
          <div
            className=""
            style={{ display: 'flex', flexDirection: 'column', height: '64vh', overflowX: 'auto' }}
          >
            <div
              className="header-row"
              style={{
                ...headerStyle,
                position: 'sticky',
                top: 0,
                zIndex: 100,
                // backgroundColor: 'white',
                flexShrink: 0,
                display: 'flex'
              }}
            >
              <div
                className="employee-header"
                style={{
                  ...headerStyle,
                  padding: calendarView === 'month' ? '10px' : '12px'
                }}
              >
                Employee's List
              </div>
              {dates.map((date, index) => {
                const isSunday = date.getDay() === 0 // 0 is Sunday
                const isToday = date.toDateString() === new Date().toDateString()
                return (
                  <div
                    key={index}
                    className="date-header"
                    style={{
                      ...headerStyle,
                      width: calendarView === 'month' ? '35px' : '100px',
                      minWidth: calendarView === 'month' ? '35px' : '104px',
                      backgroundColor: isToday
                        ? theme.current === 'dark'
                          ? '#FFB74D'
                          : '#02853f'
                        : isSunday
                          ? theme.current === 'dark'
                            ? '#8e6aff'
                            : '#4276ca'
                          : headerStyle.backgroundColor,
                      borderRadius: '6px',
                      transition: 'background-color 0.3s ease'
                    }}
                  >
                    <div
                      className="weekday"
                      style={{ fontSize: calendarView === 'month' ? '10px' : '12px' }}
                    >
                      {date.toLocaleDateString('en-US', { weekday: 'short' })}
                    </div>
                    <div
                      className="day"
                      style={{
                        fontSize: calendarView === 'month' ? '12px' : '14px',
                        fontWeight: 'lighter'
                      }}
                    >
                      {date.toLocaleDateString('en-US', { day: 'numeric' })}
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="" style={{ flex: 1 }}>
              {employees.length > 0 ? (
                employees.map((employee) => (
                  <div
                    key={employee.id}
                    className="employee-row"
                    style={{ display: 'flex', minWidth: 'fit-content' }}
                  >
                    {/* Employee Name */}
                    <div
                      className={`employee-name text-truncate btn ${employee.is_team_lead === 1 ? 'tl' : ''}`}
                      onClick={() => handleModal(employee)}
                      style={{ flexShrink: 0, width: '150px' }} // Adjust width as needed
                    >
                      {employee.name}
                    </div>
                    {dates.map((date, index) => {
                      const isSunday = date.getDay() === 0
                      const isAvailable = checkAvailabilityAll(employee.emp_id, date)
                      const dayTasks = getTasksForDay(employee.emp_id, date)
                      const dayProjects = getProjectsForDay(employee.emp_id, date, project)
                      // console.log(dayProjects, 'vc')
                      const leaveTask = checkIsLeave(employee.emp_id, date)
                      const cellClass = isSunday
                        ? 'no-task-cell'
                        : leaveTask?.projectType === 'leave'
                          ? 'leave-cell' // full-day leave
                          : leaveTask?.projectType === 'halfdayleave'
                            ? 'half-leave-cell' // half-day leave
                            : isAvailable
                              ? 'busy-cell'
                              : dayTasks.length > 0 || dayProjects.length > 0
                                ? 'available-cell'
                                : ''

                      return isSunday ? (
                        <div
                          className={`availability-cell sunday-cell`}
                          style={{
                            flexShrink: 0,
                            width: calendarView === 'month' ? '15px' : '100px',
                            minWidth: calendarView === 'month' ? '15px' : '100px'
                          }}
                        >
                          -
                        </div>
                      ) : (
                        <Popover
                          overlayStyle={{ minWidth: 250, maxWidth: 400 }}
                          content={
                            <div>
                              <strong>{formatDateTooltip(date)}</strong>
                              {leaveTask && (
                                <div style={{ marginTop: 8 }}>
                                  <Badge status="default" text="On Leave" className="me-2" />
                                  <Tooltip title="Delete">
                                    <DeleteOutlined
                                      style={{ color: '#ff4d4f', cursor: 'pointer' }}
                                      onClick={() => handleSubmit3(leaveTask.id)}
                                    />
                                  </Tooltip>
                                  {leaveTask.description && (
                                    <div className="">
                                      <span style={{ marginBottom: 4, fontWeight: 500 }}>
                                        Reason :
                                      </span>
                                      <span style={{ marginLeft: 3 }}>{leaveTask.description}</span>
                                    </div>
                                  )}
                                </div>
                              )}
                              {/* Projects */}
                              <div
                                className=""
                                style={{
                                  overflow: 'auto',
                                  maxHeight: '13rem',
                                  paddingRight: '5px'
                                }}
                              >
                                {dayProjects.length > 0 && (
                                  <div style={{ marginTop: 8 }}>
                                    <div
                                      style={{
                                        position: 'sticky',
                                        top: 0,
                                        backgroundColor:
                                          theme.current === 'dark' ? '#1e1e1e' : '#ffffff',
                                        padding: '4px 0',
                                        zIndex: 5
                                      }}
                                    >
                                      <strong style={{ fontSize: '13px' }}>Projects:</strong>
                                    </div>
                                    {dayProjects.map((p, i) => (
                                      <div
                                        key={p.id}
                                        style={{
                                          marginBottom: 16,
                                          padding: 12,
                                          border: '1px solid #f0f0f0',
                                          borderRadius: 8
                                        }}
                                      >
                                        <Space direction="vertical" style={{ width: '100%' }}>
                                          <Space
                                            direction="horizontal"
                                            style={{
                                              justifyContent: 'space-between',
                                              width: '100%'
                                            }}
                                          >
                                            <Text strong>
                                              {i + 1}. {p.title}
                                            </Text>
                                            |
                                            <Text style={{ fontSize: '11px' }}>
                                              {p.start_date
                                                ? new Date(p.start_date).toLocaleDateString(
                                                    'en-GB',
                                                    {
                                                      day: '2-digit',
                                                      month: 'short',
                                                      year: 'numeric'
                                                    }
                                                  )
                                                : ''}
                                              {p.end_date
                                                ? ' - ' +
                                                  new Date(p.end_date).toLocaleDateString('en-GB', {
                                                    day: '2-digit',
                                                    month: 'short',
                                                    year: 'numeric'
                                                  })
                                                : ''}
                                            </Text>
                                            |
                                            <Badge
                                              count={p.status}
                                              style={{ backgroundColor: getBadgeColor(p.status) }}
                                            />
                                          </Space>

                                          <Paragraph type="secondary" style={{ marginBottom: 0 }}>
                                            {p.description}
                                          </Paragraph>

                                          {p.status === 'pending' && p.pending_description && (
                                            <div
                                              style={{
                                                padding: '10px 15px',
                                                backgroundColor: '#fff5f5',
                                                borderLeft: '4px solid #ff4d4f',
                                                borderRadius: '4px',
                                                marginBottom: '1rem'
                                              }}
                                            >
                                              <strong style={{ color: '#ff4d4f' }}>
                                                Pending Reason:
                                              </strong>
                                              <p style={{ margin: 0 }}>{p.pending_description}</p>
                                            </div>
                                          )}

                                          {p.status === 'onhold' && p.hold_description && (
                                            <div
                                              style={{
                                                padding: '10px 15px',
                                                backgroundColor: '#fffbea',
                                                borderLeft: '4px solid #faad14',
                                                borderRadius: '4px',
                                                marginBottom: '1rem'
                                              }}
                                            >
                                              <strong style={{ color: '#faad14' }}>
                                                Hold Reason:
                                              </strong>
                                              <p style={{ margin: 0 }}>{p.hold_description}</p>
                                            </div>
                                          )}

                                          {dayTasks.length > 0 && (
                                            <div>
                                              {dayTasks.filter((t) => t.project_id === p.id)
                                                .length > 0 && (
                                                <p
                                                  style={{
                                                    margin: '0px',
                                                    padding: '2px',
                                                    fontSize: '14px',
                                                    fontWeight: '600'
                                                  }}
                                                >
                                                  Today Task
                                                  {dayTasks.filter((t) => t.project_id === p.id)
                                                    .length > 1
                                                    ? 's'
                                                    : ''}
                                                  :
                                                </p>
                                              )}
                                              {dayTasks
                                                .filter((t) => t.project_id === p.id)
                                                .map((t, i) => (
                                                  <div
                                                    key={t.id}
                                                    style={{
                                                      marginBottom: 5,
                                                      padding: 12,
                                                      border: '1px solid #f0f0f0',
                                                      borderRadius: 8
                                                    }}
                                                  >
                                                    <Space
                                                      direction="vertical"
                                                      style={{ width: '100%' }}
                                                    >
                                                      <Space
                                                        direction="horizontal"
                                                        style={{
                                                          justifyContent: 'space-between',
                                                          width: '100%',
                                                          marginBottom: '0px'
                                                        }}
                                                      >
                                                        <Text strong>
                                                          {i + 1}. {t.title}
                                                        </Text>
                                                        |
                                                        <Text style={{ fontSize: '11px' }}>
                                                          {t.start_date
                                                            ? new Date(
                                                                t.start_date
                                                              ).toLocaleTimeString('en-US', {
                                                                hour: '2-digit',
                                                                minute: '2-digit'
                                                              })
                                                            : ''}
                                                          {t.end_date
                                                            ? ' - ' +
                                                              new Date(
                                                                t.end_date
                                                              ).toLocaleTimeString('en-US', {
                                                                hour: '2-digit',
                                                                minute: '2-digit'
                                                              })
                                                            : ''}
                                                        </Text>
                                                        |
                                                        <Badge
                                                          count={t.status}
                                                          style={{
                                                            backgroundColor: getBadgeColor(t.status)
                                                          }}
                                                        />
                                                        |
                                                        <Space>
                                                          {' '}
                                                          {employee.is_team_lead == '1' &&
                                                          auth.role === 'admin' &&
                                                          t.is_admin === 'admin' ? (
                                                            <>
                                                              <Tooltip title="Edit">
                                                                <EditOutlined
                                                                  style={{
                                                                    color: '#1890ff',
                                                                    cursor: 'pointer'
                                                                  }}
                                                                  onClick={() => {
                                                                    handleEditTask(t)
                                                                    setVisiblePopoverId(null)
                                                                  }}
                                                                />
                                                              </Tooltip>
                                                              <Tooltip title="Delete">
                                                                <DeleteOutlined
                                                                  style={{
                                                                    color: '#ff4d4f',
                                                                    cursor: 'pointer'
                                                                  }}
                                                                  onClick={() =>
                                                                    handleSubmit3(t.id)
                                                                  }
                                                                />
                                                              </Tooltip>
                                                            </>
                                                          ) : auth.is_team_lead === 1 &&
                                                            t.is_admin === 'user' ? (
                                                            <>
                                                              <Tooltip title="Edit">
                                                                <EditOutlined
                                                                  style={{
                                                                    color: '#1890ff',
                                                                    cursor: 'pointer'
                                                                  }}
                                                                  onClick={() => {
                                                                    handleEditTask(t)
                                                                    setVisiblePopoverId(null)
                                                                  }}
                                                                />
                                                              </Tooltip>
                                                              <Tooltip title="Delete">
                                                                <DeleteOutlined
                                                                  style={{
                                                                    color: '#ff4d4f',
                                                                    cursor: 'pointer'
                                                                  }}
                                                                  onClick={() =>
                                                                    handleSubmit3(t.id)
                                                                  }
                                                                />
                                                              </Tooltip>
                                                            </>
                                                          ) : (
                                                            ''
                                                          )}
                                                        </Space>
                                                      </Space>

                                                      <Paragraph
                                                        type="secondary"
                                                        style={{ marginBottom: 0 }}
                                                      >
                                                        {t.description}
                                                      </Paragraph>
                                                      <Paragraph
                                                        type="secondary"
                                                        style={{ marginBottom: 0 }}
                                                      >
                                                        {t.status === 'pending' &&
                                                          t.pending_description && (
                                                            <div
                                                              style={{
                                                                padding: '10px 15px',
                                                                backgroundColor: '#fff5f5',
                                                                borderLeft: '4px solid #ff4d4f',
                                                                borderRadius: '4px',
                                                                marginBottom: '1rem'
                                                              }}
                                                            >
                                                              <strong style={{ color: '#ff4d4f' }}>
                                                                Pending Reason:
                                                              </strong>
                                                              <p style={{ margin: 0 }}>
                                                                {t.pending_description}
                                                              </p>
                                                            </div>
                                                          )}
                                                        {t.status === 'onhold' && t.notes && (
                                                          <div
                                                            style={{
                                                              padding: '10px 15px',
                                                              backgroundColor:
                                                                theme.current === 'light'
                                                                  ? '#f5f5f5'
                                                                  : theme.current === 'dark'
                                                                    ? '#333333'
                                                                    : '#e6f4ea',
                                                              borderLeft:
                                                                theme.current === 'light'
                                                                  ? '4px solid #000000'
                                                                  : theme.current === 'dark'
                                                                    ? '4px solid #ffffff'
                                                                    : '4px solid #0f5132',
                                                              borderRadius: '4px',
                                                              marginBottom: '1rem'
                                                            }}
                                                          >
                                                            <strong
                                                              style={{
                                                                color:
                                                                  theme.current === 'light'
                                                                    ? '#000000'
                                                                    : theme.current === 'dark'
                                                                      ? '#ffffff'
                                                                      : '#0f5132'
                                                              }}
                                                            >
                                                              Notes:
                                                            </strong>
                                                            <p
                                                              style={{
                                                                margin: 0,
                                                                color:
                                                                  theme.current === 'light'
                                                                    ? '#000000'
                                                                    : theme.current === 'dark'
                                                                      ? '#ffffff'
                                                                      : '#0f5132'
                                                              }}
                                                            >
                                                              {t.notes}
                                                            </p>
                                                          </div>
                                                        )}
                                                      </Paragraph>
                                                    </Space>
                                                  </div>
                                                ))}
                                            </div>
                                          )}

                                          <Button
                                            type="link"
                                            style={{
                                              border: 'none',
                                              backgroundColor: 'transparent',
                                              color: '#4285F4',
                                              padding: '0px ',
                                              boxShadow: 'none'
                                            }}
                                            className="unstyled-btn"
                                            onClick={() => {
                                              if (
                                                (employee.is_team_lead == '1' &&
                                                  auth.role === 'admin') ||
                                                auth.is_team_lead === 1
                                              ) {
                                                handleModal2(employee, date, p.title, p.id)
                                                setVisiblePopoverId(null)
                                              }
                                            }}
                                          >
                                            Add task
                                          </Button>

                                          {/* Project Members */}
                                          {/* <Paragraph style={{ fontSize: '12px', marginBottom: 0 }}>
                                            <strong>Members:</strong> {p.project_members || 'N/A'}
                                          </Paragraph>
                                          <Paragraph style={{ fontSize: '12px', marginBottom: 0 }}>
                                            <strong>Employees:</strong> {p.employee_names || 'N/A'}
                                          </Paragraph>  */}
                                        </Space>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>

                              {/* Tasks */}
                              <div
                                className=""
                                style={{
                                  overflow: 'auto',
                                  maxHeight: '15rem',
                                  paddingRight: '5px'
                                }}
                              >
                                {dayTasks.filter((t) => !t.project_id).length > 0 && (
                                  <div style={{ marginTop: 8 }}>
                                    <div
                                      style={{
                                        position: 'sticky',
                                        top: 0,
                                        backgroundColor:
                                          theme.current === 'dark' ? '#1e1e1e' : '#ffffff',
                                        padding: '4px 0',
                                        zIndex: 5
                                      }}
                                    >
                                      <strong style={{ fontSize: '13px' }}>Tasks:</strong>
                                    </div>
                                    {dayTasks
                                      .filter((t) => !t.project_id)
                                      .map((t, i) => (
                                        <div
                                          key={t.id}
                                          style={{
                                            marginBottom: 16,
                                            padding: 12,
                                            border: '1px solid #f0f0f0',
                                            borderRadius: 8
                                          }}
                                        >
                                          <Space direction="vertical" style={{ width: '100%' }}>
                                            <Space
                                              direction="horizontal"
                                              style={{
                                                justifyContent: 'space-between',
                                                width: '100%'
                                              }}
                                            >
                                              <Text strong>
                                                {i + 1}. {t.title}
                                              </Text>
                                              |
                                              <Text style={{ fontSize: '11px' }}>
                                                {t.start_date
                                                  ? new Date(t.start_date).toLocaleTimeString(
                                                      'en-US',
                                                      {
                                                        hour: '2-digit',
                                                        minute: '2-digit'
                                                      }
                                                    )
                                                  : ''}
                                                {t.end_date
                                                  ? ' - ' +
                                                    new Date(t.end_date).toLocaleTimeString(
                                                      'en-US',
                                                      {
                                                        hour: '2-digit',
                                                        minute: '2-digit'
                                                      }
                                                    )
                                                  : ''}
                                              </Text>
                                              |
                                              <Badge
                                                count={t.status}
                                                style={{ backgroundColor: getBadgeColor(t.status) }}
                                              />
                                              |
                                              <Space>
                                                {' '}
                                                {employee.is_team_lead == '1' &&
                                                auth.role === 'admin' &&
                                                t.is_admin === 'admin' ? (
                                                  <>
                                                    <Tooltip title="Edit">
                                                      <EditOutlined
                                                        style={{
                                                          color: '#1890ff',
                                                          cursor: 'pointer'
                                                        }}
                                                        onClick={() => {
                                                          handleEditTask(t)
                                                          setVisiblePopoverId(null)
                                                        }}
                                                      />
                                                    </Tooltip>
                                                    <Tooltip title="Delete">
                                                      <DeleteOutlined
                                                        style={{
                                                          color: '#ff4d4f',
                                                          cursor: 'pointer'
                                                        }}
                                                        onClick={() => handleSubmit3(t.id)}
                                                      />
                                                    </Tooltip>
                                                  </>
                                                ) : auth.is_team_lead === 1 &&
                                                  t.is_admin === 'user' ? (
                                                  <>
                                                    <Tooltip title="Edit">
                                                      <EditOutlined
                                                        style={{
                                                          color: '#1890ff',
                                                          cursor: 'pointer'
                                                        }}
                                                        onClick={() => {
                                                          handleEditTask(t)
                                                          setVisiblePopoverId(null)
                                                        }}
                                                      />
                                                    </Tooltip>
                                                    <Tooltip title="Delete">
                                                      <DeleteOutlined
                                                        style={{
                                                          color: '#ff4d4f',
                                                          cursor: 'pointer'
                                                        }}
                                                        onClick={() => handleSubmit3(t.id)}
                                                      />
                                                    </Tooltip>
                                                  </>
                                                ) : (
                                                  ''
                                                )}
                                              </Space>
                                            </Space>

                                            <Paragraph type="secondary" style={{ marginBottom: 0 }}>
                                              {t.description}
                                            </Paragraph>
                                            <Paragraph type="secondary" style={{ marginBottom: 0 }}>
                                              {t.status === 'pending' && t.pending_description && (
                                                <div
                                                  style={{
                                                    padding: '10px 15px',
                                                    backgroundColor: '#fff5f5',
                                                    borderLeft: '4px solid #ff4d4f',
                                                    borderRadius: '4px',
                                                    marginBottom: '1rem'
                                                  }}
                                                >
                                                  <strong style={{ color: '#ff4d4f' }}>
                                                    Pending Reason:
                                                  </strong>
                                                  <p style={{ margin: 0 }}>
                                                    {t.pending_description}
                                                  </p>
                                                </div>
                                              )}
                                              {t.status === 'onhold' && t.notes && (
                                                <div
                                                  style={{
                                                    padding: '10px 15px',
                                                    backgroundColor:
                                                      theme.current === 'light'
                                                        ? '#f5f5f5'
                                                        : theme.current === 'dark'
                                                          ? '#333333'
                                                          : '#e6f4ea',
                                                    borderLeft:
                                                      theme.current === 'light'
                                                        ? '4px solid #000000'
                                                        : theme.current === 'dark'
                                                          ? '4px solid #ffffff'
                                                          : '4px solid #0f5132',
                                                    borderRadius: '4px',
                                                    marginBottom: '1rem'
                                                  }}
                                                >
                                                  <strong
                                                    style={{
                                                      color:
                                                        theme.current === 'light'
                                                          ? '#000000'
                                                          : theme.current === 'dark'
                                                            ? '#ffffff'
                                                            : '#0f5132'
                                                    }}
                                                  >
                                                    Notes:
                                                  </strong>
                                                  <p
                                                    style={{
                                                      margin: 0,
                                                      color:
                                                        theme.current === 'light'
                                                          ? '#000000'
                                                          : theme.current === 'dark'
                                                            ? '#ffffff'
                                                            : '#0f5132'
                                                    }}
                                                  >
                                                    {t.notes}
                                                  </p>
                                                </div>
                                              )}
                                            </Paragraph>
                                          </Space>
                                        </div>
                                      ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          }
                          open={visiblePopoverId === `${employee.id}_${date.toDateString()}`}
                          onOpenChange={(open) =>
                            setVisiblePopoverId(
                              open ? `${employee.id}_${date.toDateString()}` : null
                            )
                          }
                        >
                          <div
                            className={`availability-cell ${cellClass}`}
                            style={{
                              flexShrink: 0,
                              width: calendarView === 'month' ? '15px' : '100px',
                              minWidth: calendarView === 'month' ? '15px' : '100px'
                            }}
                            onClick={
                              (employee.is_team_lead == '1' && auth.role === 'admin') ||
                              auth.is_team_lead === 1
                                ? () => handleModal2(employee, date)
                                : undefined
                            }
                          >
                            {leaveTask
                              ? leaveTask.projectType === 'halfdayleave'
                                ? 'HL'
                                : 'L'
                              : isAvailable
                                ? '✗'
                                : '✓'}
                          </div>
                        </Popover>
                      )
                    })}
                  </div>
                ))
              ) : (
                <div className="no-data" style={{ padding: '20px' }}>
                  {selectedTeam
                    ? 'No employees found in this team'
                    : 'Select a team to view availability'}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Modal for employee task details */}
        <Modal
          key={selectedEmployee?.emp_id || 'modal'}
          open={modalVisible}
          onCancel={() => {
            setModalVisible(false)
            setSelectedStatus1(null)
            setTaskPresenceFilter(null)
          }}
          footer={null}
          title={
            <div className="p-3" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Avatar style={{ backgroundColor: '#1890ff', verticalAlign: 'middle' }} size="large">
                {selectedEmployee?.name.charAt(0).toUpperCase()}
              </Avatar>
              <div>
                <div style={{ fontWeight: 600, fontSize: 18 }}>
                  {selectedEmployee?.name}'s Task Overview
                </div>
                <div style={{ color: '#8c8c8c', fontSize: 14 }}>
                  Employee ID: {selectedEmployee?.emp_id} |
                  <span style={{ marginLeft: 8, color: '#52c41a' }}>
                    {
                      dates.filter(
                        (date) => getTasksForDay(selectedEmployee?.emp_id, date).length > 0
                      ).length
                    }{' '}
                    days with tasks
                  </span>{' '}
                  |
                  <span style={{ marginLeft: 8, color: 'black', marginRight: 8 }}>
                    {
                      dates.filter(
                        (date) => getTasksForDay(selectedEmployee?.emp_id, date).length === 0
                      ).length
                    }{' '}
                    days without tasks
                  </span>
                  |
                  {(() => {
                    const fullDayLeaves = dates.filter(
                      (date) =>
                        checkIsLeave(selectedEmployee?.emp_id, date)?.projectType === 'leave'
                    )
                    const halfDayLeaves = dates.filter(
                      (date) =>
                        checkIsLeave(selectedEmployee?.emp_id, date)?.projectType === 'halfdayleave'
                    )

                    return (
                      <>
                        {fullDayLeaves.length > 0 && (
                          <>
                            <span style={{ marginLeft: 8, color: '#ff4d4f', marginRight: 8 }}>
                              {fullDayLeaves.length} {fullDayLeaves.length === 1 ? 'Day' : 'Days'}{' '}
                              Leave
                            </span>
                            |
                          </>
                        )}
                        {halfDayLeaves.length > 0 && (
                          <span style={{ marginLeft: 8, color: 'rgba(121, 217, 206, 0.87)' }}>
                            {halfDayLeaves.length}{' '}
                            {halfDayLeaves.length === 1 ? 'Half Day' : 'Half Days'} Leave
                          </span>
                        )}
                      </>
                    )
                  })()}
                </div>
              </div>
            </div>
          }
          width={850}
          styles={{
            body: {
              maxHeight: '70vh',
              overflowY: 'auto',
              padding: '16px 24px'
            }
          }}
        >
          {selectedEmployee && (
            <>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  marginBottom: 20,
                  padding: '12px 16px',
                  background: '#f9f9f9',
                  borderRadius: 8,
                  border: '1px solid #f0f0f0',
                  gap: 16,
                  flexWrap: 'wrap'
                }}
              >
                {/* <div style={{ display: 'flex', alignItems: 'center' }}>
                  <FilterOutlined style={{ color: '#595959', marginRight: 8 }} />
                  <span style={{ fontWeight: 500, marginRight: 8 }}>Filter by Status:</span>
                  <Select
                    allowClear
                    placeholder="All statuses"
                    style={{ width: 200 }}
                    value={selectedStatus1}
                    onChange={(value) => setSelectedStatus1(value)}
                    suffixIcon={<DownOutlined />}
                  >
                    <Option value="assigned">
                      <Tag color="blue">Assigned</Tag>
                    </Option>
                    <Option value="ongoing">
                      <Tag color="orange">Ongoing</Tag>
                    </Option>
                    <Option value="Pending">
                      <Tag color="gold">Pending</Tag>
                    </Option>
                    <Option value="In Progress">
                      <Tag color="geekblue">In Progress</Tag>
                    </Option>
                    <Option value="Completed">
                      <Tag color="green">Completed</Tag>
                    </Option>
                  </Select>
                </div>
*/}
                <div style={{ display: 'flex', alignItems: 'center' }}>
                  <FilterOutlined style={{ color: '#595959', marginRight: 8 }} />
                  <span style={{ fontWeight: 500, marginRight: 8 }}>Task Presence:</span>
                  <Select
                    allowClear
                    placeholder="All days"
                    style={{ width: 180 }}
                    value={taskPresenceFilter}
                    onChange={(value) => setTaskPresenceFilter(value)}
                    suffixIcon={<DownOutlined />}
                  >
                    <Option value="hasTasks">
                      <Tag color="green">Days with tasks</Tag>
                    </Option>
                    <Option value="noTasks">
                      <Tag color="red">Days without tasks</Tag>
                    </Option>
                  </Select>
                </div>
              </div>

              <Collapse
                accordion
                bordered={false}
                expandIcon={({ isActive }) => <CaretRightOutlined rotate={isActive ? 90 : 0} />}
                expandIconPosition="right"
                style={{ background: 'none' }}
              >
                {dates
                  .map((date) => {
                    let dayTasks = getTasksForDay(selectedEmployee.emp_id, date)

                    // Apply status filter early
                    if (selectedStatus1) {
                      dayTasks = dayTasks.filter((task) => task.status === selectedStatus1)
                    }

                    // Apply task presence filter
                    const hasTasks = dayTasks.length > 0
                    if (taskPresenceFilter === 'hasTasks' && !hasTasks) return null
                    if (taskPresenceFilter === 'noTasks' && hasTasks) return null

                    const formattedDate = formatDateTooltip(date)

                    return (
                      <Panel
                        header={
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              fontWeight: 500
                            }}
                          >
                            <CalendarOutlined style={{ marginRight: 8, color: '#1890ff' }} />
                            <span style={{ flex: 1 }}>{formattedDate}</span>
                            <Badge
                              count={dayTasks.length}
                              showZero
                              style={{
                                backgroundColor: dayTasks.length > 0 ? '#1890ff' : '#d9d9d9'
                              }}
                            />
                          </div>
                        }
                        key={date}
                        style={{
                          marginBottom: 12,
                          borderRadius: 8,
                          border: '1px solid #f0f0f0',
                          overflow: 'hidden'
                        }}
                      >
                        {dayTasks.length > 0 ? (
                          <div
                          // style={{ display: 'grid', gap: 12 }}
                          >
                            {dayTasks.map((task) => (
                              <Card
                                key={task.id}
                                size="small"
                                style={{
                                  borderRadius: 6,
                                  boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.03)',
                                  marginBottom: '8px'
                                }}
                                styles={{
                                  body: { padding: '12px 16px' }
                                }}
                              >
                                <div
                                  style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    gap: '0'
                                  }}
                                >
                                  <div>
                                    <b>{task.title}</b>
                                  </div>
                                  <div>
                                    <span style={{ fontSize: '12px', whiteSpace: 'nowrap' }}>
                                      {task.start_date
                                        ? new Date(task.start_date).toLocaleTimeString('en-US', {
                                            hour: '2-digit',
                                            minute: '2-digit'
                                          })
                                        : ''}
                                      {task.end_date
                                        ? ' - ' +
                                          new Date(task.end_date).toLocaleTimeString('en-US', {
                                            hour: '2-digit',
                                            minute: '2-digit'
                                          })
                                        : ''}
                                    </span>
                                  </div>
                                  <Tag color={getBadgeColor(task.status)}>{task.status}</Tag>
                                </div>
                                <div style={{ color: '#595959', marginBottom: 8 }}>
                                  {task.description || 'No description provided'}
                                </div>
                              </Card>
                            ))}
                          </div>
                        ) : (
                          <Empty
                            image={Empty.PRESENTED_IMAGE_SIMPLE}
                            description={
                              <span style={{ color: '#8c8c8c' }}>
                                No tasks found for <strong>{formattedDate}</strong>
                              </span>
                            }
                            style={{ padding: '24px 0' }}
                          />
                        )}
                      </Panel>
                    )
                  })
                  .filter(Boolean)}
              </Collapse>
            </>
          )}
        </Modal>

        {/* Modal for Adding Project */}
        <Modal
          title={
            <div
              style={{
                paddingTop: '15px',
                paddingLeft: '10px',
                fontSize: '18px',
                fontWeight: '600'
              }}
            >
              Assign Task
            </div>
          }
          visible={isModalOpen}
          onCancel={handleCancel}
          footer={null}
          style={{
            top: '20%',
            width: '80%',
            maxWidth: '800px',
            borderRadius: '10px',
            overflow: 'hidden',
            zIndex: 9999,
            padding: '0px'
          }}
          destroyOnClose={true}
          className={`${theme.current !== 'light' ? theme.current : ''}`}
          wrapClassName="custom-modal-wrap"
        >
          <Form
            form={form}
            style={{}}
            initialValues={{
              description: '',
              projectType: 'assigning',
              teamLeader: currentEmp?.emp_id || null
            }} // Set initial values for the form
            onFinish={handleSubmit} // Only use onFinish
            layout="vertical"
          >
            {' '}
            <div style={{ padding: '1px 16px 16px 16px' }}>
              {!projectId &&
                (auth.role === 'admin' ? (
                  <Form.Item name="projectType" label="Task Type">
                    <Radio.Group
                      onChange={(e) => setProjectType(e.target.value)}
                      value={projectType}
                    >
                      {/* <Radio value="notes">Project Notes</Radio> */}
                      <Radio value="assigning">Task Assigning</Radio>
                      <Radio value="halfdayleave">Half-Day Leave</Radio>
                      <Radio value="leave">Leave</Radio>
                    </Radio.Group>
                  </Form.Item>
                ) : (
                  <Form.Item name="projectType" label="Task Type">
                    <Radio.Group
                      onChange={(e) => setProjectType(e.target.value)}
                      value={projectType}
                    >
                      <Radio value="assigning">Task Assigning</Radio>
                      <Radio value="halfdayleave">Half-Day Leave</Radio>
                      <Radio value="leave">Leave</Radio>
                    </Radio.Group>
                  </Form.Item>
                ))}
              {!projectId && projectType === 'assigning' && auth.role === 'admin' && (
                <Form.Item
                  name="teamLeader"
                  label="Team Leaders List"
                  rules={[{ required: true, message: 'Please select a team leader!' }]}
                >
                  <Select
                    showSearch
                    style={{ width: '100%' }}
                    placeholder="Search to Select"
                    className={`${theme.current !== 'light' ? theme.current : ''}`}
                    popupClassName={`${theme.current !== 'light' ? theme.current : ''}`}
                    optionFilterProp="children"
                    filterSort={(optionA, optionB) =>
                      (optionA?.children ?? '')
                        .toLowerCase()
                        .localeCompare((optionB?.children ?? '').toLowerCase())
                    }
                    options={teamLeaders.map((leader) => ({
                      value: leader.emp_id, // Unique ID for the value
                      label: `${leader.team_name} - ${leader.name}`, // Format: Team Name - Name
                      children: `${leader.team_name} - ${leader.name} ` // Additional info for filtering
                    }))}
                  />
                </Form.Item>
              )}
              {projectType !== 'leave' && projectType !== 'halfdayleave' && (
                <>
                  {/* Project Title */}
                  {projectId && <h6>Project Title : {form.getFieldValue('projectTitle')}</h6>}

                  {/* Task Title */}
                  <Form.Item
                    name="title"
                    label="Task Title"
                    rules={[{ required: true, message: 'Please enter the Task title!' }]}
                  >
                    <input
                      type="text"
                      className={`${theme.current !== 'light' ? theme.current : ''} form-control`}
                      placeholder="Enter Task Title"
                      style={{
                        borderRadius: '5px',
                        padding: '10px',
                        fontSize: '16px',
                        border: '1px solid #D9D9D9',
                        backgroundColor: theme.backgroundColor,
                        color: theme.color
                      }}
                    />
                  </Form.Item>

                  {/* Project Description */}
                  <Form.Item
                    name="description"
                    label="Task Description"
                    rules={[{ required: true, message: 'Please add a description!' }]}
                  >
                    <textarea
                      rows={5}
                      className={`${theme.current !== 'light' ? theme.current : ''} form-control`}
                      placeholder="Add Description"
                      maxLength={maxChars}
                      onChange={(e) => {
                        handleInputChange(e) // Update charCount
                        form.setFieldsValue({ description: e.target.value }) // Sync with form state
                      }}
                      value={form.getFieldValue('description')} // Controlled input
                      style={{
                        width: '100%',
                        height: '150px',
                        border: '1px solid #D9D9D9',
                        borderRadius: '5px',
                        padding: '10px',
                        fontSize: '16px',
                        resize: 'none',
                        backgroundColor: theme.backgroundColor,
                        color: theme.color
                      }}
                    />
                    <span
                      style={{
                        position: 'absolute',
                        top: '3%',
                        right: '3%',
                        fontSize: '12px',
                        color: 'black'
                      }}
                    >
                      {charCount}/{maxChars}
                    </span>
                  </Form.Item>

                  {/* Status Buttons */}
                  <Form.Item name="status" label="Task Status">
                    <div style={{ display: 'flex', gap: '10px' }}>
                      {['Assigned', 'Ongoing', 'Onhold', 'Pending', 'Completed'].map((status) => {
                        const buttonColors = {
                          Assigned: '#1890ff',
                          Ongoing: '#faad14',
                          Onhold: '#8c8c8c',
                          Pending: '#ff4d4f',
                          Completed: '#52c41a',
                          Notes: '#b09b63'
                        }

                        const isSelected = selectedStatus == status // Check with the state

                        return (
                          <Button
                            key={status}
                            onClick={() => {
                              setSelectedStatus(status) // Update selected status in state
                              form.setFieldsValue({ status }) // Update form field value
                            }}
                            style={{
                              backgroundColor: isSelected
                                ? buttonColors[status]
                                : theme.backgroundColor,
                              color: isSelected ? 'white' : buttonColors[status],
                              borderColor: buttonColors[status],
                              borderRadius: '5px',
                              fontWeight: 'bold',
                              padding: '10px 20px'
                            }}
                          >
                            {status}
                          </Button>
                        )
                      })}
                    </div>
                  </Form.Item>
                  {selectedStatus === 'Pending' && (
                    <>
                      {/* Pending Description */}
                      <Form.Item name="pending_description" label="Pending Reason">
                        <textarea
                          rows={5}
                          className={`${theme.current !== 'light' ? theme.current : ''} form-control`}
                          placeholder="Add Description"
                          maxLength={maxChars}
                          onChange={(e) => {
                            handlependingInputChange(e) // Update charCount
                            form.setFieldsValue({ pending_description: e.target.value }) // Sync with form state
                          }}
                          value={form.getFieldValue('pending_description')} // Controlled input
                          style={{
                            width: '100%',
                            height: '150px',
                            border: '1px solid #D9D9D9',
                            borderRadius: '5px',
                            padding: '10px',
                            fontSize: '16px',
                            resize: 'none',
                            backgroundColor: theme.backgroundColor,
                            color: theme.color
                          }}
                        />
                        <span
                          style={{
                            position: 'absolute',
                            top: '5%',
                            right: '6%',
                            fontSize: '12px',
                            color: 'black'
                          }}
                        >
                          {pendingcharCount}/{maxChars}
                        </span>
                      </Form.Item>
                    </>
                  )}
                  {/* Project Notes */}
                  <Form.Item name="notes" label="Task Notes">
                    <textarea
                      rows={5}
                      className={`${theme.current !== 'light' ? theme.current : ''} form-control`}
                      placeholder="Add Description"
                      maxLength={maxChars}
                      onChange={(e) => {
                        handleInputnotesChange(e) // Update charCount
                        form.setFieldsValue({ notes: e.target.value }) // Sync with form state
                      }}
                      value={form.getFieldValue('notes')} // Controlled input
                      style={{
                        width: '100%',
                        height: '150px',
                        border: '1px solid #D9D9D9',
                        borderRadius: '5px',
                        padding: '10px',
                        fontSize: '16px',
                        resize: 'none',
                        backgroundColor: theme.backgroundColor,
                        color: theme.color
                      }}
                    />
                    <span
                      style={{
                        position: 'absolute',
                        top: '2%',
                        right: '2%',
                        fontSize: '12px',
                        color: 'black'
                      }}
                    >
                      {charCount1}/{maxChars}
                    </span>
                  </Form.Item>
                  <Form.Item name="duration" label="Task Duration">
                    <RangePicker
                      showTime={{ format: 'HH:mm' }} // Enable time picker
                      format="YYYY-MM-DD HH:mm" // Full date-time format
                      style={{
                        width: '75%',
                        backgroundColor: theme.backgroundColor,
                        color: theme.color
                      }}
                      className={`${theme.current !== 'light' ? theme.current : ''}`}
                      popupClassName={`${theme.current !== 'light' ? theme.current : ''}`}
                      onChange={(dates) => {
                        if (dates && dates.length === 2) {
                          const startDate = dates[0] ? dayjs(dates[0]).unix() : null
                          const endDate = dates[1] ? dayjs(dates[1]).unix() : null
                          console.log(startDate)
                          console.log(endDate)
                          form.setFieldsValue({
                            startDate,
                            endDate
                          })
                        }
                      }}
                    />
                  </Form.Item>
                  <Form.Item name="startDate" label="Start Date" style={{ display: 'none' }}>
                    <Input type="hidden" />
                  </Form.Item>
                  <Form.Item name="endDate" label="End Date" style={{ display: 'none' }}>
                    <Input type="hidden" />
                  </Form.Item>
                </>
              )}
              {/* reason  */}
              {(projectType === 'leave' || projectType === 'halfdayleave') && (
                <>
                  <Form.Item name="description" label="Leave Reason">
                    <textarea
                      rows={5}
                      className={`${theme.current !== 'light' ? theme.current : ''} form-control`}
                      placeholder="Add Reason"
                      onChange={(e) => {
                        handleInputChange(e) // Update charCount
                        form.setFieldsValue({ reason: e.target.value }) // Sync with form state
                      }}
                      value={form.getFieldValue('reason')} // Controlled input
                      style={{
                        width: '100%',
                        height: '150px',
                        border: '1px solid #D9D9D9',
                        borderRadius: '5px',
                        padding: '10px',
                        fontSize: '16px',
                        resize: 'none',
                        backgroundColor: theme.backgroundColor,
                        color: theme.color
                      }}
                    />
                  </Form.Item>
                  <Form.Item name="startDate" label="Start Date" style={{ display: 'none' }}>
                    <Input type="hidden" />
                  </Form.Item>
                  <Form.Item name="endDate" label="End Date" style={{ display: 'none' }}>
                    <Input type="hidden" />
                  </Form.Item>
                </>
              )}

              {/* Submit Button */}
              <div className="text-center">
                <Button
                  type="primary"
                  htmlType="submit"
                  disabled={loading}
                  style={{
                    width: '150px',
                    height: '40px',
                    borderRadius: '5px',
                    fontWeight: 'bold',
                    padding: '0 20px'
                  }}
                >
                  {loading ? <Spin size="small" style={{ marginRight: 8 }} /> : null}
                  {loading ? 'Assigning...' : 'Assign'}
                </Button>
              </div>
            </div>
          </Form>
        </Modal>

        {/* Modal for Edit Project */}
        <Modal
          title={
            <div
              style={{
                paddingTop: '15px',
                paddingLeft: '10px',
                fontSize: '18px',
                fontWeight: '600'
              }}
            >
              Edit Task
            </div>
          }
          destroyOnClose={true}
          visible={isModalOpen2}
          onCancel={handleCancel2}
          footer={null}
          className={`${theme.current !== 'light' ? theme.current : ''}`}
          style={{
            top: '20%',
            width: '80%',
            maxWidth: '800px',
            borderRadius: '10px',
            overflow: 'hidden',
            zIndex: 9999
          }}
          wrapClassName="custom-modal-wrap"
        >
          <Form form={form2} onFinish={handleSubmit2} layout="vertical">
            <div style={{ padding: '1px 18px 18px 18px' }}>
              {auth.role === 'admin' ? (
                <Form.Item name="projectType" label="Task Type">
                  <Radio.Group
                    onChange={(e) => setProjectTypeedit(e.target.value)}
                    value={projectType}
                  >
                    <Radio value="notes">Task Notes</Radio>
                    <Radio value="assigning">Task Assigning</Radio>
                    {auth.is_team_lead === 1 && <Radio value="request">To Manager</Radio>}
                  </Radio.Group>
                </Form.Item>
              ) : (
                ''
              )}
              {/* Team Leaders Select */}
              {projectTypeedit == 'assigning' && auth.role == 'admin' && (
                <Form.Item
                  name="teamLeader"
                  label="Team Leaders List"
                  rules={[{ required: true, message: 'Please select a team leader!' }]}
                >
                  <Select
                    showSearch
                    style={{ width: '100%' }}
                    placeholder="Search to Select"
                    className={`${theme.current !== 'light' ? theme.current : ''}`}
                    popupClassName={`${theme.current !== 'light' ? theme.current : ''}`}
                    optionFilterProp="children"
                    filterSort={(optionA, optionB) =>
                      (optionA?.children ?? '')
                        .toLowerCase()
                        .localeCompare((optionB?.children ?? '').toLowerCase())
                    }
                    options={teamLeaders.map((leader) => ({
                      value: leader.emp_id,
                      label: `${leader.team_name} - ${leader.name}`
                    }))}
                  />
                </Form.Item>
              )}
              {/* Project Title */}
              <Form.Item
                name="title"
                label="Task Title"
                rules={[{ required: true, message: 'Please enter the Task title!' }]}
              >
                <input
                  type="text"
                  className="form-control"
                  placeholder="Enter Task Title"
                  style={{
                    borderRadius: '5px',
                    padding: '10px',
                    fontSize: '16px',
                    border: '1px solid #D9D9D9'
                  }}
                />
              </Form.Item>
              {/* Project Description */}
              <Form.Item
                name="description"
                label="Task Description"
                rules={[{ required: true, message: 'Please add a description!' }]}
              >
                <textarea
                  rows={5}
                  className="form-control"
                  placeholder="Add Description"
                  maxLength={maxChars}
                  onChange={(e) => {
                    handleInputChange(e) // Update charCount
                    form2.setFieldsValue({ description: e.target.value }) // Sync with form state
                  }}
                  value={form2.getFieldValue('description')} // Controlled input
                  style={{
                    width: '100%',
                    height: '150px',
                    border: '1px solid #D9D9D9',
                    borderRadius: '5px',
                    padding: '10px',
                    fontSize: '16px',
                    resize: 'none'
                  }}
                />
                <span
                  style={{
                    position: 'absolute',
                    top: '5%',
                    right: '6%',
                    fontSize: '12px',
                    color: 'black'
                  }}
                >
                  {charCount}/{maxChars}
                </span>
              </Form.Item>

              {/* Status Buttons */}
              {
                <Form.Item name="status" label="Task Status">
                  <div style={{ display: 'flex', gap: '10px' }}>
                    {['Assigned', 'Ongoing', 'Onhold', 'Pending', 'Completed'].map((status) => {
                      const isSelected = selectedStatus?.toLowerCase() === status.toLowerCase()

                      const buttonColors = {
                        Assigned: '#1890ff',
                        Ongoing: '#faad14',
                        Onhold: '#8c8c8c',
                        Pending: '#ff4d4f',
                        Completed: '#52c41a',
                        Notes: '#b09b63'
                      }

                      return (
                        <Button
                          key={status}
                          onClick={() => {
                            setSelectedStatus(status) // Store the exact case for display consistency
                            form2.setFieldsValue({ status })
                          }}
                          style={{
                            backgroundColor: isSelected ? buttonColors[status] : 'white',
                            color: isSelected ? 'white' : buttonColors[status],
                            borderColor: buttonColors[status],
                            borderRadius: '5px',
                            fontWeight: 'bold',
                            padding: '10px 20px'
                          }}
                        >
                          {status}
                        </Button>
                      )
                    })}
                  </div>
                </Form.Item>
              }
              {(selectedStatus === 'Pending' || selectedStatus === 'pending') && (
                <>
                  {/* Pending Description */}
                  <Form.Item name="pending_description" label="Pending Reason">
                    <textarea
                      rows={5}
                      className="form-control"
                      placeholder="Add Description"
                      value={data.pending_description}
                      maxLength={maxChars}
                      onChange={(e) => {
                        const newValue = e.target.value
                        handlependingInputChange2({
                          target: { name: 'pending_description', value: newValue }
                        })
                        form2.setFieldsValue({ pending_description: newValue })
                      }}
                      style={{
                        width: '100%',
                        height: '150px',
                        border: '1px solid #D9D9D9',
                        borderRadius: '5px',
                        padding: '10px',
                        fontSize: '16px',
                        resize: 'none'
                      }}
                    />
                    <span
                      style={{
                        position: 'absolute',
                        top: '5%',
                        right: '6%',
                        fontSize: '12px',
                        color: 'black'
                      }}
                    >
                      {pendingcharCount}/{maxChars}
                    </span>
                  </Form.Item>
                </>
              )}
              {/* Project Notes */}
              <Form.Item name="notes" label="Project Notes">
                <textarea
                  rows={5}
                  className="form-control"
                  placeholder="Add Description"
                  value={data.notes} // Ensure data.description is updated
                  onChange={(e) => {
                    const newValue = e.target.value
                    handleInputnotesChange2({ target: { name: 'notes', value: newValue } })
                    form2.setFieldsValue({ notes: newValue })
                  }}
                  style={{
                    width: '100%',
                    height: '150px',
                    border: '1px solid #D9D9D9',
                    borderRadius: '5px',
                    padding: '10px',
                    fontSize: '16px',
                    resize: 'none'
                  }}
                />
              </Form.Item>

              {/* Project Duration */}
              {/* <Form.Item name="duration" label="Project Duration">
                <TimePicker.RangePicker
                  format="HH:mm"
                  onChange={(times) => {
                    if (times && times.length === 2) {
                      const baseDate = dayjs(clickedDate).startOf('day')

                      const startDate = baseDate
                        .hour(times[0].hour())
                        .minute(times[0].minute())
                        .second(0)

                      const endDate = baseDate
                        .hour(times[1].hour())
                        .minute(times[1].minute())
                        .second(0)

                      form2.setFieldsValue({
                        timeRange: [times[0], times[1]], // For display
                        startDate: startDate.unix(), // Unix timestamp
                        endDate: endDate.unix() // Unix timestamp
                      })
                    }
                  }}
                  style={{ width: '100%' }}
                />
              </Form.Item>----FOR TIME ONLY */}
              <Form.Item name="duration" label="Project Duration">
                <RangePicker
                  showTime={{ format: 'HH:mm' }} // enable time picking
                  format="YYYY-MM-DD HH:mm" // full date-time format
                  style={{
                    width: '75%',
                    backgroundColor: theme.backgroundColor,
                    color: theme.color
                  }}
                  className={`${theme.current !== 'light' ? theme.current : ''}`}
                  popupClassName={`${theme.current !== 'light' ? theme.current : ''}`}
                  onChange={(dates) => {
                    if (!dates || dates.length === 0) {
                      form2.setFieldsValue({
                        startDate: null,
                        endDate: null
                      })
                    } else {
                      const startDate = dates[0] ? dayjs(dates[0]).unix() : null
                      const endDate = dates[1] ? dayjs(dates[1]).unix() : null

                      form2.setFieldsValue({
                        startDate,
                        endDate
                      })
                    }
                  }}
                />
              </Form.Item>
              <Form.Item name="startDate" label="Start Date" style={{ display: 'none' }}>
                <Input type="hidden" />
              </Form.Item>
              <Form.Item name="endDate" label="End Date" style={{ display: 'none' }}>
                <Input type="hidden" />
              </Form.Item>

              {/* Submit Button */}
              <div className="text-center">
                <Button
                  type="primary"
                  htmlType="submit"
                  disabled={loading}
                  style={{
                    width: '150px',
                    height: '40px',
                    borderRadius: '5px',
                    fontWeight: 'bold',
                    padding: '0 20px'
                  }}
                >
                  {loading ? 'Saving Notes...' : 'Save Notes'}
                </Button>
              </div>
            </div>
          </Form>
        </Modal>
      </div>
    </div>
  )
}

export default Calendar
