import { createContext, useContext, useState } from 'react'

const ProjectListContext = createContext()

export const ProjectProvider = ({ children }) => {
  const [project, setProject] = useState([])

  return (
    <ProjectListContext.Provider value={{ project, setProject }}>
      {children}
    </ProjectListContext.Provider>
  )
}

export const useProject = () => {
  const context = useContext(ProjectListContext)
  if (!context) {
    throw new Error('useQueue must be used within a ProjectListContext')
  }
  return context
}
