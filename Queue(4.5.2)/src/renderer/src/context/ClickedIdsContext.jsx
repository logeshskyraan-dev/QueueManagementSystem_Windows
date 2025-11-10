// src/context/ClickedIdContext.js
import React, { createContext, useContext, useState } from 'react'

const ClickedIdContext = createContext()

export const useClickedId = () => useContext(ClickedIdContext)

export const ClickedIdProvider = ({ children }) => {
  const [clickedId, setClickedId] = useState(null)

  // Highlight for a few seconds
  const flashClickedId = (id, duration = 3000) => {
    if (!id) return
    setClickedId(id)

    // Clear after timeout
    setTimeout(() => {
      setClickedId(null)
    }, duration)
  }

  return (
    <ClickedIdContext.Provider value={{ clickedId, flashClickedId }}>
      {children}
    </ClickedIdContext.Provider>
  )
}
