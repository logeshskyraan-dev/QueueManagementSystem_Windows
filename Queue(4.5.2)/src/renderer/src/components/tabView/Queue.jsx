import React, { useContext, useEffect, useState } from 'react'
import axios from '../../config/Axiosconfig'
import {
  Typography,
  Divider,
  Button,
  Input,
  message,
  Modal,
  Popconfirm,
  Popover,
  Table,
  Menu,
  Dropdown,
  Select,
  Tooltip,
  List,
  Avatar,
  Badge,
  Space
} from 'antd'
import {
  CheckOutlined,
  ClockCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  ExclamationCircleOutlined,
  InfoCircleOutlined,
  MoreOutlined,
  UserOutlined,
  LoginOutlined,
  CheckCircleOutlined,
  MessageOutlined
} from '@ant-design/icons'
import { searchContext } from '../../context/searchContext'
import Search from '../Search'
import BellIcon from '../../assets/images/bell.webp'
import NotifyMessageAudio from '../../assets/audio/NotifyMessage.mp3'
import PauseIcon from '../../assets/images/pause_icon.svg'
import TimerImage from '../../assets/images/pause-img.svg'
import NoResult from '../../assets/images/no-result.svg'
import DeleteImage from '../../assets/images/delete.svg'
import { useAuth } from '../../context/AuthContext'
import { formatTime } from '../../utils/FormatTime'
import getDuration from '../../utils/GetDuration'
import { ThemeContext } from '../../App'
import { ServerURL } from '../../utils/MainUrl'
import { useTask } from '../../context/TaskContext'
import { useTotalMeeting } from '../../context/MeetingContext'
import { useTicket } from '../../context/TicketContext'
import { formatDuration } from '../../utils/formatDuration'
import { Link } from 'react-router-dom'
import dayjs from 'dayjs'
import './queue.css'
import { useNotifications } from '../../context/NotificationsStore'
const { Option } = Select
const { TextArea } = Input

