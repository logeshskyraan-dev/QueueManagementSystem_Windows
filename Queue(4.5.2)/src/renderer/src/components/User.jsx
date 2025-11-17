import React, { useContext, useEffect, useState } from 'react'
import Header from './Header'
import UserPage from './UserPage'
import Task from '../components/TaskManager'
import { ThemeContext } from '../App'
import { useAuth } from '../context/AuthContext'
import Calendar from './projectCalender/Calender'
import Meeting from './meeting/Meeting'
import Usercalender from './userCalender/Usercalender'
import Project from './projects_maintaining/Project'
import Ticket from './tickets/Ticket'
import Queue from './tabView/Queue'
import TabView from './TabView'
import Teamsqueue from './teamQueue/Teamsqueue'
import Report from './attendence/report'

const User = () => {
  const { auth } = useAuth()

  const { theme } = useContext(ThemeContext)
  const [currentPage, setCurrentPage] = useState('Queue')
  useEffect(() => {
    const cur = sessionStorage.getItem('currentPage')
    console.log(cur)
    setCurrentPage(cur ? cur : 'Queue')
  }, [])
  const onPageChange = (val) => {
    setCurrentPage(val)
    sessionStorage.setItem('currentPage', val)
  }
  console.log(currentPage)
  const [task, settask] = useState([])
  function onTrigger(task) {
    console.log('onTrigger Function calling ', task)
    settask(task)
  }

  return (
    <div
      className="w-auto "
      style={{
        backgroundImage: theme.backgroundImage,
        backgroundColor: theme.backgroundColor,
        color: theme.color,
        minHeight: '100vh'
      }}
    >
      <div className="d-flex justify-content-center flex-column align-items-center">
        <Header onPageChange={onPageChange} currentPage={currentPage} />

        <div
          className=""
          style={{ display: currentPage === `Team Queue's` ? 'block' : 'none', width: '90%' }}
        >
          <Teamsqueue />
        </div>

        <div className="w-100" style={{ display: currentPage === 'Queue' ? 'block' : 'none' }}>
          <UserPage onTrigger={onTrigger} onPageChange={onPageChange} />
        </div>

        <div
          className="w-100"
          style={{ display: currentPage === 'Task Manager' ? 'block' : 'none' }}
        >
          <Task onchange={task} />
        </div>
        <div className="w-100" style={{ display: currentPage === 'Calender' ? 'block' : 'none' }}>
          <Calendar />
        </div>
        <div className="w-100" style={{ display: currentPage === 'Meeting' ? 'block' : 'none' }}>
          <Meeting />
        </div>
        <div className="w-100" style={{ display: currentPage === 'Report' ? 'block' : 'none' }}>
          <Report />
        </div>
        <div
          className="w-100"
          style={{ display: currentPage === 'User Calender' ? 'block' : 'none' }}
        >
          <Usercalender />
        </div>
        <div className="w-100" style={{ display: currentPage === 'Projects' ? 'block' : 'none' }}>
          <Project />
        </div>
        <div className="w-100" style={{ display: currentPage === 'Tickets' ? 'block' : 'none' }}>
          <Ticket />
        </div>
      </div>
    </div>
  )
}

export default User
