import { requireAdminPage } from '@/lib/auth'

const EditScoreLayout = async ({ children }: { children: React.ReactNode }) => {
  await requireAdminPage()
  return children
}

export default EditScoreLayout
