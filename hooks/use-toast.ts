import { toast } from 'sonner'

interface ToastOptions {
  title: string
  description?: string
  variant?: 'default' | 'destructive'
  /** A button in the toast, e.g. Undo */
  action?: { label: string; onClick: () => void }
}

function showToast({ title, description, variant, action }: ToastOptions) {
  if (variant === 'destructive') {
    toast.error(title, { description, action })
  } else {
    toast.success(title, { description, action })
  }
}

// Defined once, so `toast` is the same function on every render and is safe in
// useEffect/useCallback dependencies. A new function each render made effects that
// depend on it re-run after every render, e.g. refetching API keys in a tight loop.
const toastApi = { toast: showToast }

export function useToast() {
  return toastApi
}
