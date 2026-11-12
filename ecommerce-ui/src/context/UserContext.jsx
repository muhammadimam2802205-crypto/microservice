import { createContext, useContext, useEffect, useState } from 'react'
import { DEMO_USERS, STORAGE_KEYS } from '../config/constants'

const UserContext = createContext(null)

function readStoredUserId() {
  try {
    const stored = Number(localStorage.getItem(STORAGE_KEYS.userId))
    return DEMO_USERS.includes(stored) ? stored : DEMO_USERS[0]
  } catch {
    return DEMO_USERS[0]
  }
}

export function UserProvider({ children }) {
  const [userId, setUserId] = useState(readStoredUserId)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.userId, String(userId))
    } catch {
      // localStorage tidak tersedia; pilihan user tetap berlaku selama sesi.
    }
  }, [userId])

  return (
    <UserContext.Provider value={{ userId, setUserId }}>
      {children}
    </UserContext.Provider>
  )
}

export function useUser() {
  const context = useContext(UserContext)
  if (!context) {
    throw new Error('useUser harus dipakai di dalam UserProvider')
  }
  return context
}
