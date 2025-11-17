import React, { useContext, useEffect, useRef, useState } from 'react'
import Logo from '../assets/images/logo.svg'
import Profile from '../assets/images/profile.png'
import DownArrow from '../assets/images/down_arrow.svg'
import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import axios from '../config/Axiosconfig'
import {
  Badge,
  Button,
  Collapse,
  Divider,
  Dropdown,
  List,
  message,
  Modal,
  Segmented,
  Space,
  TimePicker
} from 'antd'
import BellIcon from '../assets/images/bell.webp'
import { useNotification } from '../context/NotificationContext'
import { ThemeContext } from '../App'
import { ProfileURL } from '../utils/MainUrl'
import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc'
import { useLoginTimer } from '../context/LoginTimerContext'
import ResponsiveSegments from '../utils/ResponsiveSegments'
import { BellOutlined } from '@ant-design/icons'
import { useNotifications } from '../context/NotificationsStore'
import { formatTime } from '../utils/FormatTime'
import { formatTime as formatLoginTime } from '../utils/FormatLoginTime'
import { useClickedId } from '../context/ClickedIdsContext'
import { div } from 'framer-motion/client'

const { Panel } = Collapse

dayjs.extend(utc)

const Header = ({ onPageChange, currentPage }) => {
  const { elapsed } = useLoginTimer()
  const { clickedId, flashClickedId } = useClickedId()

  const {
    notifications,
    taskCount,
    ticketCount,
    markTypeAsRead,
    markAllAsRead,
    notificationCount,
    setAllNotifications
  } = useNotifications() // ✅ use this
  // console.log(notifications.notification, 'sdfvb')
  const { theme, changeTheme } = useContext(ThemeContext)
  const [popupVisible, setPopupVisible] = useState(false)
  const { setAuth, auth } = useAuth()
  const [muteNotification, setMuteNotification] = useState('')
  const [showBufferModal, setShowBufferModal] = useState(false)
  const [bufferTime, setBufferTime] = useState(null)
  const [notification, setNotification] = useState(notifications.notification)
  // console.log(notification,"lkjhgf")
  useEffect(() => {
    setNotification(notifications.notification)
  }, [notifications.notification])
  const popupRef = useRef(null)
  const profileRef = useRef(null)
  // const { notificationCount } = useNotification()
  window.electronApi.sendNotificationCount(
    auth.role !== 'admin' ? notificationCount : taskCount + ticketCount+notificationCount
  )
  // console.log(notificationCount)
  const navigate = useNavigate()
  // console.log(auth, 'bhjn')
  useEffect(() => {
    const name = localStorage.getItem('notificationState')
    if (name !== '') {
      localStorage.setItem('notificationState', 'on')
      setMuteNotification('off')
    }
    const handleClickOutside = (event) => {
      if (
        popupRef.current &&
        !popupRef.current.contains(event.target) &&
        !profileRef.current.contains(event.target)
      ) {
        setPopupVisible(false)
      }
    }

    document.addEventListener('click', handleClickOutside)

    return () => {
      document.removeEventListener('click', handleClickOutside)
    }
  }, [])

  const profileImageUrl = auth?.profile_pic ? ProfileURL(auth.profile_pic) : Profile
  let ip = null
  let location = null
  const handleLogout = async () => {
    try {
      ip = await window.electronApi.getIpAddress()
      location = (await window.electronApi.getLocation()) ? 1 : 0
      window.electronApi.sendNotificationCount(0)
      console.log(location, 'kkkkk')
      const data = JSON.parse(localStorage.getItem('auth_token'))
      const response = await axios.post(`/auth/logout?ip=${ip}&location=${location}`, {
        emp_id: data.emp_id
      })

      // Mark the end of the session on the backend
      await axios.post(`/end-connection/${data.emp_id}`)

      if (response.status === 200) {
        // Clear all client‐side storage
        localStorage.clear()
        sessionStorage.clear()

        // Reset auth state & navigate
        setAuth(null)
        navigate('/login', { state: { message: 'loggedout' } })
        // If you still want to show a post‐login message:
        sessionStorage.setItem('logoutMessage', 'true')
        sessionStorage.setItem('employee_id', data.emp_id)
      } else {
        throw new Error(response.data.error || 'Logout failed')
      }
    } catch (err) {
      console.error(err)
      message.error({
        content: 'Unable to logout! Please try again',
        duration: 2
      })
    }
  }

  const handleNotification = () => {
    const status = muteNotification === 'on' ? 'off' : 'on'
    setMuteNotification(status)
    localStorage.setItem('notificationState', muteNotification)
  }

  const handleThemeChange = () => {
    // Map themes to numeric values
    const current = theme.current === 'light' ? 1 : theme.current === 'dark' ? 2 : 3

    // Calculate next theme
    let next = current === 3 ? 1 : current + 1

    // Restrict dark theme (2) to admin users only
    if (next === 2 && auth.role === 'admin') {
      next = 3 // Skip to 'light green' theme if not admin
    }

    changeTheme(next)
  }

  // was only (value)
  const onAccordationChange = (page, sub = null) => {
    // console.log('Navigating to:', page, 'with sub:', sub)
    onPageChange(page, sub)
  }

  const handleCloseNotification = (id) => {
    const element = document.getElementById(`notif-${id}`)
    if (!element) return

    // Prevent double triggering if the user clicks rapidly
    if (element.classList.contains('notification-slide-out')) return

    element.classList.add('notification-slide-out')

    // When animation completes, remove the notification safely
    const onAnimationEnd = () => {
      markTypeAsRead(4, id) // mark read on backend
      setNotification((prev) => prev.filter((n) => n.id !== id)) // remove from state
      element.removeEventListener('animationend', onAnimationEnd)
    }

    element.addEventListener('animationend', onAnimationEnd, { once: true })
  }

  const clearNotifications = async (type) => {
    try {
      const list = notifications[type]
      if (!list || list.length === 0) return

      // Collect all notification IDs
      const ids = list.map((item) => item.id)

      // Mark all as read on backend
      await markAllAsRead(4, ids) // assuming backend can accept an array of IDs

      // Animate fade-out (optional, if you already use animations)
      const elements = list.map((item) => document.getElementById(`notif-${item.id}`))
      elements.forEach((el) => el?.classList.add('notification-slide-out'))

      // After animation (or immediately), clear from state
      setTimeout(() => {
        setAllNotifications((prev) => ({
          ...prev,
          [type]: []
        }))
      })
    } catch (error) {
      console.error('Error clearing notifications:', error)
    }
  }

  const handleBufferModal = async () => {
    try {
      const response = await axios.get(`/buffer-time/SKY001`)
      if (response.data?.time) {
        console.log('Raw buffer time:', response.data.time)

        const parsedTime = dayjs(response.data.time, 'HH:mm:ss')
        setBufferTime(parsedTime)

        setShowBufferModal(true)

        const totalMinutes = parsedTime.hour() * 60 + parsedTime.minute()
        console.log('Buffer time in minutes:', totalMinutes)
      } else {
        setBufferTime(null)
      }
    } catch (error) {
      console.error('Failed to fetch buffer time:', error)
      setBufferTime(null)
    }
  }
  const [isRotating, setIsRotating] = useState(false)

  const handleRefresh = () => {
    window.location.reload(true)
    setIsRotating(true)
    setTimeout(() => setIsRotating(false), 1000)
  }
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 1150)
    handleResize()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  const [dropdownOpen, setDropdownOpen] = useState(false)

  const closeDropdown = () => setDropdownOpen(false)

  const handleItemClickNavigate = (target, sub = null, id) => {
    if (auth.role === 'admin') closeDropdown()

    if (id && target === 'Tickets') flashClickedId(id) // ✅ flash highlight

    if(id && target === 'Queue')flashClickedId(id)

    setTimeout(() => {
      if (target === 'Tickets' || target === 'Task Manager' || target === 'Queue') onAccordationChange(target, sub)

      if (target === 'Task Manager') {
        markTypeAsRead(2)
      } else if (target === 'Tickets') {
        markTypeAsRead(3, id)
      }else if (target === 'Queue') {
        markTypeAsRead(4, id)
      }
    }, 0)
  }

  const dropdownContent = ({ closeDropdown }) => (
    <>
      {auth.role === 'admin' && (
        <div
          className={
            theme.current === 'dark'
              ? 'dropdown-dark'
              : theme.current === 'nature'
                ? 'dropdown-nature'
                : 'dropdown-light'
          }
          style={{
            width: 300,
            borderRadius: 8,
            boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
          }}
        >
          <div
            style={{
              padding: '12px 16px',
              borderBottom:
                theme.current === 'dark'
                  ? '1px solid #fff' // light subtle line for dark theme
                  : '1px solid rgba(0,0,0,0.1)',
              fontWeight: 700,
              fontSize: 16
            }}
            className={theme.current === 'dark' ? 'dropdown-dark-text' : 'dropdown-light-text'}
          >
            Notifications
          </div>

          <Collapse
            defaultActiveKey={[]}
            bordered={false}
            expandIconPosition="end"
            destroyInactivePanel
            style={{
              paddingBottom: `${notifications.notification.length > 0 ? '8px' : '2px'}`
            }}
          >
            {auth.role === 'admin' && (
              <>
                {/* === Tasks === */}
                <Panel
                  key="tasks"
                  header={
                    <div
                      style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}
                    >
                      <span
                        className={
                          theme.current === 'dark' ? 'dropdown-dark-text' : 'dropdown-light-text'
                        }
                        style={{ fontWeight: 600 }}
                      >
                        Tasks
                      </span>
                      <Badge
                        count={taskCount}
                        style={{
                          background: 'linear-gradient(180deg, #fdb0b0 0%, #f3131e 100%)'
                        }}
                      />
                    </div>
                  }
                >
                  <div style={{ maxHeight: 150, overflowY: 'auto', paddingRight: 4 }}>
                    <List
                      itemLayout="horizontal"
                      dataSource={notifications.tasks}
                      renderItem={(item) => (
                        <List.Item
                          style={{ padding: '6px 0', cursor: 'pointer' }}
                          onClick={() =>
                            handleItemClickNavigate('Task Manager', 'tasks', item.message_id)
                          }
                        >
                          <List.Item.Meta
                            avatar={<BellOutlined style={{ color: '#1890ff' }} />}
                            title={
                              <span
                                className={
                                  theme.current === 'dark'
                                    ? 'dropdown-dark-text'
                                    : 'dropdown-light-text'
                                }
                              >
                                {item.employer_name || item.name}
                              </span>
                            }
                            description={
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: '8px',
                                  width: '100%'
                                }}
                                aria-label={`Notification: ${item.message}. Time: ${
                                  item.time || item.created_at
                                }`}
                              >
                                <span
                                  className={
                                    theme.current === 'dark'
                                      ? 'dropdown-dark-text'
                                      : 'dropdown-light-text'
                                  }
                                  style={{
                                    flex: 1,
                                    minWidth: 0,
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    fontSize: 14,
                                    color: theme.current === 'dark' ? '#ddd' : '#333'
                                  }}
                                  title={item.message}
                                >
                                  {item.message}
                                </span>

                                <span
                                  style={{
                                    flexShrink: 0,
                                    marginLeft: 8,
                                    fontSize: 12,
                                    color: theme.current === 'dark' ? '#aaa' : '#888',
                                    whiteSpace: 'nowrap'
                                  }}
                                >
                                  {formatTime(item.created_at)}
                                </span>
                              </div>
                            }
                          />
                        </List.Item>
                      )}
                    />
                  </div>
                </Panel>

                {/* {QUEUE} */}
                <Panel
                  key="queue"
                  header={
                    <div
                      style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}
                    >
                      <span
                        className={
                          theme.current === 'dark' ? 'dropdown-dark-text' : 'dropdown-light-text'
                        }
                        style={{ fontWeight: 600 }}
                      >
                        Queue
                      </span>
                      <Badge
                        count={notificationCount}
                        style={{
                          background: 'linear-gradient(180deg, #fdb0b0 0%, #f3131e 100%)'
                        }}
                      />
                    </div>
                  }
                >
                  <div style={{ maxHeight: 150, overflowY: 'auto', paddingRight: 4 }}>
                    <List
                      itemLayout="horizontal"
                      dataSource={notifications.notification}
                      renderItem={(item) => (
                        <List.Item
                          style={{ padding: '6px 0', cursor: 'pointer' }}
                          onClick={() =>
                            handleItemClickNavigate('Queue', 'queue', item.message_id)
                          }
                        >
                          <List.Item.Meta
                            avatar={<BellOutlined style={{ color: '#1890ff' }} />}
                            title={
                              <span
                                className={
                                  theme.current === 'dark'
                                    ? 'dropdown-dark-text'
                                    : 'dropdown-light-text'
                                }
                              >
                                {item.employer_name || item.name}
                              </span>
                            }
                            description={
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: '8px',
                                  width: '100%'
                                }}
                                aria-label={`Notification: ${item.message}. Time: ${
                                  item.time || item.created_at
                                }`}
                              >
                                <span
                                  className={
                                    theme.current === 'dark'
                                      ? 'dropdown-dark-text'
                                      : 'dropdown-light-text'
                                  }
                                  style={{
                                    flex: 1,
                                    minWidth: 0,
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    fontSize: 14,
                                    color: theme.current === 'dark' ? '#ddd' : '#333'
                                  }}
                                  title={item.message}
                                >
                                  {item.message}
                                </span>

                                <span
                                  style={{
                                    flexShrink: 0,
                                    marginLeft: 8,
                                    fontSize: 12,
                                    color: theme.current === 'dark' ? '#aaa' : '#888',
                                    whiteSpace: 'nowrap'
                                  }}
                                >
                                  {formatTime(item.created_at)}
                                </span>
                              </div>
                            }
                          />
                        </List.Item>
                      )}
                    />
                  </div>
                </Panel>

                {/* === Tickets === */}
                <Panel
                  key="tickets"
                  header={
                    <div
                      style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}
                    >
                      <span
                        className={
                          theme.current === 'dark' ? 'dropdown-dark-text' : 'dropdown-light-text'
                        }
                        style={{ fontWeight: 600 }}
                      >
                        Tickets
                      </span>
                      <Badge
                        count={ticketCount}
                        style={{
                          background: 'linear-gradient(180deg, #fdb0b0 0%, #f3131e 100%)'
                        }}
                      />
                    </div>
                  }
                >
                  <div style={{ maxHeight: 150, overflowY: 'auto', paddingRight: 4 }}>
                    <List
                      itemLayout="horizontal"
                      dataSource={notifications.tickets}
                      renderItem={(item) => (
                        <List.Item
                          style={{ padding: '6px 0', cursor: 'pointer' }}
                          onClick={() =>
                            handleItemClickNavigate('Tickets', 'tickets', item.message_id)
                          }
                        >
                          <List.Item.Meta
                            avatar={<BellOutlined style={{ color: '#52c41a' }} />}
                            title={
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: '8px',
                                  width: '100%'
                                }}
                                aria-label={`Notification: ${item.message}. Time: ${
                                  item.time || item.created_at
                                }`}
                              >
                                <span
                                  className={
                                    theme.current === 'dark'
                                      ? 'dropdown-dark-text'
                                      : 'dropdown-light-text'
                                  }
                                  style={{
                                    flex: 1,
                                    minWidth: 0,
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    fontSize: 14,
                                    color: theme.current === 'dark' ? '#ddd' : '#333'
                                  }}
                                  title={item.message}
                                >
                                  {item.message}
                                </span>

                                <span
                                  style={{
                                    flexShrink: 0,
                                    marginLeft: 8,
                                    fontSize: 12,
                                    color: theme.current === 'dark' ? '#aaa' : '#888',
                                    whiteSpace: 'nowrap'
                                  }}
                                >
                                  {formatTime(item.created_at)}
                                </span>
                              </div>
                            }
                          />
                        </List.Item>
                      )}
                    />
                  </div>
                </Panel>
              </>
            )}

            {auth.role === 'user' ||
              (auth.role === 'hr' && (
                <div
                  style={{
                    maxHeight: 180,
                    overflowY: 'auto',
                    padding: '5px 5px 0px 5px',
                    transition: 'max-height 0.4s ease, padding 0.3s ease'
                  }}
                >
                  <List
                    itemLayout="horizontal"
                    dataSource={notification || []}
                    locale={{
                      emptyText: (
                        <span
                          style={{
                            color: theme.current === 'dark' ? '#ffffff' : '#555',
                            fontStyle: 'italic'
                          }}
                        >
                          No new notifications
                        </span>
                      )
                    }}
                    // style={{color : theme.current === 'dark' ? '#fff' : '#fff'}}
                    renderItem={(item, index) => (
                      <List.Item
                        id={`notif-${item.id}`}
                        className={`notification-item`}
                        key={item.id}
                        style={{
                          background: theme.current === 'dark' ? '#fff' : 'rgb(255, 255, 255)',
                          borderRadius: 10,

                          padding: '10px 12px',
                          boxShadow:
                            theme.current === 'dark'
                              ? '0 1px 3px #ffffff'
                              : '0 2px 5px rgba(0,0,0,0.1)',
                          cursor: 'pointer',
                          transition: 'transform 0.15s ease, box-shadow 0.15s ease',
                          position: 'relative',
                          overflow: 'hidden'
                        }}
                        onClick={() => handleCloseNotification(item.id)}
                        onMouseDown={(e) => (e.currentTarget.style.transform = 'scale(0.88)')}
                        onMouseUp={(e) => (e.currentTarget.style.transform = 'scale(1)')}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.boxShadow =
                            theme.current === 'dark'
                              ? '0 2px 6px #fff)'
                              : '0 4px 8px rgba(0,0,0,0.15)'
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.boxShadow =
                            theme.current === 'dark'
                              ? '0 1px 3px rgba(255,255,255,0.1)'
                              : '0 2px 5px rgba(0,0,0,0.1)'
                        }}
                      >
                        {/* Close Button (X) */}
                        <span
                          onClick={(e) => {
                            e.stopPropagation()
                            handleCloseNotification(item.id)
                          }}
                          style={{
                            position: 'absolute',
                            top: 8,
                            right: 10,
                            fontSize: 14,
                            color: theme.current === 'dark' ? '#aaa' : '#666',
                            cursor: 'pointer',
                            transition: 'color 0.2s'
                          }}
                          onMouseEnter={(e) => (e.currentTarget.style.color = '#ff4d4f')}
                          onMouseLeave={(e) =>
                            (e.currentTarget.style.color =
                              theme.current === 'dark' ? '#ffffff' : '#666')
                          }
                        >
                          ✕
                        </span>

                        <List.Item.Meta
                          avatar={<BellOutlined style={{ color: '#1890ff' }} />}
                          title={
                            <span
                              style={{
                                fontWeight: 600,
                                fontSize: 14,
                                color: theme.current === 'dark' ? '#e61414' : '#0c0b0b'
                              }}
                            >
                              {item.employer_name || item.name || 'System'}
                            </span>
                          }
                          description={
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                width: '100%',
                                gap: '8px'
                              }}
                            >
                              <span
                                style={{
                                  flex: 1,
                                  minWidth: 0,
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  fontSize: 13,
                                  color: theme.current === 'dark' ? '#1bb6d1' : '#333'
                                }}
                                title={item.message}
                              >
                                {item.message}
                              </span>

                              <span
                                style={{
                                  flexShrink: 0,
                                  marginLeft: 8,
                                  fontSize: 12,
                                  color: theme.current === 'dark' ? '#999' : '#888',
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                {formatTime(item.created_at)}
                              </span>
                            </div>
                          }
                        />
                      </List.Item>
                    )}
                  />
                </div>
              ))}
          </Collapse>
        </div>
      )}
      {(auth.role === 'user' || auth.role === 'hr') && (
        <div
          className={
            theme.current === 'dark'
              ? 'dropdown-dark'
              : theme.current === 'nature'
                ? 'dropdown-nature'
                : 'dropdown-light'
          }
          style={{
            width: 300,
            borderRadius: 8,
            boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
            paddingBottom: `${notifications.notification.length > 0 ? '2px' : '2px'}`
          }}
        >
          {/* Header with Clear All (only for user) */}
          <div
            style={{
              padding: '12px 16px',
              borderBottom:
                theme.current === 'dark'
                  ? '1px solid rgba(255,255,255,0.2)'
                  : '1px solid rgba(0,0,0,0.1)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontWeight: 700,
              fontSize: 16,
              color: theme.current === 'dark' ? '#fff' : '#000'
            }}
          >
            <span>Notifications</span>
            {auth.role === 'user' || auth.role === 'hr' && (
              <Button
                type="link"
                size="small"
                danger
                onClick={() => clearNotifications('notification')}
                style={{ padding: 0 }}
              >
                Clear All
              </Button>
            )}
          </div>

          {/* Notification List */}
          <div
            style={{
              maxHeight: 220,
              overflowY: 'auto',
              padding: '2px 6px',
              transition: 'max-height 0.4s ease, padding 0.3s ease'
              // paddingBottom: `${notifications.notification.length > 0 ? '8px' : '2px'}`
            }}
          >
            <List
              itemLayout="horizontal"
              dataSource={notification || []}
              locale={{
                emptyText: (
                  <span
                    style={{
                      color: theme.current === 'dark' ? '#bbb' : '#555',
                      fontStyle: 'italic'
                    }}
                  >
                    No new notifications
                  </span>
                )
              }}
              renderItem={(item) => (
                <List.Item
                  id={`notif-${item.id}`}
                  key={item.id}
                  className="notification-item"
                  style={{
                    background: theme.current === 'dark' ? 'rgba(255,255,255,0.05)' : '#fff',
                    borderRadius: 10,
                    padding: '10px 12px',
                    marginBottom: 6,
                    boxShadow:
                      theme.current === 'dark'
                        ? '0 1px 3px rgba(255,255,255,0.1)'
                        : '0 2px 5px rgba(0,0,0,0.1)',
                    cursor: 'pointer',
                    transition: 'transform 0.15s ease, box-shadow 0.15s ease',
                    position: 'relative',
                    overflow: 'hidden'
                  }}
                  onClick={() => handleCloseNotification(item.id)}
                  onMouseDown={(e) => (e.currentTarget.style.transform = 'scale(0.98)')}
                  onMouseUp={(e) => (e.currentTarget.style.transform = 'scale(1)')}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.boxShadow =
                      theme.current === 'dark'
                        ? '0 2px 6px rgba(255,255,255,0.2)'
                        : '0 4px 8px rgba(0,0,0,0.15)'
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.boxShadow =
                      theme.current === 'dark'
                        ? '0 1px 3px rgba(255,255,255,0.1)'
                        : '0 2px 5px rgba(0,0,0,0.1)'
                  }}
                >
                  {/* Close Button */}
                  <span
                    onClick={(e) => {
                      e.stopPropagation()
                      handleCloseNotification(item.id)
                    }}
                    style={{
                      position: 'absolute',
                      top: 8,
                      right: 10,
                      fontSize: 14,
                      color: theme.current === 'dark' ? '#aaa' : '#666',
                      cursor: 'pointer',
                      transition: 'color 0.2s'
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.color = '#ff4d4f')}
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.color = theme.current === 'dark' ? '#aaa' : '#666')
                    }
                  >
                    ✕
                  </span>

                  {/* Notification Content */}
                  <List.Item.Meta
                    avatar={<BellOutlined style={{ color: '#1890ff' }} />}
                    title={
                      <span
                        style={{
                          fontWeight: 600,
                          fontSize: 14,
                          color: theme.current === 'dark' ? '#fff' : '#000'
                        }}
                      >
                        {item.employer_name || item.name || 'System'}
                      </span>
                    }
                    description={
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          width: '100%',
                          gap: '8px'
                        }}
                      >
                        <span
                          style={{
                            flex: 1,
                            minWidth: 0,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            fontSize: 13,
                            color: theme.current === 'dark' ? '#1bb6d1' : '#333'
                          }}
                          title={item.message}
                        >
                          {item.message}
                        </span>

                        <span
                          style={{
                            flexShrink: 0,
                            marginLeft: 8,
                            fontSize: 12,
                            color: theme.current === 'dark' ? '#999' : '#888',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          {formatTime(item.created_at)}
                        </span>
                      </div>
                    }
                  />
                </List.Item>
              )}
            />
          </div>
        </div>
      )}
    </>
  )

  return (
    <div className="header" style={{ backgroundColor: theme.backgroundColor }}>
      {!isMobile ? (
        <>
          <img loading="lazy" src={Logo} className="header-logo" alt="Logo" />
          <div>
            <ResponsiveSegments
              auth={auth}
              currentPage={currentPage}
              onAccordationChange={onAccordationChange}
              theme={theme}
            />
          </div>
        </>
      ) : (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ResponsiveSegments
              auth={auth}
              currentPage={currentPage}
              onAccordationChange={onAccordationChange}
              theme={theme}
            />
            <img
              loading="lazy"
              src={Logo}
              className="header-logo"
              alt="Logo"
              style={{ height: '40px' }}
            />
          </div>
        </>
      )}

      <div className="profile align-items-center" ref={profileRef}>
        {/* Refresh Button */}
        {auth.role === 'admin' && (
          <div className="d-flex bg-transparent" style={{ flex: '0 0 85px' }}>
            <button
              onClick={handleRefresh}
              className="btn btn-sm d-flex align-items-center"
              style={{
                borderRadius: '6px',
                backgroundColor: theme.current !== 'light' ? '#55AD9B' : '#0056b3',
                color: theme.current !== 'light' ? '#000' : '#fff',
                // padding: '0.25rem 0.5rem', // smaller vertical & horizontal padding
                fontSize: '0.5rem', // smaller text
                lineHeight: 1.2 // tighter line height
              }}
            >
              <svg
                viewBox="0 0 24 24"
                className={isRotating ? 'rotate-svg me-1' : 'me-1'}
                width="18" // smaller icon
                height="18"
                style={{ maxHeight: '16px' }} // constrain icon height
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
              >
                <path d="M17.651 7.65a7.131 7.131 0 0 0-12.68 3.15M18.001 4v4h-4m-7.652 8.35a7.13 7.13 0 0 0 12.68-3.15M6 20v-4h4" />
              </svg>
              {/* <small style={{ display: 'inline-block', lineHeight: 1 }}>Refresh</small> */}
            </button>
          </div>
        )}
        {auth.role !== 'admin' && (
          <div className="p-4">
            <button
              style={{
                backgroundColor:
                  theme.current === 'dark'
                    ? 'rgb(162, 116, 255)'
                    : theme.current === 'nature'
                      ? 'rgb(85, 173, 155)'
                      : '#e88f3f'
              }}
              className="text-white px-4 py-2 rounded border-0 outline-0"
            >
              <span role="img" aria-label="clock">
                🕒
              </span>
              {formatLoginTime(elapsed)}
            </button>
          </div>
        )}
        {/* {auth.role !== 'admin' ? (
          <>
            <img
              style={{
                height: '70%',
                marginRight: '10px',
                aspectRatio: '1/1',
                position: 'relative'
              }}
              src={BellIcon}
            />
            {notificationCount > 0 && (
              <p
                style={{
                  position: 'absolute',
                  zIndex: '2',
                  backgroundColor: 'red',
                  color: 'white',
                  borderRadius: '50%',
                  width: '15px',
                  height: '15px',
                  textAlign: 'center',
                  justifyItems: 'end',
                  padding: 0,
                  fontSize: '10px',
                  right: '17%'
                  // transform: 'translate(100%, 10%)'
                }}
              >
                {notificationCount}
              </p>
            )}
          </>
        ) : (
          ''
        )} */}
        {/* {auth.role !== 'admin' ? (
          <div style={{ position: 'relative', cursor: 'pointer', marginRight: '10px' }}>
            <Badge count={notificationCount} size="small" style={{background: 'linear-gradient(180deg, #fdb0b0 0%, #f3131e 100%)',}}>
              <BellOutlined style={{ fontSize: 20, color: '#e83030' }} />
            </Badge>
          </div>
        ) : (
          ''
        )} */}

        <div className="me-3">
          <Dropdown
            overlay={dropdownOpen ? dropdownContent({ closeDropdown }) : null}
            trigger={['click']}
            placement="bottomRight"
            open={dropdownOpen}
            onOpenChange={setDropdownOpen}
            destroyPopupOnHide={true} // <- important: destroy overlay immediately on hide
          >
            <div style={{ position: 'relative', cursor: 'pointer' }}>
              <Badge
                count={auth.role !== 'admin' ? notificationCount : taskCount + ticketCount+notificationCount}
                size="small"
                style={{
                  background: 'linear-gradient(360deg, #fa7a7a 0%, #ff0512 100%)',
                  minWidth: 18,
                  height: 18,
                  lineHeight: '18px',
                  borderRadius: '50%',
                  fontSize: 11,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 0,
                  boxShadow: '0 0 2px rgba(0,0,0,0.2)',
                  color: '#fff'
                }}
                overflowCount={99}
              >
                <BellOutlined style={{ fontSize: 20, color: '#e83030' }} />
              </Badge>
            </div>
          </Dropdown>
        </div>

        <img
          src={profileImageUrl}
          style={{ borderRadius: '50%' }}
          className="profile_img"
          alt="Profile"
          onError={(e) => (e.target.src = Profile)}
        />
        <div className="profile-name-wrapper" onClick={() => setPopupVisible(!popupVisible)}>
          <div className="profile-name-container">
            <div className="">
              <span className="profile-name " style={{ color: theme.primary }}>
                {auth.name.toUpperCase()}
              </span>
            </div>
            <span className="profile-empid " style={{ color: theme.secondary }}>
              {auth.emp_id}
            </span>
          </div>
          <img loading="lazy" src={DownArrow} className="dropdown" alt="Dropdown arrow" />
        </div>
      </div>

      <div
        className="popup"
        ref={popupRef}
        style={{
          visibility: popupVisible ? 'visible' : 'hidden',
          opacity: popupVisible ? 1 : 0,
          color: theme.color,
          backgroundColor: theme.backgroundColor,
          transition: 'visibility 0s, opacity 0.3s ease-in-out',
          zIndex: 2000
        }}
      >
        <ul>
          {auth.role === 'admin' && (
            <>
              <li className={muteNotification === 'off' ? '' : 'notificationOn'}>
                <p onClick={handleNotification}>Turn {muteNotification} notification</p>
              </li>
              <p className="separator"></p>
            </>
          )}
          <li>
            <p onClick={handleThemeChange}>
              {theme.current[0].toUpperCase() + theme.current.slice(1)}
            </p>
          </li>
          <p className="separator"></p>
          {auth.role === 'admin' && (
            <>
              <li onClick={handleBufferModal}>
                <p>Buffer Time</p>
              </li>
              <p className="separator"></p>
            </>
          )}

          <li>
            <p onClick={handleLogout}>Logout</p>
          </li>
        </ul>
      </div>

      <Modal
        open={showBufferModal}
        onCancel={() => {
          setShowBufferModal(false)
          setBufferTime(null) // clear time on cancel
        }}
        title={
          <div style={{ textAlign: 'center', fontWeight: 'bold', fontSize: 18 }}>
            Set Buffer Time
          </div>
        }
        footer={null}
        centered
        bodyStyle={{
          padding: '24px 32px'
        }}
        className={`${theme.current !== 'light' ? theme.current : ''}`}
      >
        <div style={{ minWidth: 250, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', flexDirection: 'row' }}>
            <label style={{ fontWeight: 500, fontSize: 14, marginBottom: 4, marginRight: 5 }}>
              Select Time:
            </label>
            <TimePicker
              value={bufferTime}
              onChange={(time) => {
                console.log('Selected Buffer Time:', time)
                setBufferTime(time)
              }}
              format="HH:mm"
              placeholder="Select buffer time"
              minuteStep={5}
              style={{ width: '50%' }}
            />
          </div>

          <Button
            type="primary"
            block
            disabled={!bufferTime}
            onClick={async () => {
              try {
                const formattedTime = bufferTime.format('YYYY-MM-DD HH:mm:ss')
                console.log('formattedTime', formattedTime)
                await axios.post('/buffer-time', {
                  emp_id: auth.emp_id,
                  time: formattedTime
                })

                message.success({
                  content: 'Buffer time saved!',
                  className: `${theme.current !== 'light' ? theme.current : ''}`
                })

                setShowBufferModal(false)
                setBufferTime(null)
              } catch (error) {
                message.error({
                  content: 'Failed to save buffer time.',
                  className: `${theme.current !== 'light' ? theme.current : ''}`
                })
              }
            }}
          >
            Submit
          </Button>
        </div>
      </Modal>

      {/* -------------------- */}
    </div>
  )
}

export default Header
