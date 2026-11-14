import { useUser } from '../../context/UserContext'
import { DEMO_USERS } from '../../config/constants'

export default function UserSelector() {
  const { userId, setUserId } = useUser()

  return (
    <div className="user-selector">
      <label className="user-selector__label" htmlFor="demo-user">
        Demo user
      </label>
      <div className="user-selector__control">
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
        <svg
          className="user-selector__chevron"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m4 6 4 4 4-4" />
        </svg>
      </div>
    </div>
  )
}
