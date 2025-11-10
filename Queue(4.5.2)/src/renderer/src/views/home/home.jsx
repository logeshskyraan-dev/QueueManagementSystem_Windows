import React, { useContext, useEffect, useState, Suspense, lazy } from 'react'
import './home.css'
const Header = lazy(() => import('../../components/Header'))
import { ThemeContext } from '../../App'
import { useAuth } from '../../context/AuthContext'

const TabView = lazy(() => import('../../components/TabView'))
const TaskManager = lazy(() => import('../../components/TaskManager'))
const Task = lazy(() => import('../../components/taskManager/Task'))
const Calender = lazy(() => import('../../components/projectCalender/Calender'))
const Attendence = lazy(() => import('../../components/attendence/Attendence'))
const Meeting = lazy(() => import('../../components/meeting/Meeting'))
const Usercalender = lazy(() => import('../../components/userCalender/Usercalender'))
const Project = lazy(() => import('../../components/projects_maintaining/Project'))
const Ticket = lazy(() => import('../../components/tickets/Ticket'))
const Report = lazy(() => import('../../components/attendence/report'))

const home = () => {
  const { theme } = useContext(ThemeContext)
  const { auth } = useAuth()
  const [currentPage, setCurrentPage] = useState('Queue')
  const [taskManagerInitialTab, setTaskManagerInitialTab] = useState(null)

  useEffect(() => {
    const cur = sessionStorage.getItem('currentPage')
    window?.get_emp_id?.showMainEmp_id(auth.emp_id)
    console.log(cur)
    setCurrentPage(cur ? cur : 'Queue')
  }, [])

  const onPageChange = (page, sub = null) => {
    setCurrentPage(page)
    sessionStorage.setItem('currentPage', 'Queue')
    // if we're opening Task Manager and a sub-target was requested, store it
    if (page === 'Task Manager' && sub) {
      setTaskManagerInitialTab(sub)
    }
  }
  const handleInitialHandled = () => setTaskManagerInitialTab(null)

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        backgroundImage: theme.backgroundImage,
        backgroundColor: theme.backgroundColor,
        color: theme.color,
        minHeight: '100vh'
      }}
    >
      {/* <Header onPageChange={onPageChange} currentPage={currentPage} />
      {currentPage === 'Queue' && <TabView />}
      {currentPage === 'Task Manager' && <TaskManager />} */}

      <Suspense
        fallback={
          <div className="loader-container">
            <div className="loader-spinner"></div>
            <p className="loader-text">Loading...</p>
          </div>
        }
      >
        <Header onPageChange={onPageChange} currentPage={currentPage} />
        <div className="w-100" style={{ display: currentPage === 'Queue' ? 'block' : 'none' }}>
          <TabView onPageChange={onPageChange} />
        </div>

        <div
          className="w-100"
          style={{ display: currentPage === 'Task Manager' ? 'block' : 'none' }}
        >
          <TaskManager initialTab={taskManagerInitialTab} onInitialHandled={handleInitialHandled} />
        </div>
        <div className="w-100" style={{ display: currentPage === 'Calender' ? 'block' : 'none' }}>
          <Calender />
        </div>
        <div className="w-100" style={{ display: currentPage === 'Meeting' ? 'block' : 'none' }}>
          <Meeting />
        </div>
        <div className="w-100" style={{ display: currentPage === 'Projects' ? 'block' : 'none' }}>
          <Project />
        </div>
        <div className="w-100" style={{ display: currentPage === 'Report' ? 'block' : 'none' }}>
          <Report />
        </div>
        <div className="w-100" style={{ display: currentPage === 'Tickets' ? 'block' : 'none' }}>
          <Ticket />
        </div>
      </Suspense>
    </div>
  )
}

export default home
