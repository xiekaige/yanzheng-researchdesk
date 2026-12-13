import { userActions, userState } from '@/store/user'
import { LogoutOutlined } from '@ant-design/icons'
import { Avatar } from 'antd'
import { useNavigate } from 'react-router-dom'
import { useSnapshot } from 'valtio'
import './footer.scss'

export function Footer() {
  const user = useSnapshot(userState)
  const navigate = useNavigate()

  function logout() {
    userActions.clearLogin()
    navigate('/login', { replace: true })
  }

  return (
    <div className="base-layout-footer">
      <div className="account">
        <Avatar className="avatar">{user.username?.slice(0, 1).toUpperCase()}</Avatar>
        <span className="username" title={user.username ?? undefined}>{user.username}</span>
      </div>
      <button type="button" className="logout" onClick={logout}>
        <LogoutOutlined aria-hidden="true" />
        退出登录
      </button>
    </div>
  )
}
