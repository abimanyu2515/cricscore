'use client'

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AccessRequests from "@/components/admin/AccessRequests"
import AdminHeader from "@/components/admin/AdminHeader"
import AdminPlayerList from "@/components/admin/AdminPlayerList"
import ManagePlayers from "@/components/admin/ManagePlayers"
import AddPlayerDialog from "@/components/ui/AddPlayerDialog"
import { toast } from "sonner";
import ConfirmDeleteDialog from "@/components/ui/ConfirmDeleteDialog";

interface AdminPlayer {
  id: string
  name: string
  role: string
  batting_hand?: string | null
  bowling_hand?: string | null
  bowling_style?: string | null
}

const AdminPanel = () => {
  const router = useRouter()
  const [players, setPlayers] = useState<AdminPlayer[]>([])
  const [showAddPlayer, setShowAddPlayer] = useState(false)
  const [loading, setLoading] = useState(true)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  const refreshPlayers = async () => {
    const res = await fetch('/api/players')
    if (res.ok) {
      setPlayers(await res.json())
    } else {
      toast.error('Failed to load players')
    }
    setLoading(false)
  }

  const handleConfirmDelete = async () => {
    if (!confirmDeleteId) return

    const res = await fetch(`/api/players/${confirmDeleteId}`, { method: 'DELETE' })
    if (!res.ok) {
      toast.error('Failed to delete player', {
        unstyled: true,
        className: 'font-mono text-sm text-red-400 bg-zinc-900 border border-red-500 rounded-md p-3'
      })
      return
    }
    toast.success('Player deleted successfully')
    await refreshPlayers()
    setConfirmDeleteId(null)
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refreshPlayers()
  }, [])

  if (loading) return (
    <p className="font-mono text-xs text-zinc-500 p-4">{'// LOADING...'}</p>
  )

  return (
    <div className="p-5">
        <AdminHeader onExit={() => router.push('/')} />
        <AddPlayerDialog
          isOpen={showAddPlayer}
          onClose={() => setShowAddPlayer(false)}
          onCreate={async () => {
            setShowAddPlayer(false)
            await refreshPlayers()
          }}
        />

        <ConfirmDeleteDialog
          isOpen={!!confirmDeleteId}
          title="DELETE PLAYER"
          message="Are you sure you want to delete this player? This will permanently remove all their match history and stats."
          onConfirm={handleConfirmDelete}
          onCancel={() => setConfirmDeleteId(null)}
        />

        <AccessRequests />
        <ManagePlayers onAddPlayer={() => setShowAddPlayer(true)} />
        <AdminPlayerList players={players.map(({ id, name, role, batting_hand, bowling_hand, bowling_style }) => ({
          id,
          playerName: name,
          role,
          batting_hand,
          bowling_hand,
          bowling_style,
          onUpdate: async (newName: string, newRole: string, battingHand: string, bowlingHand: string, bowlingStyle: string) => {
            const res = await fetch(`/api/players/${id}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ name: newName, role: newRole, batting_hand: battingHand, bowling_hand: bowlingHand, bowling_style: bowlingStyle })
            })

            if (!res.ok) {
              toast.error('Failed to update player')
              return
            }
            toast.success('Player updated successfully')

            await refreshPlayers()
          },
          onDelete: async () => {
            setConfirmDeleteId(id)
          }
        }))} />
    </div>
  )
}

export default AdminPanel
