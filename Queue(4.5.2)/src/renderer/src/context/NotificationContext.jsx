import React, { createContext, useState, useContext } from 'react'

// Create NotificationContext
const NotificationContext = createContext()

// Context Provider
export const NotificationProvider = ({ children }) => {
  const [notificationCount, setNotificationCount] = useState(0)

  // Function to update the notification count
  const updateNotificationCount = (count) => {
    setNotificationCount(count)
  }

  return (
    <NotificationContext.Provider value={{ notificationCount, updateNotificationCount }}>
      {children}
    </NotificationContext.Provider>
  )
}

// Custom hook to use the NotificationContext
export const useNotification = () => {
  return useContext(NotificationContext)
}
