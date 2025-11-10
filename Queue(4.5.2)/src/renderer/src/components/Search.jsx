import { Input, message } from 'antd'
import React, { useContext, useEffect, useState } from 'react'
import searchImg from '../assets/images/search.svg'
import axios from '../config/Axiosconfig'
import { searchContext } from '../context/searchContext'
import { ThemeContext } from '../App'
import { useAuth } from '../context/AuthContext'

const Search = ({ onTeamChange }) => {
  const { theme } = useContext(ThemeContext)
  const [teams, setTeams] = useState([])
  const { search, setSearch, setCurrentTeam } = useContext(searchContext)
  const { auth } = useAuth()

  const fetchTeams = async () => {
    try {
      const response = await axios.get('/users/teams')
      setTeams(response.data)
    } catch (err) {
      console.log(err)
      message.error({ content: 'Please refresh the page', duration: 2 })
    }
  }

  useEffect(() => {
    fetchTeams()
  }, [])

  const handleTeamSelect = (e) => {
    const selected = e.target.value
    setCurrentTeam(selected)
    if (onTeamChange) {
      onTeamChange(selected) // 👉 Call parent function here
    }
  }

  return (
    <div
      className={`search-container ${auth.role !== 'admin' ? 'no-team' : ''}`}
      style={{ backgroundColor: theme.bgColorSecondary, color: theme.color }}
    >
      {auth.role === 'admin' && (
        <div
          className="search-team-container"
          style={{ backgroundColor: theme.bgColorSecondary, color: theme.color, padding: 0 }}
        >
          <select
            className="search-team"
            style={{ backgroundColor: theme.bgColorSecondary, color: theme.color }}
            onChange={handleTeamSelect}
          >
            <option value="">Select Team</option>
            {teams.map((val) => (
              <option key={val.id} value={val.id}>
                {val.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="search-bar" style={{ backgroundColor: theme.bgColorSecondary }}>
        <Input
          placeholder="Search by name"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="search-input"
          style={{ backgroundColor: theme.bgColorSecondary, color: theme.color }}
        />
        <button type="submit" className="search-button">
          <img loading="lazy" className="search-img" src={searchImg} />
        </button>
      </div>
    </div>
  )
}

export default Search
