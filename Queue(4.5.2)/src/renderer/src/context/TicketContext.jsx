import { createContext, useContext, useState } from 'react'

const TicketContext = createContext()

export const TicketProvider = ({ children }) => {
  const [tickets, setTickets] = useState([])
  return <TicketContext.Provider value={{ tickets, setTickets }}>{children}</TicketContext.Provider>
}

export const useTicket = () => {
  const context = useContext(TicketContext)
  if (!context) {
    throw new Error('useTicket must be used within a TicketProvider')
  }
  return context
}
