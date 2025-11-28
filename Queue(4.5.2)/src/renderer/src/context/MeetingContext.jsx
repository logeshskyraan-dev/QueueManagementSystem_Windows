import { createContext, useContext, useState } from 'react'

const MeetingContext = createContext()
const TotalMeetingContext = createContext()

export const MeetingProvider = ({ children }) => {
  const [meeting, setMeeting] = useState([])

  return (
    <MeetingContext.Provider value={{ meeting, setMeeting }}>{children}</MeetingContext.Provider>
  )
}
export const TotalMeetingProvider = ({ children }) => {
  const [totalMeeting, setTotalMeeting] = useState([])

  return (
    <TotalMeetingContext.Provider value={{ totalMeeting,setTotalMeeting }}>{children}</TotalMeetingContext.Provider>
  )
}

export const useMeeting = () => {
  const context = useContext(MeetingContext)
  if (!context) {
    throw new Error('useMeeting must be used within a MeetingProvider')
  }
  return context
}

export const useTotalMeeting = () => {
  const context = useContext(TotalMeetingContext)
  if (!context) {
    throw new Error('useTotalMeeting must be used within a MeetingProvider')
  }
  return context
}
