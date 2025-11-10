import { createContext, useContext, useState } from 'react'

const TeamQueueListContext = createContext()

export const TeamQueueProvider = ({ children }) => {
  const [teamQueueList, setTeamQueueList] = useState([])
  console.log('teamQueueList', teamQueueList)
  return (
    <TeamQueueListContext.Provider value={{ teamQueueList, setTeamQueueList }}>
      {children}
    </TeamQueueListContext.Provider>
  )
}

export const useTeamQueueList = () => {
  const context = useContext(TeamQueueListContext) // ✅ FIXED
  if (!context) {
    throw new Error('useTeamQueueList must be used within a TeamQueueProvider')
  }
  return context
}
