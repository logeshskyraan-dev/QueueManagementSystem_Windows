import React, { useContext, useEffect, useState } from 'react'
import axios from '../../config/Axiosconfig'
import { Button, message as msg, TimePicker } from 'antd'
import { searchContext } from '../../context/searchContext'
import Search from '../Search'
import { Modal } from 'antd'
import NoResult from '../../assets/images/no-result.svg'
import { useAuth } from '../../context/AuthContext'
import getDuration from '../../utils/GetDuration'
import { ThemeContext } from '../../App'
import { ServerURL } from '../../utils/MainUrl'
import { useQueue } from '../../context/QueueContext' // Adjust the path as needed
import dayjs from 'dayjs'
// import './table.css'

const Table = () => {
  const { theme } = useContext(ThemeContext)
  const { search, setSearch, setCurrentTeam, currentTeam } = useContext(searchContext)
  const { auth } = useAuth()

  const [selectAll, setSelectAll] = useState(false)
  const [selectedRows, setSelectedRows] = useState([])
  const [showModal, setShowModal] = useState(false)
  const [emp_id, setEmp_id] = useState('')
  const [message, setMessage] = useState('')
  const [priority, setPriority] = useState(0)
  const [loading, setLoading] = useState(false)
  const [data, setData] = useState([])
  const { queue } = useQueue()
  const [filteredData, setFilteredData] = useState([])
  const [meetingTime, setMettingTime] = useState(null)

  const fetchTeams = async () => {
    try {
      const response = await axios.get('/users/teams')
      return response.data
    } catch (err) {
      console.log(err)
      msg.error({
        content: 'Please refresh the page',
        duration: 2,
        className: `${theme.current !== 'light' ? theme.current : ''}`
      })
    }
  }

  const fetchData = async () => {
    try {
      const teams = await fetchTeams()
      const response = await axios.get('/users')
      const teamMap = new Map(teams.map((team) => [team.id, team.name]))
      const data = response.data.map((val) => ({ ...val, team_name: teamMap.get(val.team) }))
      setData(data)
      setFilteredData(data)
    } catch (err) {
      console.log(err)
      msg.error({
        content: 'Network Error! Please reload the page',
        duration: 2,
        className: `${theme.current !== 'light' ? theme.current : ''}`
      })
    }
  }

  useEffect(() => {
    setSearch('')
    setCurrentTeam('')
    fetchData()
  }, [])

  let newData
  useEffect(() => {
    if (currentTeam) {
      newData = data.filter((record) => record.team === parseInt(currentTeam))
    } else {
      newData = data
    }
    if (search) {
      newData = newData.filter((record) => record.name.toLowerCase().includes(search.toLowerCase()))
    }

    if (!currentTeam && !search) newData = data

    setFilteredData(newData)
  }, [search, currentTeam])

  const handleSelectAll = (checked) => {
    setSelectAll(checked)
    setSelectedRows(checked ? filteredData.map((val) => val.emp_id) : [])
  }

  const handleChecked = (id) => {
    const selected = selectedRows.filter((val) => val === id).length > 0
    if (selected) {
      const newSelected = selectedRows.filter((val) => val !== id)
      setSelectedRows(newSelected)
    } else {
      const newSelected = [...selectedRows, id]
      setSelectedRows(newSelected)
    }
  }

  const handleMeetAll = async () => {
    setLoading(true)
    try {
      const response = await axios.post('/meeting-request', {
        emp_ids: selectedRows,
        message: message,
        flag: priority,
        team: 1
      })
      if (response.status === 200) {
        msg.success({
          content: 'Meeting request sent',
          duration: 2,
          className: `${theme.current !== 'light' ? theme.current : ''}`
        })
        setSelectedRows([])
      } else throw new Error(response.data.message)
    } catch (err) {
      console.log(err)
      msg.error({
        content: 'Please Try Again',
        duration: 2,
        className: `${theme.current !== 'light' ? theme.current : ''}`
      })
    } finally {
      setEmp_id([])
      setSelectAll(false)
      setShowModal(false)
      setLoading(false)
      setMessage('')
      setPriority(0)
    }
  }

  const handleRevoke = async (id) => {
    setLoading({ ...loading, revoke: id })
    try {
      await axios.post('/revoke-request', { id: id })
      msg.success({
        content: 'Invite revoked successfully',
        className: `${theme.current !== 'light' ? theme.current : ''}`,
        duration: 2
      })
    } catch (err) {
      console.log(err)
      msg.error({
        content: 'Unable to Revoke! Please try again',
        duration: 2,
        className: `${theme.current !== 'light' ? theme.current : ''}`
      })
    } finally {
      setLoading(false)
    }
  }

  const handleMeet = async (id) => {
    setLoading(true)
    const startTimeFormatted = meetingTime?.format('HH:mm:ss') || null

    try {
      const response = await axios.post('/meeting-request', {
        emp_ids: [id],
        message: message,
        flag: priority,
        team: 1,
        meeting_time: startTimeFormatted
      })

      if (response.status === 200)
        msg.success({
          content: 'Meeting request sent',
          duration: 2,
          className: `${theme.current !== 'light' ? theme.current : ''}`
        })
      else throw new Error(response.data.message)
    } catch (err) {
      console.log(err)
      msg.error({
        content: 'Please Try Again',
        duration: 2,
        className: `${theme.current !== 'light' ? theme.current : ''}`
      })
    } finally {
      setEmp_id([])
      setShowModal(false)
      setLoading(false)
      setMessage('')
      setPriority(0)
      setMettingTime(null)
    }
  }

  const closeModal = () => {
    setEmp_id([])
    setSelectAll(false)
    setSelectedRows([])
    setShowModal(false)
    setLoading(false)
    setMessage('')
    setPriority(0)
    setMettingTime(null)
  }
  const handleEnd = async (id) => {
    const storedTracker = localStorage.getItem('meetingTracker')
    console.log('storedTracker', storedTracker)
    const meetingTracker = storedTracker
      ? JSON.parse(storedTracker)
      : { intervals: [], pause: false, startTime: null }
    let newIntervals = meetingTracker.intervals
    if (!meetingTracker.pause) {
      const endTime = new Date()
      newIntervals = [
        ...meetingTracker.intervals,
        { start: meetingTracker.startTime, end: endTime }
      ]
    } else {
      newIntervals.push({ start: meetingTracker.startTime, end: new Date() })
    }

    localStorage.setItem(
      'meetingTracker',
      JSON.stringify({
        intervals: [],
        pause: false,
        startTime: null
      })
    )
    console.log('newIntervals,', newIntervals)
    const duration = getDuration(newIntervals)

    try {
      await axios.post('/end-meeting', { id: id, duration: duration })
      msg.success({
        content: 'Meeting ended successfully',
        duration: 2,
        className: `${theme.current !== 'light' ? theme.current : ''}`
      })
    } catch (err) {
      console.log(err)
      message.error({
        content: 'Unable to End the meeting!!!',
        duration: 2,
        className: `${theme.current !== 'light' ? theme.current : ''}`
      })
    } finally {
      setLoading(false)
    }
  }

  const handleTeamChange = (teamId) => {
    setSelectedRows([])
    setSelectAll(false)
  }

  const actionButton = (row) => {
    const [data] = queue.filter((data) => data.empDetails[0].emp_id === row.emp_id)
    if (data)
      return (
        (data.status === 'accepted' && (
          <button
            className="action-button"
            disabled={selectAll || selectedRows.length > 0}
            style={{
              color: 'white',
              backgroundColor: selectAll || selectedRows.length > 0 ? '#808080' : '#e6b31f',
              cursor: selectAll || selectedRows.length > 0 ? 'not-allowed' : ''
            }}
            onClick={() => {
              handleEnd(data.id)
            }}
          >
            Revoke
          </button>
        )) ||
        (data.status === 'inmeeting' && (
          <button
            className="action-button"
            disabled={selectAll || selectedRows.length > 0}
            style={{
              color: 'white',
              backgroundColor: selectAll || selectedRows.length > 0 ? '#808080' : '#ea4335',
              cursor: selectAll || selectedRows.length > 0 ? 'not-allowed' : ''
            }}
            onClick={() => {
              handleEnd(data.id)
            }}
          >
            End Meeting
          </button>
        ))
      )
    else
      return (
        <button
          className="action-button"
          disabled={selectAll || selectedRows.length > 0}
          style={{
            color: 'white',
            backgroundColor: selectAll || selectedRows.length > 0 ? '#808080' : 'green',
            cursor: selectAll || selectedRows.length > 0 ? 'not-allowed' : ''
          }}
          onClick={() => {
            setShowModal('handlemeet')
            setEmp_id(row.emp_id)
          }}
        >
          Meet
        </button>
      )
  }

  return (
    <>
      <div className="table-div">
        <div className="d-flex w-100 justify-content-between align-items-center  flex-wrap justify-content-sm-end">
          {/* Search Bar */}
          <div className="flex-grow-1 bg-transparent" style={{ minWidth: '250px' }}>
            <Search onTeamChange={handleTeamChange} />
          </div>
        </div>
        <div className="table-container">
          <table>
            <thead className={`${theme.current !== 'light' ? theme.current : ''}`}>
              <tr className="table-head-row">
                <th
                  colSpan={selectAll || selectedRows.length > 0 ? 6 : 'none'}
                  style={{ padding: '8px' }}
                >
                  <input
                    type="checkbox"
                    defaultChecked={false}
                    checked={selectAll}
                    onChange={(e) => handleSelectAll(e.target.checked)}
                  />
                  {(selectAll || selectedRows.length > 0) && ` Name (${selectedRows.length})`}
                </th>
                {!selectAll && selectedRows.length === 0 && (
                  <>
                    <th>Name</th>
                    <th>Employee ID</th>
                    <th>Team</th>
                    <th>Status</th>
                    <th>Version</th>
                    <th>Action</th>
                  </>
                )}
                {(selectAll || selectedRows.length > 0) && (
                  <th colSpan={selectAll || selectedRows.length > 0 ? 2 : 'none'}>
                    <button
                      className="action-button meet"
                      style={{}}
                      onClick={() => {
                        setShowModal('handlemeetall')
                        setEmp_id(selectedRows)
                      }}
                    >
                      Meet
                    </button>
                  </th>
                )}
              </tr>
            </thead>
            <tbody style={{ position: 'relative' }}>
              {filteredData.map((row, index) => (
                <tr
                  key={index}
                  style={{
                    color: theme.color,
                    backgroundColor: `${
                      selectedRows.filter((val) => val === row.emp_id).length > 0
                        ? theme.bgColor
                        : theme.backgroundColorSecondary
                    }`
                  }}
                >
                  <td>
                    <input
                      type="checkbox"
                      defaultChecked={false}
                      checked={selectedRows.filter((val) => val === row.emp_id).length > 0}
                      onClick={() => handleChecked(row.emp_id)}
                    />
                  </td>
                  <td>{row.name}</td>
                  <td>{row.emp_id}</td>
                  <td>{row.team_name}</td>
                  <td className={row.status === 1 ? 'status-active' : 'status-inactive'}>
                    {row.status === 1 ? 'Active' : 'In-active'}
                  </td>
                  <td>{row.version}</td>
                  <td>{actionButton(row)}</td>
                </tr>
              ))}
              {filteredData.length === 0 && (
                <div
                  style={{
                    width: '100%',
                    height: '30vh',
                    position: 'absolute',
                    marginTop: '10vh',
                    display: 'flex',
                    justifyContent: 'center'
                  }}
                >
                  <img style={{ aspectRatio: '1/1' }} src={NoResult} />
                </div>
              )}
            </tbody>
          </table>
        </div>
        {/* <div className="pagination-container">
        <div className="pagination">
          {Array.from({ length: data.length / 10 }).map((_, idx) => (
            <button
              className={currentPage === idx + 1 ? 'active' : ''}
              onClick={() => setCurrentPage(idx + 1)}
            >
              {idx + 1}
            </button>
          ))}
        </div>
      </div> */}
        {/* <div className="pagination-container">
          <div className="pagination">
            {page.map((current, idx) => (
              <button
                key={idx}
                className={currentPage === current ? 'active' : ''}
                onClick={() => handlePageClick(current, page[idx - 1], page[idx + 1])}
              >
                {current}
              </button>
            ))}
          </div>
        </div> */}
      </div>
      <Modal
        title=""
        visible={showModal}
        onOk={() => (showModal === 'handlemeet' ? handleMeet(emp_id) : handleMeetAll())}
        width={1000}
        onCancel={closeModal}
        footer={null}
        className={`${theme.current !== 'light' ? theme.current : ''} timer-container`}
        okText="Close"
        style={{
          top: '20%',
          borderRadius: '10px',
          overflow: 'hidden',
          width: '80vw'
        }}
      >
        <form action="" onSubmit={''}>
          <div className="pt-5 ps-4 pb-0">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingBottom: '1%',
                textDecoration: 'none',
                border: 'none',
                marginBottom: '10px',
                color: '#4285F4'
              }}
            >
              <div>Inviting</div>

              <Button
                className="priority-btn"
                style={{
                  color: '#808080',
                  marginRight: '15%',
                  height: '40px',
                  width: '180px',
                  borderRadius: '40px',
                  alignItems: 'center',
                  outline: 'none',
                  backgroundColor: priority ? '#F8184E' : 'transparent'
                }}
                onClick={() => setPriority(priority === 'priority' ? 0 : 'priority')}
              >
                {priority ? (
                  <svg
                    width="20"
                    height="25"
                    viewBox="0 0 20 25"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M1.21777 24.5C0.960066 24.5 0.712915 24.3976 0.53069 24.2154C0.348466 24.0332 0.246094 23.786 0.246094 23.5283V2.63728C0.246807 2.48312 0.284189 2.33135 0.355151 2.19449C0.426113 2.05764 0.528615 1.93964 0.654196 1.85023C4.00162 -0.535239 8.37417 0.737653 10.4681 1.88423C11.7133 2.4468 13.0663 2.73045 14.4325 2.71534C15.7988 2.70024 17.1452 2.38674 18.3776 1.79678C18.5252 1.71154 18.6927 1.66664 18.8632 1.6666C19.0336 1.66655 19.2011 1.71137 19.3488 1.79653C19.4965 1.8817 19.6192 2.00422 19.7045 2.15179C19.7899 2.29937 19.8349 2.4668 19.8351 2.63728V15.8278C19.8371 15.839 19.8371 15.8506 19.8351 15.8618C19.8428 16.0395 19.8016 16.216 19.7159 16.3719C19.6303 16.5278 19.5034 16.6572 19.3493 16.746C17.712 17.674 13.835 18.7525 9.63249 16.9015L9.55476 16.8626C9.37985 16.7655 5.35711 14.584 2.17973 16.4302V23.5186C2.18101 23.6462 2.15714 23.7728 2.10949 23.8912C2.06184 24.0096 1.99135 24.1174 1.90202 24.2085C1.81269 24.2997 1.70628 24.3723 1.58888 24.4223C1.47148 24.4723 1.34537 24.4987 1.21777 24.5Z"
                      fill="white"
                    />
                  </svg>
                ) : (
                  <svg
                    width="20"
                    height="25"
                    viewBox="0 0 20 25"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M1.1748 24.5C0.917097 24.5 0.669946 24.3976 0.487722 24.2154C0.305497 24.0332 0.203125 23.786 0.203125 23.5283V2.63728C0.203838 2.48312 0.24122 2.33135 0.312182 2.19449C0.383144 2.05764 0.485646 1.93964 0.611227 1.85023C3.95865 -0.535239 8.3312 0.737653 10.4252 1.88423C11.6703 2.4468 13.0233 2.73045 14.3896 2.71534C15.7558 2.70024 17.1022 2.38674 18.3346 1.79678C18.4823 1.71154 18.6497 1.66664 18.8202 1.6666C18.9907 1.66655 19.1582 1.71137 19.3059 1.79653C19.4535 1.8817 19.5762 2.00422 19.6616 2.15179C19.7469 2.29937 19.792 2.4668 19.7921 2.63728V15.8278C19.7941 15.839 19.7941 15.8506 19.7921 15.8618C19.7999 16.0395 19.7586 16.216 19.673 16.3719C19.5873 16.5278 19.4605 16.6572 19.3063 16.746C17.669 17.674 13.792 18.7525 9.58952 16.9015L9.51179 16.8626C9.33689 16.7655 5.31414 14.584 2.13676 16.4302V23.5186C2.13804 23.6462 2.11418 23.7728 2.06653 23.8912C2.01888 24.0096 1.94838 24.1174 1.85905 24.2085C1.76972 24.2997 1.66332 24.3723 1.54591 24.4223C1.42851 24.4723 1.30241 24.4987 1.1748 24.5ZM10.4057 15.1525C11.57 15.6699 12.8257 15.9501 14.0995 15.9768C15.3732 16.0035 16.6396 15.7761 17.8245 15.3079V4.13366C15.1056 4.99499 12.1644 4.82198 9.56522 3.64783L9.48749 3.60896C9.31258 3.51179 5.28985 1.32552 2.11247 3.17171V14.2877C5.19754 13.1071 8.64213 14.1759 10.4349 15.1525H10.4057Z"
                      fill="#808080"
                    />
                  </svg>
                )}
                <span style={{ fontSize: '15px', color: `${priority ? 'white' : 'black'}` }}>
                  More Priority
                </span>

                {priority ? (
                  <svg
                    width="14"
                    height="14"
                    className="mt-1"
                    viewBox="0 0 14 15"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M0.535615 11.8435L11.1422 1.23694L13.0621 3.15684L2.45552 13.7634L0.535615 11.8435ZM0.242058 2.74329L2.04197 0.943385L13.3557 12.2571L11.5558 14.057L0.242058 2.74329Z"
                      fill="white"
                    />
                  </svg>
                ) : (
                  <svg
                    width="14"
                    height="14"
                    className="mt-1"
                    viewBox="0 0 17 15"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M7.4393 15V0H10.1544V15H7.4393ZM0.796875 8.77273V6.22727H16.7969V8.77273H0.796875Z"
                      fill="black"
                    />
                  </svg>
                )}
              </Button>
            </div>
            <h6 style={{ marginBottom: '5%' }}>
              {data
                .filter((val) => emp_id.includes(val.emp_id))
                .map((val) => val.name)
                .join(', ')}
            </h6>
            <div style={{ position: 'relative' }}>
              <textarea
                rows={10}
                placeholder="Add Description"
                maxLength={200}
                onChange={(e) => setMessage(e.target.value)}
                value={message}
                style={{
                  width: '95%',
                  height: '150px',
                  border: '1px solid #D9D9D9',
                  borderRadius: '5px',
                  padding: '10px',
                  boxSizing: 'border-box',
                  resize: 'none',
                  fontSize: '16px',
                  backgroundColor: theme.backgroundColor,
                  color: theme.color,
                  outline: 'none'
                }}
                required
              ></textarea>
              <span
                style={{
                  position: 'absolute',
                  top: '1%',
                  right: '6%',
                  fontSize: '12px',
                  color: 'black'
                }}
              >
                {message.length}/200
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: '10px' }}>
              <span style={{ fontWeight: 500 }}>Meeting Time :</span>
              <TimePicker
                value={meetingTime}
                onChange={(time) => {
                  setMettingTime(time)
                }}
                format="h:mm a"
                placeholder="9:30 am"
                minuteStep={5}
                showNow={false}
                style={{ width: 100 }}
                defaultOpenValue={dayjs('09:30', 'HH:mm')}
                inputReadOnly
              />
            </div>
            <div className="p-3 text-center">
              <Button
                className="btn btn-md w- p-0 text-white"
                style={{ width: '130px', backgroundColor: '#34A853', height: '40px' }}
                loading={loading}
                onClick={() => (showModal === 'handlemeet' ? handleMeet(emp_id) : handleMeetAll())}
              >
                Send
              </Button>
            </div>
          </div>
        </form>
      </Modal>
    </>
  )
}

export default Table
