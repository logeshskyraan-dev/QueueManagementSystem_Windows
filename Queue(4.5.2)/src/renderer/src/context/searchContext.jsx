import React, { createContext, useState, useContext, useEffect } from 'react'

export const searchContext = createContext()

const searchProvider = ({ children }) => {
  const [currentTeam, setCurrentTeam] = useState('')
  const [search, setSearch] = useState('')

  return (
    <searchContext.Provider value={{ search, setSearch, currentTeam, setCurrentTeam }}>
      {children}
    </searchContext.Provider>
  )
}

export default searchProvider
