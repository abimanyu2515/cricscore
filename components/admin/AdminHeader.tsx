'use client'

import { ChevronLeft } from "lucide-react"
import AccessRequestBell from "@/components/admin/AccessRequestBell"

type AdminHeaderProps = {
  onExit?: () => void
}

const AdminHeader = ({ onExit }: AdminHeaderProps) => {

  return (
    <div className="flex justify-between items-center font-mono">
        <button onClick={onExit} className="flex items-center text-sm text-slate-500 hover:cursor-pointer">
            <ChevronLeft width={16} />
            <span>EXIT ADMIN</span>
        </button>

        <div className="flex items-center gap-3">
            {/* <AccessRequestBell /> */}
            <h1 className="text-red-500">{'// ADMIN PANEL'}</h1>
        </div>
    </div>
  )
}

export default AdminHeader
