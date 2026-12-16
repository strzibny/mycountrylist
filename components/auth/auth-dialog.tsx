"use client"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { GoogleSignInButton } from '@/components/auth/google-sign-in-button'
import { Logo } from '@/components/logo'

interface AuthDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: 'signin' | 'signup'
}

export function AuthDialog({ open, onOpenChange, mode }: AuthDialogProps) {
  const isSignIn = mode === 'signin'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="text-center">
          <div className="flex items-center justify-center gap-2 mb-4">
            <Logo className="h-10 w-10" />
          </div>
          <DialogTitle className="text-2xl">
            {isSignIn ? 'Welcome back' : 'Create an account'}
          </DialogTitle>
          <DialogDescription>
            {isSignIn
              ? 'Sign in to your account to continue'
              : 'Get started with your free account'}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4 py-4">
          <GoogleSignInButton className="w-full" size="lg" />
          {!isSignIn && (
            <p className="text-xs text-center text-muted-foreground">
              By signing up, you agree to our Terms of Service and Privacy Policy
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
