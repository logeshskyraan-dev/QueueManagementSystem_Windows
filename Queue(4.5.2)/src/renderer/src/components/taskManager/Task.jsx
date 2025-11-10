import React, { useContext, useEffect, useRef, useState } from 'react'
import './task.css'
import {
  Button,
  Modal,
  Form,
  message,
  DatePicker,
  Select,
  Input,
  Badge,
  Popconfirm,
  Radio
} from 'antd'
import moment from 'moment'
import dayjs from 'dayjs'
import axios from '../../config/Axiosconfig'
import { useAuth } from '../../context/AuthContext'
import { useTask } from '../../context/TaskContext'

import no_data_found from '../../assets/images/no_data_found.png'
import { ThemeContext } from '../../App'
import { Link } from 'react-router-dom'
import NotifyMessageAudio from '../../assets/audio/NotifyMessage.mp3'
import { ServerURL, EndConnectionURL } from '../../utils/MainUrl'
import { formatTime } from '../../utils/FormatTime'
import { ArrowUpOutlined } from '@ant-design/icons'
import { useNotifications } from '../../context/NotificationsStore'
import { useClickedId } from '../../context/ClickedIdsContext'

const { RangePicker } = DatePicker
const { Search } = Input

const Task = () => {
  const { theme } = useContext(ThemeContext)
  const { taskslist } = useTask()
  const { clickedId, flashClickedId } = useClickedId()
  const itemRefs = useRef({})

  const { setAllNotifications, notifications, taskCount, ticketCount, markAsRead } =
    useNotifications()

  const [loading, setLoading] = useState(false)
  const [teamLeaders, setteamLeaders] = useState([])
  const [teammembers, setteammembers] = useState([])
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isModalOpen2, setIsModalOpen2] = useState(false)
  const [isModalOpen3, setIsModalOpen3] = useState(false)
  const [ticketText, setTicketText] = useState('')

  const [selectedStatus, setSelectedStatus] = useState('Assigned') // Default status
  const [filterSelectedStatus, setFilterSelectedStatus] = useState('All') // Default status

  const [tasks, settasks] = useState([])
  const [data, setData] = useState({ description: '' })
  const [form] = Form.useForm()
  const [form2] = Form.useForm()
  const [searchTerm, setSearchTerm] = useState('')
  const { auth } = useAuth()
  const [projectType, setProjectType] = useState('notes')
  const [projectTypeedit, setProjectTypeedit] = useState('')

  const [isRotating, setIsRotating] = useState(false)

  const [teams, setteams] = useState([])
  const showModal = () => {
    setIsModalOpen(true)
  }
  const showModal2 = (data) => {
    form2.resetFields()
    setData({})

    setTimeout(() => {
      const formattedStartDate = data.start_date ? dayjs(data.start_date) : null
      const formattedEndDate = data.end_date ? dayjs(data.end_date) : null

      const updatedData = {
        ...data,
        duration: [formattedStartDate, formattedEndDate],
        startDate: formattedStartDate ? formattedStartDate.unix() : null,
        endDate: formattedEndDate ? formattedEndDate.unix() : null
      }

      form2.setFieldsValue({
        ...updatedData,
        teamLeader: data.emp_id
      })

      setSelectedStatus(data.status)
      setData(updatedData)
      setProjectTypeedit(data.projectType)
      setIsModalOpen2(true)
      setCharCount(data.description.length)
    }, 100)
  }

  const showTicketModal = () => {
    setIsModalOpen3(true)
  }

  const handleTicketCancel = () => {
    setIsModalOpen3(false)
    setTicketText('')
  }

  const handleCancel = () => {
    setIsModalOpen(false)
    setSelectedStatus('')
    form.resetFields() // Reset all fields
    setCharCount(0) // Reset character count when canceling the modal
  }
  const handleCancel2 = () => {
    form2.resetFields() // Reset all fields
    setIsModalOpen2(false)
    setCharCount(0) // Reset character count when canceling the modal
  }

  const [charCount, setCharCount] = useState(0)
  const [charCount1, setCharCount1] = useState(0)

  const maxChars = 350
  const [pendingcharCount, setpendingCharCount] = useState(0)

  const handleInputChange = (e) => {
    const text = e.target.value
    setCharCount(text.length) // Dynamically update the character count
  }
  const handleInputnotesChange = (e) => {
    const text = e.target.value
    setCharCount1(text.length) // Dynamically update the character count
  }

  const handlependingInputChange = (e) => {
    const text = e.target.value
    setpendingCharCount(text.length) // Dynamically update the character count
  }

  const handleInputChange2 = (e) => {
    const { name, value } = e.target

    setData((prevData) => ({
      ...prevData,
      [name]: value
    }))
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

  useEffect(() => {
    Employeelist()
    getTask()
  }, [])

  useEffect(() => {
    if (Array.isArray(taskslist) && taskslist.length > 0) {
      getTask(taskslist)
    } else {
      getTask()
    }
  }, [taskslist])

  async function getTask(taskslist = []) {
    try {
      let result
      if (Array.isArray(taskslist) && taskslist.length > 0) {
        result = taskslist
      } else {
        const res = await axios.get('/taskmanager/gettasklist')
        result = res.data.data
      }

      if (auth.role === 'admin') {
        const filtertask = result.filter(
          (item) =>
            (item.is_admin === 'admin' || item.status === 'request') &&
            item.projectType !== 'leave' &&
            item.projectType !== 'halfdayleave'
        )

        settasks(filtertask)
      } else if (auth.role === 'user' && auth.is_team_lead == 1) {
        const filtertask = result.filter(
          (item) =>
            (item.team_id == auth.team || item.emp_id == auth.emp_id) &&
            item.projectType !== 'leave' &&
            item.projectType !== 'halfdayleave'
        )
        settasks(filtertask)
      } else {
        const filtertask = result.filter(
          (item) =>
            item.emp_id == auth.emp_id &&
            item.projectType !== 'leave' &&
            item.projectType !== 'halfdayleave'
        )
        settasks(filtertask)
      }
      const res2 = await axios.get('/taskmanager/teamlist')
      setteams(res2.data.data)
    } catch (err) {
      console.error('Error fetching tasks:', err)
      message.error({
        content: 'Failed to load tasks. Please try again later.',
        className: `${theme.current !== 'light' ? theme.current : ''}`
      })
    }
  }

  async function Employeelist() {
    try {
      const res = await axios.get('/api/employees')

      const filteredData = res.data.filter((item) => item.is_team_lead === 1)
      const filteredteamMembers = res.data.filter(
        // (item) => item.team === auth.team && item.emp_id !== auth.emp_id && item.role !== 'admin'
        (item) => item.team === auth.team && item.role !== 'admin'
      )
      setteamLeaders(filteredData)
      setteammembers(filteredteamMembers)
    } catch (err) {
      console.error('Error fetching employees:', err)
      message.error({
        content: 'Failed to load employees. Please try again later.',
        className: `${theme.current !== 'light' ? theme.current : ''}`
      })
    }
  }

  useEffect(() => {
    if (isModalOpen) {
      document.body.classList.add('modal-open')
    } else {
      document.body.classList.remove('modal-open')
    }

    return () => {
      document.body.classList.remove('modal-open')
    }
  }, [isModalOpen])

  useEffect(() => {
    form.setFieldsValue({ status: form.getFieldValue('status') })
  }, [form])

  const handleSubmit = async (values) => {
    if (loading) return

    setLoading(true)
    const {
      startDate,
      endDate,
      title,
      description,
      teamLeader,
      projectType,
      pending_description,
      notes
    } = values

    let team_idResult
    if (auth.is_team_lead == 1) {
      team_idResult = teammembers.filter((item) => item.emp_id === teamLeader)
    } else if (auth.role === 'admin') {
      team_idResult = teamLeaders.filter((item) => item.emp_id === teamLeader)
    }

    const team_id = team_idResult[0]?.team || null
    const is_admin = auth.role === 'admin' ? 1 : 2
    if (!title.trim() || !description.trim()) {
      setLoading(false)
      return message.warning('Enter a valid title and description')
    }

    try {
      const response = await axios.post('/taskmanager/addproject', {
        title: projectType === 'leave' || projectType === 'halfdayleave' ? 'Leave' : title,
        description: description,
        emp_id: teamLeader || auth.emp_id,
        status:
          projectType === 'assigning'
            ? selectedStatus
            : projectType === 'notes'
              ? 'notes'
              : 'request',
        projectType: projectType,
        start_date: startDate,
        end_date: endDate,
        team_id: projectType === 'assigning' ? team_id : projectType === 'notes' ? null : auth.team,
        is_admin: is_admin,
        pending_description: pending_description || '',
        notes: notes || ''
      })

      if (response.status === 200) {
        let successMessage = ''

        if (projectType === 'assigning') {
          successMessage = 'Project assigned successfully!'
        } else if (projectType === 'notes') {
          successMessage = 'Note added successfully!'
        } else if (projectType === 'request') {
          successMessage = 'Request submitted successfully!'
        } else {
          successMessage = 'Action completed successfully!'
        }

        message.success({
          content: successMessage,
          className: `${theme.current !== 'light' ? theme.current : ''}`
        })

        setIsModalOpen(false)
        form.resetFields() // Reset the form after successful submission
        setCharCount(0) // Reset character count
        setSelectedStatus('Assigned') // Reset status after successful submission
        getTask(taskslist)
      }
    } catch (error) {
      console.error('Error:', error)
      message.error({
        content: 'Failed to assign the project. Please try again.',
        className: `${theme.current !== 'light' ? theme.current : ''}`
      })
    } finally {
      setLoading(false) // Re-enable submission
    }
  }
  const handleSubmit2 = async (values) => {
    // Prevent duplicate submissions
    if (loading) return

    setLoading(true) // Set loading to true to disable further submissions

    const {
      startDate,
      endDate,
      title,
      description,
      pending_description,
      teamLeader,
      projectType,
      notes
    } = values
    let team_idResult
    if (auth.is_team_lead == 1) {
      team_idResult = teammembers.filter((item) => item.emp_id === teamLeader)
    } else if (auth.role === 'admin') {
      team_idResult = teamLeaders.filter((item) => item.emp_id === teamLeader)
    }
    const team_id = team_idResult[0]?.team || null

    const is_admin = auth.role === 'admin' ? 1 : 2
    if (!title.trim() || !description.trim()) {
      setLoading(false)
      return message.warning('Enter a valid title and description')
    }
    try {
      const response = await axios.post('/taskmanager/updateproject', {
        id: data.id,
        title: title,
        projectType: projectTypeedit,
        description: description,
        emp_id: teamLeader || auth.emp_id,
        status:
          projectType === 'assigning'
            ? selectedStatus
            : projectType === 'notes'
              ? 'notes'
              : 'request',
        start_date: startDate, // Pass start date
        end_date: endDate,
        team_id: projectType === 'assigning' ? team_id : projectType === 'notes' ? null : auth.team,
        is_admin: is_admin,
        pending_description: pending_description,
        notes: notes
      })

      if (response.status === 200) {
        message.success({
          content: 'Project assigned successfully!',
          className: `${theme.current !== 'light' ? theme.current : ''}`
        })
        setIsModalOpen2(false)

        form.resetFields()
        setCharCount(0)
        setSelectedStatus('Assigned')
        getTask(taskslist)
      }
    } catch (error) {
      console.error('Error:', error)
      message.error({
        content: 'Failed to assign the project. Please try again.',
        className: `${theme.current !== 'light' ? theme.current : ''}`
      })
    } finally {
      setLoading(false) // Re-enable submission
    }
  }
  const handleSubmit3 = async (id) => {
    if (loading) return // Prevent duplicate submissions

    setLoading(true) // Set loading to true to disable further submissions
    const task = tasks.find((t) => t.id === id)
    const emp_id = task.emp_id // Step 2: Extract emp_id

    try {
      const response = await axios.delete(`/taskmanager/deletetask/${id}`, { emp_id: emp_id })

      if (response.status === 200) {
        message.success({
          content: 'Project Deleted successfully!',
          className: `${theme.current !== 'light' ? theme.current : ''}`
        })
        getTask()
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

  const handleTickteSubmit = async () => {
    try {
      setLoading(true)

      // Replace with your actual API call
      await axios.post('/taskmanager/tickets', {
        emp_id: auth.emp_id, // adjust as per your structure
        ticket_description: ticketText,
        projectType: 'ticket',
        team_id: auth.team
      })

      message.success('Ticket submitted successfully')
      setTicketText('')
      setIsModalOpen3(false)
    } catch (error) {
      console.error('Ticket submission failed', error)
      message.error('Something went wrong while submitting the ticket')
    } finally {
      setLoading(false)
    }
  }

  const [selectedTeam, setSelectedTeam] = useState(null)

  const filteredTasks = tasks.filter((item) => {
    const matchesSearch =
      (item.title?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
      (item.employer_name?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
      (item.status?.toLowerCase() || '').includes(searchTerm.toLowerCase())

    const matchesStatus =
      filterSelectedStatus.toLowerCase() === 'all' ||
      (item.status?.toLowerCase() || '') === filterSelectedStatus.toLowerCase()

    const matchesTeam = selectedTeam ? Number(item.team_id) === Number(selectedTeam) : true

    return matchesSearch && matchesStatus && matchesTeam
  })

  const statusCounts = tasks.reduce((counts, task) => {
    const matchesTeam = selectedTeam ? Number(task.team_id) === Number(selectedTeam) : true

    if (matchesTeam) {
      counts[task.status] = (counts[task.status] || 0) + 1
    }
    return counts
  }, {})

  const allTasksCount = Object.values(statusCounts).reduce((total, current) => total + current, 0)

  const buttonColors = {
    All: '#17a2b8',
    Assigned: '#1890ff',
    Ongoing: '#faad14',
    Onhold: '#8c8c8c',
    Pending: '#ff4d4f',
    Completed: '#52c41a',
    Notes: '#b09b63',
    Request: '#1e3a8a'
  }

  const handleRefresh = () => {
    setIsRotating(true)
    setTimeout(() => setIsRotating(false), 1000)
    getTask()
  }
  useEffect(() => {
    if (!clickedId) return

    const el = itemRefs.current[clickedId]
    if (el) {
      setTimeout(() => {
        el.scrollIntoView({
          behavior: 'smooth',
          block: 'center'
        })
      }, 100)
    }
  }, [clickedId, filteredTasks])
  return (
    <div className="container" style={{ marginBottom: '' }}>
      {/* Accordion */}
      <div
        className="custom-filter-container"
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '10px',
          position: 'relative',
          padding: ' 0px 12px'
        }}
      >
        <div
          className={`d-flex flex-wrap justify-content-center  w-100 align-self-center gap-2`}
          style={{ position: 'relative' }}
        >
          {/* Search Input with Icon */}
          <div
            style={{ position: 'relative', minWidth: '30%', maxWidth: '26%', width: '100%' }}
            className="mb-2"
          >
            <Search
              placeholder="Search"
              allowClear
              enterButton
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onSearch={(value) => console.log('search:', value)}
              style={{
                width: '100%',
                color: theme.color,
                backgroundColor: theme.backgroundColor,
                height: '35px'
              }}
            />
          </div>

          {/* Ticket Rising Button (shown only for non-admins)
          {auth.role !== 'admin' && (
            <div style={{ width: '40%', textAlign: 'end' }}>
              <div className="mb-2">
                <Button
                  onClick={showTicketModal}
                  style={{
                    backgroundColor: '#ff851b',
                    borderColor: '#ff7700',
                    color: 'white',
                    height: '35px'
                  }}
                  icon={<ArrowUpOutlined />}
                >
                  Ticket Raising
                </Button>
              </div>
            </div>
          )} */}

          {auth.role === 'admin' && (
            <Select
              placeholder="Filter by Team"
              allowClear
              style={{
                width: '15rem',
                minWidth: 'fit-content',
                height: '35px',
                paddingLeft: '10px'
                // marginTop:"10px"
              }}
              onChange={(value) => setSelectedTeam(value)}
              className={`${theme.current !== 'light' ? theme.current : ''} custom-input`}
              popupClassName={`${theme.current !== 'light' ? theme.current : ''}`}
            >
              {teams.map((team) => (
                <Select.Option key={team.id} value={team.id}>
                  {team.name}
                </Select.Option>
              ))}
            </Select>
          )}
        </div>
        <div
          style={{
            display: 'flex',
            height: 'fit-content',
            gap: '5px',
            flexWrap: 'wrap',
            marginLeft: '1%',
            justifyContent: 'center',
            alignItems: 'center'
            // marginBottom: '1rem',
          }}
          className=""
        >
          {[
            'All',
            'Assigned',
            'Ongoing',
            'Onhold',
            'Pending',
            'Completed',
            ...(auth.role === 'admin' || auth.is_team_lead === 1 ? ['Notes'] : []),
            ...(auth.role === 'admin' || auth.is_team_lead === 1 ? ['Request'] : [])
          ].map((status) => {
            const isSelected = filterSelectedStatus === status
            const badgeCount =
              status.toLowerCase() === 'all'
                ? allTasksCount
                : statusCounts[status.toLowerCase()] || 0

            return (
              <Button
                key={status}
                className="filter-button h-100"
                onClick={() => setFilterSelectedStatus(status)}
                style={{
                  backgroundColor: isSelected ? buttonColors[status] : theme.statusButtonBg,
                  color: isSelected ? 'white' : buttonColors[status],
                  borderColor: buttonColors[status],
                  borderRadius: '5px',
                  fontWeight: 'bold',
                  padding: '5px 10px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  width: '120px',
                  minHeight: '2rem'
                }}
                aria-label={`Filter by ${status} status`}
              >
                {status}
                {badgeCount > 0 && (
                  <span
                    style={{
                      backgroundColor: !isSelected ? buttonColors[status] : 'white',
                      color: !isSelected ? 'white' : buttonColors[status],
                      borderColor: isSelected ? 'white' : buttonColors[status]
                    }}
                    className="badge-count"
                  >
                    {badgeCount}
                  </span>
                )}
              </Button>
            )
          })}
        </div>
      </div>

      <div className="" style={{ position: 'relative' }}>
        {/* Floating Add Button */}
        {(auth.role === 'admin' || auth.is_team_lead === 1) && (
          <div
            className="floating-add-button"
            onClick={showModal}
            role="button"
            tabIndex={0}
            aria-label="Add Task"
          >
            {' '}
            <svg
              xmlns="http://www.w3.org/2000/svg"
              shapeRendering="geometricPrecision"
              textRendering="geometricPrecision"
              imageRendering="optimizeQuality"
              fillRule="evenodd"
              clipRule="evenodd"
              viewBox="0 0 512 512"
            >
              <path
                fill="white"
                d="M256 0c141.387 0 256 114.614 256 256 0 141.387-114.613 256-256 256C114.614 512 0 397.387 0 256 0 114.614 114.614 0 256 0zm122.257 255.999v.004c0 12.532-10.321 22.794-22.79 22.794h-76.671v79.628c0 12.531-10.266 22.79-22.794 22.79h-.004c-12.531 0-22.793-10.324-22.793-22.79v-79.628h-76.668c-12.469 0-22.794-10.316-22.794-22.794v-.004c0-12.478 10.257-22.793 22.794-22.793h76.668V153.58c0-12.466 10.319-22.793 22.793-22.793h.004c12.475 0 22.794 10.258 22.794 22.793v79.626h76.671c12.533 0 22.79 10.267 22.79 22.793z"
              />
            </svg>
            <span> Add Task</span>
          </div>
        )}
        <div className=" accordion w-100 container h-50 p-0" id="accordionExample">
          {/* Header */}
          <div
            className="accordion-header-row d-flex align-items-center mb-2 px-3 w-100"
            style={{
              backgroundColor: theme.headerBg,
              color: 'white',
              height: '45px',
              display: 'flex',
              flexWrap: 'wrap'
            }}
          >
            {/* Projects & Refresh Button */}
            <span className="header-item d-flex align-items-center " style={{ width: '40%' }}>
              Projects
              <Link
                className="ms-2"
                style={{ textDecoration: 'none', color: 'white' }}
                onClick={handleRefresh}
              >
                <svg
                  viewBox="0 0 24 24"
                  className={isRotating ? 'rotate-svg' : ''}
                  width="20"
                  height="20"
                >
                  <path
                    fill="none"
                    stroke="#fff"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M17.651 7.65a7.131 7.131 0 0 0-12.68 3.15M18.001 4v4h-4m-7.652 8.35a7.13 7.13 0 0 0 12.68-3.15M6 20v-4h4"
                  />
                </svg>
              </Link>
            </span>

            <span className="header-item " style={{ width: '28%' }}>
              Deadline
            </span>

            <span className="header-item" style={{ width: '24%' }}>
              Employee
            </span>

            <span className="header-item text-end" style={{ width: '7%' }}>
              Status
            </span>
          </div>

          {/* Accordion List */}
          <div className="scrollable-accordion h-50 ">
            <div className="pe-2">
              {filteredTasks.length > 0 ? (
                filteredTasks.map((item) => {
                  const isHighlighted = clickedId === item.id // ✅ single ID
                  return (
                    <Badge.Ribbon
                      text={
                        item.status === 'ongoing'
                          ? 'Ongoing'
                          : item.status === 'pending'
                            ? 'Pending'
                            : item.status === 'onhold'
                              ? 'Onhold'
                              : item.status === 'completed'
                                ? 'Completed'
                                : item.status === 'assigned'
                                  ? 'Assigned'
                                  : item.status === 'notes'
                                    ? 'Notes'
                                    : item.status === 'request'
                                      ? 'Request'
                                      : ''
                      }
                      color={
                        item.status === 'ongoing'
                          ? '#faad14'
                          : item.status === 'pending'
                            ? '#ff4d4f'
                            : item.status === 'onhold'
                              ? '#8c8c8c'
                              : item.status === 'completed'
                                ? '#52c41a'
                                : item.status === 'assigned'
                                  ? '#1890ff'
                                  : item.status === 'notes'
                                    ? '#b09b63'
                                    : item.status === 'request'
                                      ? '#1e3a8a'
                                      : ''
                      }
                      key={item.id}
                      style={{ position: 'absolute', zIndex: 10, width: '80px' }}
                    >
                      <div
                        ref={(el) => (itemRefs.current[item.id] = el)} // ✅ store each ref
                        className="accordion-item accordion-item-style mb-2"
                        style={{
                          border: isHighlighted ? '2px solid #1890ff' : '1px solid transparent',
                          boxShadow: isHighlighted ? '0 0 8px rgba(24,144,255,0.6)' : 'none',
                          borderRadius: '6px'
                        }}
                      >
                        <h2
                          className="accordion-header"
                          id={`heading${item.id}`}
                          style={{ position: 'relative' }}
                        >
                          <button
                            className="accordion-button collapsed"
                            type="button"
                            data-bs-toggle="collapse"
                            data-bs-target={`#collapse${item.id}`}
                            aria-expanded="false"
                            aria-controls={`collapse${item.id}`}
                            style={{ backgroundColor: theme.backgroundColor, color: theme.color }}
                          >
                            {/* Project Title */}
                            <span style={{ fontWeight: 'bold', width: '41%' }}>{item.title}</span>

                            {/* Deadline */}
                            <span
                              style={{
                                fontSize: '14px',
                                width: '30%',
                                fontWeight: '500',
                                color:
                                  item.status === 'ongoing'
                                    ? '#faad14'
                                    : item.status === 'pending'
                                      ? '#ff4d4f'
                                      : item.status === 'onhold'
                                        ? '#8c8c8c'
                                        : item.status === 'completed'
                                          ? '#52c41a'
                                          : item.status === 'assigned'
                                            ? '#1890ff'
                                            : item.status === 'notes'
                                              ? '#b09b63'
                                              : ''
                              }}
                            >
                              {item.status === 'request'
                                ? formatTime(item.created_at, item.status)
                                : ''}
                              {/* Show date */}
                              {item.start_date
                                ? new Date(item.start_date).toLocaleDateString('en-US', {
                                    month: 'short',
                                    day: 'numeric',
                                    year: 'numeric'
                                  })
                                : ''}

                              {/* Show end date only if it's different */}
                              {item.start_date &&
                              item.end_date &&
                              new Date(item.start_date).toDateString() !==
                                new Date(item.end_date).toDateString()
                                ? ' - ' +
                                  new Date(item.end_date).toLocaleDateString('en-US', {
                                    month: 'short',
                                    day: 'numeric',
                                    year: 'numeric'
                                  })
                                : ''}

                              <br />

                              {/* Time range */}
                              {item.start_date
                                ? new Date(item.start_date).toLocaleTimeString('en-US', {
                                    hour: '2-digit',
                                    minute: '2-digit'
                                  })
                                : ''}
                              {item.end_date
                                ? ' - ' +
                                  new Date(item.end_date).toLocaleTimeString('en-US', {
                                    hour: '2-digit',
                                    minute: '2-digit'
                                  })
                                : ''}
                            </span>

                            {/* Employee Name */}
                            <span
                              style={{
                                fontSize: '15px',
                                width: '30%'
                              }}
                            >
                              {item.employer_name}
                            </span>
                          </button>
                        </h2>
                        <div
                          id={`collapse${item.id}`}
                          className="accordion-collapse collapse"
                          data-bs-parent="#accordionExample"
                          aria-labelledby={`heading${item.id}`}
                          style={{
                            backgroundColor: theme.backgroundColorSecondary,
                            color: theme.color
                          }}
                        >
                          <div className="accordion-body">
                            <p style={{ marginBottom: '1rem' }}>{item.description}</p>
                            {/* Pending Reason (only when status is 'pending') */}
                            {item.status === 'pending' &&
                              item.pending_description &&
                              auth.is_team_lead === 1 && (
                                <div
                                  style={{
                                    padding: '10px 15px',
                                    backgroundColor: '#fff5f5',
                                    borderLeft: '4px solid #ff4d4f',
                                    borderRadius: '4px',
                                    marginBottom: '1rem'
                                  }}
                                >
                                  <strong style={{ color: '#ff4d4f' }}>Pending Reason:</strong>
                                  <p style={{ margin: 0 }}>{item.pending_description}</p>
                                </div>
                              )}
                            {/* Pending Reason (only when status is 'pending') */}
                            {item.status === 'onhold' && item.notes && auth.is_team_lead === 1 && (
                              <div
                                style={{
                                  padding: '10px 15px',
                                  backgroundColor:
                                    theme.current === 'light'
                                      ? '#f5f5f5' // light gray for light mode
                                      : theme.current === 'dark'
                                        ? '#333333' // dark gray for dark mode
                                        : '#e6f4ea', // light green tint for green palette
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
                                  {item.notes}
                                </p>
                              </div>
                            )}

                            <div className="d-flex justify-content-end">
                              {auth.role === 'user' &&
                                auth.is_team_lead !== 0 &&
                                item.is_admin !== 'admin' && (
                                  <Button
                                    type="primary"
                                    htmlType="submit"
                                    style={{ marginRight: '10px' }}
                                    onClick={() => showModal2(item)}
                                  >
                                    Edit
                                  </Button>
                                )}
                              {auth.role === 'admin' && item.status !== 'request' && (
                                <Button
                                  type="primary"
                                  htmlType="submit"
                                  style={{ marginRight: '10px' }}
                                  onClick={() => showModal2(item)}
                                >
                                  Edit
                                </Button>
                              )}
                              <Popconfirm
                                title={
                                  item.status === 'request'
                                    ? 'Are you sure you want to complete this ticket ?'
                                    : 'Are you sure you want to delete this task ?'
                                }
                                onConfirm={() => handleSubmit3(item.id)}
                                overlayClassName={`${theme.current !== 'light' ? theme.current : ''}`}
                                onCancel={() =>
                                  message.info({
                                    content:
                                      item.status === 'request'
                                        ? 'Marking as Done canceled'
                                        : 'Deletion canceled',
                                    className: `${theme.current !== 'light' ? theme.current : ''}`
                                  })
                                }
                                okText="Yes"
                                cancelText="No"
                              >
                                {auth.is_team_lead !== 0 && item.is_admin !== 'admin' && (
                                  <Button danger>Delete</Button>
                                )}
                                {auth.role === 'admin' && item.status !== 'request' && (
                                  <Button danger>Delete</Button>
                                )}
                                {auth.role === 'admin' && item.status === 'request' && (
                                  <Button
                                    type="primary"
                                    style={{
                                      backgroundColor: '#52c41a',
                                      borderColor: '#52c41a'
                                    }}
                                  >
                                    Done
                                  </Button>
                                )}
                              </Popconfirm>
                            </div>
                          </div>
                        </div>
                      </div>
                    </Badge.Ribbon>
                  )
                })
              ) : (
                <div
                  className="container d-flex align-items-center justify-content-center "
                  style={{ marginTop: '5%' }}
                >
                  <div className="text-center">
                    <img
                      src={no_data_found}
                      alt=""
                      width="80%"
                      height="80%"
                      className="img-fluid"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Modal for Adding Project */}
      <Modal
        title={
          <div style={{ padding: '5px', fontSize: '18px', fontWeight: '600' }}>Assign Project</div>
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
          zIndex: 9999
        }}
        destroyOnClose={true}
        className={
          theme.current === 'dark' ? 'dark-modal' : theme.current === 'nature' ? 'nature-modal' : ''
        }
        // change mask (overlay) color when dark so the glassy modal stands out
        maskStyle={theme.current === 'dark' ? { backgroundColor: 'rgba(0,0,0,0.55)' } : undefined}
        wrapClassName="custom-modal-wrap"
      >
        <Form
          form={form}
          initialValues={{ description: '' }} // Set initial values for the form
          onFinish={handleSubmit} // Only use onFinish
          layout="vertical"
        >
          {' '}
          <div className="p-4" style={{ color: theme.color }}>
            <Form.Item
              name="projectType"
              label="Project Type"
              rules={[{ required: true, message: 'Please select the Project Type!' }]}
              className={theme.current === 'dark' ? 'form-item-dark' : 'form-item-light'}
            >
              <Radio.Group onChange={(e) => setProjectType(e.target.value)} value={projectType}>
                <Radio value="notes" style={{ color: theme.color }}>
                  Project Notes
                </Radio>
                <Radio value="assigning" style={{ color: theme.color }}>
                  Project Assigning
                </Radio>
                {auth.is_team_lead === 1 && (
                  <Radio value="request" style={{ color: theme.color }}>
                    To Manager
                  </Radio>
                )}
              </Radio.Group>
            </Form.Item>

            {/* Team Leaders Select */}
            {projectType === 'assigning' && auth.role === 'admin' && (
              <Form.Item
                name="teamLeader"
                label="Team Leaders List"
                rules={[{ required: true, message: 'Please select a team leader!' }]}
                className={theme.current === 'dark' ? 'form-item-dark' : 'form-item-light'}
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
                    label: `${leader.team_name} - ${leader.name}`,
                    children: `${leader.team_name} - ${leader.name} `
                  }))}
                />
              </Form.Item>
            )}

            {projectType === 'assigning' && auth.is_team_lead == 1 && (
              <Form.Item
                name="teamLeader"
                label="Team Memebers List"
                rules={[{ required: true, message: 'Please select a team leader!' }]}
                className={theme.current === 'dark' ? 'form-item-dark' : 'form-item-light'}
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
                  options={teammembers.map((leader) => ({
                    value: leader.emp_id,
                    label: `${leader.name}`,
                    children: `${leader.team_name} - ${leader.name} `
                  }))}
                />
              </Form.Item>
            )}

            {/* Project Title */}
            <Form.Item
              name="title"
              label="Project Title"
              rules={[{ required: true, message: 'Please enter the project title!' }]}
              className={theme.current === 'dark' ? 'form-item-dark' : 'form-item-light'}
            >
              <input
                type="text"
                className={`${theme.current !== 'light' ? theme.current : ''} form-control`}
                placeholder="Enter Project Title"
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
              label="Project Description"
              rules={[{ required: true, message: 'Please add a description!' }]}
              className={theme.current === 'dark' ? 'form-item-dark' : 'form-item-light'}
            >
              <textarea
                rows={5}
                className={`${theme.current !== 'light' ? theme.current : ''} form-control`}
                placeholder="Add Description"
                // maxLength={maxChars}
                onChange={(e) => {
                  // handleInputChange(e) // Update charCount
                  form.setFieldsValue({ description: e.target.value }) // Sync with form state
                }}
                value={form.getFieldValue('description')}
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

            {/* Project Notes */}
            <Form.Item
              name="notes"
              label="Project Notes"
              className={theme.current === 'dark' ? 'form-item-dark' : 'form-item-light'}
            >
              <textarea
                rows={5}
                className={`${theme.current !== 'light' ? theme.current : ''} form-control`}
                placeholder="Add Description"
                // maxLength={maxChars}
                onChange={(e) => {
                  // handleInputnotesChange(e)
                  form.setFieldsValue({ notes: e.target.value })
                }}
                value={form.getFieldValue('notes')}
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
              {/* <span
                style={{
                  position: 'absolute',
                  top: '2%',
                  right: '2%',
                  fontSize: '12px',
                  color: theme.color
                }}
              >
                {charCount1}/{maxChars}
              </span> */}
            </Form.Item>

            {/* Status Buttons */}
            {projectType === 'assigning' && (
              <Form.Item
                name="status"
                label="Project Status"
                className={theme.current === 'dark' ? 'form-item-dark' : 'form-item-light'}
              >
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

                    const isSelected = selectedStatus == status

                    return (
                      <Button
                        key={status}
                        onClick={() => {
                          setSelectedStatus(status)
                          form.setFieldsValue({ status })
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
            )}

            {selectedStatus === 'Pending' && (
              <>
                {/* Pending Description */}
                <Form.Item
                  name="pending_description"
                  label="Pending Reason"
                  className={theme.current === 'dark' ? 'form-item-dark' : 'form-item-light'}
                >
                  <textarea
                    rows={5}
                    className={`${theme.current !== 'light' ? theme.current : ''} form-control`}
                    placeholder="Add Description"
                    maxLength={maxChars}
                    onChange={(e) => {
                      handlependingInputChange(e)
                      form.setFieldsValue({ pending_description: e.target.value })
                    }}
                    value={form.getFieldValue('pending_description')}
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
                      color: theme.color
                    }}
                  >
                    {pendingcharCount}/{maxChars}
                  </span>
                </Form.Item>
              </>
            )}

            {/* Project Duration */}
            {projectType !== 'request' && (
              <Form.Item
                name="duration"
                label="Project Duration"
                className={theme.current === 'dark' ? 'form-item-dark' : 'form-item-light'}
              >
                <RangePicker
                  showTime={{ format: 'HH:mm' }}
                  format="YYYY-MM-DD HH:mm"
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

                      form.setFieldsValue({
                        startDate,
                        endDate
                      })
                    }
                  }}
                />
              </Form.Item>
            )}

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
                {projectType === 'notes'
                  ? loading
                    ? 'Saving Notes...'
                    : 'Save Notes'
                  : projectType === 'assigning'
                    ? loading
                      ? 'Assigning...'
                      : 'Assign'
                    : projectType === 'request'
                      ? loading
                        ? 'Requesting...'
                        : 'Request'
                      : 'Submit'}
              </Button>
            </div>
          </div>
        </Form>
      </Modal>

      <Modal
        title={
          <div style={{ padding: '5px', fontSize: '18px', fontWeight: '600' }}>Edit Project</div>
        }
        destroyOnClose={true}
        visible={isModalOpen2}
        onCancel={handleCancel2}
        footer={null}
        className={
          theme.current === 'dark' ? 'dark-modal' : theme.current === 'nature' ? 'nature-modal' : ''
        }
        // change mask (overlay) color when dark so the glassy modal stands out
        maskStyle={theme.current === 'dark' ? { backgroundColor: 'rgba(0,0,0,0.55)' } : undefined}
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
        <Form
          form={form2}
          initialValues={{
            title: data.title,
            description_edit: data.description,
            pending_description: data.pending_description,
            teamLeader: data.emp_id, // Assuming emp_id represents the team leader
            projectType: data.projectType,
            status: data.status,
            duration: [moment(data.start_date), moment(data.end_date)], // Use moment for dates
            startDate: data.start_date, // Set initial value
            endDate: data.end_date,
            notes: data.notes
          }}
          onFinish={handleSubmit2}
          layout="vertical"
        >
          <div className="p-4" style={{ color: theme.color }}>
            <Form.Item
              name="projectType"
              label="Project Type"
              className={theme.current === 'dark' ? 'form-item-dark' : 'form-item-light'}
            >
              <Radio.Group onChange={(e) => setProjectTypeedit(e.target.value)} value={projectType}>
                <Radio value="notes" style={{ color: theme.color }}>
                  Project Notes
                </Radio>
                <Radio value="assigning" style={{ color: theme.color }}>
                  Project Assigning
                </Radio>
                {auth.is_team_lead === 1 && (
                  <Radio value="request" style={{ color: theme.color }}>
                    To Manager
                  </Radio>
                )}
              </Radio.Group>
            </Form.Item>

            {projectTypeedit == 'assigning' && auth.role == 'admin' && (
              <Form.Item
                name="teamLeader"
                label="Team Leaders List"
                rules={[{ required: true, message: 'Please select a team leader!' }]}
                className={theme.current === 'dark' ? 'form-item-dark' : 'form-item-light'}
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

            {projectTypeedit == 'assigning' && auth.role == 'user' && auth.is_team_lead === 1 && (
              <Form.Item
                name="teamLeader"
                label="Team Members List"
                rules={[{ required: true, message: 'Please select a team leader!' }]}
                className={theme.current === 'dark' ? 'form-item-dark' : 'form-item-light'}
              >
                <Select
                  showSearch
                  style={{ width: '100%' }}
                  placeholder="Search to Select"
                  optionFilterProp="children"
                  className={theme.current === 'dark' ? 'dark-select' : ''}
                  popupClassName={theme.current === 'dark' ? 'dark-select-dropdown' : ''}
                  filterSort={(optionA, optionB) =>
                    (optionA?.children ?? '')
                      .toLowerCase()
                      .localeCompare((optionB?.children ?? '').toLowerCase())
                  }
                  options={teammembers.map((leader) => ({
                    value: leader.emp_id,
                    label: ` ${leader.name}`
                  }))}
                />
              </Form.Item>
            )}

            {/* Project Title */}
            <Form.Item
              name="title"
              label="Project Title"
              rules={[{ required: true, message: 'Please enter the project title!' }]}
              className={theme.current === 'dark' ? 'form-item-dark' : 'form-item-light'}
            >
              <input
                type="text"
                className="form-control"
                placeholder="Enter Project Title"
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
              label="Project Description"
              rules={[{ required: true, message: 'Please add a description!' }]}
              className={theme.current === 'dark' ? 'form-item-dark' : 'form-item-light'}
            >
              <textarea
                rows={5}
                className="form-control"
                placeholder="Add Description"
                // maxLength={maxChars}
                onChange={(e) => {
                  // handleInputChange(e) // Update charCount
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
              {/* <span
                style={{
                  position: 'absolute',
                  top: '2%',
                  right: '2%',
                  fontSize: '12px',
                  color: 'black'
                }}
              >
                {charCount}/{maxChars}
              </span> */}
            </Form.Item>

            {/* Status Buttons */}
            {projectTypeedit === 'assigning' && (
              <Form.Item
                name="status"
                label="Project Status"
                className={theme.current === 'dark' ? 'form-item-dark' : 'form-item-light'}
              >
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
                          form.setFieldsValue({ status })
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
            )}

            {(selectedStatus === 'Pending' || selectedStatus === 'pending') && (
              <>
                {/* Pending Description */}
                <Form.Item
                  name="pending_description"
                  label="Pending Reason"
                  className={theme.current === 'dark' ? 'form-item-dark' : 'form-item-light'}
                >
                  <textarea
                    rows={5}
                    className="form-control"
                    placeholder="Add Description"
                    value={data.pending_description} // Ensure data.description is updated
                    maxLength={maxChars}
                    onChange={(e) => {
                      const newValue = e.target.value
                      // handlependingInputChange2({
                      //   target: { name: 'pending_description', value: newValue }
                      // })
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
                  {/* <span
                    style={{
                      position: 'absolute',
                      top: '5%',
                      right: '6%',
                      fontSize: '12px',
                      color: 'black'
                    }}
                  >
                    {pendingcharCount}/{maxChars}
                  </span> */}
                </Form.Item>
              </>
            )}
            {/* Project Notes */}
            <Form.Item
              name="notes"
              label="Project Notes"
              className={theme.current === 'dark' ? 'form-item-dark' : 'form-item-light'}
            >
              <textarea
                rows={5}
                className="form-control"
                placeholder="Add Description"
                value={data.notes} // Ensure data.description is updated
                onChange={(e) => {
                  const newValue = e.target.value
                  // handleInputChange2({ target: { name: 'notes', value: newValue } })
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
            {projectTypeedit !== 'request' && (
              <Form.Item
                name="duration"
                label="Project Duration"
                className={theme.current === 'dark' ? 'form-item-dark' : 'form-item-light'}
              >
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
            )}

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
                Update
              </Button>
            </div>
          </div>
        </Form>
      </Modal>

      <Modal
        title={<h3 style={{ margin: 0, fontWeight: 600, padding: '1rem' }}>🎫 Raise a Ticket</h3>}
        open={isModalOpen3}
        centered // ✅ This centers the modal vertically
        footer={null} // Hide default footer
        onCancel={handleTicketCancel}
        bodyStyle={{ paddingTop: 12, paddingBottom: 12 }}
        className={`${theme.current !== 'light' ? theme.current : ''}`}
        wrapClassName="custom-modal-wrap"
      >
        <Form layout="vertical" className="px-3" onFinish={handleTickteSubmit}>
          <Form.Item
            label={<span style={{ fontWeight: 500, fontSize: 14 }}>Describe your issue</span>}
            required
          >
            <Input.TextArea
              rows={6}
              placeholder="Please provide detailed information regarding your concern..."
              value={ticketText}
              onChange={(e) => setTicketText(e.target.value)}
              style={{
                resize: 'none',
                fontSize: 14
              }}
            />
          </Form.Item>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <Button onClick={handleTicketCancel}>Cancel</Button>
            <Button
              type="primary"
              htmlType="submit"
              loading={loading}
              disabled={!ticketText.trim()}
            >
              Submit
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  )
}

export default Task
