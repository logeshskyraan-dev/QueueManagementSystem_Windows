// src/context/NotificationsStore.js
import React, { createContext, useContext, useState, useMemo, useEffect } from 'react'
import { useAuth } from './AuthContext'
import axiosInstance from '../config/Axiosconfig'
import { notification } from 'antd'

const NotificationsContext = createContext()

export const NotificationsProvider = ({ children }) => {
  const [notifications, setNotifications] = useState({ tasks: [], tickets: [], notification: [] })
  const { auth } = useAuth()

  // unread counts
  const taskCount = notifications.tasks.filter((n) => n.is_read === 0).length
  const ticketCount = notifications.tickets.filter((n) => n.is_read === 0).length

  const setAllNotifications = (data) => {
    setNotifications({
      tasks: data.tasks || [],
      tickets: data.tickets || [],
      notification: data.notification || []
    })
  }
  const notificationCount = notifications.notification.filter((n) => n.is_read === 0).length

  // mark one as read locally
  const markAsRead = (type, id) => {
    setNotifications((prev) => ({
      ...prev,
      [type]: prev[type].map((n) => (n.id === id ? { ...n, is_read: 1 } : n))
    }))
  }

  const clearNotifications = (type) => {
    setNotifications((prev) => ({ ...prev, [type]: [] }))
  }

  // ✅ NEW: mark all of a type as read via API
  const markTypeAsRead = async (notificationType, id = null) => {
    const emp_id = auth.emp_id
    console.log(id, 'apko');
    try {
      await axiosInstance.post('/taskmanager/mark-read', {
        emp_id,
        notification_type: notificationType,
        id
      })

      // Update local state — remove only the clicked one
      setNotifications((prev) => {
        const key =
          notificationType === 2 ? 'tasks' : notificationType === 4 ? 'notification' : 'tickets'

        return {
          ...prev,
          [key]: id ? prev[key]?.filter((item) => item.message_id !== id) : []
        }
      })
    } catch (err) {
      console.error('Failed to mark notifications as read:', {
        message: err.message,
        response: err.response && {
          status: err.response.status,
          data: err.response.data
        }
      })
    }
  }

  const markAllAsRead = async (notificationType, list = []) => {
    const emp_id = auth.emp_id
    if (!list.length) return
    try {
      const ids = list.map((item) => item)
      console.log(ids, 'sdf')

      await axiosInstance.post('/taskmanager/mark-read-all', {
        emp_id,
        notification_type: notificationType,
        ids // send an array of IDs to backend
      })

      // Update local state — remove all of them from UI
      setNotifications((prev) => {
        const key =
          notificationType === 2 ? 'tasks' : notificationType === 4 ? 'notification' : 'tickets'

        return {
          ...prev,
          [key]: prev[key]?.filter((item) => !ids.includes(item.id))
        }
      })
    } catch (err) {
      console.error('Failed to mark all notifications as read:', {
        message: err.message,
        response: err.response && {
          status: err.response.status,
          data: err.response.data
        }
      })
    }
  }

  useEffect(() => {
    if (!auth?.emp_id) {
      console.log('NotificationsProvider: waiting for auth.emp_id...')
      return
    }

    const fetchNotifications = async () => {
      try {
        const endpoint = `/taskmanager/getnotificationlist/${auth.emp_id}`
        const res = await axiosInstance.get(endpoint)
        console.log(res, 'llll')
        if (res?.data?.notifications) {
          setAllNotifications(res.data.notifications)
        }
      } catch (err) {
        console.error('Failed to fetch notifications:', {
          message: err.message,
          response: err.response && { status: err.response.status, data: err.response.data }
        })
      }
    }

    fetchNotifications()
  }, [auth?.emp_id])

  const value = useMemo(
    () => ({
      notifications,
      taskCount,
      ticketCount,
      notificationCount,
      setAllNotifications,
      markAsRead,
      markAllAsRead,
      clearNotifications,
      markTypeAsRead // ✅ export new function
    }),
    [notifications]
  )

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>
}

export const useNotifications = () => useContext(NotificationsContext)
