import { useState, useEffect } from 'react'
import { Segmented, Drawer } from 'antd'
import { AppstoreOutlined, MenuOutlined } from '@ant-design/icons'
import { motion, AnimatePresence } from 'framer-motion'

export default function ResponsiveSegments({ auth, currentPage, onAccordationChange, theme }) {
  const [isMobile, setIsMobile] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  const getOptions = () => {
    if (auth.role === 'admin')
      return ['Queue', 'Task Manager', 'Calender', 'Meeting', 'Projects', 'Report', 'Tickets']
    if (auth.is_team_lead === 1 && auth.role !== 'hr')
      return [
        "Team Queue's",
        'Queue',
        'Task Manager',
        'Calender',
        'User Calender',
        'Projects',
        'Tickets'
      ]
    if (auth.role === 'hr')
      return ['Queue', 'Task Manager', 'Calender', 'User Calender', 'Projects', 'Report', 'Tickets']
    return ['Queue', 'Task Manager', 'User Calender', 'Projects', 'Tickets']
  }

  // Detect screen size
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 1150)
    handleResize()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  const options = getOptions()

  // Icon mapping for menu items
  const menuIcons = {
    Queue: '📥',
    "Team Queue's": '📨',
    'Task Manager': '✅',
    Calender: '📅',
    Meeting: '👥',
    Projects: '📊',
    Report: '📈',
    'User Calender': '👤',
    Tickets: '🎫'
  }

  return (
    <div className="menu-container">
      {/* Desktop View */}
      {!isMobile && (
        <Segmented
          value={currentPage}
          style={{
            backgroundColor: theme.backgroundColor,
            borderRadius: '10px',
            padding: '5px'
          }}
          className={`custom-segmented ${theme.current !== 'light' ? theme.current : ''}`}
          onChange={onAccordationChange}
          options={options}
        />
      )}

      {/* Mobile View */}
      {isMobile && (
        <div className="mobile-menu-wrapper" style={{ zIndex: 999 }}>
          <motion.div
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="menu-trigger"
            style={{
              backgroundColor: theme.backgroundColor,
              color: theme.color
            }}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            <MenuOutlined style={{ fontSize: '20px' }} />
          </motion.div>
          <AnimatePresence>
            {menuOpen && (
              <>
                {/* Backdrop */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="menu-backdrop"
                  onClick={() => setMenuOpen(false)}
                />

                {/* Menu Content */}
                <motion.div
                  initial={{
                    opacity: 0,
                    scale: 0.5,
                    x: -20,
                    y: -20,
                    originX: 0,
                    originY: 0
                  }}
                  animate={{
                    opacity: 1,
                    scale: 1,
                    x: 0,
                    y: 0,
                    transition: {
                      type: 'spring',
                      damping: 15,
                      stiffness: 200
                    }
                  }}
                  exit={{
                    opacity: 0,
                    scale: 0.5,
                    x: -20,
                    y: -20,
                    transition: { duration: 0.35, ease: 'easeInOut' }
                  }}
                  className="menu-content"
                  style={{
                    background: theme.backgroundColor,
                    color: theme.color,
                    transformOrigin: 'top left'
                  }}
                >
                  <div className="menu-grid">
                    {options.map((opt, i) => (
                      <motion.div
                        key={opt}
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{
                          delay: i * 0.03, //05
                          type: 'spring',
                          stiffness: 250,
                          damping: 10
                        }}
                        whileHover={{
                          scale: 1.05,
                          y: -5,
                          backgroundColor: 'rgba(0,0,0,0.1)',
                          transition: {
                            type: 'spring',
                            stiffness: 300,
                            damping: 15,
                            duration: 0.5
                          }
                        }}
                        whileTap={{ scale: 0.95 }}
                        className={`menu-item ${currentPage === opt ? 'active' : ''}`}
                        onClick={() => {
                          onAccordationChange(opt)
                          setMenuOpen(false)
                        }}
                      >
                        <div className="menu-icon">{menuIcons[opt]}</div>
                        <span className="menu-label">{opt}</span>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Add CSS styles */}
      <style jsx>{`
        .menu-container {
          transition: all 0.3s ease;
        }

        .desktop-segments:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
        }

        .mobile-menu-wrapper {
          position: relative;
          display: inline-block;
          z-index: 999;
        }

        .menu-trigger {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 40px;
          height: 40px;
          border-radius: 12px;
          cursor: pointer;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
          transition: all 0.3s ease;
        }

        .menu-trigger:hover {
          transform: scale(1.05);
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        }

        .menu-backdrop {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0, 0, 0, 0.3);
          backdrop-filter: blur(4px);
          z-index: 998;
        }

        .menu-content {
          position: absolute;
          top: 50px;
          left: 40px;
          border-radius: 16px;
          padding: 20px;
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.15);
          z-index: 999;
          width: 340px;
          min-height: 200px;
        }

        .menu-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 15px;
        }

        .menu-item {
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: 12px;
          border-radius: 12px;
          cursor: pointer;
          width: 90px;
          transition: 0.3s ease;
          border: 1px solid transparent;
        }

        .menu-item:hover {
          transform: translateY(-5px);
          background: rgba(0, 0, 0, 0);
        }

        .menu-item.active {
          background: rgba(24, 144, 255, 0.1);
          border-color: rgba(24, 144, 255, 0.3);
        }

        .menu-icon {
          font-size: 24px;
          margin-bottom: 8px;
          transition: transform 0.19s ease;
        }

        .menu-item:hover .menu-icon {
          transform: translateY(-5px);
        }

        .menu-label {
          font-size: 12px;
          font-weight: 500;
          text-align: center;
        }

        @media (max-width: 480px) {
          .menu-grid {
            grid-template-columns: repeat(2, 1fr);
          }

          .menu-content {
            width: 240px;
          }
        }
      `}</style>
    </div>
  )
}
