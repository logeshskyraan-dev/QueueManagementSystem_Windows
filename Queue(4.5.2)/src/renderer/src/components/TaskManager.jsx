import React, { useContext, useEffect, useState, Suspense, lazy } from 'react'
const Task = lazy(() => import('./taskManager/Task'))
import Ticket from './tickets/Ticket'
import { ThemeContext } from '../App'
import { useAuth } from '../context/AuthContext'
const Project = lazy(() => import('./projects/Project'))
const RoadMap = lazy(() => import('./roadMap/RoadMap'))

const TaskManager = ({ initialTab = null, onInitialHandled = () => {} }) => {
  const { theme } = useContext(ThemeContext)
  const [current, setCurrent] = useState(1) // 1 = Task, 2 = Project, 3 = Ticket
  const { auth } = useAuth() // make sure it's destructured properly

  if (!auth?.role) return null

  useEffect(() => {
    if (!initialTab) return

    console.log('initialTab triggered:', initialTab)

    if (initialTab === 'tasks') setCurrent(1)
    else if (initialTab === 'projects') setCurrent(2)
    else if (initialTab === 'tickets') setCurrent(3)
    else if (initialTab === 'roadmap') setCurrent(4)

    onInitialHandled()
  }, [initialTab])

  return (
    <div className="container-fluid tabview-container">
      <div className="container tabs  " style={{ backgroundColor: theme.tabHeader }}>
        <p
          className={current === 1 ? 'tab-active' : ''}
          style={{ color: theme.color, cursor: 'pointer' }}
          onClick={() => setCurrent(1)}
        >
          Tasks
        </p>
        {auth.role === 'admin' && (
          <p
            className={current === 4 ? 'tab-active' : ''}
            style={{ color: theme.color, cursor: 'pointer' }}
            onClick={() => setCurrent(4)}
          >
            Roadmap
          </p>
        )}
        {auth.role === 'admin' && (
          <p
            className={current === 2 ? 'tab-active' : ''}
            style={{ color: theme.color, cursor: 'pointer' }}
            onClick={() => setCurrent(2)}
          >
            Projects
          </p>
        )}
      </div>
      <Suspense>
        <div className={current === 1 ? 'd-block w-100' : 'd-none'}>
          <Task />
        </div>

        {auth.role === 'admin' && (
          <div className={current === 2 ? 'd-block w-100' : 'd-none'}>
            <Project />
          </div>
        )}
        {auth.role === 'admin' && (
          <div className={current === 4 ? 'd-block w-100' : 'd-none'}>
            <RoadMap />
          </div>
        )}

        {/* <div className={current === 3 ? 'd-block w-100' : 'd-none'}>
        <Ticket />
      </div> */}
      </Suspense>
    </div>
  )
}

export default TaskManager
