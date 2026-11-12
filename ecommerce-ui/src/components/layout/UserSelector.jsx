import { useUser } from '../../context/UserContext'
import { DEMO_USERS } from '../../config/constants'

export default function UserSelector() {
  const { userId, setUserId } = useUser()

  return (
    <div className="user-selector">
      <label className="user-selector__label" htmlFor="demo-user">
        Demo sebagai
      </label>
      <select
        id="demo-user"
        className="user-selector__select"
        value={userId}
        onChange={(event) => setUserId(Number(event.target.value))}
      >
        {DEMO_USERS.map((id) => (
          <option key={id} value={id}>
            User {id}
          </option>
        ))}
      </select>
    </div>
  )
}
