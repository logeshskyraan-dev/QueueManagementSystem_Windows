import React, { useContext, useEffect, useState } from 'react'
import axios from '../../config/Axiosconfig'
import { Popover, Button, message } from 'antd'
import arrow from '../../assets/images/left.svg'
import { useAuth } from '../../context/AuthContext'
import NoResult from '../../assets/images/no-result.svg'
import { ThemeContext } from '../../App'
import { ServerURL } from '../../utils/MainUrl'

const History = () => {
  const { theme } = useContext(ThemeContext)
  const { auth } = useAuth()
  const [data, setData] = useState([])
  const [date, setDate] = useState(getDate())
  const [current, setCurrent] = useState('today')
  const [users, setUsers] = useState([])
  console.log('History Data', data)
  function getDate() {
    const date = new Date()
    date.setHours(0, 0, 0, 0)
    return date.toISOString()
  }

  function formatDate(timestamp) {
    const date = new Date(timestamp)
    const day = String(date.getDate()).padStart(2, '0')
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const year = date.getFullYear()
    return `${day}-${month}-${year}`
  }

  const fetchHistory = async (val) => {
    if (val) console.log('first')
    if (val || val !== undefined) {
      const currentDate = new Date(date)
      console.log(currentDate)
      currentDate.setDate(currentDate.getDate() + val)
      const newDate = currentDate.toISOString()

      setDate(newDate)
      console.log(newDate)
      setCurrent(formatDate(newDate))

      try {
        const response = await axios.get(`/history/${newDate}`)
        console.log(response)
        setData(response.data.reverse())
      } catch (error) {
        console.error('Error fetching history:', error)
      }
    }
  }

  // useEffect(() => {
  //   fetchHistory()
  //   console.log("date")
  // }, [date])

  const fetchUsers = async () => {
    try {
      const response = await axios.get('/users')
      const data = {}
      response.data.forEach((val) => {
        data[val.emp_id] = val.name
      })
      setUsers(data)
    } catch (err) {
      console.log(err)
      message.error({ content: 'Network Error! Please try again', duration: 2 })
    }
  }

  useEffect(() => {
    const today = getDate()
    setDate(today)
    setCurrent(formatDate(today))
    fetchUsers()
    fetchHistory(0)
    // console.log(today)
    // const eventSource = new EventSource(ServerURL(auth.emp_id))

    // eventSource.onmessage = async (event) => {
    //   try {
    //     const response = await axios.get(`/history/${date || today}`)
    //     setData(response.data.reverse())
    //     const queue = typeof event.data === 'string' ? JSON.parse(event.data) : event.data
    //     const notificationState = localStorage.getItem('notificationState')
    //     if (window.Notification && notificationState === 'on') {
    //       if (queue?.message === 'new') {
    //         const notification = new Notification('New Request', {
    //           body: 'Peoplesasdfg are on the queue now!!!'
    //         })

    //         const playCustomSound = true
    //         if (playCustomSound) {
    //           const audio = new Audio(NotifyMessageAudio)
    //           audio.volume = 1.0
    //           audio.play().catch((err) => console.error('Audio playback failed:', err))
    //         }

    //         notification.onclick = (event, arg) => {
    //           setCurrent(3)
    //           window.electron_api.showMainWindow()
    //         }
    //       }
    //     }
    //   } catch (error) {
    //     console.error('Network Error...', error)
    //     return
    //   }
    // }

    // return () => {
    //   eventSource.close()
    // }
  }, [])

  return (
    <div className="table-div">
      <div className="date-wrapper">
        <div className="date-container">
          <button className="date-navigate" onClick={() => fetchHistory(-1)}>
            <img
              loading="lazy"
              src={arrow}
              style={{
                filter: `${theme.current === 'dark' ? 'invert(39%) sepia(55%) saturate(542%) hue-rotate(220deg) brightness(100%) contrast(98%)' : ''}`
              }}
            />
          </button>
          <label className="date-label">{current}</label>
          <button
            className="date-navigate"
            disabled={current === formatDate(Date.now())}
            style={
              current === formatDate(Date.now()) ? { cursor: 'not-allowed', opacity: '0.5' } : {}
            }
            onClick={() => fetchHistory(1)}
          >
            <img
              loading="lazy"
              src={arrow}
              style={{
                transform: 'rotateY(180deg)',
                filter: `${theme.current === 'dark' ? 'invert(39%) sepia(55%) saturate(542%) hue-rotate(220deg) brightness(100%) contrast(98%)' : ''}`
              }}
            />
          </button>
        </div>
      </div>
      <div className="table-container" style={{ height: '65vh' }}>
        <table>
          <thead className={`${theme.current !== 'light' ? theme.current : ''}`}>
            <tr>
              <th>S.No</th>
              <th>Name/Team</th>
              <th>Status</th>
              <th style={{ minWidth: '20vw', width: '25vw' }}>Description</th>
              <th>Duration</th>
            </tr>
          </thead>
          <tbody style={{ position: 'relative' }}>
            {data.map((item, index) => (
              <tr
                key={index}
                style={{
                  boxShadow: 'none',

                  backgroundColor:
                    item.status === 'revoked' ? '#c4e8e8' : theme.backgroundColorSecondary,
                  color: theme.current
                }}
              >
                <td>{index + 1}</td>
                <td style={{ fontWeight: '500', width: 'fit-content' }}>
                  {JSON.parse(item.employeeDetails)?.length > 1 ? (
                    <div>
                      <span
                        style={{
                          fontWeight: 'bold',
                          color: theme.current === 'dark' ? 'white' : theme.color,
                          marginRight: '8px'
                        }}
                      >
                        {JSON.parse(item.employeeDetails)[0].name}
                      </span>
                      <Popover
                        content={
                          <div style={{ width: 'fit-content' }}>
                            {JSON.parse(item.employeeDetails)
                              .slice(1)
                              .map((emp) => users[emp.emp_id])
                              .join(', ')}
                          </div>
                        }
                        title="Employee Details"
                        trigger="click"
                        overlayClassName={`${theme.current !== 'light' ? theme.current : ''}`}
                        className={`${theme.current !== 'light' ? theme.current : ''}`}
                        placement="right"
                      >
                        <Button
                          style={{
                            backgroundColor: 'transparent',
                            color: '#4285F4',
                            border: 'none',
                            padding: '0',
                            boxShadow: 'none',
                            textWrap: 'wrap'
                          }}
                        >
                          + {JSON.parse(item.employeeDetails).length - 1} members
                        </Button>
                      </Popover>
                    </div>
                  ) : (
                    <div>
                      <span
                        style={{
                          fontWeight: 'bold',
                          color: theme.current == 'dark' ? 'white' : theme.color
                        }}
                      >
                        {users[JSON.parse(item.employeeDetails)[0].emp_id] || 'Meeting'}
                      </span>
                    </div>
                  )}

                  {/* {JSON.parse(item.members).length > 1 ? (
                    <Popover
                      content={
                        <div>
                          {JSON.parse(item.members).map((emp) => `<p>${users[emp]}</p>`)}
                        </div>
                      }
                      title="Employee Details"
                      trigger="click"
                      placement="right"
                      // visible={visiblePopover === item.id}
                      // onVisibleChange={(visible) => !visible && hidePopover()}
                    >
                      <Button
                        // onClick={() => handlePopover(item.id)}
                        style={{
                          backgroundColor: 'transparent',
                          color: '#4285F4',
                          border: 'none',
                          padding: '0',
                          boxShadow: 'none',
                          className: 'members-button',
                          textWrap: 'wrap'
                        }}
                      >
                        {/* {item.employeeDetails[0].name} + {item.employeeDetails.length - 1} members
                      </Button>
                    </Popover>
                  ) : (
                    JSON.parse(item.members).map((emp) => users[emp])
                  )} */}
                  {/* <div style={{ fontSize: '16px', fontWeight: 'bold' }}>
                    {item.length > 1 ? (
                      <Popover
                        content={
                          <div>
                            {item.employeeDetails
                              .map((emp) => emp.name)
                              .slice(1)
                              .join(', ')}{' '}
                          </div>
                        }
                        title="Employee Details"
                        trigger="click"
                        placement="right"
                        visible={visiblePopover === item.id}
                        onVisibleChange={(visible) => !visible && hidePopover()}
                      >
                        <span style={{ color: 'black', fontWeight: 'bold', marginRight: '8px' }}>
                          {item.employeeDetails[0].name}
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
                          + {item.employeeDetails.length - 1} members
                        </Button>
                      </Popover>
                    ) : (
                      <div className="align-items-center">
                        <span style={{ fontSize: '16px' }}>{item.employeeDetails[0].name}</span>
                        <p
                          style={{
                            fontSize: '14px',
                            margin: 0,
                            fontWeight: 'lighter',
                            color: '#808080'
                          }}
                        >
                          {item.employeeDetails[0].team_name}
                        </p>
                      </div>
                    )}
                  </div> */}
                </td>
                <td>{item.status[0].toUpperCase() + item.status.slice(1)}</td>
                <td>{item.description}</td>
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
                        color: '#0F9633',
                        margin: 0,
                        height: '100%',
                        width: '100%'
                      }}
                    >
                      {item.duration}
                    </p>
                  </div>
                </td>
              </tr>
            ))}
            {data.length === 0 && (
              <div
                style={{
                  width: '100%',
                  height: '30vh',
                  position: 'absolute',
                  marginTop: '8vh',
                  display: 'flex',
                  justifyContent: 'center'
                }}
              >
                <img loading="lazy" style={{ aspectRatio: '1/1' }} src={NoResult} />
              </div>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default History
