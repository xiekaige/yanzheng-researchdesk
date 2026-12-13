import { BaseLayout } from '@/layout/base'
import NotFound from '@/pages/404'
import About from '@/pages/about'
import Chat from '@/pages/chat'
import Index from '@/pages/index'
import Login from '@/pages/login'
import Repository from '@/pages/repository'
import {
  Navigate,
  Outlet,
  RouteObject,
  createBrowserRouter,
  useLocation,
} from 'react-router-dom'
import { RouterGuard } from './guard'

export type IRouteObject = {
  children?: IRouteObject[]
  name?: string
  auth?: boolean
  pure?: boolean
  meta?: any
} & Omit<RouteObject, 'children'>

const hasApi = Boolean(import.meta.env.VITE_API_BASE?.trim())

export const routes: IRouteObject[] = [
  {
    path: '/',
    Component: Index,
  },
  {
    path: '/new',
    element: <Index newConversation />,
  },
  {
    path: '/chat/:id',
    Component: Chat,
  },
  {
    path: '/repository',
    Component: Repository,
  },
]

function Layout() {
  const location = useLocation()
  if (!hasApi) return <Navigate to="/about" replace />

  return (
    <RouterGuard>
      <BaseLayout>
        <Outlet key={location.pathname} />
      </BaseLayout>
    </RouterGuard>
  )
}

export const router = createBrowserRouter(
  [
    helper({
      path: '/',
      Component: Layout,
      children: routes,
    }),
    helper({
      path: '/about',
      Component: About,
      auth: false,
    }),
    helper({
      path: '/login',
      element: hasApi ? <Login /> : <Navigate to="/about" replace />,
      auth: false,
    }),
    helper({
      path: '404',
      Component: NotFound,
      pure: true,
    }),
    helper({
      path: '*',
      Component: NotFound,
    }),
  ],
  {
    basename: import.meta.env.BASE_URL,
  },
)

function helper(route: IRouteObject) {
  const _route = {
    ...route,
  }

  if (_route.children) {
    _route.children = _route.children.map((child: any) => helper(child))
  }

  if (_route.auth === undefined) {
    _route.auth = true
  }

  return _route as RouteObject
}
