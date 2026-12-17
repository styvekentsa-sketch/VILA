import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import Shell from './components/Shell.jsx'
import { useAuth } from './context/auth.js'
import Account from './pages/Account.jsx'
import Activity from './pages/Activity.jsx'
import Admin from './pages/Admin.jsx'
import BookingDetail from './pages/BookingDetail.jsx'
import Bookings from './pages/Bookings.jsx'
import Explore from './pages/Explore.jsx'
import Feed from './pages/Feed.jsx'
import Landing from './pages/Landing.jsx'
import Landlord from './pages/Landlord.jsx'
import LeaseDetail from './pages/LeaseDetail.jsx'
import LeaseForm from './pages/LeaseForm.jsx'
import Login from './pages/Login.jsx'
import PropertyDetail from './pages/PropertyDetail.jsx'
import PropertyForm from './pages/PropertyForm.jsx'
import Receipt from './pages/Receipt.jsx'
import Register from './pages/Register.jsx'
import RentReceipt from './pages/RentReceipt.jsx'
import Tenancy from './pages/Tenancy.jsx'

/** Visitors land on the presentation of VILA; members go straight to the feed. */
function Home() {
  const { user } = useAuth()
  return user ? <Navigate to="/feed" replace /> : <Landing />
}

/** Keeps pages away from users who cannot use them. The API checks the same rules. */
function Only({ roles }) {
  const { user } = useAuth()
  const { pathname } = useLocation()
  if (!user) return <Navigate to="/login" replace state={{ from: pathname }} />
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />
  return <Outlet />
}

export default function App() {
  return (
    <Routes>
      {/* The receipt is a printable document, shown without the app navigation. */}
      <Route element={<Only />}>
        <Route path="bookings/:id/receipt" element={<Receipt />} />
        <Route path="invoices/:id/receipt" element={<RentReceipt />} />
      </Route>
      <Route index element={<Home />} />
      <Route element={<Shell />}>
        <Route path="feed" element={<Feed />} />
        <Route path="explore" element={<Explore />} />
        <Route path="properties/:id" element={<PropertyDetail />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />

        <Route element={<Only />}>
          <Route path="account" element={<Account />} />
          <Route path="activity" element={<Activity />} />
          <Route path="bookings" element={<Bookings />} />
          <Route path="bookings/:id" element={<BookingDetail />} />
        </Route>
        <Route element={<Only roles={['tenant', 'landlord']} />}>
          <Route path="tenancy" element={<Tenancy />} />
          <Route path="tenancy/:id" element={<LeaseDetail />} />
        </Route>
        <Route element={<Only roles={['landlord', 'admin']} />}>
          <Route path="landlord" element={<Landlord />} />
          <Route path="landlord/new" element={<PropertyForm />} />
          <Route path="landlord/:id/edit" element={<PropertyForm />} />
          <Route path="tenancy/new" element={<LeaseForm />} />
        </Route>
        <Route element={<Only roles={['admin']} />}>
          <Route path="admin" element={<Admin />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
