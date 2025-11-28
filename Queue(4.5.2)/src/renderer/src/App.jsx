import React, { createContext, useEffect, useState } from 'react'
import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { TaskProvider } from './context/TaskContext' // adjust the path if needed

import LoginForm from './components/LoginForm'
import UserPage from './components/UserPage'
import themeData from './config/themeConfig'
import Home from './views/home/home'
import User from './components/User'
import './index.css'
import { TicketProvider } from './context/TicketContext'
import { QueueProvider } from './context/QueueContext'
import { ProjectProvider } from './context/ProjectListContext'
import { LoginTimerProvider } from './context/LoginTimerContext'
import { TeamQueueProvider } from './context/TeamQueueContext.jsx'
import { MeetingProvider, TotalMeetingProvider } from './context/MeetingContext.jsx'

export const ThemeContext = createContext()

const App = () => {
  const { auth } = useAuth()
  const current = localStorage.getItem('theme')
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'light')
  useEffect(() => {
    if (!window.electronApi?.onUpdateProgress) return

    window.electronApi.onUpdateProgress((percent) => {
      console.log('Download progress:', percent + '%')
    })
  }, [])
  const themeChange = (val) => {
    console.log(val)
    switch (val) {
      case 1:
        localStorage.setItem('theme', 'light')
        setTheme('light')
        break
      case 2:
        setTheme('dark')
        localStorage.setItem('theme', 'dark')
        break
      case 3:
        setTheme('nature')
        localStorage.setItem('theme', 'nature')
        break
      default:
        localStorage.setItem('theme', 'light')
        setTheme('light')
        break
    }
  }

  if (current !== 'light' && current !== 'dark' && current !== 'nature') {
    localStorage.setItem('theme', 'light')
    themeChange(0)
  }

  return (
    <ThemeContext.Provider value={{ theme: themeData[theme], changeTheme: themeChange }}>
      <TaskProvider>
        <TicketProvider>
          <QueueProvider>
            <ProjectProvider>
              <LoginTimerProvider>
                <TeamQueueProvider>
                  <QueueProvider>
                    <MeetingProvider>
                    <TotalMeetingProvider>
                      <Router>
                        <Routes>
                          <Route
                            path="/"
                            element={
                              auth?.isAuthenticated ? (
                                <Navigate to={auth.role === 'admin' ? '/admin' : '/user'} />
                              ) : (
                                <LoginForm />
                              )
                            }
                          />

                          {/* Login Route */}
                          <Route
                            path="/login"
                            element={auth?.isAuthenticated ? <Navigate to="/" /> : <LoginForm />}
                          />

                          {/* Admin Route */}
                          <Route
                            path="/admin"
                            element={
                              auth?.isAuthenticated && auth?.role === 'admin' ? (
                                <Home />
                              ) : (
                                <Navigate to="/login" replace />
                              )
                            }
                          />

                          {/* User Route */}
                          <Route
                            path="/user"
                            element={
                              auth?.isAuthenticated &&
                              (auth?.role === 'user' || auth?.role === 'hr') ? (
                                <User />
                              ) : (
                                <Navigate to="/login" replace />
                              )
                            }
                          />

                          {/* Fallback Route */}
                          <Route
                            path="*"
                            element={
                              auth?.isAuthenticated ? (
                                <Navigate to={auth.role === 'admin' ? '/admin' : '/user'} replace />
                              ) : (
                                <Navigate to="/login" replace />
                              )
                            }
                          />
                        </Routes>
                      </Router>
                      </TotalMeetingProvider>
                    </MeetingProvider>
                  </QueueProvider>
                </TeamQueueProvider>
              </LoginTimerProvider>
            </ProjectProvider>
          </QueueProvider>
        </TicketProvider>
      </TaskProvider>
    </ThemeContext.Provider>
  )
}

export default App
