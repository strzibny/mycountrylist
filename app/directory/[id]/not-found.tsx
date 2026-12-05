import Link from 'next/link'
import { Button } from '@/components/ui/button'

// Shown with a 404 status for a list that doesn't exist or isn't public
export default function ListNotFound() {
  return (
    <div className="h-dvh w-screen flex flex-col items-center justify-center bg-gray-950 text-white">
      <h1 className="text-2xl font-bold mb-4">List not found</h1>
      <Link href="/">
        <Button>Go to Home</Button>
      </Link>
    </div>
  )
}