const Queue = ({ handleTimerStart, handleTimer, onPageChange }) => {
  const { Text, Title } = Typography
  const { theme } = useContext(ThemeContext)
  const { setTasks } = useTask()
  const { setTotalMeeting,meeting } = useTotalMeeting()
  const { setTickets } = useTicket()
  const {
    setAllNotifications,
    notifications,
    taskCount,
    ticketCount,
    markAsRead,
    notificationCount
  } = useNotifications()

  const { search, setSearch, setCurrentTeam, currentTeam } = useContext(searchContext)
  const { auth } = useAuth()
  const [data, setData] = useState([])
  const [showModal, setShowModal] = useState(false)
  const [pauseAllMeetings, setPauseAllMeetings] = useState(
    localStorage.getItem('Timer') ? true : false
  )
  const [showModal3, setShowModal3] = useState(false)
  const [showModal4, setShowModal4] = useState(null)
  const [searchText, setSearchText] = useState('')
  const [employees, setemployees] = useState([])
  const [currentTime, setCurrentTime] = useState(new Date())
  const [selectedTimer, setSelectedTimer] = useState('15')
  const [timer, setTimer] = useState(localStorage.getItem('Timer') || '')
  const [timerStart, setTimerStart] = useState(localStorage.getItem('StartTime') || '')
  const [pauseIndex, setPauseIndex] = useState(0)
  const [filteredData, setFilteredData] = useState([])
  const [description, setdescription] = useState('')
  const [visiblePopover, setVisiblePopover] = useState(false)
  const [loading, setLoading] = useState({
    accept: false,
    revoke: false,
    start: false,
    join: false,
    end: false
  })
  const [currentMeeting, setCurrentMeeting] = useState('')
  let eventSource
  let reconnectInterval
  let reconnectTimeout = 5000

  const createEventSourceConnection = () => {
    eventSource = new EventSource(ServerURL(auth.emp_id))

    eventSource.onmessage = (event) => {
      if (reconnectInterval) clearInterval(reconnectInterval)
      let queue
      try {
        if (event?.data)
          queue = typeof event.data === 'string' ? JSON.parse(event.data) : event.data
      } catch (error) {
        console.error('Failed to parse JSON:', error)
        return
      }
      console.log('queue', queue)
      const notification = localStorage.getItem('notificationState')
      if (window.Notification && notification === 'on') {
        if (queue?.message === 'new') {
          const notification = new Notification('New Request', {
            body: 'Peoples are on the queue now!!!'
          })

          const playCustomSound = true
          if (playCustomSound) {
            const audio = new Audio(NotifyMessageAudio)
            audio.volume = 1.0
            audio.play().catch((err) => console.error('Audio playback failed:', err))
          }

          notification.onclick = (event, arg) => {
            onPageChange('Queue')
            window.electron_api.showMainWindow()
          }
        }

        if (queue.message === 'req_task') {
          let notification = new Notification('Task Request', {
            body: queue.title
          })
          const playCustomSound = true
          if (playCustomSound) {
            const audio = new Audio(NotifyMessageAudio)
            audio.volume = 1.0
            audio.play().catch((err) => console.error('Audio playback failed:', err))
          }
          setTasks(queue.tasklist) // This will update the context

          setAllNotifications(queue.notifications)
          console.log('queue notifixation', queue.notifications)

          notification.onclick = (event, arg) => {
            window.electron_api.showMainWindow()
          }
        }
        if (queue.message === 'new_task_admin') {
          setTasks(queue.tasklist)
        }
        if (queue?.message === 'updated_task') {
          setTasks(queue?.tasklist)
        }
        if (queue?.message === 'req_task_update') {
          setTasks(queue?.tasklist)
        }
        if (queue?.message === 'updated_task_admin') {
          setTasks(queue?.tasklist)
        }
        if (queue?.message === 'req_task_deleted') {
          setTasks(queue.tasklist)
        }
        if (queue?.message === 'delete_task_admin') {
          setTasks(queue.tasklist)
        }
        if (queue?.message === 'ticket_raised') {
          let notification = new Notification('New Ticket', {
            body: 'Ticket Raised'
          })

          const playCustomSound = true
          if (playCustomSound) {
            const audio = new Audio(NotifyMessageAudio)
            audio.volume = 1.0
            audio.play().catch((err) => console.error('Audio playback failed:', err))
          }
          console.log('queue notifications Ticket', queue.notifications)

          setTickets(queue.ticketlist)
          setAllNotifications(queue.notifications)
          notification.onclick = (event, arg) => {
            window.electron_api.showMainWindow()
          }
        }
        if (queue?.message === 'user_ticket_solved') {
          setTickets(queue.ticketlist)
        }
      }
      // if(queue?.total_meeting?.length > 0){
      //   console.log(queue?.total_meeting)
      //   setTotalMeeting(queue?.total_meeting)
      // }

      if (queue?.queueData?.length > 0) {
        console.log("first")
        const current = queue.queueData
          .filter((data) => data.status === 'inmeeting')
          .map((val) => val.id)

        setCurrentMeeting(current[0] ?? '')
        setData(queue.queueData)
        console.log('queueData', queue.queueData)
        const index = queue.queueData.filter(
          (data) =>
            data.status === 'inmeeting' ||
            data.status === 'meeting_remainder'
          // data.postpone === 1
        ).length
        setPauseIndex(index)
        console.log(index)
        setLoading({
          accept: false,
          revoke: false,
          start: false,
          end: false
        })
      } else {
        setCurrentMeeting('')
        setData([])
        setLoading({
          accept: false,
          revoke: false,
          start: false,
          end: false
        })
      }
    }

    eventSource.onerror = (err) => {
      console.error('EventSource connection error:', err)

      eventSource.close()
      reconnectInterval = setInterval(() => {
        createEventSourceConnection()
      }, reconnectTimeout)
    }
  }

  const retryConnection = () => {
    message.loading({ content: 'Slow internet Connection. Try to refresh' })
    createEventSourceConnection()
  }

  useEffect(() => {
    setSearch('')
    setCurrentTeam('')
    fetchData()
    let interval
    if (pauseAllMeetings) {
      interval = setInterval(() => {
        setCurrentTime(new Date())
      }, 1000)
    }

    createEventSourceConnection()

    return () => {
      eventSource.close()
      console.log('Close_event')
      clearInterval(interval)
    }
  }, [])

  useEffect(() => {
    fetchData()
  },[data])

  useEffect(() => {
    if (timer) {
      const time = new Date()
      if (!timerStart) {
        setTimerStart(time)
        handleTimerStart(time)
        localStorage.setItem('StartTime', time)
        const text = Number.isNaN(parseInt(timer)) ? timer : ''
        axios.post('/update-break', {
          text: text,
          started: true,
          starttime: time,
          timer: timer,
          updateall: false
        })
      }
      localStorage.setItem('Timer', timer)
    } else {
      localStorage.setItem('StartTime', '')
      localStorage.setItem('Timer', '')
    }
    let interval
    if (pauseAllMeetings) {
      interval = setInterval(() => {
        setCurrentTime(new Date())
      }, 1000)
    }

    return () => clearInterval(interval)
  }, [timer, timerStart])

  const countDown = () => {
    if (!Number.isNaN(parseInt(timer))) {
      const start = new Date(timerStart)
      const target = new Date(start.getTime() + timer * 60000)
      const diff = target - currentTime
      if (diff <= 0) {
        setTimer('')
        handleTimer('')
        setTimerStart('')
        handleTimerStart('')
        setPauseAllMeetings(false)
        setSelectedTimer('15')
        localStorage.removeItem('Timer')
        localStorage.removeItem('StartTime')
      }

      const minutes = Math.floor(diff / 60000)
      const seconds = Math.floor((diff % 60000) / 1000)

      return `${minutes.toString().padStart(2, '0')} : ${seconds.toString().padStart(2, '0')}`
    }

    return timer
  }

  const handlePopover = (id) => {
    setVisiblePopover((prevId) => (prevId === id ? null : id))
  }

  const hidePopover = () => {
    setVisiblePopover(null)
  }

  useEffect(() => {
    // console.log('3')
    let newData
    if (currentTeam) {
      newData = data.filter(
        (record) =>
          record.employeeDetails.filter((val) => val.team === parseInt(currentTeam)).length > 0
      )
    } else {
      newData = data
    }
    if (search) {
      newData = newData.filter(
        (record) =>
          record.employeeDetails.filter((val) =>
            val.name.toLowerCase().includes(search.toLowerCase())
          ).length > 0
      )
    }

    if (!currentTeam && !search) newData = data

    const filtered = newData.filter((item) => item.queuedEmpId == auth.emp_id)
    setFilteredData(filtered)
  }, [search, currentTeam, data,])

  const handleAccept = async (id) => {
    setLoading({ ...loading, accept: id })
    let timeOut
    try {
      timeOut = setTimeout(() => {
        retryConnection()
      }, 5000)
      const response = await axios.post('/accept-request', { id: id })
      setData(response.data.queueData)
    } catch (err) {
      console.log(err)
      message.error({ content: 'Unable to Accept the request', duration: 2 })
    } finally {
      setLoading(false)
      clearTimeout(timeOut)
    }
  }

  const handleRevoke = async (id) => {
    setLoading({ ...loading, revoke: id })
    try {
      const response = await axios.post('/revoke-request', { id: id })
      setData(response.data.queueData)
    } catch (err) {
      console.log(err)
      message.error({ content: 'Unable to Revoke! Please try again', duration: 2 })
    } finally {
      setLoading(false)
    }
  }
  const handleResume = async (id) => {
    const length = filteredData.filter((data) => data.status === 'inmeeting').length
    if (length === 1) {
      message.warning({ content: 'Already meeting ongoing', duration: 2 })
      return
    }
    try {
      await axios.post('/resume-meeting', { id: id, starttime: new Date() })
      // setIntervals([])
      // setStartTime(null)
      // setPause(false)
    } catch (err) {
      console.log(err)
      message.error({ content: 'Unable to Resume the meeting!!!', duration: 2 })
    } finally {
      setLoading(false)
    }
    // if (pause) {
    //   setStartTime(new Date())
    //   setPause(false)
    //   localStorage.setItem(
    //     'meetingTracker',
    //     JSON.stringify({
    //       intervals: intervals,
    //       pause: true,
    //       startTime: new Date()
    //     })
    //   )
    // }
  }

  const handlePause = async (id) => {
    // Set loading for pause action
    setLoading((prev) => ({ ...prev, pause: id }))

    try {
      const response = await axios.post('/meeting-data', { id })
      const meetingData = response.data

      const interval = JSON.parse(meetingData.intervals)
      const newIntervals =
        interval.length > 0
          ? [...interval, { start: meetingData.startTime, end: new Date() }]
          : [{ start: meetingData.startTime, end: new Date() }]

      await axios.post('/pause-meeting', {
        id,
        intervals: JSON.stringify(newIntervals)
      })
    } catch (err) {
      console.error(err)
      message.error({ content: 'Unable to Pause the meeting!!!', duration: 2 })
    } finally {
      // Reset loading state for pause
      setLoading((prev) => ({ ...prev, pause: null }))
    }
  }

  const handleStart = async (item) => {
    const token = item.token
    const team =
      item.team?.length > 0 ? item.team : item.employeeDetails.map((val) => val.team_name)

    setLoading((prev) => ({ ...prev, start: item.id }))

    try {
      await axios.post('/start-meeting', {
        id: item.id,
        token,
        intervals: [],
        starttime: new Date().toISOString(),
        team
      })
      // setData(response.data.queueData)
    } catch (err) {
      console.error(err)
      message.error({ content: 'Unable to Start the meeting!!!', duration: 2 })
    } finally {
      setLoading((prev) => ({ ...prev, start: null }))
    }
  }

  const handleEnd = async (item) => {
    const id = item.id
    const emp_ids = item.employeeDetails.map((val) => val.emp_id)

    setLoading((prev) => ({ ...prev, end: id }))

    try {
      const response = await axios.post('/meeting-data', { id })
      const meetingData = response.data
      let newIntervals = []
      if (meetingData.paused === 1) {
        newIntervals = [...JSON.parse(meetingData.intervals)]
      } else {
        newIntervals = [
          ...JSON.parse(meetingData.intervals),
          { start: meetingData.startTime, end: new Date() }
        ]
      }

      const duration = getDuration(newIntervals)

      const endResponse = await axios.post('/end-meeting', {
        id,
        duration,
        emp_ids
      })

      setData(endResponse.data.queueData)
    } catch (err) {
      console.error(err)
      message.error({ content: 'Unable to End the meeting!!!', duration: 2 })
    } finally {
      setLoading((prev) => ({ ...prev, end: null }))
    }
  }

  const handleJoin = async (id) => {
    setLoading({ ...loading, join: id })
    try {
      const response = await axios.post('/join-meeting', { id: id })
      setData(response.data.queueData)
    } catch (err) {
      console.log(err)
      message.error({ content: 'Unable to End the meeting!!!', duration: 2 })
    }
  }

  const handleAddEmployee = async (data) => {
    try {
      // pick endpoint based on meeting status (safe-check when meetingData is null)
      const endpoint = '/add-employee'

      // Prefer meetingId state if available, else try meetingData.id (if meetingData is object)
      const payloadMeetingId = meetingId ?? (meetingData && meetingData.id) ?? null

      if (!payloadMeetingId) {
        // optionally block the call if no meeting id available
        message.error({ content: 'No meeting selected', duration: 2 })
        return
      }

      const payload = {
        meeting_id: payloadMeetingId,
        id: data.id,
        emp_id: data.emp_id,
        name: data.name,
        team: data.team,
        team_name: data.team_name,
        status: meetingData.status,
        role: auth.emp_id === 'SKY001' ? 'admin' : 'tl',
        req_emp_id: auth.emp_id
      }

      const res = await axios.post(endpoint, payload)
      message.success({ content: 'Employee added', duration: 2 })
      return res
    } catch (err) {
      console.error(err)
      message.error({
        content: 'Unable to add employee. Please try again.',
        duration: 2
      })
      throw err // rethrow if caller needs to handle it
    }
  }

  const handleNotify = async (id) => {
    try {
      await axios.post('/notify-employee', { id: id, role: auth.role })
      message.success({ content: 'Notification sent!!!', duration: 2 })
    } catch (err) {
      console.log(err)
      message.error({ content: 'Unable to send Notification!!!', duration: 2 })
    }
  }

  const handleDelete = async (id) => {
    try {
      const response = await axios.post('/delete-meeting', { id })

      if (response.status === 200) {
        // message.success('Deleted successfully!')
        createEventSourceConnection()

        setData(response.data.queueData)
      } else {
        message.warning(response.data.message || 'Delete failed.')
      }
    } catch (err) {
      console.error('Delete failed. Please try again.', err)
      setError('Delete failed. Please try again.')
      message.error('Delete failed! Check your internet connection.')
    }
  }

  const resumeAllMeetings = async () => {
    try {
      await axios.post('/update-break', {
        text: '',
        started: false,
        duration: 0,
        updateall: true
      })
      setPauseAllMeetings(false)
      setTimer('')
      handleTimer('')
      setSelectedTimer('15')
      setTimerStart('')
      handleTimerStart('')
    } catch (err) {
      console.log(err)
      message.error({ content: 'Unable to Resume meeting! Please try again', duration: 2 })
    }
  }

  const fetchTeams = async () => {
    try {
      const response = await axios.get('/users/teams')
      return response.data
    } catch (err) {
      console.log(err)
      message.error({ content: 'Please refresh the page', duration: 2 })
    }
  }

  const fetchmeetings = async () => {
    try {
      const date = dayjs().format('YYYY-MM-DD')
      const response = await axios.post('/meeting-remainder', { date }) // POST with body
      console.log(response, 'lm')
    } catch (err) {
      console.log(err)
      message.error({ content: 'Please refresh the page', duration: 2 })
    }
  }

  const fetchData = async () => {
    try {
      await fetchmeetings()
      const teams = await fetchTeams()
      const response = await axios.get('/users')
      const teamMap = new Map(teams.map((team) => [team.id, team.name]))
      const data = response.data.map((val) => ({ ...val, team_name: teamMap.get(val.team) }))

      setemployees(data)
    } catch (err) {
      console.log(err)
      message.error({ content: 'Network Error! Please reload the page', duration: 2 })
    }
  }

  const handleRemove = async (id, emp_id) => {
    try {
      const response = await axios.post('/remove-employee', { meeting_id: id, emp_id: emp_id })
      setData(response.data.queueData)
    } catch (error) {
      console.log('error', error)
    }
  }
  const [filteredEmployees] = filteredData
  // .filter((data) => data.status === 'inmeeting' )
  const emp_ids = filteredEmployees?.employeeDetails.map((val) => val.emp_id)
  console.log(emp_ids)
  let newData =
    emp_ids?.length > 0 ? employees?.filter((data) => !emp_ids.includes(data.emp_id)) : employees
  console.log(newData)
  // Step 2: Apply search filter
  const filtereddata = newData.filter((item) =>
    item.name.toLowerCase().includes(searchText.toLowerCase())
  )

  console.log(filtereddata)
  const highlightText = (text, searchText) => {
    if (!searchText) return text
    const index = text.toLowerCase().indexOf(searchText.toLowerCase())
    if (index === -1) return text
    const beforeMatch = text.slice(0, index)
    const match = text.slice(index, index + searchText.length)
    const afterMatch = text.slice(index + searchText.length)
    return (
      <>
        {beforeMatch}
        <strong style={{ fontWeight: 'bold' }}>{match}</strong>
        {afterMatch}
      </>
    )
  }
  const closeModal = () => setShowModal3(false)
  const [meetingId, setMeetingId] = useState('')
  const [meetingData, setMeetingData] = useState([])
  const [addEmployessList, setaddEmployessList] = useState([])
  useEffect(() => {
    if (!filtereddata?.length) return

    const meetings = Array.isArray(meetingData) ? meetingData : [meetingData]

    const meetingEmpIds = meetings.reduce((ids, m) => {
      if (Array.isArray(m.employeeDetails)) {
        m.employeeDetails.forEach((emp) => ids.push(emp.emp_id))
      }
      return ids
    }, [])

    let filteredEmployees = filtereddata.filter((emp) => !meetingEmpIds.includes(emp.emp_id))

    if (auth.role === 'admin') {
      filteredEmployees = filteredEmployees
    } else if (auth.role !== 'admin' && auth.is_team_lead == 1) {
      filteredEmployees = filteredEmployees.filter((item) => item.team === auth.team)
    }
    // ✅ Only update if different
    setaddEmployessList((prev) => {
      const isSame =
        prev.length === filteredEmployees.length &&
        prev.every((p, i) => p.emp_id === filteredEmployees[i].emp_id)

      return isSame ? prev : filteredEmployees
    })
  }, [meetingData, filtereddata])

  const columns = [
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
      render: (text) => highlightText(text, searchText)
    },
    {
      title: 'Team',
      dataIndex: 'team_name',
      key: 'team_name'
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (text, row) => (
        <span style={{ color: row.status === 1 ? 'green' : 'red' }}>
          {row.status === 1 ? 'Active' : 'In-active'}
        </span>
      )
    },
    {
      title: 'Action',
      key: 'action',
      render: (_, row) => (
        <Button type="primary" onClick={() => handleAddEmployee(row)}>
          Add
        </Button>
      )
    }
  ]
  const [meeting_id, setmeeting_id] = useState('')
  const onHandleEdit = async (id, desc) => {
    try {
      setmeeting_id(id)
      setdescription(desc) // Set current description
      setShowModal4(true)
    } catch (error) {
      console.log('error', error)
    }
  }

  const handleUpdateDescription = async (id) => {
    try {
      const response = await axios.put('/update-description', {
        meeting_id: id,
        description: description
      })
    } catch (error) {
      console.log('error', error)
    } finally {
      setmeeting_id('')
      setShowModal4(false) // This should now work fine
    }
  }

  const handlePostpone = async (id, emp_id, postpone, reason = '') => {
    const endpoint = postpone === 0 ? '/postpone-meeting' : '/returnpostpone-meeting'

    try {
      const response = await axios.put(endpoint, {
        id,
        emp_id,
        reason
      })
      setData(response.data.queueData)
    } catch (error) {
      console.error('Error during postpone request:', error)
      // Optionally show error feedback to user
    } finally {
      setPostponeReason('')
    }
  }
  const statusLabels = {
    all: 'All Meetings',
    postpone: 'Postponed',
    active: 'Active Meetings',
    report: 'Report',
    work: 'Work'
  }
  const [filterStatus, setFilterStatus] = useState(null) // meeting type
  const [requestFilter, setRequestFilter] = useState(null) // request type

  const [displayedData, setDisplayedData] = useState([])
  useEffect(() => {
    const data = filteredData.filter((item) => {
      let meetingMatch = true
      let requestMatch = true

      if (filterStatus === 'postpone') meetingMatch = item.postpone === 1
      if (filterStatus === 'active') meetingMatch = item.postpone === 0

      if (requestFilter === 'work') requestMatch = item.request_type === 'work'
      if (requestFilter === 'report') requestMatch = item.request_type === 'report'

      return meetingMatch && requestMatch
    })

    setDisplayedData(data)
    console.log('displayedData', displayedData)
  }, [filteredData, filterStatus, requestFilter])

  const [isRotating, setIsRotating] = useState(false)

  const handleRefresh = () => {
    setIsRotating(true)
    setTimeout(() => setIsRotating(false), 1000)
    createEventSourceConnection()
  }

  const handleCompleted = async (id, discussion_id) => {
    try {
      const response = await axios.put('/taskmanager/staus_update', { discussion_id })
      setTotalMeeting(response.data.totalmeetings)
      await handleDelete(id)
      // Optionally trigger a refresh, toast, or UI update here
    } catch (error) {
      console.error('Error during postpone request:', error)
      // Optionally show error feedback to user
    }
  }

  const [selectedItems, setSelectedItems] = useState([])
  const [selectAll, setSelectAll] = useState(false)

  // Handler functions
  const handleSelectItem = (id) => {
    if (selectedItems.includes(id)) {
      setSelectedItems(selectedItems.filter((itemId) => itemId !== id))
    } else {
      setSelectedItems([...selectedItems, id])
    }
  }

  useEffect(() => {
    if (displayedData.length > 0 && selectedItems.length === displayedData.length) {
      setSelectAll(true)
    } else {
      setSelectAll(false)
    }
  }, [selectedItems, displayedData])

  // Update your handleSelectAll function
  const handleSelectAll = () => {
    if (selectAll || selectedItems.length === displayedData.length) {
      // Deselect all
      setSelectedItems([])
    } else {
      // Select all
      setSelectedItems(displayedData.map((item) => item.id))
    }
  }

  const [isBulkPostponeModalVisible, setIsBulkPostponeModalVisible] = useState(false)
  const [isBulkDeleteModalVisible, setIsBulkDeleteModalVisible] = useState(false)
  const [isPostponeModalOpen, setIsPostponeModalOpen] = useState(false)
  const [postponeReason, setPostponeReason] = useState('')
  const [selectedMeeting, setSelectedMeeting] = useState(null)
  const openPostponeModal = (id, employeeDetails, postpone) => {
    setSelectedMeeting({ id, employeeDetails, postpone })
    setIsPostponeModalOpen(true)
  }
  // Bulk postpone function with modal
  const handleBulkPostpone = () => {
    setIsBulkPostponeModalVisible(true)
  }

  // Bulk postpone confirmation
  const confirmBulkPostpone = () => {
    selectedItems.forEach((id) => {
      const item = displayedData.find((d) => d.id === id)
      if (item) {
        handlePostpone(id, item.employeeDetails, item.postpone, postponeReason)
      }
    })
    setIsBulkPostponeModalVisible(false)
    setSelectedItems([])
  }

  // Bulk delete function with modal
  const handleBulkDelete = () => {
    setIsBulkDeleteModalVisible(true)
  }

  // Bulk delete confirmation
  const confirmBulkDelete = () => {
    selectedItems.forEach((id) => {
      handleDelete(id)
    })
    setIsBulkDeleteModalVisible(false)
    setSelectedItems([])
  }

  // const BulkDeleteModal = () => (
  //   <Modal
  //     open={isBulkDeleteModalVisible}
  //     onCancel={() => setIsBulkDeleteModalVisible(false)}
  //     width={520}
  //     style={{ borderRadius: '8px' }}
  //     bodyStyle={{ padding: '20px 0' }}
  //     footer={null} // remove default footer
  //   >
  //     <div style={{ padding: '8px 0', marginTop: '20px' }}>
  //       {/* Warning Banner */}
  //       <div
  //         style={{
  //           display: 'flex',
  //           alignItems: 'flex-start',
  //           padding: '16px',
  //           background: 'linear-gradient(135deg, #fff2f0 0%, #fff1f0 100%)',
  //           border: '1px solid #ffccc7',
  //           borderRadius: '8px',
  //           marginBottom: '20px',
  //           gap: '12px'
  //         }}
  //       >
  //         <ExclamationCircleOutlined
  //           style={{
  //             color: '#ff4d4f',
  //             fontSize: '18px',
  //             marginTop: '2px'
  //           }}
  //         />
  //         <div>
  //           <div
  //             style={{
  //               display: 'flex',
  //               justifyContent: 'space-between',
  //               alignItems: 'center',
  //               fontWeight: '600',
  //               marginBottom: '6px',
  //               color: '#d4380d'
  //             }}
  //           >
  //             <span>Irreversible Action</span>
  //             <span
  //               style={{
  //                 color: '#ff4d4f',
  //                 fontSize: '13px',
  //                 fontWeight: '500'
  //               }}
  //             >
  //               {selectedItems.length} item{selectedItems.length !== 1 ? 's' : ''}
  //             </span>
  //           </div>

  //           <div
  //             style={{
  //               color: '#8c8c8c',
  //               fontSize: '13px',
  //               lineHeight: '1.4'
  //             }}
  //           >
  //             This action cannot be undone. All selected meetings will be permanently deleted.
  //           </div>
  //         </div>
  //       </div>

  //       {/* Selected Meetings List */}
  //       <div style={{ marginBottom: '20px' }}>
  //         <div
  //           style={{
  //             display: 'flex',
  //             alignItems: 'center',
  //             justifyContent: 'center',
  //             marginBottom: '12px'
  //           }}
  //         >
  //           <span style={{ fontWeight: '500', color: '#262626' }}>Meetings to be deleted</span>
  //         </div>

  //         <div
  //           style={{
  //             maxHeight: '250px',
  //             overflowY: 'auto',
  //             border: '1px solid #ffccc7',
  //             borderRadius: '8px',
  //             background: '#fffaf0'
  //           }}
  //         >
  //           {selectedItems.map((id) => {
  //             const item = displayedData.find((d) => d.id === id)
  //             return item ? (
  //               <div
  //                 key={id}
  //                 style={{
  //                   padding: '12px 16px',
  //                   borderBottom: '1px solid #ffe7e6',
  //                   display: 'flex',
  //                   alignItems: 'center',
  //                   gap: '12px',
  //                   background: '#fff',
  //                   transition: 'background-color 0.2s'
  //                 }}
  //               >
  //                 <div
  //                   style={{
  //                     width: '36px',
  //                     height: '36px',
  //                     borderRadius: '6px',
  //                     background: '#fff2e8',
  //                     display: 'flex',
  //                     alignItems: 'center',
  //                     justifyContent: 'center'
  //                   }}
  //                 >
  //                   <UserOutlined style={{ color: '#ff7a45' }} />
  //                 </div>
  //                 <div style={{ flex: 1 }}>
  //                   <div style={{ fontWeight: '500', marginBottom: '2px' }}>
  //                     {item.employeeDetails[0]?.name || 'Unknown'}
  //                   </div>
  //                   <div style={{ color: '#8c8c8c', fontSize: '12px' }}>
  //                     {item.request_type} • {item.employeeDetails[0]?.team_name}
  //                   </div>
  //                 </div>
  //                 {/* <DeleteOutlined style={{ color: '#ff4d4f', opacity: '0.6' }} /> */}
  //               </div>
  //             ) : null
  //           })}
  //         </div>
  //       </div>

  //       {/* Final Warning */}
  //       <div
  //         style={{
  //           padding: '12px 16px',
  //           background: '#fff2f0',
  //           borderRadius: '6px',
  //           border: '1px dashed #ffa39e',
  //           marginBottom: '20px'
  //         }}
  //       >
  //         <div
  //           style={{
  //             color: '#d4380d',
  //             fontSize: '13px',
  //             fontWeight: '500',
  //             textAlign: 'center'
  //           }}
  //         >
  //           ⚠️ This action is permanent and cannot be reversed
  //         </div>
  //       </div>

  //       {/* Custom Footer */}
  //       <div
  //         style={{
  //           display: 'flex',
  //           justifyContent: 'flex-end',
  //           gap: '12px',
  //           marginTop: '16px',
  //           marginRight: '10px'
  //         }}
  //       >
  //         <Button
  //           onClick={() => setIsBulkDeleteModalVisible(false)}
  //           style={{
  //             borderRadius: '6px',
  //             padding: '8px 16px',
  //             height: 'auto'
  //           }}
  //         >
  //           Cancel
  //         </Button>
  //         <Button
  //           danger
  //           type="primary"
  //           onClick={confirmBulkDelete}
  //           style={{
  //             background: '#ff4d4f',
  //             borderColor: '#ff4d4f',
  //             borderRadius: '6px',
  //             padding: '8px 16px',
  //             height: 'auto'
  //           }}
  //         >
  //           Delete All
  //         </Button>
  //       </div>
  //     </div>
  //   </Modal>
  // )
  // ----------------------------Queue Resolve-------------------//

  const bgColor = '#f6ffed'
  const color = '#389e0d'
  const title = 'Queue Resolution'
  const icon = <CheckCircleOutlined style={{ color, fontSize: 20 }} />

  const [resolvedQueueId, setresolvedQueueId] = useState(null)
  const [isResolvedModal, setisResolvedModal] = useState(false)
  const [resolvedDescription, setresolvedDescription] = useState('')
  const [solveloading, setsolveLoading] = useState(false)

  const handleResolvedModal = (id) => {
    console.log('srdtfybjnk', id)
    setresolvedQueueId(id)
    setisResolvedModal(true)
  }

  const handleSolve = async () => {
    if (!resolvedDescription.trim()) {
      message.warning('Please enter resolution details before solving.')
      return
    }
    setsolveLoading(true)
    try {
      const response = await axios.post('/resolve-queue', {
        id: resolvedQueueId,
        resolvedDescription
      })
      message.success('Queue resolved successfully!')
      setisResolvedModal(false)
    } catch (error) {
      console.error('Error during resolve request:', error)
      message.error('Failed to resolve queue. Try again.')
    } finally {
      setsolveLoading(false)
      setresolvedQueueId('')
      setresolvedDescription('')
    }
  }

  return (
    <div className="table-div">
      <div className="d-flex w-100  justify-content-evenly align-items-center  ">
        {/* Search Bar */}
        <div className="w-75" style={{ minWidth: '250px' }}>
          <Search />
        </div>

        {/* Filter Dropdown */}
        {auth.role === 'admin' ? (
          <div className="d-flex justify-content-end mb-sm-2 gap-1 ">
            {/* Meeting Type Filter */}
            <Select
              className={`${theme.current !== 'light' ? theme.current : ''}`}
              dropdownClassName={`${theme.current !== 'light' ? theme.current : ''}`}
              dropdownStyle={{
                color: 'black' // dropdown option text color
              }}
              style={{ width: '100%', minWidth: '180px' }}
              value={filterStatus || undefined}
              allowClear
              placeholder="Select Meeting Type"
              onChange={(value) => {
                setFilterStatus(value || null)
                setSelectedItems([])
              }}
            >
              <Option value="all">All Meetings</Option>
              <Option value="postpone">Postponed</Option>
              <Option value="active">Active Meetings</Option>
            </Select>

            {/* Request Type Filter */}
            <div className="">
              <Select
                className={`${theme.current !== 'light' ? theme.current : ''}`}
                dropdownClassName={`${theme.current !== 'light' ? theme.current : ''}`}
                dropdownStyle={{
                  color: 'black' // dropdown option text color
                }}
                style={{ width: '100%', minWidth: '180px' }}
                value={requestFilter || undefined}
                allowClear
                placeholder="Select Request Type"
                onChange={(value) => {
                  setRequestFilter(value || null)
                  setSelectedItems([])
                }}
              >
                <Option value="all">All</Option>
                <Option value="report">Report</Option>
                <Option value="work">Work</Option>
              </Select>
            </div>
          </div>
        ) : (
          ''
        )}

        {/* Refresh Button */}
        {/* <div
          className="d-flex align-items-center justify-content-center py-2"
          style={{ flex: '0 0 150px' }}
        >
          <button
            onClick={handleRefresh}
            className={`btn d-flex align-items-center px-3 py-2 `}
            style={{
              borderRadius: '6px',
              border: '1px solid transparent',
              backgroundColor: theme.current !== 'light' ? '#55AD9B' : 'blue',
              color: theme.current !== 'light' ? 'black' : 'white'
            }}
          >
            <svg
              viewBox="0 0 24 24"
              className={isRotating ? 'rotate-svg me-2' : 'me-2'}
              width="20"
              height="20"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
            >
              <path d="M17.651 7.65a7.131 7.131 0 0 0-12.68 3.15M18.001 4v4h-4m-7.652 8.35a7.13 7.13 0 0 0 12.68-3.15M6 20v-4h4" />
            </svg>
            Refresh
          </button>
        </div> */}
      </div>

      <div className="table-container" style={{ height: '65vh' }}>
        <table>
          <thead
            style={{ zIndex: '3' }}
            className={`${theme.current !== 'light' ? theme.current : ''}`}
          >
            {/* Always show the regular column headers */}
            <tr>
              {auth.role === 'admin' ? (
                <th style={{ width: '40px', paddingLeft: '8px' }}>
                  <input
                    type="checkbox"
                    checked={selectAll}
                    onChange={handleSelectAll}
                    disabled={displayedData.length === 0}
                  />
                </th>
              ) : (
                ''
              )}
              <th style={{ minWidth: '10vw' }}>Token</th>
              <th style={{ minWidth: '15vw' }}>Name</th>
              <th style={{ minWidth: '10vw' }}>Request Type</th>
              <th style={{ minWidth: '20vw', width: '22vw' }}>Description</th>
              <th style={{ minWidth: '10vw' }}>Time</th>
              <th style={{ width: '20rem' }}>Action</th>
            </tr>

            {/* Show bulk actions as an additional row when items are selected */}
            {selectedItems.length > 0 && (
              <tr>
                <td
                  colSpan="7"
                  style={{
                    background: '#e6f7ff',
                    padding: '8px',
                    borderBottom: '1px solid #f0f0f0'
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between'
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center' }}>
                      <CheckOutlined style={{ marginRight: '8px', color: '#1890ff' }} />
                      {selectedItems.length} item(s) selected
                      <Button
                        type="link"
                        onClick={() => setSelectedItems([])}
                        style={{ marginLeft: '12px', padding: '0 4px' }}
                      >
                        Clear
                      </Button>
                    </span>
                    <div>
                      <Button
                        icon={<ClockCircleOutlined />}
                        onClick={handleBulkPostpone}
                        style={{ marginRight: '8px' }}
                      >
                        {filterStatus === 'postpone' ? 'Return to the Queue' : 'Postpone Selected'}
                      </Button>
                      <Button icon={<DeleteOutlined />} onClick={handleBulkDelete} danger>
                        Delete Selected
                      </Button>
                    </div>
                  </div>
                </td>
              </tr>
            )}
          </thead>

          <tbody style={{ position: 'relative' }}>
            {displayedData.map((item, index) => (
              <>
                {pauseIndex === index && auth.role === 'admin' && (
                  <tr
                    style={{
                      backgroundColor: pauseAllMeetings ? '#022E4A' : 'transparent',
                      boxShadow: 'none'
                    }}
                  >
                    {pauseAllMeetings ? (
                      <>
                        <td colSpan="6">
                          <div className="resume-container">
                            <span>
                              {timer === 'After I notify' || timer === 'Tomorrow'
                                ? 'Meeting will resume'
                                : 'Meeting will resume after'}
                            </span>
                            <span style={{ fontWeight: 'bold' }}>{countDown()}</span>
                          </div>
                        </td>
                        <td
                          className="action-column"
                          style={{ justifyContent: 'end', marginRight: '1.8rem' }}
                        >
                          <button
                            className="action-button resume"
                            style={{
                              textWrap: 'nowrap',
                              width: 'fit-content',
                              padding: '5px 10px'
                            }}
                            onClick={() => resumeAllMeetings()}
                          >
                            Resume Meetings
                          </button>
                        </td>
                      </>
                    ) : (
                      <td colSpan="7" style={{ padding: 0 }}>
                        <div className="pause-container">
                          <button className="pause-button" onClick={() => setShowModal(true)}>
                            <img src={PauseIcon} className="pause-image" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                )}
                <tr
                  key={index}
                  style={{
                    marginBottom: '10px',
                    background:
                      item.status === 'task'
                        ? 'linear-gradient(135deg, #89C5C2, #E2EFF1, #C5DCDA) 0% 0% / 200% 200%' // light orange
                        : item.status === 'ticket'
                          ? 'linear-gradient(135deg, #ffe0b2, #fff3e0, #ffe0b2)' // light orange
                          : item.status === 'meeting_remainder'
                            ? 'linear-gradient(135deg, #91e5f6, #d0f2ff, #91e5f6)'
                            : item.request_type === 'report' &&
                                item.employeeDetails[0]?.gender == 'female'
                              ? '#FFEDFD'
                              : item.request_type === 'report' &&
                                  item.employeeDetails[0]?.gender == 'male'
                                ? '#E6F3FF'
                                : item.postpone === 1
                                  ? '#FFE3E3'
                                  : item.status === 'inmeeting'
                                    ? '#FFE9C8'
                                    : item.status === 'paused'
                                      ? 'rgb(211 200 200)'
                                      : item.flag === 'interviewer'
                                        ? '#F3E6FF'
                                        : item.flag === 'client'
                                          ? '#BEFBFC'
                                          : item.flag === 'employee'
                                            ? theme.backgroundColorSecondary
                                            : '#DAFFE4',
                    animation:
                      item.status === 'meeting_remainder' || item.status === 'ticket'
                        ? 'shimmer 3s ease-in-out infinite'
                        : 'none',
                    backgroundSize: '200% 200%',
                    boxShadow: 'none'
                  }}
                >
                  {/* Inbox */}
                  {auth.role === 'admin' ? (
                    <td>
                      <input
                        type="checkbox"
                        checked={selectedItems.includes(item.id)}
                        onChange={() => handleSelectItem(item.id)}
                      />
                    </td>
                  ) : (
                    ''
                  )}
                  {/* Priority */}
                  <td>
                    {item.flag &&
                      ((item.flag === 'priority' && (
                        <svg
                          width="28"
                          height="28"
                          viewBox="0 0 48 48"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <rect width="48" height="48" rx="24" fill="#F8184E" />
                          <path
                            d="M15.9141 35C15.6779 35 15.4514 34.9062 15.2843 34.7391C15.1173 34.5721 15.0234 34.3455 15.0234 34.1093V14.9592C15.0241 14.8179 15.0584 14.6787 15.1234 14.5533C15.1885 14.4278 15.2824 14.3197 15.3975 14.2377C18.466 12.051 22.4742 13.2178 24.3936 14.2689C25.535 14.7846 26.7753 15.0446 28.0277 15.0307C29.2801 15.0169 30.5143 14.7295 31.644 14.1887C31.7793 14.1106 31.9328 14.0694 32.0891 14.0694C32.2454 14.0693 32.3989 14.1104 32.5343 14.1885C32.6697 14.2666 32.7821 14.3789 32.8603 14.5141C32.9386 14.6494 32.9799 14.8029 32.98 14.9592V27.0505C32.9819 27.0608 32.9819 27.0713 32.98 27.0816C32.9871 27.2446 32.9493 27.4063 32.8708 27.5492C32.7923 27.6922 32.676 27.8108 32.5347 27.8922C31.0338 28.7428 27.4799 29.7315 23.6276 28.0347L23.5564 27.9991C23.3961 27.91 19.7085 25.9104 16.7959 27.6027V34.1004C16.7971 34.2174 16.7752 34.3334 16.7316 34.4419C16.6879 34.5504 16.6233 34.6493 16.5414 34.7328C16.4595 34.8164 16.3619 34.883 16.2543 34.9288C16.1467 34.9746 16.0311 34.9988 15.9141 35Z"
                            fill="white"
                          />
                        </svg>
                      )) ||
                        (item.flag === 'client' && (
                          <svg
                            width="28"
                            height="28"
                            viewBox="0 0 48 48"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                          >
                            <rect width="48" height="48" rx="24" fill="#189C9F" />
                            <path
                              d="M35.3951 23.0198L30.5708 27.1826L32.0406 33.408C32.1217 33.746 32.1008 34.1004 31.9806 34.4265C31.8604 34.7525 31.6462 35.0357 31.3651 35.2401C31.0841 35.4445 30.7487 35.5611 30.4015 35.575C30.0542 35.589 29.7106 35.4997 29.4141 35.3184L24.0002 31.9865L18.5831 35.3184C18.2866 35.4986 17.9434 35.5871 17.5968 35.5726C17.2501 35.5582 16.9155 35.4415 16.635 35.2372C16.3545 35.033 16.1408 34.7503 16.0206 34.4248C15.9005 34.0993 15.8793 33.7455 15.9598 33.408L17.435 27.1826L12.6107 23.0198C12.3484 22.7931 12.1587 22.4941 12.0653 22.1602C11.9718 21.8263 11.9789 21.4723 12.0854 21.1423C12.192 20.8124 12.3935 20.5211 12.6646 20.305C12.9357 20.0889 13.2645 19.9574 13.6099 19.927L19.935 19.4167L22.375 13.5118C22.5071 13.19 22.7318 12.9147 23.0208 12.721C23.3097 12.5273 23.6497 12.4238 23.9975 12.4238C24.3454 12.4238 24.6854 12.5273 24.9743 12.721C25.2632 12.9147 25.488 13.19 25.6201 13.5118L28.059 19.4167L34.3841 19.927C34.7302 19.9562 35.0599 20.087 35.332 20.3028C35.6041 20.5187 35.8065 20.81 35.9138 21.1404C36.021 21.4707 36.0284 21.8254 35.935 22.1599C35.8416 22.4944 35.6515 22.7939 35.3886 23.0209L35.3951 23.0198Z"
                              fill="white"
                            />
                          </svg>
                        )) ||
                        (item.flag === 'interviewer' && (
                          <svg
                            width="28"
                            height="28"
                            viewBox="0 0 48 48"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                          >
                            <rect width="48" height="48" rx="24" fill="#855FA8" />
                            <path
                              d="M20.6358 14.3765C20.5808 14.1598 20.6138 13.9301 20.7276 13.7375C20.8414 13.545 21.0267 13.4054 21.2431 13.3491C23.0478 12.8836 24.9409 12.8836 26.7455 13.3491C26.9454 13.4002 27.1197 13.5227 27.2357 13.6933C27.3517 13.864 27.4013 14.0711 27.3753 14.2758C27.3494 14.4805 27.2495 14.6686 27.0946 14.8049C26.9396 14.9411 26.7402 15.0161 26.5339 15.0157C26.4625 15.0153 26.3914 15.006 26.3223 14.9881C24.7954 14.5939 23.1933 14.5939 21.6664 14.9881C21.5586 15.0158 21.4463 15.0219 21.3362 15.0061C21.226 14.9903 21.12 14.9529 21.0242 14.8961C20.9285 14.8393 20.8449 14.7642 20.7782 14.675C20.7116 14.5859 20.6632 14.4844 20.6358 14.3765ZM13.9789 22.101C14.0861 22.1308 14.198 22.1392 14.3084 22.1256C14.4188 22.1121 14.5254 22.077 14.6222 22.0223C14.719 21.9675 14.804 21.8943 14.8725 21.8067C14.941 21.719 14.9915 21.6188 15.0212 21.5116C15.4435 19.9927 16.2445 18.6059 17.3491 17.4811C17.4964 17.3192 17.5753 17.1065 17.5691 16.8876C17.5628 16.6688 17.4721 16.4609 17.3159 16.3075C17.1596 16.1541 16.9501 16.0673 16.7311 16.0651C16.5122 16.063 16.301 16.1457 16.1418 16.296C14.8367 17.625 13.8901 19.2633 13.3906 21.0577C13.3607 21.1648 13.3521 21.2768 13.3655 21.3873C13.3789 21.4977 13.4139 21.6044 13.4685 21.7013C13.5232 21.7982 13.5964 21.8834 13.6839 21.952C13.7715 22.0206 13.8718 22.0712 13.9789 22.101ZM32.9664 21.5127C33.0265 21.7291 33.17 21.9127 33.3655 22.0233C33.5609 22.1338 33.7923 22.1622 34.0087 22.1021C34.2251 22.042 34.4087 21.8985 34.5192 21.703C34.6298 21.5076 34.6581 21.2762 34.5981 21.0598C34.0988 19.2653 33.1521 17.627 31.8469 16.2981C31.7689 16.2189 31.6761 16.1557 31.5738 16.1123C31.4714 16.0689 31.3615 16.0461 31.2503 16.0451C31.1391 16.0442 31.0289 16.0652 30.9258 16.1069C30.8227 16.1485 30.7289 16.2101 30.6496 16.2881C30.5703 16.366 30.5072 16.4588 30.4638 16.5612C30.4203 16.6636 30.3975 16.7735 30.3966 16.8846C30.3957 16.9958 30.4166 17.1061 30.4583 17.2092C30.5 17.3123 30.5616 17.4061 30.6395 17.4854C31.7435 18.6097 32.5441 19.9957 32.9664 21.5138V21.5127ZM34.0108 25.9104C33.9036 25.8806 33.7916 25.8723 33.6812 25.8859C33.5707 25.8995 33.4641 25.9347 33.3673 25.9896C33.2705 26.0444 33.1854 26.1178 33.117 26.2055C33.0486 26.2932 32.9981 26.3936 32.9685 26.5008C32.589 27.8669 31.9012 29.1278 30.958 30.1864C30.3408 29.2937 29.5573 28.5284 28.6502 27.9325C28.5731 27.8814 28.4814 27.8569 28.3891 27.8628C28.2968 27.8688 28.209 27.9048 28.1391 27.9653C26.989 28.9605 25.5189 29.5082 23.998 29.5082C22.4771 29.5082 21.0071 28.9605 19.857 27.9653C19.787 27.9045 19.699 27.8684 19.6064 27.8624C19.5139 27.8565 19.422 27.8811 19.3448 27.9325C18.4319 28.5203 17.6414 29.2792 17.0169 30.1673C16.0827 29.1117 15.4013 27.857 15.0244 26.4987C14.9643 26.2823 14.8208 26.0987 14.6253 25.9882C14.4299 25.8776 14.1985 25.8493 13.9821 25.9093C13.7657 25.9694 13.5821 26.1129 13.4716 26.3084C13.361 26.5039 13.3327 26.7352 13.3927 26.9516C14.0397 29.2669 15.4266 31.3069 17.3416 32.7601C19.2566 34.2133 21.5946 35 23.9986 35C26.4026 35 28.7405 34.2133 30.6555 32.7601C32.5706 31.3069 33.9574 29.2669 34.6044 26.9516C34.634 26.8443 34.642 26.7321 34.6281 26.6217C34.6143 26.5112 34.5788 26.4046 34.5236 26.3079C34.4685 26.2111 34.3948 26.1262 34.3068 26.058C34.2188 25.9898 34.1182 25.9397 34.0108 25.9104ZM23.9943 27.8151C24.9152 27.8151 25.8153 27.542 26.581 27.0304C27.3467 26.5188 27.9434 25.7917 28.2958 24.9409C28.6482 24.0902 28.7404 23.154 28.5607 22.2509C28.3811 21.3477 27.9377 20.5181 27.2865 19.867C26.6354 19.2159 25.8058 18.7724 24.9027 18.5928C23.9995 18.4131 23.0634 18.5053 22.2126 18.8577C21.3619 19.2101 20.6347 19.8069 20.1231 20.5725C19.6115 21.3382 19.3385 22.2383 19.3385 23.1592C19.3399 24.3936 19.8309 25.577 20.7037 26.4498C21.5765 27.3227 22.76 27.8137 23.9943 27.8151Z"
                              fill="white"
                            />
                          </svg>
                        )) ||
                        (item.flag === 'employee' && (
                          <p
                            style={{
                              width: '100%',
                              textAlign: 'center',
                              margin: 0,
                              fontSize: '1.1rem',
                              fontWeight: 'bold'
                            }}
                          >
                            {item.token}
                          </p>
                        )) ||
                        (item.flag === 'tlpriority' && (
                          <svg
                            width="28"
                            height="28"
                            viewBox="0 0 48 48"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                          >
                            <rect width="48" height="48" rx="24" fill="#E6B31F" />
                            <path
                              d="M15.9122 35C15.676 35 15.4494 34.9062 15.2824 34.7391C15.1153 34.5721 15.0215 34.3455 15.0215 34.1093V14.9592C15.0221 14.8179 15.0564 14.6787 15.1215 14.5533C15.1865 14.4278 15.2805 14.3197 15.3956 14.2377C18.4641 12.051 22.4722 13.2178 24.3917 14.2689C25.5331 14.7846 26.7733 15.0446 28.0257 15.0307C29.2781 15.0169 30.5123 14.7295 31.642 14.1887C31.7773 14.1106 31.9309 14.0694 32.0871 14.0694C32.2434 14.0693 32.3969 14.1104 32.5323 14.1885C32.6677 14.2666 32.7801 14.3789 32.8584 14.5141C32.9366 14.6494 32.9779 14.8029 32.9781 14.9592V27.0505C32.9799 27.0608 32.9799 27.0713 32.9781 27.0816C32.9852 27.2446 32.9474 27.4063 32.8688 27.5492C32.7903 27.6922 32.674 27.8108 32.5327 27.8922C31.0319 28.7428 27.478 29.7315 23.6257 28.0347L23.5544 27.9991C23.3941 27.91 19.7066 25.9104 16.794 27.6027V34.1004C16.7952 34.2174 16.7733 34.3334 16.7296 34.4419C16.6859 34.5504 16.6213 34.6493 16.5394 34.7328C16.4575 34.8164 16.36 34.883 16.2524 34.9288C16.1448 34.9746 16.0292 34.9988 15.9122 35Z"
                              fill="white"
                            />
                          </svg>
                        )))}
                  </td>
                  {/* Name */}
                  <td>
                    <div style={{ fontSize: '16px', fontWeight: 'bold' }}>
                      {item.team?.length > 0 ? (
                        <div className="align-items-center">
                          <span style={{ fontSize: '16px' }}>{item.team.join(', ')}</span>
                        </div>
                      ) : item.all ? (
                        'All Members'
                      ) : item.employeeDetails.length > 1 ? (
                        <Popover
                          content={
                            <div
                              style={{
                                maxHeight: 200, // set max height
                                overflowY: 'auto', // enable vertical scroll
                                paddingRight: 6 // prevent scrollbar overlap
                              }}
                            >
                              {item.employeeDetails.map((emp, index) => (
                                <div
                                  key={emp.id}
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    padding: '1px 0'
                                  }}
                                >
                                  <span>
                                    {index + 1}. {emp.name}
                                  </span>
                                  {/* {auth.role === 'admin' && ( */}
                                  <button
                                    onClick={() => handleRemove(item.id, emp.emp_id)}
                                    style={{
                                      background: 'transparent',
                                      color: 'white',
                                      border: 'none',
                                      padding: '4px',
                                      cursor: 'pointer',
                                      outline: 'none',
                                      transition: 'background 0.2s ease-in-out'
                                    }}
                                    aria-label="Remove Employee"
                                  >
                                    <svg
                                      xmlns="http://www.w3.org/2000/svg"
                                      viewBox="0 0 48 48"
                                      width="18px"
                                      height="18px"
                                      role="button"
                                    >
                                      <path
                                        fill="#f44336"
                                        d="M44,24c0,11.045-8.955,20-20,20S4,35.045,4,24S12.955,4,24,4S44,12.955,44,24z"
                                        style={{ pointerEvents: 'none' }}
                                      />
                                      <path
                                        fill="#fff"
                                        d="M29.656,15.516l2.828,2.828l-14.14,14.14l-2.828-2.828L29.656,15.516z"
                                        style={{ pointerEvents: 'none' }}
                                      />
                                      <path
                                        fill="#fff"
                                        d="M32.484,29.656l-2.828,2.828l-14.14-14.14l2.828-2.828L32.484,29.656z"
                                        style={{ pointerEvents: 'none' }}
                                      />
                                    </svg>
                                  </button>
                                  {/* )} */}
                                </div>
                              ))}
                            </div>
                          }
                          title="Employee Details"
                          className={`${theme.current !== 'light' ? theme.current : ''}`}
                          trigger="click"
                          placement="right"
                          visible={visiblePopover === item.id}
                          onVisibleChange={(visible) => !visible && hidePopover()}
                          style={{ maxHeight: 200 }}
                        >
                          <span style={{ color: 'black', fontWeight: 'bold', marginRight: '8px' }}>
                            {item.flag === 'client'
                              ? 'Client'
                              : item.flag === 'interviewer'
                                ? 'Interview'
                                : item.employeeDetails[0].name}
                          </span>
                          <Button
                            onClick={() => handlePopover(item.id)}
                            style={{
                              backgroundColor: 'transparent',
                              color: '#4285F4',
                              border: 'none',
                              padding: '0',
                              boxShadow: 'none',
                              className: 'members-button'
                            }}
                          >
                            + {item.employeeDetails.length} members
                          </Button>
                        </Popover>
                      ) : (
                        <div className="d-flex">
                          <div className="p-2">
                            {item.request_type === 'report' && item.employeeDetails[0]?.gender && (
                              <>
                                {item.employeeDetails[0].gender === 'male' && (
                                  <svg
                                    width="28"
                                    height="28"
                                    viewBox="0 0 48 48"
                                    fill="none"
                                    xmlns="http://www.w3.org/2000/svg"
                                  >
                                    <rect width="48" height="48" rx="24" fill="#1A8CF7" />
                                    <path
                                      d="M25.8041 35.0001H22.193C21.575 34.9997 20.9788 34.7719 20.5179 34.3602C20.0571 33.9485 19.7639 33.3816 19.6942 32.7676L16.7794 24.5016C16.7367 24.1482 16.7695 23.7898 16.8756 23.45C16.9817 23.1102 17.1587 22.7968 17.3948 22.5305C17.631 22.2641 17.921 22.0509 18.2456 21.905C18.5703 21.759 18.9222 21.6835 19.2782 21.6836H28.7208C29.0761 21.6837 29.4273 21.759 29.7515 21.9045C30.0756 22.05 30.3653 22.2624 30.6015 22.5278C30.8377 22.7932 31.015 23.1056 31.1219 23.4444C31.2288 23.7833 31.2627 24.1409 31.2216 24.4938L28.3068 32.7598C28.2379 33.3755 27.9447 33.9444 27.483 34.3576C27.0214 34.7709 26.4237 34.9996 25.8041 35.0001Z"
                                      fill="white"
                                    />
                                    <path
                                      d="M24.0012 20.8998C26.1826 20.8998 27.9511 19.1314 27.9511 16.9499C27.9511 14.7684 26.1826 13 24.0012 13C21.8197 13 20.0513 14.7684 20.0513 16.9499C20.0513 19.1314 21.8197 20.8998 24.0012 20.8998Z"
                                      fill="white"
                                    />
                                  </svg>
                                )}

                                {item.employeeDetails[0].gender === 'female' && (
                                  <svg
                                    width="28"
                                    height="28"
                                    viewBox="0 0 48 48"
                                    fill="none"
                                    xmlns="http://www.w3.org/2000/svg"
                                  >
                                    <rect width="48" height="48" rx="24" fill="#F338DD" />
                                    <path
                                      d="M25.8041 21.6835H22.193C21.575 21.6839 20.9788 21.9116 20.5179 22.3234C20.0571 22.7351 19.7639 23.302 19.6942 23.916L16.7794 32.182C16.7367 32.5354 16.7695 32.8938 16.8756 33.2336C16.9817 33.5734 17.1587 33.8868 17.3948 34.1531C17.631 34.4195 17.921 34.6327 18.2456 34.7786C18.5703 34.9246 18.9222 35.0001 19.2782 35H28.7208C29.0761 34.9999 29.4273 34.9246 29.7515 34.7791C30.0756 34.6336 30.3653 34.4212 30.6015 34.1558C30.8377 33.8904 31.015 33.578 31.1219 33.2392C31.2288 32.9003 31.2627 32.5427 31.2216 32.1898L28.3068 23.9238C28.2379 23.3081 27.9447 22.7392 27.483 22.326C27.0214 21.9127 26.4237 21.684 25.8041 21.6835Z"
                                      fill="white"
                                    />
                                    <path
                                      d="M24.0012 20.8998C26.1826 20.8998 27.9511 19.1314 27.9511 16.9499C27.9511 14.7684 26.1826 13 24.0012 13C21.8197 13 20.0513 14.7684 20.0513 16.9499C20.0513 19.1314 21.8197 20.8998 24.0012 20.8998Z"
                                      fill="white"
                                    />
                                  </svg>
                                )}
                              </>
                            )}
                          </div>
                          <div className="align-items-center">
                            <span style={{ fontSize: '16px' }}>
                              {item.flag === 'client'
                                ? 'Client'
                                : item.flag === 'interviewer'
                                  ? 'Interview'
                                  : item.employeeDetails[0].name}
                            </span>

                            {/* <span style={{ fontSize: '16px' }}>{item.employeeDetails[0].name}</span> */}
                            <p
                              style={{
                                fontSize: '14px',
                                margin: 0,
                                fontWeight: 'lighter',
                                color: `${item.status === 'paused' ? 'black' : '#808080'}`
                              }}
                            >
                              {item.employeeDetails[0].team_name}
                              {item.flag === 'client' || item.flag === 'interviewer'
                                ? ` (${item.employeeDetails[0].name})`
                                : ''}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </td>
                  {/* Report */}
                  <td>
                    {item.request_type.charAt(0).toUpperCase() + item.request_type.slice(1)}
                    {item.request_type === 'report' && item.log_time && (
                      <Tooltip
                        title={
                          <div>
                            <div>
                              <strong>Biometric - In-Time:</strong>{' '}
                              {dayjs(item.log_time)
                                .tz('Asia/Kolkata') // your local timezone
                                .format('hh:mm A')}
                            </div>
                          </div>
                        }
                        placement="top"
                      >
                        <LoginOutlined style={{ marginLeft: 6, color: '#1890ff' }} />
                      </Tooltip>
                    )}
                    {item.request_type === 'report' && item.in_time && item.out_time && (
                      <Tooltip
                        title={
                          <div>
                            <div>
                              <strong>In-Time:</strong> {dayjs(item.in_time).format('hh:mm A')}
                            </div>
                            <div>
                              <strong>Out-Time:</strong> {dayjs(item.out_time).format('hh:mm A')}
                            </div>
                            <div>
                              <strong>Duration:</strong>{' '}
                              {formatDuration(item.in_time, item.out_time)}
                            </div>
                          </div>
                        }
                        placement="top"
                      >
                        <InfoCircleOutlined style={{ marginLeft: 6, color: '#1890ff' }} />
                      </Tooltip>
                    )}

                    {item.entry_flag === 'leave' && (
                      <Tooltip title="Marked as Leave" placement="top">
                        <ExclamationCircleOutlined
                          style={{ color: '#ff4d4f', marginLeft: 8 }}
                        />{' '}
                      </Tooltip>
                    )}
                    {item.entry_flag === 'permission' && (
                      <ClockCircleOutlined
                        style={{ color: '#faad14', marginLeft: 8 }}
                        title="Marked as Permission"
                      />
                    )}
                  </td>
                  {/* Description */}
                  <td style={{ maxWidth: '200px' }}>
                    {item.description ? (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px' // spacing between text and badge
                        }}
                      >
                        <span
                          style={{
                            flex: 1,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                          }}
                        >
                          {item.description}
                        </span>

                        {/* Badge for tickets */}
                        {item.request_type === 'ticket' && item.ticketType && (
                          <Badge
                            count={item.ticketType}
                            style={{
                              backgroundColor: '#1890ff',
                              color: '#fff',
                              fontSize: 12,
                              padding: '0 8px'
                            }}
                          />
                        )}

                        {/* Show info icon only if text is long */}
                        {item.description.length > 25 && (
                          <Tooltip title={item.description}>
                            <InfoCircleOutlined
                              style={{
                                marginLeft: 6,
                                color: '#1890ff',
                                cursor: 'pointer',
                                flexShrink: 0
                              }}
                            />
                          </Tooltip>
                        )}
                      </div>
                    ) : (
                      ''
                    )}
                  </td>
                  {/* Time */}
                  <td>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'flex-end'
                      }}
                    >
                      <p
                        style={{
                          fontSize: '12px',
                          color: item.status === 'inmeeting' ? '#0F9633' : 'black',
                          margin: 0,
                          height: '100%',
                          width: '100%'
                        }}
                      >
                        {formatTime(item.time, item.status)}
                      </p>
                    </div>
                  </td>
                  {/* Button */}
                  <td className="action-column">
                    {item.status === 'requested' && auth.role === 'admin' && (
                      <Button
                        disabled={pauseAllMeetings}
                        className="action-button meet"
                        onClick={() => handleAccept(item.id)}
                        loading={loading.accept === item.id}
                      >
                        Accept
                      </Button>
                    )}
                    {/* Resolve */}
                    {(item.request_type === 'work' || item.request_type === 'report') && (
                      <Button
                        disabled={pauseAllMeetings}
                        onClick={() => handleResolvedModal(item.id)}
                        icon={<CheckCircleOutlined />} // ✅ add icon here
                        style={{
                          background: '#1677ff',
                          borderColor: '#1677ff',
                          color: '#fff',
                          borderRadius: '6px',
                          fontWeight: 500
                        }}
                      ></Button>
                    )}
                    {/* Revoke */}
                    {item.status === 'accepted' && (
                      <>
                        <Button
                          type="primary"
                          disabled={pauseAllMeetings || item.postpone === 1}
                          color="#e6b31f"
                          className="action-button revoke"
                          onClick={() => handleRevoke(item.id)}
                          loading={loading.revoke === item.id}
                        >
                          Revoke
                        </Button>
                      </>
                    )}
                    {/* Start or Join */}
                    {item.status === 'accepted' &&
                    auth.role === 'admin' &&
                    (currentMeeting === '' ||
                      displayedData.filter((data) => data.status === 'inmeeting').length === 0) ? (
                      <Button
                        disabled={pauseAllMeetings || item.postpone === 1}
                        className="action-button meet"
                        onClick={() => handleStart(item)}
                        loading={loading.start === item.id}
                      >
                        Start
                      </Button>
                    ) : (
                      index !== 0 &&
                      item.flag !== 'client' &&
                      item.flag !== 'interviewer' &&
                      item.status !== 'paused' &&
                      displayedData[0].status === 'inmeeting' && (
                        <Button
                          disabled={pauseAllMeetings}
                          color="#4285f4"
                          className="action-button join"
                          onClick={() => handleJoin(item.id)}
                          loading={loading.join === item.id}
                        >
                          Join
                        </Button>
                      )
                    )}
                    {item.status !== 'inmeeting' &&
                      item.flag !== 'client' &&
                      item.status !== 'task' &&
                      item.status !== 'ticket' &&
                      item.flag !== 'interviwer' && (
                        <div
                          className="btn btn-sm"
                          style={{ textDecoration: 'none', border: 'none' }}
                          onClick={() => {
                            setShowModal3(true)
                            setVisiblePopover(null)
                            setMeetingId(item.id)
                            setMeetingData(item)
                          }}
                        >
                          <svg
                            width="25"
                            height="25"
                            viewBox="0 0 40 41"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                            className=""
                          >
                            <rect
                              x="0.5"
                              y="1.48047"
                              width="39"
                              height="39"
                              rx="7.5"
                              fill="white"
                            />
                            <rect
                              x="0.5"
                              y="1.48047"
                              width="39"
                              height="39"
                              rx="7.5"
                              stroke="#4285F4"
                            />
                            <path
                              d="M23.9484 24.3825C22.6095 23.2026 20.9587 22.4341 19.1939 22.1692C17.4291 21.9042 15.6254 22.1542 13.9991 22.889C12.3729 23.6238 10.9932 24.8123 10.0257 26.3118C9.05814 27.8113 8.5438 29.5581 8.54443 31.3426C8.54443 31.4873 8.60188 31.626 8.70417 31.7283C8.80647 31.8306 8.94523 31.8881 9.0899 31.8881C9.23457 31.8881 9.37333 31.8306 9.47563 31.7283C9.57792 31.626 9.63536 31.4873 9.63536 31.3426C9.63656 29.7687 10.0917 28.2284 10.9463 26.9066C11.8008 25.5849 13.0185 24.5376 14.4533 23.8904C15.888 23.2433 17.4791 23.0237 19.0355 23.2581C20.5919 23.4924 22.0477 24.1707 23.2284 25.2116C23.3383 25.3071 23.4817 25.355 23.6269 25.3448C23.7722 25.3345 23.9074 25.267 24.0029 25.1571C24.0984 25.0471 24.1463 24.9037 24.1361 24.7585C24.1258 24.6132 24.0583 24.478 23.9484 24.3825Z"
                              fill="black"
                            />
                            <path
                              d="M17.8175 20.9807C19.0042 20.9807 20.1643 20.6288 21.151 19.9695C22.1377 19.3102 22.9068 18.3731 23.3609 17.2767C23.815 16.1804 23.9339 14.9739 23.7023 13.81C23.4708 12.6461 22.8994 11.577 22.0602 10.7378C21.2211 9.89872 20.152 9.32728 18.9881 9.09576C17.8242 8.86424 16.6178 8.98307 15.5214 9.43721C14.425 9.89134 13.4879 10.6604 12.8286 11.6471C12.1693 12.6338 11.8174 13.7939 11.8174 14.9806C11.8203 16.571 12.4533 18.0955 13.578 19.2201C14.7026 20.3447 16.2271 20.9778 17.8175 20.9807ZM17.8175 10.0714C18.7884 10.0714 19.7376 10.3593 20.5449 10.8988C21.3522 11.4382 21.9814 12.2049 22.353 13.1019C22.7246 13.999 22.8217 14.986 22.6323 15.9383C22.4429 16.8906 21.9754 17.7653 21.2888 18.4519C20.6023 19.1385 19.7275 19.606 18.7753 19.7954C17.823 19.9849 16.8359 19.8877 15.9389 19.5161C15.0418 19.1445 14.2751 18.5153 13.7356 17.708C13.1962 16.9007 12.9083 15.9515 12.9083 14.9806C12.9112 13.6795 13.4293 12.4325 14.3493 11.5124C15.2694 10.5924 16.5164 10.0743 17.8175 10.0714Z"
                              fill="black"
                            />
                            <path
                              d="M30.9099 28.6165H28.1826V25.8892C28.1826 25.7445 28.1251 25.6058 28.0228 25.5035C27.9205 25.4012 27.7818 25.3438 27.6371 25.3438C27.4924 25.3438 27.3537 25.4012 27.2514 25.5035C27.1491 25.6058 27.0916 25.7445 27.0916 25.8892V28.6165H24.3643C24.2196 28.6165 24.0809 28.674 23.9786 28.7763C23.8763 28.8786 23.8188 29.0173 23.8188 29.162C23.8188 29.3067 23.8763 29.4454 23.9786 29.5477C24.0809 29.65 24.2196 29.7075 24.3643 29.7075H27.0916V32.4348C27.0916 32.5795 27.1491 32.7182 27.2514 32.8205C27.3537 32.9228 27.4924 32.9803 27.6371 32.9803C27.7818 32.9803 27.9205 32.9228 28.0228 32.8205C28.1251 32.7182 28.1826 32.5795 28.1826 32.4348V29.7075H30.9099C31.0546 29.7075 31.1933 29.65 31.2956 29.5477C31.3979 29.4454 31.4554 29.3067 31.4554 29.162C31.4554 29.0173 31.3979 28.8786 31.2956 28.7763C31.1933 28.674 31.0546 28.6165 30.9099 28.6165Z"
                              fill="black"
                            />
                          </svg>
                        </div>
                      )}
                    {/* Notify */}
                    {item.status === 'accepted' && (
                      <Button
                        style={{ position: 'relative' }}
                        onClick={() => handleNotify(item.id)}
                      >
                        <img style={{ height: '100%', aspectRatio: '1/1' }} src={BellIcon} />
                        {item.notification !== 0 && (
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
                              justifyItems: 'center',
                              padding: 0,
                              fontSize: '10px',
                              transform: 'translate(150%, -30%)'
                            }}
                          >
                            {item.notification}
                          </p>
                        )}
                      </Button>
                    )}
                    {auth.is_team_lead == 1 && auth.role !== 'admin' && (
                      <Button
                        style={{ position: 'relative' }}
                        onClick={() => handleNotify(item.id)}
                      >
                        <img style={{ height: '100%', aspectRatio: '1/1' }} src={BellIcon} />
                        {item.notification !== 0 && (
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
                              justifyItems: 'center',
                              padding: 0,
                              fontSize: '10px',
                              transform: 'translate(150%, -30%)'
                            }}
                          >
                            {item.notification}
                          </p>
                        )}
                      </Button>
                    )}
                    {item.flag === 'admin' && item.status !== 'meeting_remainder' && (
                      <Button onClick={() => onHandleEdit(item.id, item.description)}>
                        <EditOutlined style={{ cursor: 'pointer', color: '#1890ff' }} />
                      </Button>
                    )}
                    {item.status === 'meeting_remainder' && (
                      <Button
                        className="ml-3"
                        // type='primary'
                        onClick={() => handleCompleted(item.id, item.discussion_id)}
                      >
                        Completed
                      </Button>
                    )}

                    {item.status === 'inmeeting' &&
                      item.flag !== 'client' &&
                      item.flag !== 'interviwer' && (
                        <div
                          className="btn btn-sm"
                          style={{ textDecoration: 'none', border: 'none' }}
                          onClick={() => {
                            setShowModal3(true)
                            setVisiblePopover(null)
                            setMeetingId(item.id)
                            setMeetingData(item)
                          }}
                        >
                          <svg
                            width="25"
                            height="25"
                            viewBox="0 0 40 41"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                            className=""
                          >
                            <rect
                              x="0.5"
                              y="1.48047"
                              width="39"
                              height="39"
                              rx="7.5"
                              fill="white"
                            />
                            <rect
                              x="0.5"
                              y="1.48047"
                              width="39"
                              height="39"
                              rx="7.5"
                              stroke="#4285F4"
                            />
                            <path
                              d="M23.9484 24.3825C22.6095 23.2026 20.9587 22.4341 19.1939 22.1692C17.4291 21.9042 15.6254 22.1542 13.9991 22.889C12.3729 23.6238 10.9932 24.8123 10.0257 26.3118C9.05814 27.8113 8.5438 29.5581 8.54443 31.3426C8.54443 31.4873 8.60188 31.626 8.70417 31.7283C8.80647 31.8306 8.94523 31.8881 9.0899 31.8881C9.23457 31.8881 9.37333 31.8306 9.47563 31.7283C9.57792 31.626 9.63536 31.4873 9.63536 31.3426C9.63656 29.7687 10.0917 28.2284 10.9463 26.9066C11.8008 25.5849 13.0185 24.5376 14.4533 23.8904C15.888 23.2433 17.4791 23.0237 19.0355 23.2581C20.5919 23.4924 22.0477 24.1707 23.2284 25.2116C23.3383 25.3071 23.4817 25.355 23.6269 25.3448C23.7722 25.3345 23.9074 25.267 24.0029 25.1571C24.0984 25.0471 24.1463 24.9037 24.1361 24.7585C24.1258 24.6132 24.0583 24.478 23.9484 24.3825Z"
                              fill="black"
                            />
                            <path
                              d="M17.8175 20.9807C19.0042 20.9807 20.1643 20.6288 21.151 19.9695C22.1377 19.3102 22.9068 18.3731 23.3609 17.2767C23.815 16.1804 23.9339 14.9739 23.7023 13.81C23.4708 12.6461 22.8994 11.577 22.0602 10.7378C21.2211 9.89872 20.152 9.32728 18.9881 9.09576C17.8242 8.86424 16.6178 8.98307 15.5214 9.43721C14.425 9.89134 13.4879 10.6604 12.8286 11.6471C12.1693 12.6338 11.8174 13.7939 11.8174 14.9806C11.8203 16.571 12.4533 18.0955 13.578 19.2201C14.7026 20.3447 16.2271 20.9778 17.8175 20.9807ZM17.8175 10.0714C18.7884 10.0714 19.7376 10.3593 20.5449 10.8988C21.3522 11.4382 21.9814 12.2049 22.353 13.1019C22.7246 13.999 22.8217 14.986 22.6323 15.9383C22.4429 16.8906 21.9754 17.7653 21.2888 18.4519C20.6023 19.1385 19.7275 19.606 18.7753 19.7954C17.823 19.9849 16.8359 19.8877 15.9389 19.5161C15.0418 19.1445 14.2751 18.5153 13.7356 17.708C13.1962 16.9007 12.9083 15.9515 12.9083 14.9806C12.9112 13.6795 13.4293 12.4325 14.3493 11.5124C15.2694 10.5924 16.5164 10.0743 17.8175 10.0714Z"
                              fill="black"
                            />
                            <path
                              d="M30.9099 28.6165H28.1826V25.8892C28.1826 25.7445 28.1251 25.6058 28.0228 25.5035C27.9205 25.4012 27.7818 25.3438 27.6371 25.3438C27.4924 25.3438 27.3537 25.4012 27.2514 25.5035C27.1491 25.6058 27.0916 25.7445 27.0916 25.8892V28.6165H24.3643C24.2196 28.6165 24.0809 28.674 23.9786 28.7763C23.8763 28.8786 23.8188 29.0173 23.8188 29.162C23.8188 29.3067 23.8763 29.4454 23.9786 29.5477C24.0809 29.65 24.2196 29.7075 24.3643 29.7075H27.0916V32.4348C27.0916 32.5795 27.1491 32.7182 27.2514 32.8205C27.3537 32.9228 27.4924 32.9803 27.6371 32.9803C27.7818 32.9803 27.9205 32.9228 28.0228 32.8205C28.1251 32.7182 28.1826 32.5795 28.1826 32.4348V29.7075H30.9099C31.0546 29.7075 31.1933 29.65 31.2956 29.5477C31.3979 29.4454 31.4554 29.3067 31.4554 29.162C31.4554 29.0173 31.3979 28.8786 31.2956 28.7763C31.1933 28.674 31.0546 28.6165 30.9099 28.6165Z"
                              fill="black"
                            />
                          </svg>
                        </div>
                      )}

                    {(item.status === 'inmeeting' || item.status === 'paused') &&
                      auth.role === 'admin' && (
                        <>
                          {item.status === 'paused' ? (
                            <>
                              <Button
                                className="action-button meet"
                                onClick={() => handleResume(item.id)}
                                loading={loading.end === item.id}
                                disabled={item.postpone === 1}
                              >
                                Resume
                              </Button>
                              <Button
                                style={{ position: 'relative' }}
                                onClick={() => handleNotify(item.id)}
                              >
                                <img
                                  style={{ height: '100%', aspectRatio: '1/1' }}
                                  src={BellIcon}
                                />
                                {item.notification !== 0 && (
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
                                      justifyItems: 'center',
                                      padding: 0,
                                      fontSize: '10px',
                                      transform: 'translate(150%, -30%)'
                                    }}
                                  >
                                    {item.notification}
                                  </p>
                                )}
                              </Button>
                            </>
                          ) : (
                            <Button
                              className="action-button pause"
                              onClick={() => handlePause(item.id)}
                              loading={loading.end === item.id}
                            >
                              Pause
                            </Button>
                          )}
                          <Button
                            className="action-button end"
                            onClick={() => handleEnd(item)}
                            loading={loading.end === item.id}
                          >
                            End Meeting
                          </Button>
                        </>
                      )}

                    {((item.status !== 'inmeeting' && item.status !== 'paused' ) ||  (item.status == 'meeting_remainder')) && (
                        <Popconfirm
                          title="Are you sure you want to remove this meeting?"
                          onConfirm={() => handleDelete(item.id)}
                          onCancel={() =>
                            message.warning({
                              content: 'Delete cancelled.',
                              className: `${theme.current !== 'light' ? theme.current : ''}`
                            })
                          }
                          overlayClassName={`${theme.current !== 'light' ? theme.current : ''}`}
                          okText="OK"
                          cancelText="Cancel"
                          placement="topRight"
                        >
                          <Button>
                            <img style={{ height: '100%', aspectRatio: '1/1' }} src={DeleteImage} />
                          </Button>
                        </Popconfirm>
                      )}

                    {item.status !== 'inmeeting' &&
                      item.status !== 'meeting_remainder' &&
                      item.status !== 'ticket' &&
                      item.status !== 'task' &&
                      auth.role === 'admin' && (
                        <Dropdown
                          placement="bottomRight"
                          trigger={['click']}
                          overlay={
                            <Menu
                              className={`${theme.current}`}
                              items={[
                                {
                                  key: 'postpone',
                                  icon: <ClockCircleOutlined />,
                                  label: item.postpone === 0 ? 'Postpone' : 'Return to Queue',
                                  onClick: () =>
                                    openPostponeModal(item.id, item?.employeeDetails, item.postpone)
                                }
                              ]}
                            />
                          }
                        >
                          <Button type="text" icon={<MoreOutlined />} />
                        </Dropdown>
                      )}
                  </td>
                </tr>
                {displayedData.filter(
                  (data) =>
                    data.status === 'paused' ||
                    data.status === 'inmeeting' ||
                    data.status === 'meeting_remainder'
                ).length ===
                  index + 1 &&
                  displayedData.filter(
                    (data) =>
                      data.status === 'paused' ||
                      data.status === 'inmeeting' ||
                      data.status === 'meeting_remainder'
                  ).length === displayedData.length &&
                  auth.role === 'admin' && (
                    <tr
                      className=" row-gap-2"
                      style={{
                        backgroundColor: pauseAllMeetings ? '#022E4A' : 'transparent',
                        boxShadow: 'none'
                      }}
                    >
                      {pauseAllMeetings ? (
                        <>
                          <td colSpan="6">
                            <div className="resume-container">
                              <span>Meeting will resume after</span>
                              <span style={{ fontWeight: 'bold' }}>{countDown()}</span>
                            </div>
                          </td>
                          <td
                            className="action-column"
                            style={{ justifyContent: 'end', marginRight: '1.8rem' }}
                          >
                            <button
                              className="action-button resume"
                              style={{
                                textWrap: 'nowrap',
                                width: 'fit-content',
                                padding: '5px 10px'
                              }}
                              onClick={() => resumeAllMeetings()}
                            >
                              Resume Meetings
                            </button>
                          </td>
                        </>
                      ) : (
                        <td colSpan="7" style={{ padding: 0 }}>
                          <div className="pause-container">
                            <button className="pause-button" onClick={() => setShowModal(true)}>
                              <img src={PauseIcon} className="pause-image" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  )}
              </>
            ))}
            {displayedData.length === 0 && (
              // <>
              <tr
                style={{
                  backgroundColor: pauseAllMeetings ? '#022E4A' : 'transparent',
                  boxShadow: 'none'
                }}
              >
                {pauseAllMeetings && auth.role === 'admin' ? (
                  <>
                    <td colSpan="6">
                      <div className="resume-container">
                        <span>Meeting will resume after</span>
                        <span style={{ fontWeight: 'bold' }}>{countDown()}</span>
                      </div>
                    </td>
                    <td
                      className="action-column"
                      style={{ justifyContent: 'end', marginRight: '1.8rem' }}
                    >
                      <button
                        className="action-button resume"
                        style={{
                          textWrap: 'nowrap',
                          width: 'fit-content',
                          padding: '5px 10px'
                        }}
                        onClick={() => resumeAllMeetings()}
                      >
                        Resume Meetings
                      </button>
                    </td>
                  </>
                ) : (
                  auth.role === 'admin' && (
                    <td colSpan="7" style={{ padding: 0 }}>
                      <div className="pause-container">
                        <button className="pause-button" onClick={() => setShowModal(true)}>
                          <img src={PauseIcon} className="pause-image" />
                        </button>
                      </div>
                    </td>
                  )
                )}
              </tr>
            )}
          </tbody>
        </table>
        {displayedData.length === 0 && (
          <div
            style={{
              width: '100%',
              height: '30vh',
              position: 'absolute',
              marginTop: '4vh',
              display: 'flex',
              justifyContent: 'center'
            }}
          >
            <img style={{ aspectRatio: '1/1' }} src={NoResult} />
          </div>
        )}
      </div>
      <>
        {/* Your table and other components */}
        <Modal
          open={isBulkPostponeModalVisible}
          onCancel={() => setIsBulkPostponeModalVisible(false)}
          width={520}
          style={{ borderRadius: '8px' }}
          bodyStyle={{ padding: '20px 0' }}
          footer={null} // remove default footer
        >
          <div style={{ padding: '10px ', marginTop: '10px' }}>
            {/* Alert Banner */}
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                padding: '16px',
                background:
                  filterStatus === 'postpone'
                    ? '#ffe3e3'
                    : `linear-gradient(135deg, #fff7e6 0%, #fff1e6 100%)`,
                border: '1px solid #ffd591',
                borderRadius: '8px',
                marginBottom: '20px',
                gap: '12px'
              }}
            >
              <ExclamationCircleOutlined
                style={{
                  color: '#fa8c16',
                  fontSize: '18px',
                  marginTop: '2px'
                }}
              />
              <div>
                <div style={{ fontWeight: '500', marginBottom: '4px' }}>
                  {filterStatus === 'postpone'
                    ? `Return ${selectedItems.length} meeting${selectedItems.length !== 1 ? 's' : ''} to the Queue`
                    : `Postpone ${selectedItems.length} meeting${selectedItems.length !== 1 ? 's' : ''}`}
                </div>
                <div
                  style={{
                    color: '#8c8c8c',
                    fontSize: '13px',
                    lineHeight: '1.4'
                  }}
                >
                  Selected meetings will be moved to the{' '}
                  {filterStatus === 'postpone' ? '' : 'postponed'} queue.
                </div>
              </div>
            </div>

            {/* Selected Meetings List */}
            <div style={{ marginBottom: '20px' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '12px'
                }}
              >
                <span style={{ fontWeight: '500', color: '#262626' }}>Selected Meetings</span>
              </div>

              <div
                style={{
                  maxHeight: '200px',
                  overflowY: 'auto',
                  border: '1px solid #f0f0f0',
                  borderRadius: '8px',
                  background: '#fafafa'
                }}
              >
                {selectedItems.map((id) => {
                  const item = displayedData.find((d) => d.id === id)
                  return item ? (
                    <div
                      key={id}
                      style={{
                        padding: '12px 16px',
                        borderBottom: '1px solid #f0f0f0',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        background: '#fff',
                        transition: 'background-color 0.2s'
                      }}
                    >
                      <div
                        style={{
                          width: '36px',
                          height: '36px',
                          borderRadius: '6px',
                          background: '#f6ffed',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                      >
                        <UserOutlined style={{ color: '#52c41a' }} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: '500', marginBottom: '2px' }}>
                          {item.employeeDetails[0]?.name || 'Unknown'}
                        </div>
                        <div style={{ color: '#8c8c8c', fontSize: '12px' }}>
                          {item.request_type} • {item.employeeDetails[0]?.team_name}
                        </div>
                      </div>
                    </div>
                  ) : null
                })}
              </div>
            </div>

            {/* Reason Input */}
            {filterStatus !== 'postpone' ? (
              <>
                <div style={{ marginBottom: '20px' }}>
                  <span style={{ fontWeight: '500', display: 'block', marginBottom: '8px' }}>
                    Reason for Postponing
                  </span>
                  <TextArea
                    rows={3}
                    value={postponeReason}
                    onChange={(e) => setPostponeReason(e.target.value)}
                    placeholder="Enter postpone reason"
                  />
                </div>
              </>
            ) : (
              ''
            )}
            {/* Footer Note */}
            <div
              style={{
                padding: '12px',
                background: '#f6f6f6',
                borderRadius: '6px',
                borderLeft: '3px solid #fa8c16',
                marginBottom: '20px'
              }}
            >
              <div
                style={{
                  color: '#595959',
                  fontSize: '13px',
                  lineHeight: '1.4'
                }}
              >
                Meetings can be restored from the postponed queue if needed.
              </div>
            </div>

            {/* Custom Footer */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '12px',
                marginTop: '16px',
                marginRight: '10px'
              }}
            >
              <Button
                onClick={() => setIsBulkPostponeModalVisible(false)}
                style={{
                  borderRadius: '6px',
                  padding: '8px 16px',
                  height: 'auto'
                }}
              >
                Cancel
              </Button>
              <Button
                type="primary"
                onClick={confirmBulkPostpone}
                style={{
                  background: '#fa8c16',
                  borderColor: '#fa8c16',
                  borderRadius: '6px',
                  padding: '8px 16px',
                  height: 'auto'
                }}
              >
                {filterStatus === 'postpone' ? 'Return to the Queue' : 'Postpone All'}
              </Button>
            </div>
          </div>
        </Modal>
        {/* <BulkDeleteModal /> */}
      </>
      <Modal
        open={isBulkDeleteModalVisible}
        onCancel={() => setIsBulkDeleteModalVisible(false)}
        width={520}
        style={{ borderRadius: '8px' }}
        bodyStyle={{ padding: '20px 0' }}
        footer={null} // remove default footer
      >
        <div style={{ padding: '8px 0', marginTop: '20px' }}>
          {/* Warning Banner */}
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              padding: '16px',
              background: 'linear-gradient(135deg, #fff2f0 0%, #fff1f0 100%)',
              border: '1px solid #ffccc7',
              borderRadius: '8px',
              marginBottom: '20px',
              gap: '12px'
            }}
          >
            <ExclamationCircleOutlined
              style={{
                color: '#ff4d4f',
                fontSize: '18px',
                marginTop: '2px'
              }}
            />
            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontWeight: '600',
                  marginBottom: '6px',
                  color: '#d4380d'
                }}
              >
                <span>Irreversible Action</span>
                <span
                  style={{
                    color: '#ff4d4f',
                    fontSize: '13px',
                    fontWeight: '500'
                  }}
                >
                  {selectedItems.length} item{selectedItems.length !== 1 ? 's' : ''}
                </span>
              </div>

              <div
                style={{
                  color: '#8c8c8c',
                  fontSize: '13px',
                  lineHeight: '1.4'
                }}
              >
                This action cannot be undone. All selected meetings will be permanently deleted.
              </div>
            </div>
          </div>

          {/* Selected Meetings List */}
          <div style={{ marginBottom: '20px' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '12px'
              }}
            >
              <span style={{ fontWeight: '500', color: '#262626' }}>Meetings to be deleted</span>
            </div>

            <div
              style={{
                maxHeight: '250px',
                overflowY: 'auto',
                border: '1px solid #ffccc7',
                borderRadius: '8px',
                background: '#fffaf0'
              }}
            >
              {selectedItems.map((id) => {
                const item = displayedData.find((d) => d.id === id)
                return item ? (
                  <div
                    key={id}
                    style={{
                      padding: '12px 16px',
                      borderBottom: '1px solid #ffe7e6',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      background: '#fff',
                      transition: 'background-color 0.2s'
                    }}
                  >
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '6px',
                        background: '#fff2e8',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      <UserOutlined style={{ color: '#ff7a45' }} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: '500', marginBottom: '2px' }}>
                        {item.employeeDetails[0]?.name || 'Unknown'}
                      </div>
                      <div style={{ color: '#8c8c8c', fontSize: '12px' }}>
                        {item.request_type} • {item.employeeDetails[0]?.team_name}
                      </div>
                    </div>
                    {/* <DeleteOutlined style={{ color: '#ff4d4f', opacity: '0.6' }} /> */}
                  </div>
                ) : null
              })}
            </div>
          </div>

          {/* Final Warning */}
          <div
            style={{
              padding: '12px 16px',
              background: '#fff2f0',
              borderRadius: '6px',
              border: '1px dashed #ffa39e',
              marginBottom: '20px'
            }}
          >
            <div
              style={{
                color: '#d4380d',
                fontSize: '13px',
                fontWeight: '500',
                textAlign: 'center'
              }}
            >
              ⚠️ This action is permanent and cannot be reversed
            </div>
          </div>

          {/* Custom Footer */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '12px',
              marginTop: '16px',
              marginRight: '10px'
            }}
          >
            <Button
              onClick={() => setIsBulkDeleteModalVisible(false)}
              style={{
                borderRadius: '6px',
                padding: '8px 16px',
                height: 'auto'
              }}
            >
              Cancel
            </Button>
            <Button
              danger
              type="primary"
              onClick={confirmBulkDelete}
              style={{
                background: '#ff4d4f',
                borderColor: '#ff4d4f',
                borderRadius: '6px',
                padding: '8px 16px',
                height: 'auto'
              }}
            >
              Delete All
            </Button>
          </div>
        </div>
      </Modal>
      {/* Pause */}
      <Modal
        title=""
        open={showModal}
        onOk={() => {
          setShowModal(false)
          setPauseAllMeetings(true)
        }}
        onCancel={() => setShowModal(false)}
        footer={null}
        okText="Close"
        className={`${theme.current !== 'light' ? theme.current : ''} timer-container`}
      >
        <div className="timer-image-container">
          <img className="timer-image" src={TimerImage} />
        </div>
        <div className="timer-options-wrapper" style={{ color: theme.color }}>
          <span>Resume all meetings after</span>
          <div className="timer-options-container">
            <Button
              className="timer-button"
              style={{
                backgroundColor:
                  selectedTimer === '15' ? '#4285F4' : theme.backgroundColorSecondary,
                color: selectedTimer === '15' ? 'white' : theme.color
              }}
              onClick={() => setSelectedTimer('15')}
            >
              15 mins
            </Button>
            <Button
              className="timer-button"
              style={{
                backgroundColor:
                  selectedTimer === '30' ? '#4285F4' : theme.backgroundColorSecondary,
                color: selectedTimer === '30' ? 'white' : theme.color
              }}
              onClick={() => setSelectedTimer('30')}
            >
              30 mins
            </Button>
            <Button
              className="timer-button"
              style={{
                backgroundColor:
                  selectedTimer === '60' ? '#4285F4' : theme.backgroundColorSecondary,
                color: selectedTimer === '60' ? 'white' : theme.color
              }}
              onClick={() => setSelectedTimer('60')}
            >
              1 Hour
            </Button>
            <Button
              className="timer-button"
              style={{
                backgroundColor:
                  selectedTimer === 'Lunch' ? '#4285F4' : theme.backgroundColorSecondary,
                color: selectedTimer === 'Lunch' ? 'white' : theme.color
              }}
              onClick={() => setSelectedTimer('Lunch')}
            >
              Lunch
            </Button>
            <Button
              className="timer-button"
              style={{
                backgroundColor:
                  selectedTimer === 'Break' ? '#4285F4' : theme.backgroundColorSecondary,
                color: selectedTimer === 'Break' ? 'white' : theme.color
              }}
              onClick={() => setSelectedTimer('Break')}
            >
              Break
            </Button>
            <Button
              className="timer-button"
              style={{
                backgroundColor:
                  selectedTimer === 'Tomorrow' ? '#4285F4' : theme.backgroundColorSecondary,
                color: selectedTimer === 'Tomorrow' ? 'white' : theme.color
              }}
              onClick={() => setSelectedTimer('Tomorrow')}
            >
              Tomorrow
            </Button>
            <Button
              className="timer-button"
              style={{
                backgroundColor:
                  selectedTimer === 'After I notify' ? '#4285F4' : theme.backgroundColorSecondary,
                color: selectedTimer === 'After I notify' ? 'white' : theme.color
              }}
              onClick={() => setSelectedTimer('After I notify')}
            >
              After I notify
            </Button>
          </div>
        </div>
        <div className="timer-button-container">
          <Button
            className="timer-action-button cancel"
            onClick={() => {
              setShowModal(false)
              setPauseAllMeetings(false)
              setTimer('')
              handleTimer('')
              setSelectedTimer('15')
            }}
          >
            Cancel
          </Button>
          <Button
            className="timer-action-button notify"
            onClick={() => {
              setShowModal(false)
              setPauseAllMeetings(true)
              setTimer(selectedTimer)
              handleTimer(selectedTimer)
            }}
          >
            Notify
          </Button>
        </div>
      </Modal>
      {/* Add */}
      <Modal
        title=""
        visible={showModal3}
        onCancel={() => {
          setShowModal3(false)
          setMeetingId('')
          setSearchText('')
        }}
        footer={null}
        width={700}
        style={{
          top: '20%',
          borderRadius: '10px',
          overflow: 'hidden'
        }}
      >
        <div
          style={{
            position: 'relative',
            padding: '40px'
          }}
        >
          <Input
            placeholder="Search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            className="form-control"
            style={{
              borderRadius: '5px',
              height: '40px',
              paddingRight: '40px', // Space for the search icon
              paddingLeft: '10px', // Padding inside input field on the left side
              width: '100%', // Ensure the input takes full width
              marginTop: '10px' // Adjust margin at the top if necessary
            }}
          />

          <Button
            type="primary"
            style={{
              position: 'absolute',
              right: '5%',
              top: '54%',
              transform: 'translateY(-50%)',
              cursor: 'pointer',
              border: 'none',
              height: '40px'
            }}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 33 33"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M31.5896 28.8035L25.5418 22.7544C30.0713 16.7057 28.8397 8.13029 22.791 3.60084C16.7423 -0.928615 8.16697 0.302865 3.63746 6.35158C-0.892049 12.4003 0.339552 20.9757 6.38826 25.5051C11.2479 29.1442 17.9245 29.1458 22.7858 25.509L28.8363 31.5594C29.5966 32.3197 30.8293 32.3197 31.5896 31.5594C32.35 30.799 32.35 29.5663 31.5896 28.806V28.8035ZM14.6424 24.3412C9.26784 24.3412 4.91089 19.9843 4.91089 14.6097C4.91089 9.23507 9.2679 4.87811 14.6424 4.87811C20.017 4.87811 24.374 9.23507 24.374 14.6097C24.3683 19.9819 20.0147 24.3355 14.6424 24.3412Z"
                fill="white"
              />
            </svg>
          </Button>
        </div>

        <Table
          columns={columns}
          dataSource={addEmployessList}
          showHeader={false}
          pagination={false}
          // pagination={{ pageSize: 100 }}
          style={{
            borderRadius: '5px',
            // marginTop: '10px', // Adds space between the search bar and the table
            padding: '15px',
            overflow: 'auto',
            height: '50vh'
          }}
          locale={{
            emptyText: 'No data found' // Message when no data is available
          }}
        />
      </Modal>
      <Modal
        title={
          <div style={{ padding: '0.5rem 1rem' }}>
            <Title
              level={4}
              style={{ margin: 0, color: `${theme.current === 'dark' ? 'white' : 'black'}` }}
            >
              Update Description
            </Title>
          </div>
        }
        open={showModal4}
        onCancel={() => setShowModal4(false)}
        footer={null}
        className={`${theme.current !== 'light' ? theme.current : ''} `}
      >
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
          <Divider style={{ margin: '0.5rem 0' }} />
          <div className=" text-center">
            <Button
              type="primary"
              onClick={() => handleUpdateDescription(meeting_id)}
              block
              disabled={!description.trim()}
              style={{
                width: '130px',
                backgroundColor: theme.buttonBgHover,
                height: '40px'
              }}
            >
              Update
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={isPostponeModalOpen}
        onCancel={() => {
          setIsPostponeModalOpen(false)
          setPostponeReason('')
        }}
        footer={null}
        width={480}
        centered
        bodyStyle={{
          padding: '24px',
          background: selectedMeeting?.postpone === 1 ? '#f6ffed' : '#fff7e6' // light green for return, light orange for postpone
        }}
      >
        {/* Header */}
        <div style={{ marginBottom: '16px', borderRadius: '5px' }}>
          <h3
            style={{
              margin: 0,
              fontWeight: 600,
              fontSize: '18px',
              color: selectedMeeting?.postpone === 1 ? '#389e0d' : '#fa8c16'
            }}
          >
            {selectedMeeting?.postpone === 1 ? 'Return to the Queue' : 'Postpone Meeting'}
          </h3>
          <p style={{ marginTop: '6px', fontSize: '13px', color: '#8c8c8c' }}>
            {selectedMeeting?.postpone === 1
              ? 'This will return the meeting back to the active queue.'
              : 'Please provide a reason for postponing this meeting. This will help the employee understand the delay.'}
          </p>
        </div>

        {/* Input */}
        {selectedMeeting?.postpone !== 1 && (
          <div style={{ marginBottom: '20px' }}>
            <Input.TextArea
              placeholder="Enter reason for postponing"
              value={postponeReason}
              onChange={(e) => setPostponeReason(e.target.value)}
              rows={4}
              style={{
                borderRadius: '8px',
                padding: '10px',
                fontSize: '14px',
                borderColor: '#d9d9d9'
              }}
            />
          </div>
        )}

        {/* Footer */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
          <Button
            onClick={() => {
              setIsPostponeModalOpen(false)
              setPostponeReason('')
            }}
            style={{
              borderRadius: '6px',
              padding: '6px 16px'
            }}
          >
            Cancel
          </Button>
          <Button
            type="primary"
            onClick={() => {
              handlePostpone(
                selectedMeeting.id,
                selectedMeeting.employeeDetails,
                selectedMeeting.postpone,
                postponeReason
              )
              setIsPostponeModalOpen(false)
              setPostponeReason('')
            }}
            style={{
              background: selectedMeeting?.postpone === 1 ? '#52c41a' : '#fa8c16',
              borderColor: selectedMeeting?.postpone === 1 ? '#52c41a' : '#fa8c16',
              borderRadius: '6px',
              padding: '6px 16px'
            }}
          >
            {selectedMeeting?.postpone === 1 ? 'Confirm Return' : 'Confirm Postpone'}
          </Button>
        </div>
      </Modal>
      <Modal
        open={isResolvedModal}
        onCancel={() => {
          setisResolvedModal(false)
          setresolvedDescription('')
        }}
        footer={null}
        width={480}
        centered
        styles={{
          body: {
            padding: '24px',
            background: '#f6ffed', // success background
            borderRadius: '10px'
          },
          content: {
            borderRadius: '12px',
            boxShadow: '0 4px 20px rgba(56, 158, 13, 0.2)'
          }
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
          <CheckCircleOutlined style={{ color: '#389e0d', fontSize: 22 }} />
          <h3 style={{ margin: 0, fontWeight: 600, fontSize: '18px', color: '#389e0d' }}>
            Queue Resolution
          </h3>
        </div>

        {/* Info Text */}
        <Text type="secondary" style={{ fontSize: '14px', display: 'block', marginBottom: '16px' }}>
          Please provide a short description of how this issue was resolved.
        </Text>

        {/* Input */}
        <Input.TextArea
          placeholder="Enter resolution details..."
          value={resolvedDescription}
          onChange={(e) => setresolvedDescription(e.target.value)}
          rows={4}
          style={{
            borderRadius: '8px',
            padding: '10px',
            fontSize: '14px',
            marginBottom: '20px'
          }}
          required
        />

        {/* Footer Buttons */}
        <Space style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button
            onClick={() => {
              setisResolvedModal(false)
              setresolvedDescription('')
            }}
            style={{
              borderRadius: '6px',
              padding: '6px 16px'
            }}
          >
            Cancel
          </Button>

          <Button
            type="primary"
            icon={<MessageOutlined />}
            loading={solveloading}
            onClick={handleSolve}
            style={{
              background: '#389e0d',
              borderColor: '#389e0d',
              borderRadius: '6px',
              padding: '6px 16px'
            }}
          >
            {solveloading ? 'Solving...' : 'Solve Queue'}
          </Button>
        </Space>
      </Modal>
    </div>
  )
}

export default Queue
