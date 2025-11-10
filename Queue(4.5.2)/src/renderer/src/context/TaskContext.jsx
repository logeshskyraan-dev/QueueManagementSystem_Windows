import { createContext, useContext, useState } from 'react'

const TaskContext = createContext()

export const TaskProvider = ({ children }) => {
  const [taskslist, setTasks] = useState([])

  return <TaskContext.Provider value={{ taskslist, setTasks }}>{children}</TaskContext.Provider>
}

export const useTask = () => {
  const context = useContext(TaskContext)
  if (!context) {
    throw new Error('useTask must be used within a TaskProvider')
  }
  return context
}
