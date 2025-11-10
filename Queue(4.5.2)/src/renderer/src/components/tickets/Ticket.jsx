import React, { useContext, useEffect, useRef, useState } from 'react'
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
import { useTicket } from '../../context/TicketContext'
import { ArrowUpOutlined, InfoCircleOutlined } from '@ant-design/icons'
import './ticket.css'
import { useClickedId } from '../../context/ClickedIdsContext'

const { Search } = Input

const { RangePicker } = DatePicker

const Ticket = () => {
  const { theme } = useContext(ThemeContext)
  const { auth } = useAuth()
  const { clickedId, flashClickedId } = useClickedId()
  const itemRefs = useRef({})

  const [isRotating, setIsRotating] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const { tickets, setTickets } = useTicket()
  const [teams, setteams] = useState([])
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [teamLeaders, setteamLeaders] = useState([])
  const [loading, setLoading] = useState(false)
  const [selectedEmployee, setSelectedEmployee] = useState(null)

  const handleRefresh = () => {
    setIsRotating(true)
    setTimeout(() => setIsRotating(false), 1000)
    getTicketets()
  }

  useEffect(() => {
    getTicketets()
  }, [])
  async function getTicketets(taskslist = []) {
    try {
      let result
      if (Array.isArray(taskslist) && taskslist.length > 0) {
        result = taskslist
      } else {
        const res = await axios.get('/taskmanager/getticketlist')
        result = res.data.data
      }

      if (auth.role === 'admin') {
        const filtertask = result

        setTickets(filtertask)
      } else if (auth.role === 'user' && auth.is_team_lead == 1) {
        const filtertask = result.filter(
          (item) => item.assigned_emp_id == auth.emp_id || item.emp_id == auth.emp_id
        )
        setTickets(filtertask)
      } else if (auth.role === 'hr') {
        const filtertask = result.filter(
          (item) => item.assigned_emp_id == auth.emp_id || item.emp_id == auth.emp_id
        )
        setTickets(filtertask)
      } else {
        const filtertask = result.filter((item) => item.emp_id == auth.emp_id)
        setTickets(filtertask)
      }
      if (auth.role == 'admin') {
        const res2 = await axios.get('/taskmanager/teamlist')
        setteams(res2.data.data)
      }
    } catch (err) {
      console.error('Error fetching tasks:', err)
      message.error({
        content: 'Failed to load tasks. Please try again later.',
        className: `${theme.current !== 'light' ? theme.current : ''}`
      })
    }
  }
  // -------------Employee List---------------//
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
  const [currentData, setcurrentData] = useState([])
  const showModal = (data) => {
    setIsModalOpen(true)
    setcurrentData(data)
    setSelectedEmployee(data.assigned_emp_id || null) // ✅ pre-select if exists
    Employeelist()
  }
  const handleTicketCancel = () => {
    setIsModalOpen(false)
    setIsModalOpen3(false)
    setTicketType('')
    setTicketText('')
    setSelectedEmployee(null) // 🔄 Clear selection
  }

  const handleTickteSubmit = async () => {
    try {
      setLoading(true)

      if (!selectedEmployee) {
        message.warning('Select an Employee to Assign ')

        return
      }
      // Replace with your actual API call
      await axios.put('/taskmanager/ticket_moving', {
        id: currentData.id,
        emp_id: auth.emp_id, // adjust as per your structure
        assigned_emp_id: selectedEmployee,
        previous_emp_id: currentData.assigned_emp_id || ''
      })

      message.success('Ticket Moved successfully')
      getTicketets()
      setIsModalOpen(false)
    } catch (error) {
      console.error('Ticket submission failed', error)
      message.error('Something went wrong while submitting the ticket')
    } finally {
      setLoading(false)
    }
  }

  // ----------------Ticket Solved -----------------------//

  const handleMarkAsSolved = async (ticket) => {
    try {
      const response = await axios.put('/taskmanager/ticket_status', {
        id: ticket.id,
        emp_id: ticket.emp_id
      })
      if (response.data.result === 1) {
        message.success('Ticket marked as solved')
        getTicketets()
      } else {
        message.error(response.data.message || 'Failed to update status')
      }
    } catch (error) {
      console.error('Status update failed', error)
      message.error('Something went wrong')
    }
  }
  // --------------------------------------------------------------------//

  const ticketButtonColors = {
    All: '#17a2b8',
    Raised: '#faad14',
    Moved: '#ff4d4f',
    Solved: '#52c41a'
  }
  const [filterSelectedStatus, setFilterSelectedStatus] = useState('All')

  const filteredTickets = tickets.filter((item) => {
    const matchesSearch =
      item.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.employer_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.status?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (auth.role === 'admin' &&
        item.assigned_employee_name?.toLowerCase().includes(searchTerm.toLowerCase()))

    const matchesStatus =
      filterSelectedStatus.toLowerCase() === 'all' ||
      item.status?.toLowerCase() === filterSelectedStatus.toLowerCase()

    return matchesSearch && matchesStatus
  })

  // Step 1: Start from the full list
  const roleBasedTickets =
    auth.role === 'admin'
      ? tickets
      : tickets.filter(
          (item) => item.emp_id === auth.emp_id || item.assigned_emp_id === auth.emp_id
        )

  // Step 2: Build status counts from full role-based set
  const ticketStatusCounts = roleBasedTickets.reduce((counts, ticket) => {
    const status = ticket.status?.toLowerCase()
    counts[status] = (counts[status] || 0) + 1
    return counts
  }, {})

  const allTicketsCount = roleBasedTickets.length

  // Step 3: Apply visible filters (search + selected status)
  const visibleTickets = roleBasedTickets.filter((item) => {
    const matchesSearch =
      item.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.employer_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.status?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (auth.role === 'admin' &&
        item.assigned_employee_name?.toLowerCase().includes(searchTerm.toLowerCase()))

    const matchesStatus =
      filterSelectedStatus.toLowerCase() === 'all' ||
      item.status?.toLowerCase() === filterSelectedStatus.toLowerCase()

    return matchesSearch && matchesStatus
  })

  const showTicketModal = () => {
    setIsModalOpen3(true)
  }
  const [isModalOpen3, setIsModalOpen3] = useState(false)
  const [ticketText, setTicketText] = useState('')
  const TICKET_TYPES = ['Infrastructure', 'Networking', 'Personnel']

  const [ticketType, setTicketType] = useState('') // ✅ define it

  const handleTicketSubmit = async () => {
    try {
      setLoading(true)

      // Replace with your actual API call
      await axios.post('/taskmanager/tickets', {
        emp_id: auth.emp_id, // adjust as per your structure
        ticket_description: ticketText,
        ticketType: ticketType,
        projectType: 'ticket',
        team_id: auth.team
      })

      message.success('Ticket submitted successfully')
      setTicketText('')
      setTicketType('')
      setIsModalOpen3(false)
    } catch (error) {
      console.error('Ticket submission failed', error)
      message.error('Something went wrong while submitting the ticket')
    } finally {
      setLoading(false)
    }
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
  }, [clickedId, visibleTickets])

  return (
    <div className="container p-3" style={{}}>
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
        <h3
          className="w-100 text-start"
          style={{ color: 'rgb(250, 173, 20)', margin: 0, padding: '5px 0' }}
        >
          Tickets Rising 🎫
        </h3>
        <div
          className={`d-flex flex-wrap ${auth.role === 'admin' ? 'justify-content-center' : 'justify-content-end'}  w-100 align-self-center gap-2`}
          style={{ position: 'relative' }}
        >
          {/* Search Input with Icon */}
          <div
            style={{ position: 'relative', minWidth: '30%', maxWidth: '26%', width: '67%' }}
            className="mb-2"
          >
            <Search
              placeholder="Search"
              allowClear
              enterButton
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                width: '100%',
                color: theme.color,
                backgroundColor: theme.backgroundColor,
                height: '35px'
              }}
            />
            {/* <svg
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
            </svg> */}
          </div>

          {/* Ticket Rising Button (shown only for non-admins) */}
          {auth.role !== 'admin' && (
            <div style={{ width: '33%', textAlign: 'end' }}>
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
          }}
        >
          {['All', 'Raised', 'Moved', 'Solved'].map((status) => {
            const isSelected = filterSelectedStatus === status
            const badgeCount =
              status.toLowerCase() === 'all'
                ? allTicketsCount
                : ticketStatusCounts[status.toLowerCase()] || 0

            return (
              <Button
                key={status}
                className="filter-button h-100"
                onClick={() => setFilterSelectedStatus(status)}
                style={{
                  backgroundColor: isSelected ? ticketButtonColors[status] : theme.statusButtonBg,
                  color: isSelected ? 'white' : ticketButtonColors[status],
                  borderColor: ticketButtonColors[status],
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
                <span
                  style={{
                    backgroundColor: !isSelected ? ticketButtonColors[status] : 'white',
                    color: !isSelected ? 'white' : ticketButtonColors[status],
                    borderColor: isSelected ? 'white' : ticketButtonColors[status]
                  }}
                  className="badge-count"
                >
                  {badgeCount}
                </span>
              </Button>
            )
          })}
        </div>
      </div>
      <div className="" style={{ position: 'relative', marginBottom: '5rem' }}>
        <div className=" accordion w-100 container h-50 p-0" id="accordionExample1">
          {/* Header */}
          <div
            className="accordion-header-row d-flex align-items-center mb-2 px-3 w-100"
            style={{
              backgroundColor: theme.headerBg,
              color: 'white',
              height: '45px',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between'
            }}
          >
            {/* Tickets & Refresh Button */}
            <span className="header-item d-flex align-items-center">
              Tickets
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

            <span className="header-item">Ticket Raised</span>

            {auth.role === 'admin' && <span className="header-item">Asssigned Employee</span>}

            {auth.role === 'admin' && <span className="header-item">Resolved Date</span>}

            {auth.role === 'admin' && <span className="header-item">Ticket Type</span>}

            <span className="header-item text-end" style={{ width: '10%' }}>
              Status
            </span>
          </div>

          {/* Accordion List */}
          <div className="scrollable-accordion h-50">
            <div className="pe-2" id="accordionExample1">
              {visibleTickets.length > 0 ? (
                visibleTickets.map((item) => {
                  const isHighlighted = clickedId === item.id // ✅ single ID

                  return (
                    <Badge.Ribbon
                      text={
                        item.status === 'raised'
                          ? 'Raised'
                          : item.status === 'moved'
                            ? 'Moved'
                            : item.status === 'solved'
                              ? 'Solved'
                              : ''
                      }
                      color={
                        item.status === 'raised'
                          ? '#faad14'
                          : item.status === 'moved'
                            ? '#ff4d4f'
                            : item.status === 'solved'
                              ? '#52c41a'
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
                        <h2 className="accordion-header" id={`heading${item.id}`}>
                          <button
                            className="accordion-button collapsed "
                            type="button"
                            data-bs-toggle="collapse"
                            data-bs-target={`#collapse${item.id}`}
                            aria-expanded="false"
                            aria-controls={`collapse${item.id}`}
                            style={{ backgroundColor: theme.backgroundColor, color: theme.color }}
                          >
                            {/* Employee Name */}
                            <div className="d-flex justify-content-between w-100">
                              {/* Employer Name */}
                              <div style={{ width: `${auth.role === 'admin' ? '10%' : '45%'}` }}>
                                <span style={{ fontSize: '15px' }}>{item.employer_name}</span>
                              </div>

                              {/* Raised Date */}
                              <div style={{ width: '10%' }}>
                                <span
                                  style={{
                                    fontSize: '14px',
                                    fontWeight: '500',
                                    color:
                                      item.status === 'raised'
                                        ? '#faad14'
                                        : item.status === 'moved'
                                          ? '#ff4d4f'
                                          : item.status === 'solved'
                                            ? '#52c41a'
                                            : ''
                                  }}
                                >
                                  {item.status !== 'request' ? formatTime(item.created_at) : ''}
                                </span>
                              </div>

                              {/* Assigned Employee */}
                              <div style={{ width: '15%' }}>
                                <span style={{ fontSize: '15px' }}>
                                  {auth.role === 'admin' ? item.assigned_employee_name || '' : ''}
                                </span>
                              </div>

                              {/* Solved Date */}
                              <div style={{ width: '12%' }}>
                                {auth.role === 'admin' && (
                                  <span
                                    style={{
                                      fontSize: '14px',
                                      fontWeight: '500',
                                      color:
                                        item.status === 'raised'
                                          ? '#faad14'
                                          : item.status === 'moved'
                                            ? '#ff4d4f'
                                            : item.status === 'solved'
                                              ? '#52c41a'
                                              : ''
                                    }}
                                  >
                                    <span
                                      style={{
                                        fontSize: '14px',
                                        fontWeight: '500',
                                        color:
                                          item.status === 'raised'
                                            ? '#faad14'
                                            : item.status === 'moved'
                                              ? '#ff4d4f'
                                              : item.status === 'solved'
                                                ? '#52c41a'
                                                : ''
                                      }}
                                    >
                                      {item.solved_at
                                        ? dayjs(item.solved_at).format('DD MMM YYYY')
                                        : ''}
                                    </span>
                                  </span>
                                )}
                              </div>
                              {/* Ticket Type */}
                              <div style={{ width: '13%' }}>
                                {auth.role === 'admin' && item.ticketType && (
                                  <Badge
                                    count={
                                      item.ticketType.charAt(0).toUpperCase() +
                                      item.ticketType.slice(1)
                                    }
                                    style={{
                                      backgroundColor: '#1890ff',
                                      color: '#fff',
                                      fontSize: 12,
                                      padding: '0 8px',
                                      borderRadius: '12px'
                                    }}
                                  />
                                )}
                              </div>

                              {/* Spacer */}
                              <div style={{ width: '5%' }}></div>
                            </div>
                          </button>
                        </h2>
                        <div
                          id={`collapse${item.id}`}
                          className="accordion-collapse collapse"
                          data-bs-parent="#accordionExample1"
                          aria-labelledby={`heading${item.id}`}
                          style={{
                            backgroundColor: theme.backgroundColorSecondary,
                            color: theme.color
                          }}
                        >
                          <div className="accordion-body">
                            <p>{item.ticket_description}</p>
                            <div className="d-flex justify-content-end">
                              {/* For Admin */}
                              {auth.role === 'admin' && item.status !== 'solved' && (
                                <Button
                                  type="primary"
                                  style={{ marginRight: '10px' }}
                                  onClick={() => showModal(item)}
                                >
                                  Move
                                </Button>
                              )}

                              {/* Admin */}
                              <Popconfirm
                                title="Are you sure to Solve this task?"
                                onConfirm={() => handleMarkAsSolved(item)}
                                overlayClassName={`${theme.current !== 'light' ? theme.current : ''}`}
                                onCancel={() =>
                                  message.info({
                                    content: 'Canceled',
                                    className: `${theme.current !== 'light' ? theme.current : ''}`
                                  })
                                }
                                okText="Yes"
                                cancelText="No"
                              >
                                {auth.role === 'admin' && item.status !== 'solved' && (
                                  <Button
                                    type="primary"
                                    style={{ backgroundColor: '#52c41a', borderColor: '#52c41a' }}
                                  >
                                    Solved
                                  </Button>
                                )}
                              </Popconfirm>
                              {/* ------------------- */}

                              {/* For TL */}

                              <Popconfirm
                                title="Are you sure to Solve this task?"
                                onConfirm={() => handleMarkAsSolved(item)}
                                overlayClassName={`${theme.current !== 'light' ? theme.current : ''}`}
                                onCancel={() =>
                                  message.info({
                                    content: 'Canceled',
                                    className: `${theme.current !== 'light' ? theme.current : ''}`
                                  })
                                }
                                okText="Yes"
                                cancelText="No"
                              >
                                {auth.is_team_lead == '1' &&
                                  item.assigned_emp_id === auth.emp_id &&
                                  item.status !== 'solved' && (
                                    <Button
                                      type="primary"
                                      style={{ backgroundColor: '#52c41a', borderColor: '#52c41a' }}
                                      disabled={!item.assigned_employee_name} // ❌ Disable if no assignment
                                    >
                                      Solved
                                    </Button>
                                  )}
                              </Popconfirm>
                              {/* ------------------ */}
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

      {/* Move Modal */}
      <Modal
        title={<h3 style={{ margin: 0, fontWeight: 600, padding: '1rem' }}>🎫 Ticket Moving</h3>}
        open={isModalOpen}
        centered // ✅ This centers the modal vertically
        footer={null} // Hide default footer
        onCancel={handleTicketCancel}
        bodyStyle={{ paddingTop: 12, paddingBottom: 12 }}
        className={`${theme.current !== 'light' ? theme.current : ''}`}
      >
        <Form
          layout="vertical"
          className="px-3"
          // onFinish={handleTickteSubmit}
        >
          <Form.Item
            label={
              <span style={{ fontWeight: 500, fontSize: 14 }}>
                Select an Employee to move the Ticket
              </span>
            }
            required
          >
            <Select
              value={selectedEmployee}
              onChange={(value) => setSelectedEmployee(value)}
              showSearch
              style={{ width: '100%' }}
              placeholder="Search to Select"
              optionFilterProp="children"
              className={`${theme.current !== 'light' ? theme.current : ''}`}
              popupClassName={`${theme.current !== 'light' ? theme.current : ''}`}
              filterOption={(input, option) =>
                (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
              }
              filterSort={(optionA, optionB) =>
                (optionA?.label ?? '')
                  .toLowerCase()
                  .localeCompare((optionB?.label ?? '').toLowerCase())
              }
              options={teamLeaders.map((leader) => ({
                value: leader.emp_id,
                label: leader.name.trim() // remove extra space
              }))}
            />
          </Form.Item>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <Button onClick={handleTicketCancel}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={loading} onClick={handleTickteSubmit}>
              Submit
            </Button>
          </div>
        </Form>
      </Modal>

      {/* Rising the ticket */}
      <Modal
        title={<h3 style={{ margin: 0, fontWeight: 600, padding: '1rem' }}>🎫 Raise a Ticket</h3>}
        open={isModalOpen3}
        centered
        footer={null}
        onCancel={handleTicketCancel}
        bodyStyle={{ paddingTop: 12, paddingBottom: 12 }}
        // add a theme class to the modal content
        className={
          theme.current === 'dark' ? 'dark-modal' : theme.current === 'nature' ? 'nature-modal' : ''
        }
        // change mask (overlay) color when dark so the glassy modal stands out
        maskStyle={theme.current === 'dark' ? { backgroundColor: 'rgba(0,0,0,0.55)' } : undefined}
        wrapClassName="custom-modal-wrap"
      >
        <Form layout="vertical" className="px-3" onFinish={handleTicketSubmit}>
          {/* Ticket Type Dropdown */}
          <Form.Item
            label={
              <span
                style={{
                  fontWeight: 500,
                  fontSize: 14,
                  color: `${theme.current === 'dark' ? 'white' : 'black'}`
                }}
              >
                Ticket Type
              </span>
            }
            required
          >
            <Select
              placeholder="Select ticket type"
              value={ticketType}
              dropdownStyle={{ color: 'black' }}
              onChange={(value) => setTicketType(value)}
            >
              <Option value="infrastructure">Infrastructure</Option>
              <Option value="networking">Networking</Option>
              <Option value="personal">Personal</Option>
            </Select>
          </Form.Item>

          {/* Ticket Description */}
          <Form.Item
            label={
              <span
                style={{
                  fontWeight: 500,
                  fontSize: 14,
                  color: `${theme.current === 'dark' ? 'white' : 'black'}`
                }}
              >
                Describe your issue
              </span>
            }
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

          {/* Action Buttons */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <Button onClick={handleTicketCancel}>Cancel</Button>
            <Button
              type="primary"
              htmlType="submit"
              loading={loading}
              disabled={!ticketText.trim() || !ticketType}
            >
              Submit
            </Button>
          </div>

          {/* Info Section */}
          <div
            style={{
              marginTop: '1rem',
              fontSize: 13,
              color: '#666',
              display: 'flex',
              alignItems: 'flex-start',
              gap: 6
            }}
          >
            <InfoCircleOutlined style={{ color: '#1890ff', fontSize: 16, marginTop: 2 }} />
            <span>
              A <strong>ticket</strong> is a request raised to the IT or Admin team when you face an
              issue or need support. For example, problems with your computer, network,
              infrastructure, or personnel-related concerns. Please provide clear details in the
              description so the respective team can resolve your request quickly.
            </span>
          </div>
        </Form>
      </Modal>
    </div>
  )
}

export default Ticket
