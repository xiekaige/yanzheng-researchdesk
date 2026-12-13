import * as api from '@/api'
import { useRequest } from 'ahooks'
import { Button, Result } from 'antd'
import { useNavigate } from 'react-router-dom'

export default function Index({ newConversation = false }: { newConversation?: boolean }) {
  const navigate = useNavigate()
  const { error, refresh } = useRequest(async () => {
    if (!newConversation) {
      const { data } = await api.session.list(undefined, { cancelRepeat: false })
      if (data.sessions.length > 0) {
        return data.sessions[0].session_id
      }
    }
    const { data } = await api.session.create()
    return data.session_id
  }, {
    onSuccess(sessionId) {
      navigate(`/chat/${sessionId}`, { replace: true })
    },
  })

  if (!error) return null
  return (
    <Result
      status="error"
      title={newConversation ? '无法创建对话' : '无法加载对话历史'}
      extra={<Button onClick={refresh}>重试</Button>}
    />
  )
}
