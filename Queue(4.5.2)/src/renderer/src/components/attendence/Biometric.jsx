import React, { useEffect, useState, useContext, useMemo } from 'react'
import { useAuth } from '../../context/AuthContext'
import axios from '../../config/Axiosconfig'
import './attendence.css'
import { Link } from 'react-router-dom'
import { ThemeContext } from '../../App'
import dayjs from '../../utils/dayjs-setup'

import ReactApexChart from 'react-apexcharts'
import { Table, Spin, Select, Button, DatePicker } from 'antd'
import { SyncOutlined } from '@ant-design/icons'
import { em } from 'framer-motion/client'

const { RangePicker } = DatePicker

const Biometric = () => {
  const { theme } = useContext(ThemeContext)
  const { auth } = useAuth()
  const [teams, setTeams] = useState([])
  const [selectedTeam, setSelectedTeam] = useState('')
  const [employees, setEmployees] = useState([])
  const [loading, setLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [selectedDate, setSelectedDate] = useState(dayjs())
  const [dateRange, setDateRange] = useState([dayjs().startOf('week'), dayjs().endOf('week')])

  const [employeeEvents, setEmployeeEvents] = useState([])
  const [selectedEmployee, setSelectedEmployee] = useState(null)

  //   const getMockEvents = async (emp_id, date) => {
  //     const baseDate = date.format('YYYY-MM-DD')
  //     console.log('baseDate', baseDate)

  //     try {
  //       const response = await axios.post('/attendence/eventdata', {
  //         emp_id,
  //         date: baseDate,
  //         _: Date.now() // Cache buster
  //       })

  //       if (response.data.result === 1) {
  //         console.log('res', response.data.data)
  //         return response.data.data // This should be an array
  //       }
  //       return [] // Return empty array if no data
  //     } catch (error) {
  //       console.error('Failed to fetch event data:', error)
  //       return [] // Return empty array on error
  //     }
  //   }

  const getMockEvents = async (emp_id, toDate) => {
    console.log('Fetching biometric data...')
    const apiKey = '102710092525'
    const baseUrl = 'http://192.168.100.120:82/api/v2/WebAPI/GetDeviceLogs'
    console.log('toDate', toDate)
    // Convert input date (string or Date) to yyyy-mm-dd
    const formatDate = (date) => dayjs(date).format('YYYY-MM-DD')

    const fromDate = formatDate(toDate)
    const toDateFormatted = formatDate(toDate)

    console.log(`&FromDate=${fromDate}&ToDate=${toDateFormatted}`)

    // Log the URL for debugging
    const url = `${baseUrl}?APIKey=${apiKey}&FromDate=${fromDate}&ToDate=${toDateFormatted}`
    console.log(`&FromDate=${fromDate}&ToDate=${toDateFormatted}`)

    try {
      const response = await axios.get(baseUrl, {
        params: {
          APIKey: apiKey,
          FromDate: fromDate,
          ToDate: toDateFormatted
        }
      })

      console.log('API Response:', response.data)

      if (Array.isArray(response.data)) {
        console.log(
          response.data.filter((item) => item.EmployeeCode.toLowerCase() === emp_id.toLowerCase()),
          'fghgfds'
        )
        return response.data
          .filter((item) => item.EmployeeCode.toLowerCase() === emp_id.toLowerCase())
          .map((item, index) => {
            const punch = item.PunchDirection?.trim().toUpperCase()
            const event_type =
              punch === 'IN' || punch === 'OUT'
                ? punch === 'IN'
                  ? 'login'
                  : 'logout'
                : index % 2 === 0
                  ? 'login'
                  : 'logout'
            console.log(item.EmployeeCode)
            return {
              emp_id: item.EmployeeCode,
              event_time: item.LogDate,
              event_type,
              id: index + 1,
              ip: item.SerialNumber
            }
          })
      } else {
        return []
      }
    } catch (error) {
      console.error('❌ Failed to fetch biometric event data:', error.message)
      return []
    }
  }

  const now = dayjs().tz('Asia/Kolkata', true).format('YYYY-MM-DDTHH:mm:ss')
  function normalizeEventsWithLogout(events = []) {
    if (!Array.isArray(events) || events.length === 0) return []

    const now = dayjs().tz('Asia/Kolkata', true)

    const mapped = events.map((ev, i, arr) => {
      if (ev.event_type === 'login') {
        const nextLogout = arr.slice(i + 1).find((e) => e.event_type === 'logout')

        if (nextLogout) {
          return { ...ev, end_time: nextLogout.event_time }
        }

        // If no logout found, decide end_time intelligently
        const evDate = dayjs(ev.event_time).tz('Asia/Kolkata', true)
        const ninePM = evDate.hour(21).minute(0).second(0)

        // If event is from a past date, use that date’s 9 PM
        if (evDate.isBefore(now, 'day')) {
          return { ...ev, end_time: ninePM.format('YYYY-MM-DDTHH:mm:ss') }
        }

        // For today’s login
        return {
          ...ev,
          end_time: now.isAfter(ninePM)
            ? ninePM.format('YYYY-MM-DDTHH:mm:ss')
            : now.format('YYYY-MM-DDTHH:mm:ss')
        }
      }
      return ev
    })

    const last = mapped[mapped.length - 1]

    if (last && last.event_type === 'login') {
      const lastEventDate = dayjs(last.event_time).tz('Asia/Kolkata', true)
      const ninePM = lastEventDate.hour(21).minute(0).second(0)

      if (lastEventDate.isBefore(now, 'day')) {
        // 🕘 Past date → always logout at that date’s 9 PM
        mapped.push({
          id: null,
          emp_id: last.emp_id,
          event_type: 'logout',
          event_time: ninePM.format('YYYY-MM-DDTHH:mm:ss'),
          synthetic: true
        })
      } else if (now.isAfter(ninePM)) {
        // 🕘 Today after 9 PM → logout at 9 PM
        mapped.push({
          id: null,
          emp_id: last.emp_id,
          event_type: 'logout',
          event_time: ninePM.format('YYYY-MM-DDTHH:mm:ss'),
          synthetic: true
        })
      } else {
        // 🟢 Before 9 PM today → Active
        mapped.push({
          id: null,
          emp_id: last.emp_id,
          event_type: 'Active',
          event_time: now.format('YYYY-MM-DDTHH:mm:ss'),
          synthetic: false
        })
      }
    }

    return mapped
  }

  const handleEmployeeSelect = async (employee, date = selectedDate) => {
    setSelectedEmployee(employee)
    setLoading(true)
    setEmployeeEvents([]) // Clear previous data immediately

    try {
      console.log(employee.emp_id)
      const events = await getMockEvents(employee.emp_id, date)
      console.log('events ', events, 'employee.emp_id', employee.emp_id, 'date', date)

      // Normalize and append trailing logout if needed
      const normalizedEvents = normalizeEventsWithLogout(events || [])
      setEmployeeEvents(normalizedEvents)
    } catch (error) {
      console.error('Error fetching events:', error)
      setEmployeeEvents([])
    } finally {
      setLoading(false)
    }
  }

  const handleDateChange = (date) => {
    console.log('data', date)
    setSelectedDate(date)
    if (selectedEmployee) {
      handleEmployeeSelect(selectedEmployee, date)
    }
  }

  const eventColumns = [
    {
      title: 'SL.NO',
      key: 'serial',
      render: (_, __, index) => <span className="event-badge">{(index + 1).toString()}</span>
    },
    {
      title: 'Type',
      dataIndex: 'event_type',
      key: 'event_type',
      render: (text) => (
        <span className={`event-badge ${text.toLowerCase()}`}>
          {text.toUpperCase()}
          {text === 'Active'}
        </span>
      )
    },
    {
      title: 'Time',
      dataIndex: 'event_time',
      key: 'event_time',
      render: (text) => dayjs(text).format('DD MMM YYYY, hh:mm A')
    },
    {
      title: 'IP Address',
      dataIndex: 'ip',
      key: 'ip',
      render: (text) => <span className="ip-address">{text}</span>
    },
    {
      title: 'Location',
      dataIndex: 'location',
      key: 'location'
    }
  ]

  // Fetch teams data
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
    fetchTeams()
  }, [])

  // Fetch employees data
  const fetchData = async (teamId) => {
    if (!teamId) return
    setLoading(true)
    try {
      const [employeesRes] = await Promise.all([axios.get('/users')])
      const filteredEmployees = employeesRes.data.filter((emp) => emp.team == teamId)
      setEmployees(filteredEmployees)
    } catch (error) {
      console.error('Error fetching data:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    setSelectedEmployee(null)
    setEmployeeEvents([])
    fetchData(selectedTeam)
  }, [selectedTeam])

  // Auto-fetch for team leads
  useEffect(() => {
    if (auth.is_team_lead === 1) {
      fetchData(auth.team)
    }
  }, [auth])

  const handleRefresh = async () => {
    setRefreshing(true)

    try {
      // 1. Force clear the current data
      setEmployeeEvents([])

      // 2. Refresh the employee list
      await fetchData(selectedTeam || auth.team)

      // 3. Only proceed if we have a selected employee
      if (selectedEmployee) {
        // 4. Create a completely new employee object with cache-busting key
        const refreshedEmployee = {
          ...selectedEmployee,
          refreshKey: Date.now() // This forces React to treat it as new data
        }

        // 5. Reset the selection briefly
        setSelectedEmployee(null)

        // 6. Wait for React to process the state change
        await new Promise((resolve) => setTimeout(resolve, 50))

        // 7. Reload with the new employee object
        await handleEmployeeSelect(refreshedEmployee, selectedDate)
      }
    } catch (error) {
      console.error('Refresh failed:', error)
    } finally {
      setRefreshing(false)
    }
  }
  useEffect(() => {
    if (selectedEmployee?.refreshKey) {
      handleEmployeeSelect(selectedEmployee, selectedDate)
    }
  }, [selectedEmployee?.refreshKey])
  // Generate time ranges for the chart
  const generateRangeData = (events = []) => {
    if (!events || !Array.isArray(events)) {
      // Fix: Added missing parenthesis
      return { startHour: 9, endHour: 21, ranges: [] }
    }

    const sortedEvents = [...events].sort((a, b) => new Date(a.event_time) - new Date(b.event_time))

    const startHour = 9 // 9 AM
    const endHour = 21 // 9 PM
    const ranges = []
    let currentStatus = 'offline'
    let currentStart = startHour
    console.log('sortedEvents', sortedEvents)

    sortedEvents.forEach((event) => {
      const eventTime = dayjs(event.event_time)
      const eventHour = eventTime.hour() + eventTime.minute() / 60

      if (event.event_type === 'login') {
        if (currentStatus === 'offline' && currentStart < eventHour) {
          ranges.push({
            from: currentStart,
            to: eventHour,
            status: 'offline',
            synthetic: event.synthetic
          })
        }
        currentStart = eventHour
        currentStatus = 'online'
      } else if (event.event_type === 'logout' || event.event_type === 'Active') {
        if (currentStatus === 'online' && currentStart < eventHour) {
          ranges.push({
            from: currentStart,
            to: eventHour,
            status: 'online',
            synthetic: event.synthetic
          })
        }
        currentStart = eventHour
        currentStatus = 'offline'
      }
    })

    if (currentStart < endHour) {
      ranges.push({ from: currentStart, to: endHour, status: currentStatus, synthetic: false })
    }

    return { startHour, endHour, ranges }
  }

  const { startHour, endHour, ranges } = generateRangeData(employeeEvents)

  const [logFilter, setLogFilter] = useState('today') // 'today', 'week', 'month'

  const getFilteredEvents = () => {
    console.log('employeeEvents', employeeEvents)
    if (!employeeEvents || employeeEvents.length === 0) return []
    const today = selectedDate.startOf('day')
    const end = selectedDate.endOf('day')

    if (logFilter === 'week') {
      const startOfWeek = selectedDate.startOf('week')
      const endOfWeek = selectedDate.endOf('week')
      return employeeEvents.filter((e) =>
        dayjs(e.event_time).isBetween(startOfWeek, endOfWeek, null, '[]')
      )
    } else if (logFilter === 'month') {
      const startOfMonth = selectedDate.startOf('month')
      const endOfMonth = selectedDate.endOf('month')
      return employeeEvents.filter((e) =>
        dayjs(e.event_time).isBetween(startOfMonth, endOfMonth, null, '[]')
      )
    }

    return employeeEvents.filter((e) => dayjs(e.event_time).isBetween(today, end, null, '[]'))
  }

  // Chart configuration
  const chartOptions = {
    chart: {
      type: 'rangeBar',
      height: 350,
      toolbar: { show: true },
      zoom: { enabled: false },
      foreColor: theme.current === 'dark' ? '#e1e1e1' : '#333'
    },
    plotOptions: {
      bar: {
        horizontal: true,
        barHeight: '30%',
        rangeBarGroupRows: false
      }
    },
    xaxis: {
      type: 'numeric',
      min: startHour,
      max: endHour,
      tickAmount: endHour - startHour,
      labels: {
        rotate: -45, // Controls the angle
        rotateAlways: true, // ⬅ Ensures labels are always rotated
        style: {
          fontSize: '11px',
          fontFamily: 'Helvetica, Arial, sans-serif'
        },
        tickPlacement: 'on',
        formatter: (value) => {
          const hour = Math.floor(value)
          const minute = Math.round((value - hour) * 60)
          const ampm = hour >= 12 ? 'PM' : 'AM'
          const displayHour = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour
          return `${displayHour}:${minute.toString().padStart(2, '0')} ${ampm}`
        }
      },
      title: {
        text: 'Working Hours (9 AM to 9 PM)',
        offsetY: 13, // Pushes the title down a bit
        style: {
          color: theme.current === 'dark' ? '#e1e1e1' : '#333'
        }
      }
    },
    yaxis: {
      show: false
    },

    stroke: {
      width: 1,
      colors: [theme.current === 'dark' ? '#1a1a1a' : '#fff']
    },
    fill: {
      type: 'solid',
      opacity: 0.9
    },
    tooltip: {
      custom: function ({ series, seriesIndex, dataPointIndex }) {
        const range = ranges[dataPointIndex]
        const formatTime = (val) => {
          const hour = Math.floor(val)
          const minute = Math.round((val - hour) * 60)
          const ampm = hour >= 12 ? 'PM' : 'AM'
          const displayHour = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour
          return `${displayHour}:${minute.toString().padStart(2, '0')} ${ampm}`
        }
        return `
          <div class="custom-tooltip" style="
            background: ${theme.current === 'dark' ? '#2a2a2a' : '#fff'};
            border: 1px solid ${theme.current === 'dark' ? '#444' : '#ddd'};
            border-radius: 4px;
            padding: 8px;
            box-shadow: ${theme.current === 'dark' ? '0 2px 10px rgba(0,0,0,0.3)' : '0 2px 8px rgba(0,0,0,0.1)'};
          ">
            <div style="margin-bottom: 4px;">
              Status: <strong style="color: ${range.status === 'online' ? '#1890ff' : '#888'}">
                ${range.status === 'online' ? 'ACTIVE' : 'INACTIVE'}
              </strong>
            </div>
            <div style="margin-bottom: 4px;">From: <strong>${formatTime(range.from)}</strong></div>
            <div style="margin-bottom: 4px;">To: <strong>${formatTime(range.to)}</strong></div>
            <div>Duration: <strong>${getFormattedDuration(range.from, range.to)}</strong></div>
          </div>
        `
      }
    },
    colors: ['#1890ff', '#e8e8e8'],
    legend: {
      position: 'top',
      horizontalAlign: 'right',
      labels: {
        colors: theme.current === 'dark' ? '#e1e1e1' : '#333',
        useSeriesColors: false
      },
      markers: {
        fillColors: ['#1890ff', '#e8e8e8'],
        width: 12,
        height: 12,
        radius: 6
      }
    },
    grid: {
      borderColor: theme.current === 'dark' ? '#444' : '#eee'
    }
  }

  const chartSeries = [
    {
      name: 'Work Status',
      data: ranges.map((range) => {
        // Determine color
        let color = '#e8e8e8' // default offline
        if (range.status === 'online') color = '#1890ff' // normal online
        // Highlight synthetic logout differently
        if (range.synthetic) color = '#ff4d4f' // red or another standout color

        return {
          x: 'Work Hours',
          y: [range.from, range.to],
          fillColor: color
        }
      })
    }
  ]

  const getFormattedDuration = (from, to) => {
    const totalMinutes = Math.round((to - from) * 60)
    const hours = Math.floor(totalMinutes / 60)
    const minutes = totalMinutes % 60
    return `${hours}h ${minutes}m`
  }

  const { timeBreakdown, pieOptions, companyPieOptions, totalHM, activeHM, idleHM } =
    useMemo(() => {
      // Helper function to convert hours to hours and minutes
      const toHrsMins = (hoursFraction) => {
        const totalMins = Math.round(Math.max(hoursFraction, 0) * 60) // Ensure positive value
        const h = Math.floor(totalMins / 60)
        const m = totalMins % 60
        return { h, m }
      }

      // Initialize default values
      const defaultValues = {
        total: 0,
        active: 0,
        idle: 0,
        companyDay: 9.5,
        companyIdle: 9.5,
        firstLogin: null,
        lastEvent: null
      }

      // Only proceed if we have valid data
      if (!employeeEvents || !Array.isArray(employeeEvents) || !ranges) {
        return {
          timeBreakdown: defaultValues,
          pieOptions: {},
          companyPieOptions: {},
          totalHM: toHrsMins(0),
          activeHM: toHrsMins(0),
          idleHM: toHrsMins(0)
        }
      }

      let totalSpan = 0
      let activeSpan = 0
      let firstLogin, lastEvent

      // Calculate time spans if we have events
      if (employeeEvents.length > 0) {
        const logins = employeeEvents.filter((e) => e.event_type === 'login')
        const logouts = employeeEvents.filter(
          (e) => e.event_type === 'logout' || e.event_type === 'Active'
        )

        if (logins.length > 0) {
          firstLogin = dayjs(logins[0].event_time)
          lastEvent = logouts.length > 0 ? dayjs(logouts[logouts.length - 1].event_time) : dayjs() // Fallback to current time if no logout/Active

          totalSpan = lastEvent.diff(firstLogin, 'hour', true)
        }

        // Calculate active time from ranges
        activeSpan = ranges
          .filter((r) => r.status === 'online')
          .reduce((sum, r) => sum + (r.to - r.from), 0)

        // Ensure totalSpan is at least as much as activeSpan
        totalSpan = Math.max(totalSpan, activeSpan)
      }

      // Ensure no negative values
      const idleSpan = Math.max(totalSpan - activeSpan, 0)
      const companyDay = 9.5
      const companyIdle = Math.max(companyDay - totalSpan, 0)

      // Pie chart options for Employee Breakdown
      const pieOptions = {
        chart: {
          type: 'pie',
          height: 200,
          foreColor: theme.current === 'dark' ? '#e1e1e1' : '#333'
        },
        labels: ['Active (hrs)', 'Idle (hrs)'],
        legend: {
          position: 'bottom',
          labels: { colors: theme.current === 'dark' ? '#e1e1e1' : '#333' }
        },
        tooltip: {
          custom: ({ series, seriesIndex }) => {
            const val = Math.max(series[seriesIndex], 0)
            const { h, m } = toHrsMins(val)
            const label = ['Active', 'Idle'][seriesIndex]
            return `
            <div style="
              background: ${theme.current === 'dark' ? '#2a2a2a' : '#fff'};
              border: 1px solid ${theme.current === 'dark' ? '#444' : '#ddd'};
              border-radius: 4px;
              padding: 8px;
              color: ${theme.current === 'dark' ? '#e1e1e1' : '#333'};
            ">
              <strong>${label}:</strong> ${h}h ${m}m
            </div>
          `
          }
        },
        colors: ['#1890ff', '#e8e8e8']
      }

      // Pie chart options for Company vs Worked
      const companyPieOptions = {
        chart: {
          type: 'pie',
          height: 200,
          foreColor: theme.current === 'dark' ? '#e1e1e1' : '#333'
        },
        labels: ['Present (Within Standard)', 'Absent (Missing Time)', 'Extra Time'],
        legend: {
          position: 'bottom',
          labels: { colors: theme.current === 'dark' ? '#e1e1e1' : '#333' }
        },
        tooltip: {
          custom: ({ series, seriesIndex }) => {
            const val = Math.max(series[seriesIndex], 0)
            const { h, m } = toHrsMins(val)
            const label = ['Present (Within Standard)', 'Absent (Missing Time)', 'Extra Time'][
              seriesIndex
            ]
            const isWarning = seriesIndex === 1 && totalSpan < companyDay
            return `
            <div style="
              background: ${theme.current === 'dark' ? '#2a2a2a' : '#fff'};
              border: 1px solid ${theme.current === 'dark' ? '#444' : '#ddd'};
              border-radius: 4px;
              padding: 8px;
              color: ${isWarning ? '#ff4d4f' : theme.current === 'dark' ? '#e1e1e1' : '#333'};
            ">
              <strong>${label}:</strong> ${h}h ${m}m
              ${isWarning ? '<div style="color: #ff4d4f; font-size: 12px;">Below company standard</div>' : ''}
            </div>
          `
          }
        },
        colors: ['#1890ff', '#ff4d4f', '#52c41a']
      }

      return {
        timeBreakdown: {
          total: totalSpan,
          active: activeSpan,
          idle: idleSpan,
          companyDay,
          companyIdle,
          firstLogin,
          lastEvent
        },
        pieOptions,
        companyPieOptions,
        totalHM: toHrsMins(totalSpan),
        activeHM: toHrsMins(activeSpan),
        idleHM: toHrsMins(idleSpan)
      }
    }, [employeeEvents, ranges, theme, selectedDate, selectedEmployee?.id])

  // Theme-based styles
  const containerStyle = {
    backgroundColor:
      theme.current === 'light'
        ? '#fff'
        : theme.current === 'dark'
          ? '#1a1a1a'
          : 'rgb(216, 239, 211)',
    border: `1px solid ${theme.current === 'dark' ? '#333' : '#e8e8e8'}`,
    borderRadius: '8px',
    boxShadow: '0 2px 12px rgba(0, 0, 0, 0.08)',
    padding: '20px',
    maxHeight: '75vh'
    // overflowY: "auto" // ✅ scroll when content exceeds maxHeight
  }

  const cardHeaderStyle = {
    borderBottom: `1px solid ${theme.current === 'dark' ? '#333' : '#e8e8e8'}`,
    paddingBottom: '16px',
    marginBottom: '20px'
  }

  return (
    <div className="attendance-container" style={{ padding: '20px' }}>
      <div style={containerStyle}>
        <div style={cardHeaderStyle}>
          <div className="d-flex justify-content-between align-items-center">
            <h2
              style={{
                color: theme.current === 'dark' ? '#e1e1e1' : '#1890ff',
                margin: 0
              }}
            >
              Biometric Report
            </h2>

            <div className="d-flex align-items-center">
              {(auth.role === 'admin' || auth.role === 'hr') && (
                <Select
                  style={{ width: 200, marginRight: 16 }}
                  value={selectedTeam}
                  onChange={setSelectedTeam}
                  loading={loading}
                  options={[
                    // Add "Select Team" as the first option
                    {
                      value: '',
                      label: 'Select Team',
                      disabled: true // Optional: prevents selecting this option
                    },
                    // Then map your regular teams
                    ...teams.map((team) => ({
                      value: team.id,
                      label: team.name
                    }))
                  ]}
                />
              )}

              <Button
                icon={<SyncOutlined spin={refreshing} />}
                onClick={handleRefresh}
                loading={refreshing}
                disabled={!selectedEmployee} // Only disable if no employee selected
              >
                Refresh
              </Button>
            </div>
          </div>
        </div>

        <Spin spinning={loading}>
          <div className="row">
            <div
              className="col-md-3"
              style={{
                backgroundColor:
                  theme.current === 'light'
                    ? '#fff'
                    : theme.current === 'dark'
                      ? '#1a1a1a'
                      : 'transparent',
                height: '62vh',
                display: 'flex',
                flexDirection: 'column'
              }}
            >
              <div
                className="employee-list-container"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  flexGrow: 1
                }}
              >
                <div style={{ flexShrink: 0 }}>
                  <h4
                    style={{
                      color: theme.current === 'dark' ? '#e1e1e1' : '#333',
                      marginBottom: '16px'
                    }}
                  >
                    Team Members
                  </h4>
                </div>

                {employees.length > 0 ? (
                  <div
                    className="employee-list"
                    style={{
                      overflowY: 'auto',
                      flexGrow: 1,
                      paddingRight: '8px' // for scrollbar spacing
                    }}
                  >
                    {employees.map((employee) => (
                      <button
                        key={employee.id}
                        className={`employee-button ${selectedEmployee?.id === employee.id ? 'active' : ''}`}
                        onClick={() => handleEmployeeSelect(employee)}
                      >
                        {employee.name}
                        <span className="employee-id">{employee.emp_id}</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state" style={{ flexGrow: 1, overflowY: 'auto' }}>
                    No employees found in selected team
                  </div>
                )}
              </div>
            </div>

            <div
              className="col-md-9"
              style={{
                height: '65vh',
                display: 'flex',
                flexDirection: 'column'
              }}
            >
              {selectedEmployee ? (
                <div className="employee-details h-75">
                  <div className="d-flex justify-content-between align-items-center w-100 mb-3">
                    <div className="employee-header w-100 text-start">
                      <h3
                        style={{ color: theme.current === 'dark' ? '#e1e1e1' : '#333', margin: 0 }}
                      >
                        {selectedEmployee.name}
                        <span className="employee-title">{selectedEmployee.designation}</span>
                      </h3>
                    </div>
                    <div className="d-flex align-items-center">
                      <Button
                        onClick={() => handleDateChange(selectedDate.subtract(1, 'day'))}
                        style={{ marginRight: 8 }}
                      >
                        Prev
                      </Button>
                      <DatePicker
                        value={selectedDate}
                        onChange={handleDateChange}
                        format="DD MMM YYYY"
                        style={{ width: 150, marginRight: 8 }}
                        allowClear={false}
                      />
                      <Button onClick={() => handleDateChange(selectedDate.add(1, 'day'))}>
                        Next
                      </Button>
                    </div>
                  </div>
                  <div className="scroller" style={{ maxHeight: '50vh' }}>
                    <div className="chart-container">
                      <div
                        className=""
                        style={{
                          marginBottom: '24px',
                          border: '1px solid #ccc',
                          borderRadius: '8px',
                          padding: '16px',
                          backgroundColor: theme.current === 'light' ? '#fff' : '#1a1a1a'
                        }}
                      >
                        <h6 style={{ color: theme.current === 'dark' ? '#e1e1e1' : '#333' }}>
                          {selectedDate.format('DD MMM YYYY')} Activity Chart
                        </h6>
                        {/* Time Breakdown Section */}
                        <div
                          className="time-breakdown-section"
                          style={{
                            marginBottom: '24px',
                            borderRadius: '8px',
                            padding: '16px',
                            backgroundColor: theme.current === 'light' ? '#fff' : '#1a1a1a'
                          }}
                        >
                          <div className="row">
                            {/* Company vs Worked Pie Chart */}
                            <div className="col-6 col-md-12 col-sm-12">
                              <div
                                style={{
                                  backgroundColor: theme.current === 'light' ? '#fff' : '#1a1a1a',
                                  padding: '10px',
                                  borderRadius: '8px',
                                  height: '100%',
                                  marginTop: '10px'
                                }}
                              >
                                <h5
                                  className="responsive-heading"
                                  style={{ color: theme.current === 'dark' ? '#e1e1e1' : '#333' }}
                                >
                                  Company Day (9h 30m) vs Worked
                                </h5>

                                {loading ? (
                                  <div
                                    style={{
                                      height: 200,
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center'
                                    }}
                                  >
                                    <Spin />
                                  </div>
                                ) : (
                                  <ReactApexChart
                                    key={`company-${selectedEmployee?.id}-${selectedDate.format('YYYY-MM-DD')}`}
                                    options={companyPieOptions}
                                    series={[
                                      Math.min(timeBreakdown.total, timeBreakdown.companyDay), // Present time
                                      Math.max(timeBreakdown.companyDay - timeBreakdown.total, 0), // Absent time
                                      Math.max(timeBreakdown.total - timeBreakdown.companyDay, 0) // Extra time
                                    ]}
                                    type="pie"
                                    height={200}
                                  />
                                )}
                              </div>
                            </div>

                            {/* Employee Time Breakdown Pie Chart */}
                            <div className="col-6 col-md-12 col-sm-12">
                              <div
                                style={{
                                  backgroundColor: theme.current === 'light' ? '#fff' : '#1a1a1a',
                                  padding: '16px',
                                  borderRadius: '8px',
                                  height: '100%'
                                }}
                              >
                                <h5
                                  className="responsive-heading"
                                  style={{ color: theme.current === 'dark' ? '#e1e1e1' : '#333' }}
                                >
                                  Employee Time Breakdown
                                </h5>
                                <div className="row">
                                  {/* Employee Time Breakdown Pie Chart */}
                                  <div className="col-md-6">
                                    {loading ? (
                                      <div
                                        style={{
                                          height: 200,
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'center'
                                        }}
                                      >
                                        <Spin />
                                      </div>
                                    ) : (
                                      <ReactApexChart
                                        key={`employee-${selectedEmployee?.id}-${selectedDate.format('YYYY-MM-DD')}`}
                                        options={pieOptions}
                                        series={[
                                          timeBreakdown.active,
                                          Math.max(timeBreakdown.idle, 0)
                                        ]}
                                        type="pie"
                                        height={200}
                                      />
                                    )}
                                  </div>
                                  <div className="col-md-6">
                                    <div
                                      style={{
                                        padding: '16px',
                                        color: theme.current === 'dark' ? '#e1e1e1' : '#333'
                                      }}
                                    >
                                      <p style={{ margin: '8px 0' }}>
                                        <strong>Total span:</strong> {totalHM.h}h {totalHM.m}m
                                      </p>
                                      <p style={{ margin: '8px 0' }}>
                                        <strong>Active hrs:</strong> {activeHM.h}h {activeHM.m}m
                                      </p>
                                      <p style={{ margin: '8px 0' }}>
                                        <strong>Idle hrs:</strong> {idleHM.h}h {idleHM.m}m
                                      </p>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Timeline Chart */}
                      <div
                        className="mt-3"
                        style={{
                          marginBottom: '24px',
                          border: '1px solid #ccc',
                          borderRadius: '8px',
                          padding: '16px',
                          backgroundColor: theme.current === 'light' ? '#fff' : '#1a1a1a'
                        }}
                      >
                        <h6 style={{ color: theme.current === 'dark' ? '#e1e1e1' : '#333' }}>
                          {selectedDate.format('DD MMM YYYY')} Activity Timeline
                        </h6>
                        <ReactApexChart
                          options={chartOptions}
                          series={chartSeries}
                          type="rangeBar"
                          height={200}
                        />
                      </div>
                    </div>

                    <div className="events-table">
                      <div
                        className="d-flex justify-content-between align-items-center"
                        style={{ marginTop: 24, marginBottom: 20 }}
                      >
                        <h5 style={{ color: theme.current === 'dark' ? '#e1e1e1' : '#333' }}>
                          Event Log for {selectedDate.format('DD MMM YYYY')}
                        </h5>
                        {/* <Select
                          value={logFilter}
                          onChange={setLogFilter}
                          style={{ width: 120 }}
                          options={[
                            { label: 'Today', value: 'today' },
                            { label: 'This Week', value: 'week' },
                            { label: 'This Month', value: 'month' }
                          ]}
                        /> */}
                      </div>

                      <Table
                        columns={eventColumns}
                        dataSource={getFilteredEvents()}
                        rowKey="id"
                        pagination={false}
                        bordered
                        size="small"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  className="empty-selection"
                  style={{
                    color: theme.current === 'dark' ? '#aaa' : '#888',
                    textAlign: 'center',
                    padding: '40px 0'
                  }}
                >
                  <h4>Select an employee to view attendance details</h4>
                  <p>Choose from the list on the left to see working hours and activity log</p>
                </div>
              )}
            </div>
          </div>
        </Spin>
      </div>
    </div>
  )
}

export default Biometric
