import { createBrowserRouter } from 'react-router-dom'

import RootLayout from '@/components/layouts/RootLayout'
import ForgotPasswordPage from '@/pages/ForgotPasswordPage'

import candidateRoutes from './candidate.routes'
import companyManagerRoutes from './company-manager.routes'
import guestRoutes from './guest.routes'
import platformAdminRoutes from './platform-admin.routes'
import publicRoutes from './public.routes'
import recruiterRoutes from './recruiter.routes'

const router = createBrowserRouter([
  {
    path: '/',
    element: <RootLayout />,
    children: [...publicRoutes, companyManagerRoutes, ...candidateRoutes],
  },
  guestRoutes,
  {
    path: '/forgot-password',
    element: <ForgotPasswordPage />,
  },
  ...platformAdminRoutes,
  ...recruiterRoutes,
])

export default router

