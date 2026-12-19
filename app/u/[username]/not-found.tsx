import Link from 'next/link'
import { Button } from '@/components/ui/button'

// Shown with a 404 status for a username nobody has (or a suspended user)
export default function ProfileNotFound() {
  return (
    <div className="h-dvh w-screen flex flex-col items-center justify-center bg-gray-950 text-white">
      <h1 className="text-2xl font-bold mb-4">Profile not found</h1>
      <Link href="/">
        <Button>Go to Home</Button>
      </Link>
    </div>
  )
}
