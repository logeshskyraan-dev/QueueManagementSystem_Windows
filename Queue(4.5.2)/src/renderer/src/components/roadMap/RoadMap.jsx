import React, { useContext, useEffect, useState } from 'react'
import '../taskManager/task.css'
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

const { RangePicker } = DatePicker

const RoadMap = () => {
  const { theme } = useContext(ThemeContext)
  const { projectslist } = useTask()
  const [loading, setLoading] = useState(false)
  const [teamLeaders, setteamLeaders] = useState([])
  const [teammembers, setteammembers] = useState([])
  const [employees, setemployees] = useState([])
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isModalOpen2, setIsModalOpen2] = useState(false)

  const [selectedStatus, setSelectedStatus] = useState('notes') // Default status
  const [filterSelectedStatus, setFilterSelectedStatus] = useState('All') // Default status

  const [projects, setProjectList] = useState([])
  const [data, setData] = useState({ description: '' })
  const [form] = Form.useForm()
  const [form2] = Form.useForm()
  const [searchTerm, setSearchTerm] = useState('')
  const { auth } = useAuth()
  const [projectTypeedit, setProjectTypeedit] = useState('')

  const [isRotating, setIsRotating] = useState(false)
  const [teams, setteams] = useState([])
  const showModal = () => {
    setIsModalOpen(true)
  }
  const [pendingcharCount, setpendingCharCount] = useState(0)

  const handlependingInputChange = (e) => {
    const text = e.target.value
    setpendingCharCount(text.length) // Dynamically update the character count
  }

  const showModal2 = (data) => {
    form2.resetFields()
    setData({})
    console.log('data', data)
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
        teamLeader: data.emp_id,
        employeeslist: data.project_members?.split(',') // Ensure this is correctly mapped
      })

      setSelectedStatus(data.status)
      setData(updatedData)
      setProjectTypeedit(data.projectType)
      setIsModalOpen2(true)
    }, 100)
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

  const maxChars = 350

  const handleInputChange = (e) => {
    const text = e.target.value
    setCharCount(text.length) // Dynamically update the character count
  }

  const handleInputChange2 = (e) => {
    const { name, value } = e.target

    setData((prevData) => ({
      ...prevData,
      [name]: value
    }))
    setCharCount(value.length) // Update character count if applicable
  }
  useEffect(() => {
    Employeelist()
    getProjects()
  }, [])

  useEffect(() => {
    if (Array.isArray(projectslist) && projectslist.length > 0) {
      getProjects(projectslist)
    } else {
      getProjects()
    }
  }, [projectslist])

  async function getProjects(projectslist = []) {
    let result
    try {
      if (Array.isArray(projectslist) && projectslist.length > 0) {
        result = projectslist
      } else {
        const res = await axios.get('/taskmanager/getprojectlist', {
          params: {
            status: 'notes'
          }
        })
        result = res.data.data
      }
      console.log('result', result)

      setProjectList(result)

      const res2 = await axios.get('/taskmanager/teamlist')
      setteams(res2.data.data)
    } catch (err) {
      console.error('Error fetching projects:', err)
      message.error({
        content: 'Failed to load projects. Please try again later.',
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
      setemployees(res.data)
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
      employeeslist,
      hold_description,
      pending_description
    } = values

    try {
      const response = await axios.post('/taskmanager/addnewproject', {
        title: title,
        description: description,
        status: 'notes',
        project_members:
          Array.isArray(employeeslist) && employeeslist.length > 0 ? employeeslist.join(',') : '',
        start_date: startDate,
        end_date: endDate,
        hold_description: hold_description || '',
        pending_description: pending_description || ''
      })

      if (response.status === 200) {
        message.success({
          content: 'Project Created successfully!',
          className: `${theme.current !== 'light' ? theme.current : ''}`
        })(false)
        form.resetFields()
        setCharCount(0) // Reset character count
        setSelectedStatus('Upcoming') // Reset status after successful submission
        getProjects(projectslist)
      }
    } catch (error) {
      console.error('Error:', error)
      message.error({
        content: 'Failed to create the project. Please try again.',
        className: `${theme.current !== 'light' ? theme.current : ''}`
      })
    } finally {
      setLoading(false) // Re-enable submission
      setIsModalOpen(false)
    }
  }
  const handleSubmit2 = async (values) => {
    console.log(values)

    if (loading) return
    setLoading(true)
    const {
      startDate,
      endDate,
      title,
      description,
      employeeslist,
      hold_description,
      pending_description
    } = values

    try {
      const response = await axios.post('/taskmanager/updatenewproject', {
        project_id: data.id,
        title,
        description,
        status: selectedStatus.toLowerCase(),
        project_members:
          Array.isArray(employeeslist) && employeeslist.length > 0 ? employeeslist.join(',') : '',
        start_date: startDate,
        end_date: endDate,
        hold_description: hold_description || '',
        pending_description: pending_description || ''
      })

      if (response.status === 200) {
        message.success({
          content: 'Project Updated successfully!',
          className: `${theme.current !== 'light' ? theme.current : ''}`
        })

        setIsModalOpen2(false)
        form2.resetFields()
        setCharCount(0)
        setSelectedStatus('Upcoming') // Optional: reset or persist
        getProjects(projectslist)
      }
    } catch (error) {
      console.error('Error:', error)
      message.error({
        content: 'Failed to update the project. Please try again.',
        className: `${theme.current !== 'light' ? theme.current : ''}`
      })
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit3 = async (id) => {
    if (loading) return // Prevent duplicate submissions

    setLoading(true) // Set loading to true to disable further submissions
    const task = projects.find((t) => t.id === id)
    const emp_id = task.emp_id // Step 2: Extract emp_id

    try {
      const response = await axios.delete(`/taskmanager/deleteproject/${id}`, { emp_id: emp_id })

      if (response.status === 200) {
        message.success({
          content: 'Project Deleted successfully!',
          className: `${theme.current !== 'light' ? theme.current : ''}`
        })
        getProjects()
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

  const [selectedTeam, setSelectedTeam] = useState(null)

  const filteredTasks = projects.filter((item) => {
    const matchesSearch =
      item.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.employer_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.status.toLowerCase().includes(searchTerm.toLowerCase())

    const matchesStatus =
      filterSelectedStatus.toLowerCase() === 'all' ||
      item.status.toLowerCase() === filterSelectedStatus.toLowerCase()

    const matchesTeam = selectedTeam ? Number(item.team_id) === Number(selectedTeam) : true

    return matchesSearch && matchesStatus && matchesTeam // Now includes `matchesStatus`
  })

  const statusCounts = projects.reduce((counts, task) => {
    const matchesTeam = selectedTeam ? Number(task.team_id) === Number(selectedTeam) : true

    if (matchesTeam) {
      counts[task.status] = (counts[task.status] || 0) + 1
    }
    return counts
  }, {})

  const allTasksCount = Object.values(statusCounts).reduce((total, current) => total + current, 0)

  const buttonColors = {
    All: '#17a2b8',
    Upcoming: '#1890ff',
    Ongoing: '#faad14',
    Pending: '#ff4d4f',
    Completed: '#52c41a',
    Hold: '#b09b63'
  }

  const handleRefresh = () => {
    setIsRotating(true)
    setTimeout(() => setIsRotating(false), 1000)
    getProjects()
  }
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
          className={`d-flex flex-wrap ${auth.role === 'admin' ? 'justify-content-center' : 'justify-content-end'}  w-100 align-self-center gap-2`}
          style={{ position: 'relative' }}
        >
          {/* Search Input with Icon */}
          <div
            style={{ position: 'relative', minWidth: '30%', maxWidth: '26%', width: '60%' }}
            className="mb-2"
          >
            <Input
              placeholder="Search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                width: '100%',
                paddingRight: '40px',
                color: theme.color,
                backgroundColor: theme.backgroundColor,
                height: '35px'
              }}
            />
            <svg
              width="20"
              height="20"
              viewBox="0 0 33 33"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              style={{
                position: 'absolute',
                top: '50%',
                right: '10px',
                transform: 'translateY(-50%)',
                cursor: 'pointer'
              }}
            >
              <path
                d="M31.5896 28.8035L25.5418 22.7544C30.0713 16.7057 28.8397 8.13029 22.791 3.60084C16.7423 -0.928615 8.16697 0.302865 3.63746 6.35158C-0.892049 12.4003 0.339552 20.9757 6.38826 25.5051C11.2479 29.1442 17.9245 29.1458 22.7858 25.509L28.8363 31.5594C29.5966 32.3197 30.8293 32.3197 31.5896 31.5594C32.35 30.799 32.35 29.5663 31.5896 28.806V28.8035ZM14.6424 24.3412C9.26784 24.3412 4.91089 19.9843 4.91089 14.6097C4.91089 9.23507 9.2679 4.87811 14.6424 4.87811C20.017 4.87811 24.374 9.23507 24.374 14.6097C24.3683 19.9819 20.0147 24.3355 14.6424 24.3412Z"
                fill="blue"
              />
            </svg>
          </div>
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
          {['All', 'Upcoming', 'Ongoing', 'Pending', 'Completed', 'Hold'].map((status) => {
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
        <div className=" accordion w-100 container h-50 p-0" id="accordionExample2">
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
            <span className="header-item d-flex align-items-center " style={{ width: '20%' }}>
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

            <span className="header-item " style={{ width: '30%' }}>
              Deadline
            </span>

            <span className="header-item" style={{ width: '40%' }}>
              Project Members
            </span>

            <span className="header-item text-end" style={{ width: '7%' }}>
              Status
            </span>
          </div>

          {/* Accordion List */}
          <div className="scrollable-accordion h-50 ">
            <div className="pe-2">
              {filteredTasks.length > 0 ? (
                filteredTasks.map((item) => (
                  <Badge.Ribbon
                    text={
                      item.status === 'ongoing'
                        ? 'Ongoing'
                        : item.status === 'hold'
                          ? 'Hold'
                          : item.status === 'completed'
                            ? 'Completed'
                            : item.status === 'upcoming'
                              ? 'Upcoming'
                              : item.status === 'pending'
                                ? 'Pending'
                                : ''
                    }
                    color={
                      item.status === 'ongoing'
                        ? '#faad14'
                        : item.status === 'hold'
                          ? '#b09b63'
                          : item.status === 'completed'
                            ? '#52c41a'
                            : item.status === 'upcoming'
                              ? '#1e3a8a'
                              : item.status === 'pending'
                                ? '#ff4d4f'
                                : ''
                    }
                    key={item.id}
                    style={{ position: 'absolute', zIndex: 10, width: '80px' }}
                  >
                    <div className="accordion-item accordion-item-style mb-2">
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
                          <span style={{ fontWeight: 'bold', width: '20%' }}>{item.title}</span>

                          {/* Deadline */}
                          <span
                            style={{
                              fontSize: '14px',
                              width: '30%',
                              fontWeight: '500',
                              color:
                                item.status === 'ongoing'
                                  ? '#faad14'
                                  : item.status === 'hold'
                                    ? '#b09b63'
                                    : item.status === 'completed'
                                      ? '#52c41a'
                                      : item.status === 'upcoming'
                                        ? '#1890ff'
                                        : item.status === 'pending'
                                          ? '#ff4d4f'
                                          : ''
                            }}
                          >
                            {item.start_date
                              ? new Date(item.start_date).toLocaleDateString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric'
                                })
                              : ''}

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

                          {/* Employee Names */}
                          <div
                            style={{
                              fontSize: '15px',
                              width: '30%',
                              display: 'flex',
                              flexWrap: 'wrap',
                              gap: '8px'
                            }}
                          >
                            {item.employee_names ? (
                              item.employee_names.split(',').map((name, index) => (
                                <span
                                  key={index}
                                  style={{
                                    backgroundColor: '#f0f0f0',
                                    padding: '4px 8px',
                                    borderRadius: '8px'
                                  }}
                                >
                                  {name.trim()}
                                </span>
                              ))
                            ) : (
                              <span style={{ color: '#999' }}>No members</span>
                            )}
                          </div>
                        </button>
                      </h2>

                      <div
                        id={`collapse${item.id}`}
                        className="accordion-collapse collapse"
                        data-bs-parent="#accordionExample2"
                        aria-labelledby={`heading${item.id}`}
                        style={{
                          backgroundColor: theme.backgroundColorSecondary,
                          color: theme.color
                        }}
                      >
                        <div className="accordion-body">
                          {/* Main Description */}
                          <p style={{ marginBottom: '1rem' }}>{item.description}</p>

                          {/* Hold Reason (only when status is 'hold') */}
                          {item.status === 'hold' && item.hold_description && (
                            <div
                              style={{
                                padding: '10px 15px',
                                backgroundColor: '#fff5f5',
                                borderLeft: '4px solid #ff4d4f',
                                borderRadius: '4px',
                                marginBottom: '1rem'
                              }}
                            >
                              <strong style={{ color: '#ff4d4f' }}>Hold Reason:</strong>
                              <p style={{ margin: 0 }}>{item.hold_description}</p>
                            </div>
                          )}

                          {/* Hold Reason (only when status is 'hold') */}
                          {item.status === 'pending' && item.pending_description && (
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

                          {/* Action Buttons */}
                          <div className="d-flex justify-content-end">
                            {auth.role === 'user' &&
                              auth.is_team_lead !== 0 &&
                              item.is_admin !== 'admin' && (
                                <Button
                                  type="primary"
                                  style={{ marginRight: '10px' }}
                                  onClick={() => showModal2(item)}
                                >
                                  Edit
                                </Button>
                              )}
                            {auth.role === 'admin' && item.status !== 'request' && (
                              <Button
                                type="primary"
                                style={{ marginRight: '10px' }}
                                onClick={() => showModal2(item)}
                              >
                                Edit
                              </Button>
                            )}
                            <Popconfirm
                              title="Are you sure to delete this task?"
                              onConfirm={() => handleSubmit3(item.id)}
                              overlayClassName={`${theme.current !== 'light' ? theme.current : ''}`}
                              onCancel={() =>
                                message.info({
                                  content: 'Deletion canceled',
                                  className: `${theme.current !== 'light' ? theme.current : ''}`
                                })
                              }
                              okText="Yes"
                              cancelText="No"
                            >
                              {(auth.is_team_lead !== 0 && item.is_admin !== 'admin') ||
                              auth.role === 'admin' ? (
                                <Button danger>Delete</Button>
                              ) : null}
                            </Popconfirm>
                          </div>
                        </div>
                      </div>
                    </div>
                  </Badge.Ribbon>
                ))
              ) : (
                <div
                  className="container d-flex align-items-center justify-content-center "
                  style={{ marginTop: '5%' }}
                >
                  <div className="text-center">
                    <img
                      loading="lazy"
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

        {/* Floating Add Button */}
        {(auth.role === 'admin' || auth.is_team_lead === 1) && (
          <div
            className="floating-add-button"
            onClick={showModal}
            role="button"
            tabIndex={0}
            aria-label="Add Project"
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
            <span> Add Project</span>
          </div>
        )}
      </div>

      {/* Modal for Adding Project */}
      <Modal
        title={
          <div style={{ padding: '3px', fontSize: '18px', fontWeight: '600' }}>Project Details</div>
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
        className={`${theme.current !== 'light' ? theme.current : ''}`}
        wrapClassName="custom-modal-wrap"
      >
        <Form
          form={form}
          initialValues={{ description: '' }} // Set initial values for the form
          onFinish={handleSubmit} // Only use onFinish
          layout="vertical"
        >
          {' '}
          <div className="p-3">
            {/* Project Title */}
            <Form.Item
              name="title"
              label="Project Title"
              rules={[{ required: true, message: 'Please enter the project title!' }]}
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
            >
              <textarea
                rows={5}
                className={`${theme.current !== 'light' ? theme.current : ''} form-control`}
                placeholder="Add Description"
                maxLength={maxChars}
                onChange={handleInputChange}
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

            <Form.Item
              name="employeeslist"
              label="Employees List"
              // rules={[{ required: true, message: 'Please select at least one member!' }]}
            >
              <Select
                mode="multiple" // 🔸 Make it a multiselect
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
                options={employees.map((member) => ({
                  value: member.emp_id,
                  label: `${member.name} - ${member.team_name}`,
                  children: `${member.name} - ${member.team_name}`
                }))}
              />
            </Form.Item>

            {/* Status Buttons
            <Form.Item name="status" label="Project Status">
              <div style={{ display: 'flex', gap: '10px' }}>
                {['Upcoming', 'Ongoing', 'Pending', 'Completed', 'Hold'].map((status) => {
                  const buttonColors = {
                    Upcoming: '#1890ff',
                    Ongoing: '#faad14',
                    Pending: '#ff4d4f',
                    Completed: '#52c41a',
                    Hold: '#b09b63'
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
                        backgroundColor: isSelected ? buttonColors[status] : theme.backgroundColor,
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
            </Form.Item> */}
            {selectedStatus === 'Hold' && (
              <>
                {/* Pending Description */}
                <Form.Item name="hold_description" label="Project Hold Reason">
                  <textarea
                    rows={5}
                    className={`${theme.current !== 'light' ? theme.current : ''} form-control`}
                    placeholder="Add Hold Description"
                    maxLength={maxChars}
                    onChange={handlependingInputChange}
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
              </>
            )}
            {selectedStatus === 'Pending' && (
              <>
                {/* Pending Description */}
                <Form.Item name="pending_description" label="Project Pending Reason">
                  <textarea
                    rows={5}
                    className={`${theme.current !== 'light' ? theme.current : ''} form-control`}
                    placeholder="Add Reason"
                    maxLength={maxChars}
                    onChange={handlependingInputChange}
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
              </>
            )}
            {/* Project Duration */}
            <Form.Item name="duration" label="Project Duration">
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
                Submit
              </Button>
            </div>
          </div>
        </Form>
      </Modal>

      <Modal
        title={
          <div style={{ padding: '3px', fontSize: '18px', fontWeight: '600' }}>
            Edit Project Details
          </div>
        }
        visible={isModalOpen2}
        onCancel={() => setIsModalOpen2(false)}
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
        className={`${theme.current !== 'light' ? theme.current : ''}`}
        wrapClassName="custom-modal-wrap"
      >
        <Form form={form2} onFinish={handleSubmit2} layout="vertical">
          <div className="p-3">
            {/* Title */}
            <Form.Item
              name="title"
              label="Project Title"
              rules={[{ required: true, message: 'Please enter the project title!' }]}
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

            {/* Description */}
            <Form.Item
              name="description"
              label="Project Description"
              rules={[{ required: true, message: 'Please add a description!' }]}
            >
              <textarea
                rows={5}
                className={`${theme.current !== 'light' ? theme.current : ''} form-control`}
                placeholder="Add Description"
                maxLength={maxChars}
                onChange={handleInputChange2}
                value={form2.getFieldValue('description')}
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

            {/* Members */}
            <Form.Item
              name="employeeslist"
              label="Employees List"
              // rules={[{ required: true, message: 'Please select at least one member!' }]}
            >
              <Select
                mode="multiple"
                showSearch
                style={{ width: '100%' }}
                placeholder="Search to Select"
                className={`${theme.current !== 'light' ? theme.current : ''}`}
                popupClassName={`${theme.current !== 'light' ? theme.current : ''}`}
                optionFilterProp="children"
                filterSort={(a, b) =>
                  (a?.children ?? '').toLowerCase().localeCompare((b?.children ?? '').toLowerCase())
                }
                options={employees.map((member) => ({
                  value: member.emp_id,
                  label: `${member.name} - ${member.team_name}`,
                  children: `${member.name} - ${member.team_name}`
                }))}
              />
            </Form.Item>

            {/* Status Buttons */}
            <Form.Item name="status" label="Project Status">
              <div style={{ display: 'flex', gap: '10px' }}>
                {['Upcoming', 'Ongoing', 'Pending', 'Completed', 'Hold'].map((status) => {
                  const buttonColors = {
                    Upcoming: '#1890ff',
                    Ongoing: '#faad14',
                    Pending: '#ff4d4f',
                    Completed: '#52c41a',
                    Hold: '#b09b63'
                  }

                  const isSelected = selectedStatus?.toLowerCase() === status.toLowerCase()

                  return (
                    <Button
                      key={status}
                      onClick={() => {
                        setSelectedStatus(status)
                        form2.setFieldsValue({ status })
                      }}
                      style={{
                        backgroundColor: isSelected ? buttonColors[status] : theme.backgroundColor,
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

            {/* Hold Description (conditionally shown) */}
            {(selectedStatus === 'hold' || selectedStatus === 'Hold') && (
              <Form.Item name="hold_description" label="Project Hold Reason">
                <textarea
                  rows={5}
                  className={`${theme.current !== 'light' ? theme.current : ''} form-control`}
                  placeholder="Add Hold Description"
                  maxLength={maxChars}
                  onChange={handlependingInputChange}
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
            )}

            {/* Pending Description (conditionally shown) */}
            {(selectedStatus === 'pending' || selectedStatus === 'Pending') && (
              <Form.Item name="pending_description" label="Project Pending Reason">
                <textarea
                  rows={5}
                  className={`${theme.current !== 'light' ? theme.current : ''} form-control`}
                  placeholder="Add Reason Description"
                  maxLength={maxChars}
                  onChange={handlependingInputChange}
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
            )}

            {/* Duration */}
            <Form.Item name="duration" label="Project Duration">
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
                    const startDate = dayjs(dates[0]).unix()
                    const endDate = dayjs(dates[1]).unix()
                    form2.setFieldsValue({ startDate, endDate })
                  }
                }}
              />
            </Form.Item>

            <Form.Item name="startDate" style={{ display: 'none' }}>
              <Input type="hidden" />
            </Form.Item>
            <Form.Item name="endDate" style={{ display: 'none' }}>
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
                Submit
              </Button>
            </div>
          </div>
        </Form>
      </Modal>
    </div>
  )
}

export default RoadMap
