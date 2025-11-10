import React, { useContext, useEffect, useRef, useState } from 'react'
import { ThemeContext } from '../../App'
import { Input, message, Space, Spin, Tooltip, Checkbox, Popconfirm } from 'antd'
import axiosInstance from '../../config/Axiosconfig'
import { InfoCircleOutlined, SyncOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { useAuth } from '../../context/AuthContext'
const { Search } = Input

const Project = () => {
  const { theme } = useContext(ThemeContext)
  const { auth } = useAuth()

  const [projects, setProjects] = useState([])
  const [teams, setTeams] = useState([])
  const [isRotating, setIsRotating] = useState(false)
  const [loading, setLoading] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [assignments, setAssignments] = useState({})
  const [checkboxLoading, setCheckboxLoading] = useState({}) // Track loading states for checkboxes

  const canToggleCheckbox = (teamId, checkedStatus) => {
    if (auth.role === 'admin') {
      return true
    }
    if (auth.role === 'user' && auth.is_team_lead === 0) {
      return false
    }
    if (!checkedStatus) {
      return teamId === auth.team
    }

    return false
  }

  const fetchTeams = async () => {
    try {
      const response = await axiosInstance.get('/users/teams')
      setTeams(response.data)
    } catch (err) {
      console.log(err)
      message.error({ content: 'Failed to load teams. Please refresh the page', duration: 2 })
    }
  }

  const fetchAssignments = async () => {
    try {
      const response = await axiosInstance.get('/taskmanager/project-team-assignments')
      const formattedAssignments = {}
      const data = response.data

      Object.entries(data).forEach(([projectId, teams]) => {
        formattedAssignments[projectId] = {}
        Object.entries(teams).forEach(([teamId, info]) => {
          formattedAssignments[projectId][teamId] = {
            is_checked: info.is_checked,
            completed_at: info.completed_at
          }
        })
      })

      setAssignments(formattedAssignments)
    } catch (error) {
      console.error('Error fetching assignments:', error)
      message.error('Failed to load team assignments')
    }
  }
  const TEAM_ORDER = [
    'Web Development Team',
    'Android Team',
    'iOS Team',
    'Flutter Team',
    'Content Team',
    'Ui/UX Team',
    'Testing Team',
    'Submission Team'
  ]

  // 3) Excluded teams
  const EXCLUDED = new Set(['HR Team', 'Networking Team', 'Business Development'])

  const filteredTeams = teams
    .map((t) => ({ ...t, _nameTrimmed: (t.name || '').trim() })) // keep a trimmed copy
    .filter((t) => !EXCLUDED.has(t._nameTrimmed))
    .sort((a, b) => {
      const aIndex = TEAM_ORDER.findIndex((x) => x.toLowerCase() === a._nameTrimmed.toLowerCase())
      const bIndex = TEAM_ORDER.findIndex((x) => x.toLowerCase() === b._nameTrimmed.toLowerCase())

      // both not in ORDER -> fallback to alphabetical
      if (aIndex === -1 && bIndex === -1) return a._nameTrimmed.localeCompare(b._nameTrimmed)

      // one of them not in ORDER -> the one in ORDER comes first
      if (aIndex === -1) return 1
      if (bIndex === -1) return -1

      // both in ORDER -> compare their indices
      return aIndex - bIndex
    })
  const fetchProjects = async () => {
    setLoading(true)
    try {
      const res = await axiosInstance.get('/taskmanager/getprojectlist')
      const result = res.data.data

      // Only filter if role === 'user' and is_team_lead === 0
      let filteredProjects = result

      if (auth.role === 'user' && auth.is_team_lead === 0) {
        filteredProjects = result.filter((project) => {
          // Convert project_members string into array
          const members = project.project_members.split(',')
          return members.includes(auth.emp_id)
        })
      }

      setProjects(filteredProjects)
    } catch (error) {
      console.error('Error fetching projects:', error)
      message.error('Failed to load projects')
    } finally {
      setLoading(false)
    }
  }

  const onSearch = (value) => {
    setSearchTerm(value.trim().toLowerCase())
  }

  const filteredProjects = searchTerm
    ? projects.filter((p) => p.title.toLowerCase().includes(searchTerm))
    : projects

  const handleRefresh = () => {
    setIsRotating(true)
    fetchProjects()
    fetchTeams()
    fetchAssignments()
    setTimeout(() => setIsRotating(false), 1000)
  }

  const getTeamAssignment = (projectId, teamId) => {
    return (
      assignments[projectId]?.[teamId] || {
        is_checked: false,
        completed_at: null
      }
    )
  }

  // Updated assignment function with proper state updates

  const assignTeamToProject = async (projectId, teamId, isChecked) => {
    const checkboxKey = `${projectId}-${teamId}`

    try {
      setCheckboxLoading((prev) => ({ ...prev, [checkboxKey]: true }))

      // Optimistic UI update with completed_at
      setAssignments((prev) => {
        const newAssignments = { ...prev }

        if (!newAssignments[projectId]) {
          newAssignments[projectId] = {}
        }

        newAssignments[projectId][teamId] = {
          is_checked: isChecked,
          completed_at: isChecked ? new Date().toISOString() : null
        }

        return newAssignments
      })

      const response = await axiosInstance.post('/taskmanager/update-project-team', {
        project_id: projectId,
        team_id: teamId,
        assigned: isChecked
      })

      // Update with actual server data if available
      if (response.data.success && response.data.completed_at) {
        setAssignments((prev) => {
          const newAssignments = { ...prev }

          if (!newAssignments[projectId]) {
            newAssignments[projectId] = {}
          }

          newAssignments[projectId][teamId] = {
            is_checked: isChecked,
            completed_at: response.data.completed_at
          }

          return newAssignments
        })
      }
    } catch (error) {
      console.error('Failed to assign team:', error)
      message.error('Failed to update team assignment')
      // Revert on error
      fetchAssignments()
    } finally {
      setCheckboxLoading((prev) => {
        const newState = { ...prev }
        delete newState[checkboxKey]
        return newState
      })
    }
  }

  useEffect(() => {
    fetchTeams()
    fetchProjects()
    fetchAssignments()
  }, [])

  const containerStyle = {
    backgroundColor:
      theme.current === 'nature' ? 'transparent' : theme.current === 'dark' ? '#1a1a1a' : '#fff',
    padding: '20px',
    borderRadius: '12px',
    boxShadow:
      theme.current === 'light'
        ? '0 0 8px rgba(0, 0, 0, 0.05)'
        : theme.current === 'dark'
          ? '0 0 8px rgba(0, 0, 0, 0.3)'
          : '0 0 8px rgba(100, 150, 100, 0.1)'
  }

  const headerStyle = {
    backgroundColor:
      theme.current === 'dark' ? '#a274ff' : theme.current === 'nature' ? '#8ABFA3' : '#4285f4',
    color: theme.current === 'dark' ? '#fff' : '#fff'
  }

  const getTeamLabel = (name) => {
    const map = {
      Manager: '👤',
      'HR Team': 'HR',
      'Web Development Team': 'Web',
      'Android Team': 'Android',
      'iOS Team': 'iOS',
      'Flutter Team': 'Flutter',
      'Content Team': 'Content',
      'Ui/UX Team': 'Ui/UX',
      'Testing Team': 'Testing',
      'Submission Team': 'Submission',
      'Networking Team': 'Networking',
      'Business Development': 'Business'
    }
    const cleaned = name.trim()
    return map[cleaned] || cleaned
  }

  const getTeamColor = (teamName) => {
    const colors = {
      'Web Development Team': '#1890ff',
      'Android Team': '#52c41a',
      'iOS Team': '#fa8c16',
      'Flutter Team': '#722ed1',
      'Submission Team': '#13c2c2',
      'Content Team': '#f5222d',
      'Ui/UX Team': '#faad14',
      'Testing Team': '#eb2f96',
      Manager: '#a0d911'
    }
    return colors[teamName.trim()] || '#8c8c8c'
  }
  // inside your component:
  const leftRowsRef = useRef(null)
  const rightScrollRef = useRef(null)

  const onRightScroll = (e) => {
    // sync vertical scroll from right -> left
    if (leftRowsRef.current) leftRowsRef.current.scrollTop = e.target.scrollTop
  }
  return (
    <div className="container">
      <div style={containerStyle}>
        <div className="controls d-flex justify-content-between align-items-center mb-3">
          <h3
            style={{
              color:
                theme.current === 'dark'
                  ? '#a274ff'
                  : theme.current === 'nature'
                    ? '#8ABFA3'
                    : '#4285f4',
              margin: 0
            }}
          >
            Project Management
          </h3>

          <div className="d-flex align-items-center">
            <div className="me-3" style={{ width: '300px' }}>
              <Search
                placeholder="Search projects..."
                allowClear
                enterButton
                size="middle"
                onChange={(e) => onSearch(e.target.value)}
                style={{ marginBottom: 0 }}
              />
            </div>
            <Tooltip title="Refresh data">
              <SyncOutlined
                onClick={handleRefresh}
                spin={isRotating}
                style={{
                  fontSize: '18px',
                  color: theme.current === 'dark' ? '#a274ff' : '#8ABFA3',
                  cursor: 'pointer',
                  transition: 'all 0.3s',
                  marginLeft: '12px'
                }}
              />
            </Tooltip>
          </div>
        </div>

        {loading ? (
          <div
            className="d-flex justify-content-center align-items-center"
            style={{ height: '60vh' }}
          >
            <Spin size="large" />
          </div>
        ) : (
          <div className="project-grid-container">
            <div className="" style={{ overflow: 'auto' }}>
              {/* header row container (sticky top) */}
              <div
                className="header-project-row d-flex"
                style={{
                  ...headerStyle,
                  position: 'sticky',
                  top: 0,
                  zIndex: 100, // header row above body
                  minHeight: '48px'
                }}
              >
                {/* top-left sticky header (Project Name) — must be above sticky team headers */}
                <div
                  className="p-2 flex-shrink-0 d-flex align-items-center"
                  style={{
                    ...headerStyle,
                    position: 'sticky',
                    left: 0,
                    zIndex: 1100, // highest: keeps corner visible over everything
                    width: '200px',
                    minHeight: '48px'
                  }}
                >
                  <span style={{ fontWeight: 500 }}>Project Name</span>
                </div>

                {/* team headers (sticky top, below the top-left header) */}
                <div className="d-flex flex-grow-1">
                  {filteredTeams.map((team, index) => (
                    <div
                      key={index}
                      className="team-header p-2 text-center d-flex flex-column justify-content-center"
                      style={{
                        minWidth: '120px',
                        fontWeight: 'bold',
                        position: 'sticky',
                        top: 0,
                        zIndex: 1000, // same as header row; lower than top-left corner
                        backgroundColor: headerStyle.backgroundColor,
                        borderLeft: `1px solid ${theme.current === 'dark' ? '#7d48b1' : '#7ab698'}`,
                        minHeight: '48px'
                      }}
                    >
                      <Tooltip title={team.name.trim()}>
                        <div>
                          <span
                            style={{
                              display: 'inline-block',
                              height: '24px',
                              borderRadius: '4px',
                              color: '#fff',
                              lineHeight: '24px',
                              marginBottom: '2px',
                              padding: '0 8px'
                            }}
                          >
                            {getTeamLabel(team.name)}
                          </span>
                        </div>
                      </Tooltip>
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ maxHeight: '60vh' }}>
                {filteredProjects.length > 0 ? (
                  filteredProjects.map((project) => (
                    <div
                      key={project.id}
                      className="project-row d-flex"
                      style={{
                        borderTop: `1px solid ${theme.current === 'dark' ? '#333' : '#f0f0f0'}`,
                        transition: 'background-color 0.2s',
                        ':hover': {
                          backgroundColor: theme.current === 'dark' ? '#222' : '#f9f9f9'
                        }
                      }}
                    >
                      {/* 1 st Div for project Column */}
                      <div
                        className=""
                        style={{
                          backgroundColor:
                            theme.current === 'dark'
                              ? '#1a1a1a'
                              : theme.current === 'nature'
                                ? 'rgb(138, 191, 163)'
                                : 'white',
                          position: 'sticky',
                          left: 0,
                          zIndex: 3,
                          width: '200px',
                          minHeight: '48px'
                        }}
                      >
                        <div
                          className="project-name-cell p-2 flex-shrink-0 d-flex align-items-center justify-content-between"
                          style={{
                            width: '200px',
                            position: 'sticky',
                            left: 0,
                            zIndex: 1,
                            // borderRight: `1px solid ${theme.current === 'dark' ? '#333' : '#f0f0f0'}`,
                            minHeight: '56px'
                          }}
                        >
                          <Tooltip title={project.title}>
                            <span
                              className="text-truncate"
                              style={{
                                maxWidth: '150px',
                                fontWeight: 500,
                                color: theme.current === 'dark' ? '#d9d9d9' : '#333'
                              }}
                            >
                              {project.title}
                            </span>
                          </Tooltip>

                          {project.employee_names && (
                            <Tooltip
                              placement="right"
                              color={theme.current === 'dark' ? '#1a1a1a' : '#fff'}
                              overlayStyle={{
                                maxWidth: '250px',
                                maxHeight: '300px',
                                overflow: 'hidden',
                                borderRadius: '8px',
                                boxShadow: '0 3px 6px rgba(0,0,0,0.16)'
                              }}
                              title={
                                <div>
                                  <div
                                    style={{
                                      fontSize: '14px',
                                      fontWeight: 500,
                                      color: theme.current === 'dark' ? '#a274ff' : '#722ed1',
                                      marginBottom: '8px',
                                      borderBottom: `1px solid ${theme.current === 'dark' ? '#444' : '#f0f0f0'}`,
                                      paddingBottom: '4px'
                                    }}
                                  >
                                    Team Members
                                  </div>
                                  <div
                                    style={{
                                      maxHeight: '200px',
                                      overflowY: 'auto',
                                      paddingRight: '4px'
                                    }}
                                  >
                                    {project.employee_names.split(',').map((name, i) => (
                                      <div
                                        key={i}
                                        style={{
                                          padding: '6px 0',
                                          borderBottom: `1px solid ${theme.current === 'dark' ? '#333' : '#f5f5f5'}`,
                                          color: theme.current === 'dark' ? '#d9d9d9' : '#333'
                                        }}
                                      >
                                        <Space align="center">
                                          <span
                                            style={{
                                              display: 'inline-block',
                                              width: '22px',
                                              height: '22px',
                                              borderRadius: '50%',
                                              backgroundColor:
                                                theme.current === 'dark' ? '#722ed1' : '#f0f0ff',
                                              color: theme.current === 'dark' ? '#fff' : '#722ed1',
                                              textAlign: 'center',
                                              lineHeight: '22px',
                                              fontWeight: 500,
                                              flexShrink: 0,
                                              fontSize: '12px'
                                            }}
                                          >
                                            {i + 1}
                                          </span>
                                          <span style={{ marginLeft: '8px', fontSize: '13px' }}>
                                            {name.trim()}
                                          </span>
                                        </Space>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              }
                            >
                              <div
                                style={{
                                  width: '24px',
                                  height: '24px',
                                  borderRadius: '4px',
                                  backgroundColor: theme.current === 'dark' ? '#2a2a2a' : '#f5f5f5',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  cursor: 'pointer',
                                  transition: 'all 0.2s',
                                  marginLeft: '8px',
                                  ':hover': {
                                    backgroundColor: theme.current === 'dark' ? '#333' : '#e8e8e8'
                                  }
                                }}
                              >
                                <InfoCircleOutlined
                                  style={{
                                    color: theme.current === 'dark' ? '#a274ff' : '#722ed1',
                                    fontSize: '14px'
                                  }}
                                />
                              </div>
                            </Tooltip>
                          )}
                        </div>
                        {project?.end_date && (
                          <div
                            style={{
                              fontSize: '12px',
                              fontWeight: 500,
                              color: theme.current === 'dark' ? '#888' : '#999',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px'
                            }}
                          >
                            <span
                              style={{
                                backgroundColor: theme.current === 'dark' ? '#333' : '#f0f0f0',
                                padding: '2px 6px',
                                borderRadius: '4px',
                                fontWeight: 500,
                                color: (() => {
                                  const endDate = dayjs(project.end_date)
                                  const today = dayjs()
                                  if (endDate.isBefore(today, 'day')) {
                                    return 'red'
                                  } else if (endDate.isBefore(today.add(3, 'day'))) {
                                    return '#faad14' // warning color
                                  } else {
                                    return theme.current === 'dark'
                                      ? 'rgb(162, 116, 255)'
                                      : theme.current === 'nature'
                                        ? 'black'
                                        : 'rgb(66, 133, 244)'
                                  }
                                })()
                              }}
                            >
                              {(() => {
                                const endDate = dayjs(project.end_date)
                                const today = dayjs()
                                const daysDiff = endDate.diff(today, 'day')
                                const isPast = endDate.isBefore(today, 'day')

                                const daysText = isPast
                                  ? `${Math.abs(daysDiff)} day${Math.abs(daysDiff) !== 1 ? 's' : ''}`
                                  : daysDiff === 0
                                    ? 'Due today'
                                    : `${daysDiff} day${daysDiff !== 1 ? 's' : ''}`

                                return `Deadline: ${endDate.format('DD MMM YYYY')} (${daysText})`
                              })()}
                            </span>
                          </div>
                        )}
                      </div>
                      {/* --------------- */}

                      {/* Team Checkboxes */}
                      <div className="d-flex flex-grow-1">
                        {filteredTeams.map((team, i) => {
                          const assignment = getTeamAssignment(project.id, team.id)
                          const isChecked = assignment.is_checked
                          const completedAt = assignment.completed_at
                          const formattedDate = completedAt
                            ? dayjs(completedAt).format('MMM DD, YYYY hh:mm A')
                            : ''

                          const canChangeStatus = canToggleCheckbox(team.id, isChecked)
                          const checkboxKey = `${project.id}-${team.id}`
                          const isLoading = checkboxLoading[checkboxKey]

                          const handleStatusChange = () => {
                            if (canToggleCheckbox(team.id, isChecked)) {
                              assignTeamToProject(project.id, team.id, !isChecked)
                            }
                          }

                          const handleConfirmUncheck = () => {
                            assignTeamToProject(project.id, team.id, false)
                          }

                          return (
                            <div
                              key={i}
                              className="team-cell d-flex justify-content-center align-items-center"
                              style={{
                                minWidth: '120px',
                                borderLeft: `1px solid ${theme.current === 'dark' ? '#333' : '#f0f0f0'}`,
                                padding: '8px 0',
                                minHeight: '56px'
                              }}
                            >
                              {isLoading ? (
                                <Spin size="small" />
                              ) : (
                                <div
                                  style={{
                                    display: 'flex',
                                    justifyContent: 'center',
                                    alignItems: 'center'
                                  }}
                                >
                                  {isChecked ? (
                                    <Tooltip
                                      title={
                                        formattedDate
                                          ? `Completed on: ${formattedDate}`
                                          : 'Completed'
                                      }
                                      placement="top"
                                    >
                                      {auth.role === 'admin' ? (
                                        <Popconfirm
                                          title="Undo Selection?"
                                          onConfirm={handleConfirmUncheck}
                                          okText="Yes"
                                          cancelText="No"
                                        >
                                          <Checkbox
                                            checked={true}
                                            style={{
                                              transform: 'scale(1.3)',
                                              margin: 0,
                                              padding: 0,
                                              cursor: 'pointer'
                                            }}
                                          />
                                        </Popconfirm>
                                      ) : (
                                        <Checkbox
                                          checked={true}
                                          // disabled={auth.role ===0 ?true : false}
                                          style={{
                                            transform: 'scale(1.3)',
                                            margin: 0,
                                            padding: 0
                                          }}
                                        />
                                      )}
                                    </Tooltip>
                                  ) : (
                                    <Popconfirm
                                      title="Confirm task completion?"
                                      onConfirm={handleStatusChange}
                                      okText="Yes"
                                      cancelText="No"
                                      disabled={!canChangeStatus}
                                    >
                                      <Checkbox
                                        checked={false}
                                        disabled={!canChangeStatus}
                                        style={{
                                          transform: 'scale(1.3)',
                                          margin: 0,
                                          padding: 0,
                                          cursor: canChangeStatus ? 'pointer' : 'not-allowed'
                                        }}
                                      />
                                    </Popconfirm>
                                  )}
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  ))
                ) : (
                  <div
                    className="no-data p-4 text-center"
                    style={{
                      color: theme.current === 'dark' ? '#aaa' : '#666',
                      fontStyle: 'italic'
                    }}
                  >
                    {searchTerm ? 'No projects match your search' : 'No projects available'}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default Project
