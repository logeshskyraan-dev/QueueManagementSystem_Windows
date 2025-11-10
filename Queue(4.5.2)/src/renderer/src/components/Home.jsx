import React from 'react'
import { useNavigate } from 'react-router-dom'

const Home = () => {
  const navigate = useNavigate()

  return (
    <div>
      <h1>Welcome to the App</h1>
      <p>Please log in to access your dashboard.</p>
      <button onClick={() => navigate('/login')}>Go to Login</button>
    </div>
  )
}

export default Home
