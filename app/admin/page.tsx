import AdminPanel from '@/components/admin/AdminPanel'
import { requireAdminPage } from '@/lib/auth'

const AdminPage = async () => {
  await requireAdminPage()
  return <AdminPanel />
}

export default AdminPage
