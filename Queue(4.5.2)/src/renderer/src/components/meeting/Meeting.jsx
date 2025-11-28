import React, { useContext, useEffect, useMemo, useState } from 'react'
import { ThemeContext } from '../../App'
import { useTotalMeeting } from '../../context/MeetingContext'
import { Link } from 'react-router-dom'
import axiosInstance from '../../config/Axiosconfig'
import {
  Button,
  Card,
  Form,
  message,
  Modal,
  Popover,
  Radio,
  Space,
  Spin,
  Tag,
  TimePicker,
  Tooltip,
  Typography,
  Input,
  Segmented
} from 'antd'
import {
  CheckCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  ExclamationCircleFilled,
  ExclamationCircleOutlined,
  InfoCircleOutlined,
  ReloadOutlined,
  UsergroupAddOutlined
} from '@ant-design/icons'
import dayjs from 'dayjs'
import './meeting.css'
import utc from 'dayjs/plugin/utc'
import Title from 'antd/es/skeleton/Title'

const { Search } = Input
const { Text, Paragraph } = Typography

dayjs.extend(utc)

const Meeting = () => {
  const { theme } = useContext(ThemeContext)
  const { totalMeeting } = useTotalMeeting()
  const [calendarView, setCalendarView] = useState('week')
  const [loading, setLoading] = useState(false)
  const [projects, setProjects] = useState([])
  const [currentDate, setCurrentDate] = useState(new Date())
  const [meetings, setMeetings] = useState([])
  const [isRotating, setIsRotating] = useState(false)
  const [visiblePopoverId, setVisiblePopoverId] = useState(null)
  const [description, setdescription] = useState('')

  const [showModal, setshowModal] = useState(false)
  const [startTime, setstartTime] = useState(
    dayjs().set('hour', 9).set('minute', 30).set('second', 0)
  )
  const [endTime, setendTime] = useState(null)

  const [meetingStatus, setMeetingStatus] = useState('scheduled')
  const [todayMeetings, setTodayMeetings] = useState([])

  const handleSubmitMeeting = async () => {
    try {
      if (!selectedProject || !selectedDate || !startTime) {
        message.error({
          content: 'Project, date, and start time are required',
          className: `${theme.current !== 'light' ? theme.current : ''}`
        })
        return
      }

      // Format dates for API
      const meetingDate = dayjs(selectedDate).format('YYYY-MM-DD')
      const startTimeFormatted = startTime.format('HH:mm:ss')
      const endTimeFormatted = endTime ? endTime.format('HH:mm:ss') : null

      const response = await axiosInstance.post('/taskmanager/createmeeting', {
        project_id: selectedProject.id,
        date: meetingDate,
        start_time: startTimeFormatted,
        end_time: endTimeFormatted,
        completed: meetingStatus,
        description: description
      })

      if (response.data.success) {
        message.success({
          content: `Meeting for ${selectedProject.title} scheduled successfully!`,
          className: `${theme.current !== 'light' ? theme.current : ''}`
        })

        // Step 1: Fetch both projects and meetings
        const [projectsRes, meetingsRes] = await Promise.all([
          axiosInstance.get('/taskmanager/getprojectlist'),
          axiosInstance.get('/taskmanager/getdiscussions')
        ])

        const fetchedProjects = projectsRes.data.data || []
        const fetchedMeetings = meetingsRes.data.discussions || []

        // Step 2: Set state for both
        setProjects(fetchedProjects)
        setMeetings(fetchedMeetings)

        // Step 3: Filter and enrich today's meetings
        const today = dayjs().format('YYYY-MM-DD')
        const todayFiltered = fetchedMeetings.filter((meeting) => {
          const meetingDate = dayjs.utc(meeting.date).local().format('YYYY-MM-DD')
          return meetingDate === today
        })

        const enrichedToday = todayFiltered.map((meeting) => {
          const project = fetchedProjects.find((p) => p.id === meeting.project_id)
          return {
            ...meeting,
            project_title: project?.title || 'Unknown Project',
            employee_names: project?.employee_names || ''
          }
        })

        setTodayMeetings(enrichedToday)

        // Step 4: Close modal
        setshowModal(false)
      } else {
        throw new Error(response.data.message || 'Failed to save meeting')
      }
    } catch (error) {
      console.error('Meeting creation error:', error)
      message.error({
        content: error.response?.data?.message || 'Failed to save meeting time',
        className: `${theme.current !== 'light' ? theme.current : ''}`
      })
    } finally {
      setMeetingStatus('scheduled')
    }
  }

  const [currentMeeting, setCurrentMeeting] = useState(null)
  const [showEditModal, setshowEditModal] = useState(false)
  const [startEditTime, setstartEditTime] = useState(
    dayjs().set('hour', 9).set('minute', 30).set('second', 0)
  )
  const [endEditTime, setendEditTime] = useState(null)
  const [editModalDate, seteditModalDate] = useState(null)
  const handleEdit = (meeting, date) => {
    setCurrentMeeting(meeting)
    setdescription(meeting.description)
    seteditModalDate(date)
    setVisiblePopoverId(null)
    // Parse start time from string (e.g., "09:30:37")
    const [startHour, startMinute, startSecond] = meeting.start_time
      ? meeting.start_time.split(':').map(Number)
      : [9, 30, 0]

    const startTime = dayjs()
      .set('hour', startHour)
      .set('minute', startMinute)
      .set('second', startSecond)
    setstartEditTime(startTime)

    // Parse end time if available
    if (meeting.end_time) {
      const [endHour, endMinute, endSecond] = meeting.end_time.split(':').map(Number)
      const endTime = dayjs().set('hour', endHour).set('minute', endMinute).set('second', endSecond)
      setendEditTime(endTime)
    } else {
      setendEditTime(null)
    }

    // Set status based on completion
    setMeetingStatus(meeting.completed ? 'completed' : 'scheduled')

    setshowEditModal(true)
  }

  const handleSubmit = async () => {
    try {
      if (!currentMeeting || !startEditTime) {
        message.error({
          content: 'Project and start time are required',
          className: `${theme.current !== 'light' ? theme.current : ''}`
        })
        return
      }

      // Format dates for API
      const startTimeFormatted = startEditTime.format('HH:mm:ss')
      const endTimeFormatted = endEditTime ? endEditTime.format('HH:mm:ss') : null

      const response = await axiosInstance.post('/taskmanager/updatemeeting', {
        id: currentMeeting.id,
        date: dayjs(editModalDate).format('YYYY-MM-DD'),
        project_id: currentMeeting.project_id,
        start_time: startTimeFormatted,
        end_time: endTimeFormatted,
        completed: meetingStatus,
        description: description
      })

      if (response.data.success) {
        message.success({
          content: `Meeting for ${currentMeeting.title} scheduled successfully!`,
          className: `${theme.current !== 'light' ? theme.current : ''}`
        })
        setdescription('')
        fetchMeetings() // Refresh the meetings list
        setshowEditModal(false)
      } else {
        throw new Error(response.data.message || 'Failed to save meeting')
      }
    } catch (error) {
      console.error('Meeting creation error:', error)
      message.error({
        content: error.response?.data?.message || 'Failed to save meeting time',
        className: `${theme.current !== 'light' ? theme.current : ''}`
      })
    } finally {
      setMeetingStatus('scheduled')
    }
  }
  const [showDeleteModal, setshowDeleteModal] = useState(false)
  const [deleteLoading, setDeleteLoading] = useState(false)

  const handleDelete = (meeting) => {
    setCurrentMeeting(meeting)
    setshowDeleteModal(true)
    setVisiblePopoverId(null)
  }

  const handleDeleteSubmit = async () => {
    setDeleteLoading(true) // Start loading
    try {
      const response = await axiosInstance.post('/taskmanager/deletemeeting', {
        id: currentMeeting.id
      })

      if (response.data.success) {
        message.success('Meeting deleted successfully')
        setshowDeleteModal(false)

        await fetchMeetings()
      } else {
        throw new Error(response.data.message || 'Failed to delete meeting')
      }
    } catch (error) {
      console.error('Delete meeting error:', error)
      message.error(error.response?.data?.message || 'Failed to delete meeting')
    } finally {
      setDeleteLoading(false) // End loading
    }
  }
  // ----------------------------------------------------------------------------//
  const [selectedProject, setSelectedProject] = useState(null)
  const [selectedDate, setSelectedDate] = useState(null)

  const handleModal = (project, date) => {
    setSelectedProject(project)
    setSelectedDate(date)
    setdescription('')
    setshowModal(true)
  }
  const dates = useMemo(() => generateDates(), [currentDate, calendarView])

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

  const changeDate = (direction) => {
    const newDate = new Date(currentDate)
    if (calendarView === 'week') {
      direction === 'next'
        ? newDate.setDate(newDate.getDate() + 7)
        : newDate.setDate(newDate.getDate() - 7)
    } else {
      direction === 'next'
        ? newDate.setMonth(newDate.getMonth() + 1)
        : newDate.setMonth(newDate.getMonth() - 1)
    }
    setCurrentDate(newDate)
  }

  const formatMonthYear = (date) =>
    date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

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
    // height:"150px"
  }

  const headerStyle = {
    backgroundColor: theme.current === 'dark' ? '#a274ff' : '#8ABFA3'
  }

  const [filteredProjects, setFilteredProjects] = useState([]) // what we show

  const fetchProjects = async () => {
    try {
      const res = await axiosInstance.get('/taskmanager/getprojectlist')
      const result = res.data.data

      setProjects(result)
      setFilteredProjects(result)
    } catch (error) {
      console.error('Error fetching projects:', error)
    }
  }

  const onSearch = (value) => {
    const term = value.trim().toLowerCase()
    if (!term) {
      setFilteredProjects(projects)
    } else {
      setFilteredProjects(projects.filter((p) => p.title.toLowerCase().includes(term)))
    }
  }

  const fetchMeetings = async () => {
    try {
      const res = await axiosInstance.get('/taskmanager/getdiscussions')
      if (res.data && Array.isArray(res.data.discussions)) {
        setMeetings(res.data.discussions)

        // Update today's meetings whenever we fetch all meetings
        const today = dayjs().utc().format('YYYY-MM-DD')
        const todayMeetings = res.data.discussions.filter((meeting) => {
          const meetingDate = dayjs.utc(meeting.date).local().format('YYYY-MM-DD')
          return meetingDate === today
        })

        setTodayMeetings(enrichedTodayMeetings(todayMeetings, projects))
      } else {
        console.error('Unexpected response structure:', res.data)
        setMeetings([])
        setTodayMeetings([])
      }
    } catch (error) {
      console.error('Error fetching meetings:', error)
      return []
    }
  }

  useEffect(() => {
    const init = async () => {
      try {
        setLoading(true)
        const projectsRes = await axiosInstance.get('/taskmanager/getprojectlist')
        const projectsData = projectsRes.data.data
        setProjects(projectsData)
        setFilteredProjects(projectsData)

        const meetingsRes = await axiosInstance.get('/taskmanager/getdiscussions')
        if (meetingsRes.data && Array.isArray(meetingsRes.data.discussions)) {
          setMeetings(meetingsRes.data.discussions)

          const today = dayjs().utc().format('YYYY-MM-DD')
          const todayMeetings = meetingsRes.data.discussions.filter((meeting) => {
            const meetingDate = dayjs.utc(meeting.date).local().format('YYYY-MM-DD')
            return meetingDate === today
          })

          const enriched = todayMeetings.map((meeting) => {
            const project = projectsData.find((p) => p.id === meeting.project_id)
            return {
              ...meeting,
              project_title: project?.title || 'Unknown Project',
              employee_names: project?.employee_names || ''
            }
          })

          setTodayMeetings(enriched)
        }
      } catch (error) {
        console.error('Initialization error:', error)
      } finally {
        setLoading(false)
      }
    }

    init()
  }, [totalMeeting])

  const checkAvailability = (projectId, date) => {
    try {
      if (!projectId || !date) return true

      const currentDate = dayjs(date).startOf('day')
      const projectStr = projectId.toString()

      return !meetings.some((meeting) => {
        if (!meeting || meeting.project_id?.toString() !== projectStr) return false

        const meetingDate = dayjs(meeting.date).startOf('day')
        return currentDate.isSame(meetingDate)
      })
    } catch (error) {
      console.error('Error in checkAvailability:', error)
      return true
    }
  }

  const getMeetingsForDay = (projectId, date) => {
    try {
      if (!projectId || !date) return []

      const currentDate = dayjs(date).format('YYYY-MM-DD')
      const projectStr = projectId.toString()

      // Use a Map to ensure unique meetings
      const meetingsMap = new Map()

      meetings.forEach((meeting) => {
        if (!meeting || !meeting.project_id) return
        if (meeting.project_id.toString() !== projectStr) return

        const meetingDate = dayjs(meeting.date).format('YYYY-MM-DD')
        if (meetingDate !== currentDate) return

        // Create unique key combining date and times
        const meetingKey = `${meeting.date}_${meeting.start_time}_${meeting.end_time}`

        if (!meetingsMap.has(meetingKey)) {
          // Format time display
          const start = meeting.start_time
            ? dayjs(meeting.start_time, 'HH:mm:ss').format('h:mm A')
            : 'No start time'

          const end = meeting.end_time ? dayjs(meeting.end_time, 'HH:mm:ss').format('h:mm A') : null

          meetingsMap.set(meetingKey, {
            ...meeting,
            displayTime: end ? `${start} - ${end}` : `Start at ${start}`
          })
        }
      })

      return Array.from(meetingsMap.values())
    } catch (error) {
      console.error('Error in getMeetingsForDay:', error)
      return []
    }
  }
  const getMeetingStatusForCell = (projectId, date) => {
    const meetingsForDay = getMeetingsForDay(projectId, date)

    if (meetingsForDay.length === 0) return 'none' // ✗

    const allCompleted = meetingsForDay.every((m) => m.is_completed === 1)
    const anyIncomplete = meetingsForDay.some((m) => m.is_completed === 0)

    if (allCompleted) return 'completed' // ✓
    if (anyIncomplete) return 'incomplete' // 📅 or ⚠️

    return 'none'
  }

  const handleRefresh = () => {
    setIsRotating(true)
    setTimeout(() => setIsRotating(false), 1000)
    fetchProjects()
    fetchMeetings()
  }
  const handleMeetingRefresh = () => {
    fetchProjects()
    fetchMeetings()
  }

  const formatDateTooltip = (date) => {
    const d = new Date(date)
    return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1)
      .toString()
      .padStart(2, '0')}/${d.getFullYear()}`
  }

  const enrichedTodayMeetings = (meetings, projects) => {
    return meetings.map((meeting) => {
      const project = projects.find((p) => p.id === meeting.project_id)
      return {
        ...meeting,
        project_title: project?.title || 'Unknown Project',
        employee_names: project?.employee_names || ''
      }
    })
  }

  return (
    <div className={`container mt-4`}>
      <div className="calendar-container" style={calendarStyle}>
        <div className="controls d-flex justify-content-between align-items-center mb-3">
          <h3 style={{ color: 'green' }} className="">
            Meeting Calender
          </h3>

          <div className="d-flex align-items-center ">
            <div className="me-3 search">
              <Search
                className="w-100 m-0 me-3 "
                placeholder="Search projects"
                allowClear
                enterButton="Search"
                size="middle"
                onChange={(e) => onSearch(e.target.value)}
                style={{ marginBottom: 24 }}
              />
            </div>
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
            <div className="view-controls btn-group ms-2">
              <div className="change-view">
                <Spin spinning={loading}>
                  <Segmented
                    className="my-segmented"
                    options={[
                      { label: 'Week View', value: 'week' },
                      { label: 'Month View', value: 'month' }
                    ]}
                    value={calendarView}
                    onChange={setCalendarView}
                  />
                </Spin>
              </div>
              <button
                className="btn btn-sm btn-outline-secondary"
                onClick={() => changeDate('prev')}
                disabled={loading}
              >
                ←
              </button>
              <button
                className="btn btn-sm btn-outline-secondary"
                onClick={() => setCurrentDate(new Date())}
                disabled={loading}
              >
                Today
              </button>
              <button
                className="btn btn-sm btn-outline-secondary"
                onClick={() => changeDate('next')}
                disabled={loading}
              >
                →
              </button>
              <span className="btn btn-sm fw-bold">{formatMonthYear(currentDate)}</span>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="loading">Loading...</div>
        ) : (
          <div className="calendar-grid" style={{ overflowX: 'scroll' }}>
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
                className="employee-header p-2 flex-shrink-0"
                style={{
                  ...headerStyle,
                  position: 'sticky',
                  top: 0,
                  zIndex: 2,
                  width: '165px'
                }}
              >
                Projects
              </div>

              <div className="d-flex flex-grow-1">
                {dates.map((date, index) => {
                  const isSunday = date.getDay() === 0
                  const isToday = date.toDateString() === new Date().toDateString()
                  console.log(date)
                  return (
                    <div
                      key={index}
                      className="date-header p-2 text-center"
                      style={{
                        width: calendarView === 'month' ? '35px' : '100px',
                        minWidth: calendarView === 'month' ? '35px' : '100px',
                        backgroundColor: isToday
                          ? theme.current === 'dark'
                            ? '#FFB74D'
                            : '#2baa66'
                          : isSunday
                            ? theme.current === 'dark'
                              ? '#8e6aff'
                              : '#cde7d9'
                            : headerStyle.backgroundColor,
                        color: isToday ? 'white' : 'black',
                        borderRadius: '6px',
                        transition: 'background-color 0.3s ease'
                      }}
                    >
                      <div
                        className="weekday"
                        style={{
                          fontSize: calendarView === 'month' ? '10px' : '12px',
                          fontWeight: 'bold'
                        }}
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
            </div>

            <div className="p-0 m-0" style={{ maxHeight: '220px' }}>
              {filteredProjects.length > 0 ? (
                filteredProjects.map((project) => (
                  <div key={project.id} className="employee-row d-flex">
                    <div
                      className="projects-name p-2 flex-shrink-0 d-flex align-items-center justify-content-between"
                      style={{
                        width: '165px',
                        borderRight: `1px solid ${theme.current === 'dark' ? '#444' : '#e8e8e8'}`
                      }}
                    >
                      <span className="text-truncate" style={{ maxWidth: '130px' }}>
                        {project.title}
                      </span>

                      {project.employee_names && (
                        <Tooltip
                          placement="right"
                          color={theme.current === 'dark' ? '#1a1a1a' : '#fff'}
                          overlayStyle={{
                            maxWidth: '250px', // Reduced from 300px
                            maxHeight: '300px',
                            overflow: 'hidden',
                            borderRadius: '8px',
                            boxShadow: '0 3px 6px rgba(0,0,0,0.16)'
                          }}
                          title={
                            <div>
                              <div
                                style={{
                                  fontSize: '14px',
                                  fontWeight: 500,
                                  color: theme.current === 'dark' ? '#a274ff' : '#722ed1',
                                  marginBottom: '8px',
                                  borderBottom: `1px solid ${theme.current === 'dark' ? '#444' : '#f0f0f0'}`,
                                  paddingBottom: '4px',
                                  paddingRight: '8px' // Add padding to prevent scrollbar overlap
                                }}
                              >
                                Members
                              </div>
                              <div
                                style={{
                                  maxHeight: '200px',
                                  overflowY: 'auto',
                                  paddingRight: '4px', // Add padding for scrollbar
                                  // Custom scrollbar styles
                                  '&::-webkit-scrollbar': {
                                    width: '3px'
                                  },
                                  '&::-webkit-scrollbar-track': {
                                    background: theme.current === 'dark' ? '#2a2a2a' : '#f5f5f5',
                                    borderRadius: '10px'
                                  },
                                  '&::-webkit-scrollbar-thumb': {
                                    background: theme.current === 'dark' ? '#a274ff' : '#722ed1',
                                    borderRadius: '10px',
                                    '&:hover': {
                                      background: theme.current === 'dark' ? '#8a5cf6' : '#5a1db1'
                                    }
                                  }
                                }}
                              >
                                {project.employee_names.split(',').map((name, i) => (
                                  <div
                                    key={i}
                                    style={{
                                      padding: '6px 0',
                                      borderBottom: `1px solid ${theme.current === 'dark' ? '#333' : '#f5f5f5'}`,
                                      color: theme.current === 'dark' ? '#d9d9d9' : '#333'
                                    }}
                                  >
                                    <Space align="center">
                                      <span
                                        style={{
                                          display: 'inline-block',
                                          width: '22px',
                                          height: '22px',
                                          borderRadius: '50%',
                                          backgroundColor:
                                            theme.current === 'dark' ? '#722ed1' : '#f0f0ff',
                                          color: theme.current === 'dark' ? '#fff' : '#722ed1',
                                          textAlign: 'center',
                                          lineHeight: '22px',
                                          fontWeight: 500,
                                          flexShrink: 0,
                                          fontSize: '12px'
                                        }}
                                      >
                                        {i + 1}
                                      </span>
                                      <span
                                        style={{
                                          marginLeft: '8px',
                                          fontSize: '13px'
                                        }}
                                      >
                                        {name.trim()}
                                      </span>
                                    </Space>
                                  </div>
                                ))}
                              </div>
                            </div>
                          }
                        >
                          <div
                            style={{
                              width: '20px',
                              minWidth: '20px',
                              height: '22px',
                              borderRadius: '4px',
                              backgroundColor: theme.current === 'dark' ? '#1f1f1f' : '#f5f5f5',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                              transition: 'all 0.2s',
                              marginLeft: '8px'
                            }}
                          >
                            <InfoCircleOutlined
                              style={{
                                color: theme.current === 'dark' ? '#a274ff' : '#722ed1',
                                fontSize: '13px'
                              }}
                            />
                          </div>
                        </Tooltip>
                      )}
                    </div>
                    <div className="d-flex grow">
                      {dates.map((date, index) => {
                        const isSunday = date.getDay() === 0
                        const isAvailable = checkAvailability(project.id, date)
                        const dayTasks = getMeetingsForDay(project.id, date)

                        let meetingStatus = 'none'
                        if (dayTasks.length > 0) {
                          const allCompleted = dayTasks.every((task) => task.completed === 1)
                          const anyIncomplete = dayTasks.some((task) => task.completed === 0)
                          meetingStatus = allCompleted
                            ? 'completed'
                            : anyIncomplete
                              ? 'incomplete'
                              : 'none'
                        }

                        const cellClass = isSunday
                          ? 'sunday-meeting-cell'
                          : isAvailable
                            ? 'available-meeting-cell'
                            : meetingStatus === 'completed'
                              ? 'completed-meeting-cell'
                              : meetingStatus === 'incomplete'
                                ? 'incomplete-meeting-cell'
                                : 'no-meeting-cell'

                        return isSunday ? (
                          <div
                            key={`sunday-${index}`}
                            className={`availability-cell ${cellClass} p-2 d-flex align-items-center justify-content-center`}
                            style={{
                              width: calendarView === 'month' ? '15px' : '75px',
                              minWidth: calendarView === 'month' ? '15px' : '75px',
                              height: '35px'
                            }}
                          >
                            <b>-</b>
                          </div>
                        ) : (
                          <Popover
                            key={`${project.id}_${index}`}
                            overlayStyle={{ minWidth: 250, maxWidth: 400 }}
                            content={
                              <div
                                style={{
                                  maxWidth: '350px', // Reduced from 300px
                                  maxHeight: '350px',
                                  overflow: 'auto',
                                  borderRadius: '8px'
                                }}
                              >
                                <strong>{formatDateTooltip(date)}</strong>
                                {dayTasks.length > 0 && (
                                  <div style={{ marginTop: 8 }}>
                                    <strong>Meetings:</strong>
                                    {dayTasks.map((t, i) => (
                                      <div
                                        key={t.id}
                                        style={{
                                          marginBottom: 16,
                                          padding: 12,
                                          border: `1px solid ${t.completed ? '#52c41a' : '#f0f0f0'}`,
                                          borderRadius: 8,
                                          backgroundColor: t.completed ? '#f6ffed' : 'white'
                                        }}
                                      >
                                        <Space direction="vertical" style={{ width: '100%' }}>
                                          <div
                                            style={{
                                              display: 'flex',
                                              justifyContent: 'space-between',
                                              alignItems: 'center'
                                            }}
                                          >
                                            <Text
                                              strong
                                              style={{
                                                display: 'inline-flex',
                                                alignItems: 'center'
                                              }}
                                            >
                                              <span
                                                style={{
                                                  display: 'inline-block',
                                                  maxWidth: '200px', // adjust to your layout
                                                  whiteSpace: 'nowrap',
                                                  overflow: 'hidden',
                                                  textOverflow: 'ellipsis',
                                                  verticalAlign: 'middle'
                                                }}
                                                title={t.title} // shows full text on hover
                                              >
                                                {i + 1}. {t.title}
                                              </span>
                                              {t.completed ? (
                                                <CheckCircleOutlined
                                                  className="px-1"
                                                  style={{
                                                    color:
                                                      theme.current === 'dark'
                                                        ? '#95de64'
                                                        : '#52c41a',
                                                    marginLeft: 8
                                                  }}
                                                />
                                              ) : (
                                                <ExclamationCircleOutlined
                                                  className="px-1"
                                                  style={{
                                                    color:
                                                      theme.current === 'dark'
                                                        ? '#ff85c0'
                                                        : '#eb2f96',
                                                    marginLeft: 8
                                                  }}
                                                />
                                              )}
                                            </Text>

                                            <Space>
                                              <Tooltip title="Edit">
                                                {t.completed == 0 && (
                                                  <EditOutlined
                                                    style={{ color: '#1890ff', cursor: 'pointer' }}
                                                    onClick={() => handleEdit(t, date)}
                                                  />
                                                )}
                                              </Tooltip>
                                              <Tooltip title="Delete">
                                                {t.completed == 0 && (
                                                  <DeleteOutlined
                                                    style={{ color: '#ff4d4f', cursor: 'pointer' }}
                                                    onClick={() => handleDelete(t)}
                                                  />
                                                )}
                                              </Tooltip>
                                            </Space>
                                          </div>
                                          {t.description ? (
                                            <Text style={{ fontSize: '14px' }}>
                                              {t.description || 'No time specified'}
                                            </Text>
                                          ) : (
                                            ''
                                          )}
                                          <Text style={{ fontSize: '11px' }}>
                                            {t.displayTime || 'No time specified'}
                                          </Text>
                                          <Paragraph type="secondary">{t.description}</Paragraph>
                                        </Space>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            }
                            open={visiblePopoverId === `${project.id}_${date.toDateString()}`}
                            onOpenChange={(open) => {
                              if (!showDeleteModal) {
                                setVisiblePopoverId(
                                  open ? `${project.id}_${date.toDateString()}` : null
                                )
                              }
                            }}
                          >
                            <div
                              className={`availability-cell p-2 d-flex align-items-center justify-content-center ${cellClass} ${calendarView === 'month' ? 'calendar-controls month-view' : 'calendar-controls week-view'}`}
                              style={{
                                height: '35px',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                transition: 'all 0.3s ease'
                              }}
                              onClick={() => handleModal(project, date)}
                            >
                              {isAvailable
                                ? '+'
                                : meetingStatus === 'completed'
                                  ? '✓'
                                  : meetingStatus === 'incomplete'
                                    ? '📅'
                                    : '✓'}
                            </div>
                          </Popover>
                        )
                      })}
                    </div>
                  </div>
                ))
              ) : (
                <div className="no-data p-3 text-center">No projects found</div>
              )}
            </div>
          </div>
        )}

        <Card
          title={
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div className="" style={{ textAlign: 'center' }}>
                <span>
                  Today's Meetings <Tag color="green">{todayMeetings.length}</Tag>
                </span>
              </div>
              <div className="" style={{ textAlign: 'end' }}>
                <Button
                  type="text"
                  icon={
                    <Spin spinning={loading}>
                      <ReloadOutlined spin={loading} />
                    </Spin>
                  }
                  onClick={handleMeetingRefresh}
                />
              </div>
            </div>
          }
          style={{
            marginBottom: 10,
            marginTop: 15,
            backgroundColor: 'rgba(240, 247, 240, 0.8)', // Slightly transparent
            borderRadius: 12,
            boxShadow: '0 4px 12px rgba(0, 100, 0, 0.1)', // Green tinted shadow
            border: '1px solid rgba(46, 125, 50, 0.3)', // Subtle green border
            backdropFilter: 'blur(2px)', // Frosted glass effect if supported
            transition: 'all 0.3s ease' // Smooth hover effect
          }}
          bodyStyle={{
            padding: 16,
            background:
              'linear-gradient(to bottom, rgba(240, 247, 240, 0.9), rgba(240, 247, 240, 0.7))' // Gradient background
          }}
        >
          <div
            className=""
            style={{
              maxHeight: 210,
              overflowY: 'auto'
            }}
          >
            {todayMeetings.length > 0 ? (
              todayMeetings.map((m) => (
                <div
                  key={m.id}
                  style={{
                    padding: '12px 16px',
                    margin: '8px 0',
                    borderRadius: 8,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    backgroundColor: 'rgba(255, 255, 255, 0.7)',
                    border: '1px solid rgba(46, 125, 50, 0.2)',
                    boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
                    transition: 'all 0.2s ease',
                    '&:hover': {
                      backgroundColor: 'rgba(255, 255, 255, 0.9)',
                      boxShadow: '0 2px 8px rgba(46, 125, 50, 0.1)'
                    }
                  }}
                >
                  <Text
                    strong
                    style={{
                      fontSize: 15,
                      flex: 1,
                      minWidth: 50,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis'
                      // color: '#2e7d32' // Darker green for text
                    }}
                  >
                    {m.title.toUpperCase()}
                  </Text>

                  <Text style={{ flex: 1, minWidth: 100 }}>
                    <Tag color={m.completed === 1 ? 'green' : 'red'}>
                      {m.completed === 1 ? 'Completed' : 'Scheduled'}
                    </Tag>
                  </Text>

                  {m.employee_names && (
                    <div
                      style={{
                        fontSize: '13px',
                        width: '30%',
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '8px'
                      }}
                    >
                      {m.employee_names.split(',').map((name, index) => (
                        <span
                          key={index}
                          style={{
                            backgroundColor: 'rgba(46, 125, 50, 0.1)',
                            padding: '4px 8px',
                            borderRadius: '12px',
                            color: '#2e7d32',
                            border: '1px solid rgba(46, 125, 50, 0.2)'
                          }}
                        >
                          {name.trim()}
                        </span>
                      ))}
                    </div>
                  )}

                  <Text
                    style={{
                      flex: 1,
                      minWidth: 120,
                      color: '#689f38' // Medium green
                    }}
                  >
                    📅 {dayjs.utc(m.date).local().format('MMM D, YYYY')}
                  </Text>

                  <Text
                    style={{
                      flex: 1,
                      minWidth: 100,
                      color: '#388e3c', // Rich green
                      fontWeight: 500
                    }}
                  >
                    🕒 {dayjs(m.start_time, 'HH:mm:ss').format('h:mm A')} –{' '}
                    {m.end_time ? dayjs(m.end_time, 'HH:mm:ss').format('h:mm A') : 'N/A'}
                  </Text>
                </div>
              ))
            ) : (
              <div
                style={{
                  padding: 16,
                  textAlign: 'center',
                  color: '#689f38',
                  fontStyle: 'italic'
                }}
              >
                No meetings scheduled for today.
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Create Modal*/}
      <Modal
        open={showModal}
        onCancel={() => {
          setshowModal(false)
          setstartTime(dayjs().set('hour', 9).set('minute', 30))
          setendTime(null)
          setMeetingStatus('scheduled')
        }}
        title={
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontWeight: 'bold', fontSize: 18 }}>Set Meeting Time</div>
            {selectedProject && (
              <div style={{ marginTop: 4 }}>
                <h6 className="m-0">
                  Project:{' '}
                  <span
                    style={{
                      fontSize: 14,
                      color: theme.current === 'dark' ? '#a274ff' : '#722ed1',
                      fontWeight: 500
                    }}
                  >
                    {selectedProject.title}
                  </span>
                </h6>
              </div>
            )}
          </div>
        }
        footer={null}
        centered
        styles={{
          body: {
            padding: '24px'
          }
        }}
        className={`${theme.current !== 'light' ? theme.current : ''}`}
      >
        <div style={{ minWidth: 300, display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              padding: '12px 16px',
              backgroundColor: theme.current === 'dark' ? '#2a2a2a' : '#f5f5f5',
              borderRadius: 8
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontWeight: 500 }}>Start:</span>
              <TimePicker
                value={startTime}
                onChange={(time) => {
                  setstartTime(time)
                  if (endTime && time && endTime.isBefore(time)) {
                    setendTime(null)
                  }
                }}
                format="h:mm a"
                placeholder="9:30 AM"
                minuteStep={5}
                showNow={false}
                style={{ width: 100 }}
                defaultOpenValue={dayjs('09:30', 'HH:mm')}
                inputReadOnly
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontWeight: 500 }}>End:</span>
              <TimePicker
                value={endTime}
                onChange={setendTime}
                format="h:mm a"
                minuteStep={5}
                disabled={!startTime}
                showNow={false}
                style={{ width: 100 }}
                inputReadOnly
                disabledTime={() => ({
                  disabledHours: () => (startTime ? [...Array(startTime.hour()).keys()] : []),
                  disabledMinutes: (selectedHour) => {
                    if (startTime && selectedHour === startTime.hour()) {
                      return [...Array(startTime.minute()).keys()]
                    }
                    return []
                  }
                })}
                defaultOpenValue={dayjs(startTime, 'HH:mm')}
              />
            </div>
          </div>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem',
              padding: '1rem',
              background: theme.current === 'light' ? '#f9f9f9' : '',
              borderRadius: '8px',
              boxShadow:
                theme.current === 'light'
                  ? '0 2px 8px rgba(0, 0, 0, 0.1)'
                  : '0 2px 8px rgba(255, 255, 255, 0.05)'
            }}
          >
            <label
              htmlFor="description"
              style={{
                fontWeight: 500,
                fontSize: '14px',
                color: `${theme.current === 'dark' ? 'white' : 'black'}`
              }}
            >
              Description
            </label>
            <Input.TextArea
              id="description"
              value={description}
              onChange={(e) => setdescription(e.target.value)}
              placeholder="Enter meeting description"
              autoSize={{ minRows: 4 }}
              style={{ borderRadius: '6px' }}
              maxLength={200}
            />
          </div>
          {/* Enhanced Radio Group with Transitions */}
          <div
            style={{
              marginTop: -10,
              opacity: 0,
              transform: 'translateY(10px)',
              animation: 'fadeInUp 0.3s ease-out forwards',
              animationDelay: '0.1s'
            }}
          >
            <Radio.Group
              onChange={(e) => setMeetingStatus(e.target.value)}
              value={meetingStatus}
              optionType="button"
              buttonStyle="solid"
              style={{
                width: '100%',
                display: 'flex',
                justifyContent: 'center',
                gap: 8
              }}
            >
              <Radio.Button
                value="scheduled"
                style={{
                  transition: 'all 0.3s ease',
                  flex: 1,
                  textAlign: 'center'
                }}
              >
                Scheduled
              </Radio.Button>
              <Radio.Button
                value="completed"
                style={{
                  transition: 'all 0.3s ease',
                  flex: 1,
                  textAlign: 'center'
                }}
              >
                Completed
              </Radio.Button>
            </Radio.Group>
          </div>

          <Button
            type="primary"
            block
            size="large"
            disabled={!startTime || (endTime && endTime.isBefore(startTime))}
            onClick={handleSubmitMeeting}
            loading={loading}
          >
            Confirm Meeting
          </Button>
        </div>
      </Modal>
      {/* ---------------------------- */}

      {/* Edit Modal */}
      <Modal
        open={showEditModal}
        onCancel={() => {
          setshowEditModal(false)
          setstartEditTime(dayjs().set('hour', 9).set('minute', 30))
          setendEditTime(null)
          setMeetingStatus('scheduled')
        }}
        title={
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontWeight: 'bold', fontSize: 18 }}>Set Meeting Time</div>
            {currentMeeting && (
              <div style={{ marginTop: 4 }}>
                <h6 className="m-0">
                  Project:{' '}
                  <span
                    style={{
                      fontSize: 14,
                      color: theme.current === 'dark' ? '#a274ff' : '#722ed1',
                      fontWeight: 500
                    }}
                  >
                    {currentMeeting.title}
                  </span>
                </h6>
              </div>
            )}
          </div>
        }
        footer={null}
        centered
        styles={{
          body: {
            padding: '24px'
          }
        }}
        className={`${theme.current !== 'light' ? theme.current : ''}`}
      >
        <div style={{ minWidth: 300, display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              padding: '12px 16px',
              backgroundColor: theme.current === 'dark' ? '#2a2a2a' : '#f5f5f5',
              borderRadius: 8
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontWeight: 500 }}>Start:</span>
              <TimePicker
                value={startEditTime}
                onChange={(time) => {
                  setstartEditTime(time)
                  if (endTime && time && endTime.isBefore(time)) {
                    setendEditTime(null)
                  }
                }}
                format="h:mm a"
                placeholder="9:30 AM"
                minuteStep={5}
                showNow={false}
                style={{ width: 100 }}
                inputReadOnly
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontWeight: 500 }}>End:</span>
              <TimePicker
                value={endEditTime}
                onChange={setendEditTime}
                format="h:mm a"
                minuteStep={5}
                disabled={!startEditTime}
                showNow={false}
                style={{ width: 100 }}
                inputReadOnly
                disabledTime={() => ({
                  disabledHours: () =>
                    startEditTime ? [...Array(startEditTime.hour()).keys()] : [],
                  disabledMinutes: (selectedHour) => {
                    if (startEditTime && selectedHour === startEditTime.hour()) {
                      return [...Array(startEditTime.minute()).keys()]
                    }
                    return []
                  }
                })}
              />
            </div>
          </div>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem',
              padding: '1rem',
              background: theme.current === 'light' ? '#f9f9f9' : '',
              borderRadius: '8px',
              boxShadow:
                theme.current === 'light'
                  ? '0 2px 8px rgba(0, 0, 0, 0.1)'
                  : '0 2px 8px rgba(255, 255, 255, 0.05)'
            }}
          >
            <label
              htmlFor="description"
              style={{
                fontWeight: 500,
                fontSize: '14px',
                color: `${theme.current === 'dark' ? 'white' : 'black'}`
              }}
            >
              Description
            </label>
            <Input.TextArea
              id="description"
              value={description}
              onChange={(e) => setdescription(e.target.value)}
              placeholder="Enter task description"
              autoSize={{ minRows: 4 }}
              style={{ borderRadius: '6px' }}
              maxLength={200}
            />
          </div>
          {/* Enhanced Radio Group with Transitions */}
          <div
            style={{
              marginTop: -10,
              opacity: 0,
              transform: 'translateY(10px)',
              animation: 'fadeInUp 0.3s ease-out forwards',
              animationDelay: '0.1s'
            }}
          >
            <Radio.Group
              onChange={(e) => setMeetingStatus(e.target.value)}
              value={meetingStatus}
              optionType="button"
              buttonStyle="solid"
              style={{
                width: '100%',
                display: 'flex',
                justifyContent: 'center',
                gap: 8
              }}
            >
              <Radio.Button
                value="scheduled"
                style={{
                  transition: 'all 0.3s ease',
                  flex: 1,
                  textAlign: 'center'
                }}
              >
                Scheduled
              </Radio.Button>
              <Radio.Button
                value="completed"
                style={{
                  transition: 'all 0.3s ease',
                  flex: 1,
                  textAlign: 'center'
                }}
              >
                Completed
              </Radio.Button>
            </Radio.Group>
          </div>

          <Button
            type="primary"
            block
            size="large"
            disabled={!startEditTime || (endEditTime && endEditTime.isBefore(startEditTime))}
            onClick={handleSubmit}
            loading={loading}
          >
            Confirm Meeting
          </Button>
        </div>
      </Modal>
      {/* ---------------------------- */}

      {/* Delete Modal */}
      <Modal
        open={showDeleteModal}
        onCancel={() => setshowDeleteModal(false)}
        footer={[
          <div key="footer-buttons" style={{ display: 'flex', gap: 16, padding: '0 24px 24px' }}>
            <Button
              key="cancel"
              onClick={() => setshowDeleteModal(false)}
              style={{
                borderRadius: 6,
                padding: '0 20px',
                height: 36,
                flex: 1 // Makes buttons equal width
              }}
            >
              Cancel
            </Button>
            ,
            <Button
              key="delete"
              type="primary"
              danger
              onClick={handleDeleteSubmit}
              loading={deleteLoading}
              style={{
                borderRadius: 6,
                padding: '0 20px',
                height: 36,
                flex: 1 // Makes buttons equal width
              }}
            >
              Delete Meeting
            </Button>
          </div>
        ]}
        centered
        closable={false}
        className={`delete-confirmation-modal ${theme.current !== 'light' ? theme.current : ''}`}
        styles={{
          body: {
            padding: '24px',
            textAlign: 'center'
          },
          header: {
            borderBottom: 0,
            padding: '24px 24px 0'
          },
          footer: {
            borderTop: 0,
            padding: 0
          }
        }}
      >
        <div
          style={{
            animation: 'fadeIn 0.3s ease-out',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 16
          }}
        >
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: '50%',
              background: theme.current === 'dark' ? '#2a2a2a' : '#fff2f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 8
            }}
          >
            <ExclamationCircleFilled
              style={{
                fontSize: 36,
                color: theme.current === 'dark' ? '#ff7875' : '#ff4d4f'
              }}
            />
          </div>

          <h3
            style={{
              margin: 0,
              color: theme.current === 'dark' ? '#fff' : '#000',
              fontWeight: 600,
              fontSize: 20
            }}
          >
            Delete Meeting?
          </h3>

          <p
            style={{
              margin: 0,
              color: theme.current === 'dark' ? 'rgba(255, 255, 255, 0.65)' : 'rgba(0, 0, 0, 0.65)',
              fontSize: 14,
              lineHeight: 1.5,
              maxWidth: 360
            }}
          >
            Are you sure you want to permanently delete the meeting titled
            <span
              style={{
                color: theme.current === 'dark' ? '#ff7875' : '#ff4d4f',
                fontWeight: 500,
                margin: '0 4px'
              }}
            >
              "{currentMeeting?.title}"
            </span>
            ?
          </p>
        </div>
      </Modal>

      {/* -------------------------------- */}
      <style jsx>{`
        /* Scrollbar Styles */
        ::-webkit-scrollbar {
          width: 3px;
          height: 6px;
        }
        ::-webkit-scrollbar-track {
          background: ${theme.current === 'dark' ? '#2a2a2a' : '#f5f5f5'};
          border-radius: 10px;
        }
        ::-webkit-scrollbar-thumb {
          background: ${theme.current === 'dark' ? '#a274ff' : '#722ed1'};
          border-radius: 10px;
          transition: background 0.2s;
        }
        ::-webkit-scrollbar-thumb:hover {
          background: ${theme.current === 'dark' ? '#8a5cf6' : '#5a1db1'};
        }

        /* Cell Status Styles */
        .busy-meeting-cell {
          background-color: ${theme.current === 'dark' ? '#2a1215' : '#fff1f0'};
          color: ${theme.current === 'dark' ? '#ff7875' : '#ff4d4f'};
        }
        /* Bright & Clear Meeting Cell Styles */
        .available-meeting-cell {
          background-color: #f8f8f8;
          color: #808080;
          font-weight: bold;
          border: 1px solid #d9d9d9;
          border-radius: 6px;
        }

        .completed-meeting-cell {
          background-color: #2ed7ac;
          color: white;
          font-weight: bold;
          // border: 2px solid #87e8de;
          // box-shadow: 0 0 6px rgba(54, 207, 201, 0.5);
        }

        .incomplete-meeting-cell {
          background-color: #faf6e3;
          color: #d4380d;
          font-weight: bold;
          border: 1px solid black;
          border-radius: 6px;
        }

        .no-meeting-cell {
          background-color: #e0e0e0;
          color: #595959;
          font-style: italic;
        }

        .sunday-meeting-cell {
          background-color: #e4e4e4;
          color: #808080;
          font-weight: bold;
          // border: 1px solid #a0c4b4;
          border-radius: 6px;
        }

        /* Popover Styles */
        .completed-meeting-item {
          background-color: ${theme.current === 'dark' ? '#1d371b' : '#f6ffed'} !important;
          border-left: 3px solid ${theme.current === 'dark' ? '#3a5a40' : '#b7eb8f'} !important;
        }

        .incomplete-meeting-item {
          background-color: ${theme.current === 'dark' ? '#2c1618' : '#fff2f8'} !important;
          border-left: 3px solid ${theme.current === 'dark' ? '#5a3a5a' : '#ffadd2'} !important;
        }

        /* Animations */
        .rotate-svg {
          animation: rotate 1s linear;
        }

        @keyframes rotate {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }

        /* Status Indicators */
        .status-indicator {
          display: inline-block;
          width: 8px;
          height: 8px;
          border-radius: 50%;
          margin-right: 8px;
        }

        .status-completed {
          background: ${theme.current === 'dark' ? '#95de64' : '#52c41a'};
        }

        .status-incomplete {
          background: ${theme.current === 'dark' ? '#ff85c0' : '#eb2f96'};
        }
      `}</style>
    </div>
  )
}

export default Meeting
