import React, { useEffect, useState } from 'react'
import axios from '../config/Axiosconfig'
import { useAsyncError, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import loginimg from '../assets/images/loginimg.png'
import logo from '../assets/images/logo.png'
import forgetpassword from '../assets/images/forgetpassword.png'
import logout from '../assets/images/logout.png'

import { Button, Modal } from 'antd'

const LoginForm = () => {
  const [emp_id, setEmployeeId] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false) // For toggling password visibility
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const { setAuth } = useAuth()
  const navigate = useNavigate()
  const [showLogoutModal, setShowLogoutModal] = useState(false) // Modal for logout message
  const location = useLocation()
  const [logoutemp_id, setEmp_id] = useState('')

  useEffect(() => {
    console.log('Location object:', location)
  }, [location])

  // Check if the message indicates logout
  useEffect(() => {
    let logoutMessage = location.state?.message === 'loggedout'
    console.log('Location state:', location.state)
    setEmp_id(sessionStorage.getItem('employee_id'))

    // Fallback to sessionStorage if location.state is not available
    if (!logoutMessage && sessionStorage.getItem('logoutMessage') === 'true') {
      logoutMessage = true
      sessionStorage.removeItem('logoutMessage') // Clear after use
    }

    if (logoutMessage) {
      setShowLogoutModal(true) // Display the logout modal
    }
  }, [location.state])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    let ip = null
    let location = null
    debugger
    try {
      ip = await window.electronApi.getIpAddress()
      location = await window.electronApi.getLocation()
      console.log(location, 'sdfgb')
      const response = await axios.post(`/auth/login?ip=${ip}&location=${location}`, {
        emp_id,
        password
      })
      console.log('response', response)

      if (response.status === 200) {
        // Store user data in context or localStorage
        const data = response.data.data
        const role = data.role
        setAuth({
          isAuthenticated: true,
          ...data
        })
        // window?.get_emp_id?.showMainEmp_id(auth.emp_id)
        if (role === 'admin') {
          navigate('/admin')
        } else {
          navigate('/user')
        }
      } else {
        setError('Invalid email or password')
        navigate('/home')
      }
    } catch (err) {
      setError('Login failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }
  const handleForgetpassword = () => {
    setShowModal(true)
  }
  const closeModal = () => {
    setShowModal(false) // Hide the modal
  }
  const closelogoutModal = () => {
    setShowLogoutModal(false)
  }
  return (
    <div className="main-container ">
      <div className="row ">
        <div className="col-md-6 col-sm-6 col-10  justify-align-content-center col1img-div">
          <img
            loading="lazy"
            src={loginimg}
            alt="Login Illustration"
            className="img-fluid col1img "
            style={{ marginTop: '4%' }}
          />
        </div>

        <div className="col-md-5 ms-3 col-sm-5 col-xs-5 d-flex align-items-center justify-content-center">
          <div className="row w-75">
            {/* Logo Section */}
            <div className="">
              <img
                loading="lazy"
                src={logo}
                alt="SkyRaan Logo"
                className="img-fluid logo pb-4 w-75 mb-4"
              />
            </div>
            {/* Form Section */}
            <form className="login-form" onSubmit={handleSubmit} style={{ position: 'relative' }}>
              <div className="form-group text-primary">
                <label htmlFor="employeeId">Employee ID</label>
                <input
                  type="text"
                  id="employeeId"
                  className="form-control mt-2"
                  placeholder="Enter your Employee "
                  onChange={(e) => setEmployeeId(e.target.value)}
                  disabled={loading}
                />
              </div>
              <div className="form-group mt-3 text-primary position-relative">
                <label htmlFor="password">Password</label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  id="password"
                  className="form-control mt-2"
                  placeholder="Enter your Password"
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                />
                <span
                  className="password-toggle-icon"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    position: 'absolute',
                    right: '10px',
                    top: '37px',
                    cursor: 'pointer'
                  }}
                >
                  {!showPassword ? (
                    <svg
                      width="90%"
                      height="16"
                      viewBox="0 0 36 32"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M35.8129 16.1951C34.3633 12.659 31.8946 9.6341 28.7209 7.50511C25.5471 5.37612 21.8118 4.23926 17.9901 4.23926C14.1684 4.23926 10.4331 5.37612 7.2594 7.50511C4.08566 9.6341 1.61698 12.659 0.16736 16.1951C-0.0557866 16.7741 -0.0557866 17.4154 0.16736 17.9945C2.14302 22.7331 5.91351 26.4974 10.6554 28.4653C15.3691 30.4196 20.6656 30.4236 25.3823 28.4765C30.099 26.5295 33.8503 22.7904 35.8129 18.0802C36.0624 17.4765 36.0624 16.7987 35.8129 16.1951ZM34.2363 17.3776C33.359 19.5111 32.0696 21.4507 30.4419 23.0855C28.8143 24.7202 26.8802 26.018 24.7505 26.9045C22.6208 27.7911 20.3373 28.2491 18.0305 28.2523C15.7236 28.2555 13.4387 27.8038 11.3066 26.9231C6.99108 25.1325 3.55942 21.707 1.76112 17.3947C1.69229 17.2184 1.69229 17.0226 1.76112 16.8463C3.0905 13.6364 5.34193 10.8927 8.23069 8.96237C11.1195 7.03204 14.5157 6.00173 17.9901 6.00173C21.4644 6.00173 24.8608 7.03204 27.7496 8.96237C30.6383 10.8927 32.8898 13.6364 34.2192 16.8463C34.257 16.9429 34.2735 17.0464 34.2676 17.15C34.2617 17.2535 34.2334 17.3545 34.1848 17.4461L34.2363 17.3776Z"
                        fill="#4285F4"
                      />
                      <path
                        d="M17.9356 23.1719C21.2482 23.1719 23.9336 20.4865 23.9336 17.1738C23.9336 13.8612 21.2482 11.1758 17.9356 11.1758C14.6229 11.1758 11.9375 13.8612 11.9375 17.1738C11.9375 20.4865 14.6229 23.1719 17.9356 23.1719Z"
                        fill="#4285F4"
                      />
                      <path
                        d="M34.2246 1.00488L4.23438 30.9951"
                        stroke="#87AAE4"
                        stroke-width="2"
                        stroke-linecap="round"
                      />
                    </svg>
                  ) : (
                    <svg
                      width="90%"
                      height="16"
                      viewBox="0 0 36 26"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M35.8129 12.1082C34.3633 8.57211 31.8946 5.54719 28.7209 3.4182C25.5471 1.28921 21.8118 0.152344 17.9901 0.152344C14.1684 0.152344 10.4331 1.28921 7.2594 3.4182C4.08566 5.54719 1.61698 8.57211 0.16736 12.1082C-0.0557866 12.6872 -0.0557866 13.3285 0.16736 13.9076C2.14302 18.6462 5.91351 22.4105 10.6554 24.3784C15.3691 26.3326 20.6656 26.3367 25.3823 24.3896C30.099 22.4426 33.8503 18.7035 35.8129 13.9932C36.0624 13.3896 36.0624 12.7118 35.8129 12.1082ZM34.2363 13.2907C33.359 15.4242 32.0696 17.3638 30.4419 18.9986C28.8143 20.6333 26.8802 21.931 24.7505 22.8176C22.6208 23.7042 20.3373 24.1622 18.0305 24.1654C15.7236 24.1685 13.4387 23.7169 11.3066 22.8361C6.99108 21.0456 3.55942 17.6201 1.76112 13.3078C1.69229 13.1315 1.69229 12.9357 1.76112 12.7594C3.0905 9.54944 5.34193 6.80579 8.23069 4.87545C11.1195 2.94512 14.5157 1.91482 17.9901 1.91482C21.4644 1.91482 24.8608 2.94512 27.7496 4.87545C30.6383 6.80579 32.8898 9.54944 34.2192 12.7594C34.257 12.856 34.2735 12.9595 34.2676 13.0631C34.2617 13.1666 34.2334 13.2676 34.1848 13.3592L34.2363 13.2907Z"
                        fill="#4285F4"
                      />
                      <path
                        d="M17.9356 19.085C21.2482 19.085 23.9336 16.3996 23.9336 13.0869C23.9336 9.77429 21.2482 7.08887 17.9356 7.08887C14.6229 7.08887 11.9375 9.77429 11.9375 13.0869C11.9375 16.3996 14.6229 19.085 17.9356 19.085Z"
                        fill="#4285F4"
                      />
                    </svg>
                  )}
                </span>
              </div>
              <div className="text-end mt-3">
                <button
                  type="button"
                  style={{ textDecoration: 'none', border: 'none', backgroundColor: 'transparent' }}
                  onClick={handleForgetpassword}
                >
                  Forget password ?
                </button>
              </div>
              <div className="text-center loginbtn mt-4">
                <button type="submit" className="btn btn-primary w-75" disabled={loading}>
                  {loading ? (
                    <span
                      className="spinner-border spinner-border-sm"
                      role="status"
                      aria-hidden="true"
                    ></span>
                  ) : (
                    'Login'
                  )}
                </button>
              </div>
              {error && (
                <div
                  className="text-danger text-center mt-3 error-div"
                  style={{ position: 'absolute' }}
                >
                  {error}
                </div>
              )}
            </form>
          </div>
        </div>
      </div>
      <Modal
        title=""
        visible={showModal} // Hide modal if message is '%connected%'
        onOk={closeModal}
        onCancel={closeModal}
        className="custom-modal"
        footer={null} // Hide Ok and Cancel buttons
        closable={false} // Hide the X button
        okText="Close"
        height="80%"
        style={{
          top: '15%', // Adjust the positioning if needed
          borderRadius: '10px', // Add border radius
          overflow: 'hidden' // Ensure contents respect the border radius
        }}
      >
        <div className=" d-flex align-items-center justify-content-center">
          <img loading="lazy" src={forgetpassword} width="40%" className="mt-4 img-fluid" alt="" />
        </div>

        <div style={{ height: '130px' }}>
          <div className="d-flex align-items-center justify-content-center mt-3">
            <h6>Kindly meet the admin to further help. </h6>
          </div>

          <div className="p-3 text-center">
            <Button className="btn btn-primary btn-md w-25 p-0 " onClick={closeModal}>
              Ok
            </Button>
          </div>
        </div>
      </Modal>

      {/* Logout Modal  */}
      <Modal
        title=""
        visible={showLogoutModal} // Hide modal if message is '%connected%'
        onOk={closeModal}
        onCancel={closeModal}
        className=""
        footer={null} // Hide Ok and Cancel buttons
        closable={false} // Hide the X button
        okText="Close"
        style={{
          marginTop: '10%' // Adjust the positioning if needed
        }}
      >
        <div className=" d-flex align-items-center justify-content-center">
          <img loading="lazy" src={logout} width="40%" className="mt-4 img-fluid" alt="" />
        </div>

        <div style={{ height: '140px' }}>
          <div className="d-flex align-items-center justify-content-center mt-3">
            <h6>{logoutemp_id}</h6>
          </div>
          <div className="d-flex align-items-center justify-content-center mt-3">
            <p>Logged Out Successfully </p>
          </div>

          <div className="p-3 text-center">
            <Button className="btn btn-primary btn-md w-25 p-0 " onClick={closelogoutModal}>
              Ok
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

export default LoginForm
