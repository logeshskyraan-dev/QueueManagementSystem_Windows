import React, { useContext, useEffect, useState } from 'react'
import { ThemeContext } from '../../App'
import { useAuth } from '../../context/AuthContext'
import Attendance from './Attendence'
import Biometric from './Biometric'

const Report = ({ initialTab = null, onInitialHandled = () => {} }) => {
  const { theme } = useContext(ThemeContext)
  const [current, setCurrent] = useState(1) // 1 = Task, 2 = Project, 3 = Ticket
  const { auth } = useAuth() // make sure it's destructured properly

  if (!auth?.role) return null

  useEffect(() => {
    if (!initialTab) return

    console.log('initialTab triggered:', initialTab)

    if (initialTab === 'attendence') setCurrent(1)
    else if (initialTab === 'Biometric') setCurrent(2)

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
          Attendence
        </p>
        <p
          className={current === 2 ? 'tab-active' : ''}
          style={{ color: theme.color, cursor: 'pointer' }}
          onClick={() => setCurrent(2)}
        >
          Biometric
        </p>
      </div>

      <div className={current === 1 ? 'd-block w-100' : 'd-none'}>
        <Attendance />
      </div>

      <div className={current === 2 ? 'd-block w-100' : 'd-none'}>
        <Biometric />
      </div>
      {/* <div className={current === 3 ? 'd-block w-100' : 'd-none'}>
        <Ticket />
      </div> */}
    </div>
  )
}

export default Report
